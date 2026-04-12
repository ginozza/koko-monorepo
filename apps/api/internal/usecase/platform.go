package usecase

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"

	"bajonivel/api/internal/domain"
	"bajonivel/api/internal/repository"
)

type PlatformService struct {
	repo        *repository.MemoryStore
	jwtSecret   []byte
	executorURL string
	httpClient  *http.Client
}

type Claims struct {
	UserID string      `json:"userId"`
	Role   domain.Role `json:"role"`
	Plan   domain.Plan `json:"plan"`
	jwt.RegisteredClaims
}

type ExecuteRequest struct {
	Language       string `json:"language"`
	Code           string `json:"code"`
	Stdin          string `json:"stdin"`
	TimeoutSeconds int    `json:"timeoutSeconds"`
}

type executeQueueResponse struct {
	JobID string `json:"jobId"`
}

type executeResultResponse struct {
	JobID        string `json:"jobId"`
	Status       string `json:"status"`
	Stdout       string `json:"stdout"`
	Stderr       string `json:"stderr"`
	ExitCode     int    `json:"exitCode"`
	ErrorMessage string `json:"errorMessage"`
}

type TestCaseResult struct {
	Input    string `json:"input"`
	Expected string `json:"expected"`
	Actual   string `json:"actual"`
	Passed   bool   `json:"passed"`
}

type SubmissionReport struct {
	Result    domain.SubmissionResult `json:"result"`
	TestCases []TestCaseResult        `json:"testCases"`
}

func NewPlatformService(repo *repository.MemoryStore, jwtSecret, executorURL string) *PlatformService {
	return &PlatformService{
		repo:        repo,
		jwtSecret:   []byte(jwtSecret),
		executorURL: strings.TrimRight(executorURL, "/"),
		httpClient:  &http.Client{Timeout: 20 * time.Second},
	}
}

func (s *PlatformService) Login(email, password string) (string, domain.User, error) {
	user, ok := s.repo.Authenticate(email, password)
	if !ok {
		return "", domain.User{}, errors.New("invalid credentials")
	}

	now := time.Now()
	claims := Claims{
		UserID: user.ID,
		Role:   user.Role,
		Plan:   user.Plan,
		RegisteredClaims: jwt.RegisteredClaims{
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(24 * time.Hour)),
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	signed, err := token.SignedString(s.jwtSecret)
	if err != nil {
		return "", domain.User{}, err
	}

	return signed, sanitizeUser(user), nil
}

func (s *PlatformService) ParseToken(tokenString string) (domain.User, error) {
	token, err := jwt.ParseWithClaims(tokenString, &Claims{}, func(token *jwt.Token) (interface{}, error) {
		return s.jwtSecret, nil
	})
	if err != nil {
		return domain.User{}, err
	}

	claims, ok := token.Claims.(*Claims)
	if !ok || !token.Valid {
		return domain.User{}, errors.New("invalid token claims")
	}

	user, exists := s.repo.GetUser(claims.UserID)
	if !exists {
		return domain.User{}, errors.New("user not found")
	}

	return sanitizeUser(user), nil
}

func (s *PlatformService) GetUserByID(userID string) (domain.User, bool) {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return domain.User{}, false
	}
	return sanitizeUser(user), true
}

func (s *PlatformService) ListLearningPaths() []domain.LearningPath {
	return s.repo.ListLearningPaths()
}

func (s *PlatformService) GetLearningPath(id string) (domain.LearningPath, bool) {
	return s.repo.GetLearningPath(id)
}

func (s *PlatformService) ListGuidedCourses(plan domain.Plan) []map[string]interface{} {
	courses := s.repo.ListGuidedCourses()
	result := make([]map[string]interface{}, 0, len(courses))
	for _, course := range courses {
		available := plan == domain.PlanGuided
		result = append(result, map[string]interface{}{
			"id":             course.ID,
			"learningPathId": course.LearningPathID,
			"title":          course.Title,
			"description":    course.Description,
			"requiresPlan":   course.RequiresPlan,
			"moduleIds":      course.ModuleIDs,
			"available":      available,
		})
	}
	return result
}

