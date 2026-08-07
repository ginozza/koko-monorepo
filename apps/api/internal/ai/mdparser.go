package ai

import (
	"regexp"
	"strconv"
	"strings"
	"fmt"
)

// ParsedClass represents a class section from the markdown
type ParsedClass struct {
	ID         string
	Title      string
	Activities []map[string]interface{}
}

// ParseMarkdownCourse extracts the structure of the course from the markdown text
func ParseMarkdownCourse(text string) ([]map[string]interface{}, error) {
	classRegex := regexp.MustCompile(`(?i)(?:^|\n)##\s+Clase(?:\s+\d+)?:?\s*(.*)`)
	classMatches := classRegex.FindAllStringSubmatchIndex(text, -1)

	if len(classMatches) == 0 {
		return nil, fmt.Errorf("no classes found in markdown")
	}

	var classes []map[string]interface{}

	for i := 0; i < len(classMatches); i++ {
		start := classMatches[i][0]
		titleStart := classMatches[i][2]
		titleEnd := classMatches[i][3]
		title := strings.TrimSpace(text[titleStart:titleEnd])

		end := len(text)
		if i+1 < len(classMatches) {
			end = classMatches[i+1][0]
		}

		classContent := text[start:end]
		activities := parseActivities(classContent)

		summary := ""
		resumenRegex := regexp.MustCompile(`(?i)(?:^|\n)###\s+Resumen:\s*(.*)`)
		if match := resumenRegex.FindStringSubmatch(classContent); match != nil {
			summary = strings.TrimSpace(match[1])
		}

		classMap := map[string]interface{}{
			"id":         generateSlug(title),
			"title":      title,
			"summary":    summary,
			"activities": activities,
		}
		classes = append(classes, classMap)
	}

	return classes, nil
}

