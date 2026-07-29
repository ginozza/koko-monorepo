package ai

import (
	"encoding/json"
	"fmt"
	"log"
	"regexp"
	"strings"
)

// parseTextToolCalls extracts simulated tool calls from the LLM text output.
// The model emits them as <tool_call>{"name":"...", "arguments":{...}}</tool_call>
func parseTextToolCalls(text string) []ToolCall {
	re := regexp.MustCompile(`(?is)<to+l+_?call>\s*(\{.*?\})\s*</to+l+_?call>`)
	matches := re.FindAllStringSubmatch(text, -1)

	var calls []ToolCall
	for i, m := range matches {
		if len(m) < 2 {
			continue
		}

		var parsed struct {
			Name      string          `json:"name"`
			Arguments json.RawMessage `json:"arguments"`
		}
		
		// Strip C-style line comments from the JSON string (e.g. "// comment") to prevent unmarshal errors
		commentRegex := regexp.MustCompile(`(?m)//.*$`)
		cleanJSON := commentRegex.ReplaceAllString(m[1], "")
		
		if err := json.Unmarshal([]byte(cleanJSON), &parsed); err != nil {
			log.Printf("[parseTextToolCalls] Failed to parse tool call %d: %v — raw: %s", i, err, cleanJSON)
			continue
		}

		calls = append(calls, ToolCall{
			ID:   fmt.Sprintf("tc_%d", i),
			Type: "function",
			Function: struct {
				Name      string `json:"name"`
				Arguments string `json:"arguments"`
			}{
				Name:      parsed.Name,
				Arguments: string(parsed.Arguments),
			},
		})
	}

	return calls
}

// stripToolCallTags removes <tool_call>...</tool_call> blocks from the text
// so the user doesn't see raw JSON in the chat.
func stripToolCallTags(text string) string {
	re := regexp.MustCompile(`(?s)<tool_call>\s*\{.*?\}\s*</tool_call>`)
	return strings.TrimSpace(re.ReplaceAllString(text, ""))
}

func executeTool(ses *Session, tc ToolCall) string {
	switch tc.Function.Name {
	case "set_course_metadata":
		return handleSetCourseMetadata(ses, tc.Function.Arguments)
	case "add_class":
		return handleAddClass(ses, tc.Function.Arguments)
	case "add_reading_activity":
		return handleAddActivity(ses, tc.Function.Arguments, "reading")
	case "add_exercise_activity":
		return handleAddActivity(ses, tc.Function.Arguments, "exercise")
	default:
		return fmt.Sprintf(`{"error": "Unknown tool %s"}`, tc.Function.Name)
	}
}

func parseCourse(ses *Session) (map[string]interface{}, error) {
	var course map[string]interface{}
	if len(ses.CourseJSON) > 0 {
		if err := json.Unmarshal(ses.CourseJSON, &course); err != nil {
			return nil, err
		}
	} else {
		course = map[string]interface{}{
			"title":            "",
			"subtitle":         "",
			"domain":           "",
			"level":            "Intermedio",
			"whatYouWillLearn": []interface{}{},
			"skills":           []interface{}{},
			"classes":          []interface{}{},
		}
	}
	return course, nil
}

func handleSetCourseMetadata(ses *Session, args string) string {
	var params map[string]interface{}
	if err := json.Unmarshal([]byte(args), &params); err != nil {
		return fmt.Sprintf(`{"error": "invalid arguments: %v"}`, err)
	}

	course, err := parseCourse(ses)
	if err != nil {
		return fmt.Sprintf(`{"error": "failed to parse course: %v"}`, err)
	}

	for k, v := range params {
		course[k] = v
	}

	b, _ := json.Marshal(course)
	ses.CourseJSON = b
	return `{"status": "success", "message": "Course metadata updated"}`
}

func handleAddClass(ses *Session, args string) string {
	var params struct {
		ID      string `json:"id"`
		Title   string `json:"title"`
		Summary string `json:"summary"`
	}
	if err := json.Unmarshal([]byte(args), &params); err != nil {
		return fmt.Sprintf(`{"error": "invalid arguments: %v"}`, err)
	}

	course, err := parseCourse(ses)
	if err != nil {
		return fmt.Sprintf(`{"error": "failed to parse course: %v"}`, err)
	}

	classes, ok := course["classes"].([]interface{})
	if !ok {
		classes = []interface{}{}
	}

	newClass := map[string]interface{}{
		"id":         params.ID,
		"title":      params.Title,
		"summary":    params.Summary,
		"activities": []interface{}{},
	}
	classes = append(classes, newClass)
	course["classes"] = classes

	b, _ := json.Marshal(course)
	ses.CourseJSON = b
	return fmt.Sprintf(`{"status": "success", "class_id": "%s"}`, params.ID)
}

func handleAddActivity(ses *Session, args string, expectedType string) string {
	var params map[string]interface{}
	if err := json.Unmarshal([]byte(args), &params); err != nil {
		return fmt.Sprintf(`{"error": "invalid arguments: %v"}`, err)
	}

	classID, ok := params["class_id"].(string)
	if !ok || classID == "" {
		return `{"error": "missing class_id"}`
	}
	delete(params, "class_id")

	if expectedType == "reading" {
		params["type"] = "reading"
	}

	course, err := parseCourse(ses)
	if err != nil {
		return fmt.Sprintf(`{"error": "failed to parse course: %v"}`, err)
	}

	classes, ok := course["classes"].([]interface{})
	if !ok {
		return `{"error": "no classes found in course"}`
	}

	found := false
	for i, c := range classes {
		classMap, ok := c.(map[string]interface{})
		if !ok {
			continue
		}
		if classMap["id"] == classID {
			activities, ok := classMap["activities"].([]interface{})
			if !ok {
				activities = []interface{}{}
			}
			// Ensure every activity has a unique ID even if the LLM didn't provide one
			if _, hasID := params["id"]; !hasID || params["id"] == "" || params["id"] == nil {
				params["id"] = fmt.Sprintf("act-%d-%s", len(activities), classID)
			}
			activities = append(activities, params)
			classMap["activities"] = activities
			classes[i] = classMap
			found = true
			break
		}
	}

	if !found {
		return fmt.Sprintf(`{"error": "class_id %s not found"}`, classID)
	}

	course["classes"] = classes
	b, _ := json.Marshal(course)
	ses.CourseJSON = b

	title, _ := params["title"].(string)
	return fmt.Sprintf(`{"status": "success", "message": "Activity '%s' added to class '%s'"}`, title, classID)
}