func (s *PlatformService) GetGuidedCourse(id string, plan domain.Plan) (map[string]interface{}, bool) {
	course, ok := s.repo.GetGuidedCourse(id)
	if !ok {
		return map[string]interface{}{}, false
	}
	available := plan == domain.PlanGuided
	return map[string]interface{}{
		"id":             course.ID,
		"learningPathId": course.LearningPathID,
		"title":          course.Title,
		"description":    course.Description,
		"requiresPlan":   course.RequiresPlan,
		"moduleIds":      course.ModuleIDs,
		"available":      available,
	}, true
}

func (s *PlatformService) GetModule(id string) (domain.Module, bool) {
	return s.repo.GetModule(id)
}

func (s *PlatformService) GetLesson(id string) (domain.Lesson, bool) {
	return s.repo.GetLesson(id)
}

func (s *PlatformService) GetContent(id string) (domain.ContentItem, bool) {
	return s.repo.GetContent(id)
}

func (s *PlatformService) GetProgress(userID string) map[string]interface{} {
	progress := s.repo.GetProgress(userID)
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return map[string]interface{}{}
	}

	return map[string]interface{}{
		"userId":            userID,
		"globalXp":          user.GlobalXP,
		"level":             user.Level,
		"streak":            user.Streak,
		"achievements":      user.Achievements,
		"completedLessons":  progress.CompletedLessons,
		"completedContent":  progress.CompletedContent,
		"lastCompletionDate": progress.LastCompletionDate,
	}
}

func (s *PlatformService) SubmitContent(userID, contentID string, req ExecuteRequest) (SubmissionReport, error) {
	content, ok := s.repo.GetContent(contentID)
	if !ok {
		return SubmissionReport{}, errors.New("content not found")
	}

	if req.Language == "" {
		req.Language = content.Language
	}

	if req.Code == "" {
		return SubmissionReport{}, errors.New("code is required")
	}

	testResults := make([]TestCaseResult, 0, len(content.TestCases))
	passedCount := 0

	for _, tc := range content.TestCases {
		actual, err := s.execute(req.Language, req.Code, tc.Input)
		if err != nil {
			testResults = append(testResults, TestCaseResult{Input: tc.Input, Expected: tc.ExpectedOutput, Actual: err.Error(), Passed: false})
			continue
		}
		passed := normalizeOutput(actual) == normalizeOutput(tc.ExpectedOutput)
		if passed {
			passedCount++
		}
		testResults = append(testResults, TestCaseResult{Input: tc.Input, Expected: tc.ExpectedOutput, Actual: actual, Passed: passed})
	}

	score := 0
	if len(content.TestCases) > 0 {
		score = int(float64(passedCount) / float64(len(content.TestCases)) * 100)
	}
	passed := score == 100

	xpAwarded := s.applyProgress(userID, content, score)
	feedback := fmt.Sprintf("%d/%d casos correctos.", passedCount, len(content.TestCases))
	if passed {
		feedback = "Validacion completa superada."
	}

	result := domain.SubmissionResult{
		ContentID: content.ID,
		Passed:    passed,
		Score:     score,
		XPAwarded: xpAwarded,
		Feedback:  feedback,
	}

	s.repo.AddAuditLog(domain.AuditLog{
		ActorID:  userID,
		Action:   "submit_content",
		Entity:   "content",
		EntityID: content.ID,
		Meta: map[string]string{
			"type":  string(content.Type),
			"score": fmt.Sprintf("%d", score),
		},
		CreatedAt: time.Now(),
	})

	return SubmissionReport{Result: result, TestCases: testResults}, nil
}