func parseActivities(classContent string) []map[string]interface{} {
	activityRegex := regexp.MustCompile(`(?i)(?:^|\n)###\s+(Lectura|Ejercicio|Examen|Proyecto|Laboratorio|Quiz|Foro|Participacion):?\s*(.*)`)
	matches := activityRegex.FindAllStringSubmatchIndex(classContent, -1)

	var activities []map[string]interface{}

	for i := 0; i < len(matches); i++ {
		typeStart := matches[i][2]
		typeEnd := matches[i][3]
		titleStart := matches[i][4]
		titleEnd := matches[i][5]

		actTypeHeading := strings.ToLower(strings.TrimSpace(classContent[typeStart:typeEnd]))
		title := strings.TrimSpace(classContent[titleStart:titleEnd])

		end := len(classContent)
		if i+1 < len(matches) {
			end = matches[i+1][0]
		}

		content := strings.TrimSpace(classContent[matches[i][1]:end])

		blocks, unstructured := extractMetadataBlocks(content)

		actMap := map[string]interface{}{
			"title": title,
		}

		actType := strings.ToLower(blocks["Tipo"])
		if actType == "" {
			if strings.Contains(actTypeHeading, "ejercicio") { actType = "code" } else if strings.Contains(actTypeHeading, "examen") { actType = "exam" } else if strings.Contains(actTypeHeading, "proyecto") { actType = "project" } else if strings.Contains(actTypeHeading, "foro") || strings.Contains(actTypeHeading, "participacion") { actType = "forum" } else { actType = "reading" }
		}
		actMap["type"] = actType

		if mins, ok := blocks["Minutos estimados"]; ok {
			// Extract just the leading number — the block value may contain
			// trailing content (e.g. reading text after the minutes).
			numStr := strings.TrimSpace(mins)
			if idx := strings.IndexAny(numStr, " \n\t\r"); idx >= 0 {
				numStr = numStr[:idx]
			}
			if m, err := strconv.Atoi(numStr); err == nil {
				actMap["estimatedMinutes"] = m
			}
		}

		handledKeys := map[string]bool{"Tipo": true, "Minutos estimados": true}

		switch actType {
		case "reading":
			// The reading content follows the number in the "Minutos estimados" block.
			// extractMetadataBlocks puts everything after the last tag into that tag's value,
			// so we must recover the actual reading text from there.
			readingText := unstructured
			if minsVal, ok := blocks["Minutos estimados"]; ok {
				parts := strings.SplitN(minsVal, "\n", 2)
				if len(parts) > 1 {
					readingText += "\n" + parts[1]
				}
			}
			readingText = rebuildRemaining(blocks, readingText, handledKeys)
			actMap["readingContent"] = splitIntoParagraphs(readingText)
		case "mcq":
			actMap["statement"] = splitIntoParagraphs(blocks["Pregunta"])
			opts := parseList(blocks["Opciones"])
			actMap["options"] = opts
			actMap["correctIndexes"] = []int{parseCorrectOption(blocks["Correcta"], opts)}
			actMap["explicacion"] = blocks["Explicación"]
			handledKeys["Pregunta"] = true; handledKeys["Opciones"] = true; handledKeys["Correcta"] = true; handledKeys["Explicación"] = true
		case "true_false":
			actMap["statement"] = splitIntoParagraphs(blocks["Afirmación"])
			correct := strings.ToLower(blocks["Correcta"])
			actMap["trueFalseAnswer"] = strings.Contains(correct, "verdadero") || strings.Contains(correct, "true") || strings.Contains(correct, "v")
			actMap["explicacion"] = blocks["Explicación"]
			handledKeys["Afirmación"] = true; handledKeys["Correcta"] = true; handledKeys["Explicación"] = true
		case "output_prediction":
			actMap["predictionCode"] = extractCodeBlock(blocks["Código"])
			actMap["predictionOutput"] = cleanBackticks(blocks["Salida correcta"])
			actMap["explicacion"] = blocks["Explicación"]
			if enun, ok := blocks["Enunciado"]; ok && strings.TrimSpace(enun) != "" {
				actMap["statement"] = splitIntoParagraphs(enun)
				handledKeys["Enunciado"] = true
			} else {
				actMap["statement"] = splitIntoParagraphs(rebuildRemaining(blocks, unstructured, map[string]bool{"Tipo": true, "Minutos estimados": true, "Código": true, "Salida correcta": true, "Explicación": true, "Enunciado": true}))
			}
			handledKeys["Código"] = true; handledKeys["Salida correcta"] = true; handledKeys["Explicación"] = true
		case "short_answer":
			actMap["statement"] = splitIntoParagraphs(blocks["Pregunta"])
			actMap["shortAnswer"] = blocks["Respuesta esperada"]
			actMap["explicacion"] = blocks["Explicación"]
			handledKeys["Pregunta"] = true; handledKeys["Respuesta esperada"] = true; handledKeys["Explicación"] = true
		case "code", "lab":
			if enun, ok := blocks["Enunciado"]; ok {
				actMap["statement"] = splitIntoParagraphs(enun)
			} else {
				codeKeys := map[string]bool{"Tipo": true, "Minutos estimados": true, "Código inicial (opcional)": true, "Salida esperada": true, "Casos de prueba adicionales": true, "Entrada de ejemplo": true, "Lenguaje": true, "Explicación": true, "Librerías": true, "Perfil de ejecución": true}
				codeText := unstructured
				if minsVal, ok := blocks["Minutos estimados"]; ok {
					parts := strings.SplitN(minsVal, "\n", 2)
					if len(parts) > 1 {
						codeText += "\n" + parts[1]
					}
				}
				actMap["statement"] = splitIntoParagraphs(rebuildRemaining(blocks, codeText, codeKeys))
			}
			actMap["language"] = strings.ToLower(blocks["Lenguaje"])
			actMap["starterCode"] = extractCodeBlock(blocks["Código inicial (opcional)"])
			actMap["expectedOutput"] = cleanBackticks(blocks["Salida esperada"])
			actMap["explicacion"] = blocks["Explicación"]
			actMap["libraries"] = parseCommaSeparated(blocks["Librerías"])
			if testsStr, ok := blocks["Casos de prueba adicionales"]; ok {
				actMap["testCases"] = parseTestCases(testsStr)
			}
			// Parse explicit runtime profile override
			if rp, ok := blocks["Perfil de ejecución"]; ok && rp != "" {
				actMap["runtimeProfile"] = strings.ToLower(strings.TrimSpace(rp))
			}
		case "matching":
			actMap["statement"] = splitIntoParagraphs(blocks["Instrucciones"])
			actMap["matchingPairs"] = parseMatchingPairs(blocks["Pares"])
		case "fill_blank":
			stmtText := blocks["Texto con huecos"]
			actMap["statement"] = splitIntoParagraphs(stmtText)
			blankAnswer := blocks["Respuestas correctas"]
			// If no explicit answers, extract from ___word patterns in the text
			if blankAnswer == "" {
				re := regexp.MustCompile(`_{2,}(\w*)`)
				matches := re.FindAllStringSubmatch(stmtText, -1)
				var words []string
				for _, m := range matches {
					if len(m) > 1 && m[1] != "" {
						words = append(words, m[1])
					}
				}
				if len(words) > 0 {
					blankAnswer = strings.Join(words, ", ")
				}
			}
			actMap["blankAnswer"] = blankAnswer
		case "project":
			projectText := unstructured
			if minsVal, ok := blocks["Minutos estimados"]; ok {
				parts := strings.SplitN(minsVal, "\n", 2)
				if len(parts) > 1 {
					projectText += "\n" + parts[1]
				}
			}
			actMap["statement"] = splitIntoParagraphs(rebuildRemaining(blocks, projectText, handledKeys))
		case "forum":
			forumTopic := blocks["Tema"]
			if forumTopic == "" {
				forumTopic = blocks["Tema del foro"]
			}
			actMap["forumTopic"] = splitIntoParagraphs(forumTopic)
			actMap["forumInstructions"] = splitIntoParagraphs(blocks["Instrucciones"])
			handledKeys["Tema"] = true
			handledKeys["Tema del foro"] = true
			handledKeys["Instrucciones"] = true
			// Statement = any remaining explanatory text
			actMap["statement"] = splitIntoParagraphs(rebuildRemaining(blocks, unstructured, handledKeys))
		case "exam":
			mode := strings.ToLower(blocks["Modalidad"])
			if mode == "" { mode = "mcq" }
			actMap["examMode"] = mode
			handledKeys["Modalidad"] = true
			handledKeys["Preguntas"] = true

			// Parse structured questions from **Preguntas:** section in raw content
			preguntasIdx := strings.Index(content, "**Preguntas:**")
			if preguntasIdx >= 0 {
				questionsText := content[preguntasIdx:]
				if nl := strings.Index(questionsText, "\n"); nl >= 0 {
					questionsText = questionsText[nl+1:]
				}
				actMap["examQuestions"] = parseExamQuestions(questionsText)

				// Statement = intro text before **Preguntas:**, minus heading and metadata tags
				intro := strings.TrimSpace(content[:preguntasIdx])
				intro = cleanMetadataLines(intro)
				actMap["statement"] = splitIntoParagraphs(intro)
			} else {
				actMap["statement"] = splitIntoParagraphs(rebuildRemaining(blocks, unstructured, handledKeys))
			}
		}

		activities = append(activities, actMap)
	}

	return activities
}