func (s *PlatformService) applyProgress(userID string, content domain.ContentItem, score int) int {
	if score <= 0 {
		return 0
	}

	progress := s.repo.GetProgress(userID)
	if existing, ok := progress.CompletedContent[content.ID]; ok && existing >= score {
		return 0
	}
	previousDate := progress.LastCompletionDate

	xpConfig := s.repo.GetXPConfig()
	baseXP := xpForContentType(content.Type, xpConfig)
	if content.XPReward > 0 {
		baseXP = content.XPReward
	}

	domainKey := s.repo.ResolvePathDomainByContent(content.ID)
	multiplier := xpConfig.DomainMultiplier[domainKey]
	if multiplier == 0 {
		multiplier = 1
	}
	xpAwarded := int(float64(baseXP) * multiplier * (float64(score) / 100.0))

	progress.CompletedContent[content.ID] = score
	now := time.Now().Format("2006-01-02")
	progress.LastCompletionDate = now
	s.repo.SaveProgress(progress)

	user, ok := s.repo.GetUser(userID)
	if !ok {
		return 0
	}
	if user.DomainXP == nil {
		user.DomainXP = map[string]int{}
	}

	user.GlobalXP += xpAwarded
	if domainKey != "" {
		user.DomainXP[domainKey] += xpAwarded
	}

	newLevel := user.GlobalXP/300 + 1
	if newLevel > user.Level {
		user.Level = newLevel
		label := fmt.Sprintf("Nivel %d desbloqueado", newLevel)
		if !contains(user.Achievements, label) {
			user.Achievements = append(user.Achievements, label)
		}
	}

	lastDate := previousDate
	today := time.Now().Format("2006-01-02")
	if lastDate == "" || lastDate == today {
		if user.Streak == 0 {
			user.Streak = 1
		}
	} else {
		user.Streak++
	}

	if user.Streak >= 7 && !contains(user.Achievements, "Ciclo de Estudio 7d") {
		user.Achievements = append(user.Achievements, "Ciclo de Estudio 7d")
	}

	s.repo.SaveUser(user)
	return xpAwarded
}

func (s *PlatformService) ListPosts(includeHidden bool) []domain.CommunityPost {
	return s.repo.ListPosts(includeHidden)
}

func (s *PlatformService) CreatePost(userID, title, body string) (domain.CommunityPost, error) {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return domain.CommunityPost{}, errors.New("user not found")
	}

	post := domain.CommunityPost{
		AuthorID:  userID,
		Author:    user.Name,
		Title:     title,
		Body:      body,
		CreatedAt: time.Now(),
	}
	s.repo.AddPost(post)

	s.repo.AddAuditLog(domain.AuditLog{ActorID: userID, Action: "create_post", Entity: "community_post", CreatedAt: time.Now()})
	return post, nil
}

func (s *PlatformService) ListUsers() []domain.User {
	users := s.repo.ListUsers()
	result := make([]domain.User, 0, len(users))
	for _, user := range users {
		result = append(result, sanitizeUser(user))
	}
	return result
}

func (s *PlatformService) UpsertLearningPath(actorID string, item domain.LearningPath) {
	s.repo.UpsertLearningPath(item)
	s.audit(actorID, "upsert_learning_path", "learning_path", item.ID)
}

func (s *PlatformService) UpsertGuidedCourse(actorID string, item domain.GuidedCourse) {
	s.repo.UpsertGuidedCourse(item)
	s.audit(actorID, "upsert_guided_course", "guided_course", item.ID)
}

func (s *PlatformService) UpsertModule(actorID string, item domain.Module) {
	s.repo.UpsertModule(item)
	s.audit(actorID, "upsert_module", "module", item.ID)
}

func (s *PlatformService) UpsertLesson(actorID string, item domain.Lesson) {
	s.repo.UpsertLesson(item)
	s.audit(actorID, "upsert_lesson", "lesson", item.ID)
}

func (s *PlatformService) UpsertContent(actorID string, item domain.ContentItem) {
	s.repo.UpsertContent(item)
	s.audit(actorID, "upsert_content", "content", item.ID)
}

func (s *PlatformService) UpdateXPConfig(actorID string, cfg domain.XPConfig) {
	s.repo.SetXPConfig(cfg)
	s.audit(actorID, "update_xp_config", "xp_config", "global")
}