func extractMetadataBlocks(content string) (map[string]string, string) {
	lines := strings.Split(content, "\n")
	blocks := make(map[string]string)

	var currentKey string
	var currentBlock []string
	var unstructured []string

	tagRegex := regexp.MustCompile(`^\*\*([^:]+):\*\*(.*)`)

	for _, line := range lines {
		matches := tagRegex.FindStringSubmatch(line)
		if len(matches) > 0 {
			if currentKey != "" {
				blocks[currentKey] = strings.TrimSpace(strings.Join(currentBlock, "\n"))
			} else {
				if len(currentBlock) > 0 {
					unstructured = append(unstructured, currentBlock...)
				}
			}
			currentKey = strings.TrimSpace(matches[1])
			currentBlock = []string{matches[2]}
		} else {
			currentBlock = append(currentBlock, line)
		}
	}
	if currentKey != "" {
		blocks[currentKey] = strings.TrimSpace(strings.Join(currentBlock, "\n"))
	} else {
		unstructured = append(unstructured, currentBlock...)
	}

	return blocks, strings.TrimSpace(strings.Join(unstructured, "\n"))
}

func rebuildRemaining(blocks map[string]string, unstructured string, handled map[string]bool) string {
	var parts []string
	if unstructured != "" {
		parts = append(parts, unstructured)
	}
	for k, v := range blocks {
		if !handled[k] && v != "" {
			parts = append(parts, "**"+k+":** "+v)
		}
	}
	return strings.Join(parts, "\n\n")
}

func splitIntoParagraphs(text string) []string {
	parts := strings.Split(text, "\n\n")
	var paras []string
	for _, p := range parts {
		p = strings.TrimSpace(p)
		if p != "" {
			paras = append(paras, p)
		}
	}
	if len(paras) == 0 && text != "" {
		paras = []string{text}
	}
	if len(paras) == 0 {
		paras = []string{""}
	}
	return paras
}

func parseList(text string) []string {
	var opts []string
	lines := strings.Split(text, "\n")
	for _, l := range lines {
		l = strings.TrimSpace(l)
		if strings.HasPrefix(l, "-") || strings.HasPrefix(l, "*") {
			l = strings.TrimSpace(l[1:])
			re := regexp.MustCompile(`^[A-Z]\)\s+`)
			l = re.ReplaceAllString(l, "")
			opts = append(opts, l)
		}
	}
	return opts
}

func parseCorrectOption(correctStr string, opts []string) int {
	c := strings.ToUpper(strings.TrimSpace(correctStr))
	if len(c) == 1 && c[0] >= 'A' && c[0] <= 'Z' {
		idx := int(c[0] - 'A')
		if idx < len(opts) {
			return idx
		}
	}
	for i, o := range opts {
		if strings.EqualFold(o, correctStr) {
			return i
		}
	}
	return 0
}

func extractCodeBlock(text string) string {
	re := regexp.MustCompile("(?s)```[a-z]*\n(.*?)```")
	matches := re.FindStringSubmatch(text)
	if len(matches) > 1 {
		return strings.TrimSpace(matches[1])
	}
	return text
}

func parseCommaSeparated(text string) []string {
	if text == "" {
		return nil
	}
	parts := strings.Split(text, ",")
	var result []string
	for _, p := range parts {
		p = strings.TrimSpace(p)
		if p != "" {
			result = append(result, p)
		}
	}
	if len(result) == 0 {
		return nil
	}
	return result
}

func cleanBackticks(text string) string {
	text = strings.TrimSpace(text)
	// If the value is wrapped in a code block, extract the inner content
	if extracted := extractCodeBlock(text); extracted != text {
		return extracted
	}
	return strings.Trim(text, "`")
}

func parseTestCases(text string) []map[string]interface{} {
	var tests []map[string]interface{}
	lines := strings.Split(text, "\n")
	for _, l := range lines {
		l = strings.TrimSpace(l)
		if strings.HasPrefix(l, "-") {
			re := regexp.MustCompile(`(?i)Entrada:\s*(.*?)\s*(?:->|→)\s*Salida:\s*(.*)`)
			matches := re.FindStringSubmatch(l)
			if len(matches) == 3 {
				in := cleanBackticks(matches[1])
				out := cleanBackticks(matches[2])
				tests = append(tests, map[string]interface{}{
					"id": fmt.Sprintf("case-ext-%d", len(tests)),
					"input": in,
					"expectedOutput": out,
					"hidden": false,
				})
			}
		}
	}
	return tests
}