func (s *PlatformService) HidePost(actorID, postID string) error {
	if ok := s.repo.HidePost(postID); !ok {
		return errors.New("post not found")
	}
	s.audit(actorID, "hide_post", "community_post", postID)
	return nil
}

func (s *PlatformService) ListAuditLogs() []domain.AuditLog {
	return s.repo.ListAuditLogs()
}

func (s *PlatformService) ListPaymentEvents() []domain.PaymentEvent {
	return s.repo.ListPaymentEvents()
}

func (s *PlatformService) GetMetrics() map[string]interface{} {
	base := s.repo.CountMetrics()
	users := s.repo.ListUsers()
	totalXP := 0
	for _, user := range users {
		totalXP += user.GlobalXP
	}
	avgXP := 0
	if len(users) > 0 {
		avgXP = totalXP / len(users)
	}

	basePlan := 0
	guidedPlan := 0
	for _, user := range users {
		if user.Plan == domain.PlanGuided {
			guidedPlan++
		} else {
			basePlan++
		}
	}

	return map[string]interface{}{
		"counts":         base,
		"averageGlobalXp": avgXP,
		"plans": map[string]int{
			"base":   basePlan,
			"guided": guidedPlan,
		},
	}
}

func (s *PlatformService) execute(language, code, stdin string) (string, error) {
	payload := ExecuteRequest{
		Language:       strings.ToLower(language),
		Code:           code,
		Stdin:          stdin,
		TimeoutSeconds: 6,
	}
	body, _ := json.Marshal(payload)

	req, err := http.NewRequest(http.MethodPost, s.executorURL+"/execute", bytes.NewReader(body))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 300 {
		return "", fmt.Errorf("executor enqueue failed: %s", resp.Status)
	}

	var queued executeQueueResponse
	if err := json.NewDecoder(resp.Body).Decode(&queued); err != nil {
		return "", err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 14*time.Second)
	defer cancel()

	ticker := time.NewTicker(300 * time.Millisecond)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return "", errors.New("execution timeout")
		case <-ticker.C:
			url := fmt.Sprintf("%s/jobs/%s", s.executorURL, queued.JobID)
			resultReq, _ := http.NewRequest(http.MethodGet, url, nil)
			resultResp, err := s.httpClient.Do(resultReq)
			if err != nil {
				continue
			}
			var result executeResultResponse
			_ = json.NewDecoder(resultResp.Body).Decode(&result)
			resultResp.Body.Close()
			if result.Status == "queued" || result.Status == "running" {
				continue
			}
			if result.Status == "failed" {
				if result.ErrorMessage != "" {
					return "", errors.New(result.ErrorMessage)
				}
				if result.Stderr != "" {
					return "", errors.New(result.Stderr)
				}
				return "", errors.New("execution failed")
			}
			if result.ExitCode != 0 {
				if result.Stderr != "" {
					return "", errors.New(result.Stderr)
				}
				return "", errors.New("runtime error")
			}
			return strings.TrimSpace(result.Stdout), nil
		}
	}
}

func (s *PlatformService) audit(actorID, action, entity, entityID string) {
	s.repo.AddAuditLog(domain.AuditLog{
		ActorID:   actorID,
		Action:    action,
		Entity:    entity,
		EntityID:  entityID,
		CreatedAt: time.Now(),
	})
}

func sanitizeUser(user domain.User) domain.User {
	user.Password = ""
	return user
}

func xpForContentType(contentType domain.ContentType, cfg domain.XPConfig) int {
	switch contentType {
	case domain.ContentExercise:
		return cfg.Exercise
	case domain.ContentExam:
		return cfg.Exam
	case domain.ContentProject:
		return cfg.Project
	case domain.ContentLab:
		return cfg.Lab
	default:
		return cfg.Exercise
	}
}

func normalizeOutput(output string) string {
	cleaned := strings.ReplaceAll(output, "\r\n", "\n")
	cleaned = strings.ReplaceAll(cleaned, "\r", "\n")
	return strings.TrimSpace(cleaned)
}

func contains(items []string, target string) bool {
	for _, item := range items {
		if item == target {
			return true
		}
	}
	return false
}