func parseMatchingPairs(text string) []map[string]interface{} {
	var pairs []map[string]interface{}
	lines := strings.Split(text, "\n")
	for _, l := range lines {
		l = strings.TrimSpace(l)
		if strings.HasPrefix(l, "-") {
			re := regexp.MustCompile(`(?i)Izquierda:\s*(.*?)\s*\|\s*Derecha:\s*(.*)`)
			matches := re.FindStringSubmatch(l)
			if len(matches) == 3 {
				pairs = append(pairs, map[string]interface{}{
					"id": fmt.Sprintf("pair-ext-%d", len(pairs)),
					"left": cleanBackticks(matches[1]),
					"right": cleanBackticks(matches[2]),
				})
			}
		}
	}
	return pairs
}

func parseExamQuestions(text string) []map[string]interface{} {
	var questions []map[string]interface{}
	re := regexp.MustCompile(`(?m)^\d+\.\s+`)
	indices := re.FindAllStringIndex(text, -1)

	for i := 0; i < len(indices); i++ {
		start := indices[i][1]
		end := len(text)
		if i+1 < len(indices) {
			end = indices[i+1][0]
		}
		block := strings.TrimSpace(text[start:end])
		q := parseSingleExamQuestion(block, len(questions))
		if q != nil {
			questions = append(questions, q)
		}
	}
	return questions
}

func parseSingleExamQuestion(block string, index int) map[string]interface{} {
	// Extract **Correcta:** line
	correctRe := regexp.MustCompile(`(?m)^\*\*Correcta:\*\*\s*(.+?)\s*$`)
	correctMatch := correctRe.FindStringSubmatch(block)
	correctLetter := ""
	if len(correctMatch) > 1 {
		correctLetter = strings.TrimSpace(correctMatch[1])
		block = correctRe.ReplaceAllString(block, "")
	}

	lines := strings.Split(strings.TrimSpace(block), "\n")
	var statementLines []string
	var optionLines []string
	foundOptions := false

	for _, line := range lines {
		trimmed := strings.TrimSpace(line)
		if trimmed == "" {
			continue
		}
		if strings.HasPrefix(trimmed, "-") {
			foundOptions = true
			optionLines = append(optionLines, trimmed)
		} else if !foundOptions {
			statementLines = append(statementLines, trimmed)
		}
	}

	statement := strings.Join(statementLines, " ")

	// Parse options: each line may have multiple "A) ... B) ..." segments
	var options []string
	optSplitRe := regexp.MustCompile(`([A-Z])\)\s+`)
	for _, optLine := range optionLines {
		optLine = strings.TrimSpace(strings.TrimPrefix(optLine, "-"))
		parts := optSplitRe.Split(optLine, -1)
		for j := 1; j < len(parts); j++ {
			options = append(options, cleanBackticks(strings.TrimSpace(parts[j])))
		}
	}

	correctIndex := 0
	if correctLetter != "" && len(options) > 0 {
		c := strings.ToUpper(correctLetter)
		if len(c) > 0 && c[0] >= 'A' && c[0] <= 'Z' {
			idx := int(c[0] - 'A')
			if idx < len(options) {
				correctIndex = idx
			}
		}
	}

	return map[string]interface{}{
		"id":           fmt.Sprintf("eq-ext-%d", index),
		"statement":    statement,
		"options":      options,
		"correctIndex": correctIndex,
	}
}

func cleanMetadataLines(text string) string {
	tagRe := regexp.MustCompile(`(?m)^\*\*[^*]+:\*\*.*(\n|$)`)
	cleaned := tagRe.ReplaceAllString(text, "")
	headingRe := regexp.MustCompile(`(?m)^###\s+.*(\n|$)`)
	cleaned = headingRe.ReplaceAllString(cleaned, "")
	return strings.TrimSpace(cleaned)
}

func generateSlug(title string) string {
	s := strings.ToLower(title)
	re := regexp.MustCompile(`[^a-z0-9]+`)
	s = re.ReplaceAllString(s, "-")
	return strings.Trim(s, "-")
}

func GenerateMetadataPrompt(text string) string {
	var sb strings.Builder
	lines := strings.Split(text, "\n")
	for _, line := range lines {
		line = strings.TrimSpace(line)
		if strings.HasPrefix(line, "#") {
			sb.WriteString(line + "\n")
		}
	}
	return sb.String()
}
