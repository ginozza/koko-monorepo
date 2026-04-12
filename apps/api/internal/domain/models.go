package domain

import "time"

type Role string

const (
	RoleAdmin      Role = "admin"
	RoleInstructor Role = "instructor"
	RoleUser       Role = "user"
)

type Plan string

const (
	PlanBase   Plan = "base"
	PlanGuided Plan = "guided"
)

type ContentType string

const (
	ContentExercise ContentType = "exercise"
	ContentExam     ContentType = "exam"
	ContentProject  ContentType = "project"
	ContentLab      ContentType = "lab"
)

type User struct {
	ID                   string         `json:"id"`
	Name                 string         `json:"name"`
	Email                string         `json:"email"`
	Password             string         `json:"-"`
	Role                 Role           `json:"role"`
	Plan                 Plan           `json:"plan"`
	GlobalXP             int            `json:"globalXp"`
	DomainXP             map[string]int `json:"-"`
	Level                int            `json:"level"`
	Streak               int            `json:"streak"`
	Achievements         []string       `json:"achievements"`
	MentoringSessionsUsed int           `json:"mentoringSessionsUsed"`
}

type LearningPath struct {
	ID          string   `json:"id"`
	Slug        string   `json:"slug"`
	Domain      string   `json:"domain"`
	Title       string   `json:"title"`
	Description string   `json:"description"`
	Level       string   `json:"level"`
	ModuleIDs   []string `json:"moduleIds"`
}

type GuidedCourse struct {
	ID             string   `json:"id"`
	LearningPathID string   `json:"learningPathId"`
	Title          string   `json:"title"`
	Description    string   `json:"description"`
	RequiresPlan   Plan     `json:"requiresPlan"`
	ModuleIDs      []string `json:"moduleIds"`
}

type Module struct {
	ID             string   `json:"id"`
	LearningPathID string   `json:"learningPathId"`
	GuidedCourseID string   `json:"guidedCourseId,omitempty"`
	Title          string   `json:"title"`
	Order          int      `json:"order"`
	LessonIDs      []string `json:"lessonIds"`
}

type Lesson struct {
	ID         string   `json:"id"`
	ModuleID   string   `json:"moduleId"`
	Title      string   `json:"title"`
	Summary    string   `json:"summary"`
	Theory     string   `json:"theory"`
	VideoURL   string   `json:"videoUrl,omitempty"`
	ContentIDs []string `json:"contentIds"`
}

type TestCase struct {
	Input          string `json:"input"`
	ExpectedOutput string `json:"expectedOutput"`
}

type ContentItem struct {
	ID        string      `json:"id"`
	LessonID  string      `json:"lessonId"`
	Type      ContentType `json:"type"`
	Title     string      `json:"title"`
	Statement string      `json:"statement"`
	Language  string      `json:"language"`
	TestCases []TestCase  `json:"testCases"`
	XPReward  int         `json:"xpReward"`
}

type Progress struct {
	UserID              string         `json:"userId"`
	CompletedLessons    map[string]bool `json:"completedLessons"`
	CompletedContent    map[string]int `json:"completedContent"`
	LastCompletionDate  string         `json:"lastCompletionDate"`
}

type CommunityPost struct {
	ID        string    `json:"id"`
	AuthorID  string    `json:"authorId"`
	Author    string    `json:"author"`
	Title     string    `json:"title"`
	Body      string    `json:"body"`
	Hidden    bool      `json:"hidden"`
	CreatedAt time.Time `json:"createdAt"`
}

type AuditLog struct {
	ID        string            `json:"id"`
	ActorID   string            `json:"actorId"`
	Action    string            `json:"action"`
	Entity    string            `json:"entity"`
	EntityID  string            `json:"entityId"`
	Meta      map[string]string `json:"meta"`
	CreatedAt time.Time         `json:"createdAt"`
}

type PaymentEvent struct {
	ID        string    `json:"id"`
	UserID    string    `json:"userId"`
	Plan      Plan      `json:"plan"`
	AmountCOP int       `json:"amountCop"`
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"createdAt"`
}

type XPConfig struct {
	Exercise int                `json:"exercise"`
	Exam     int                `json:"exam"`
	Project  int                `json:"project"`
	Lab      int                `json:"lab"`
	DomainMultiplier map[string]float64 `json:"domainMultiplier"`
}

type SubmissionResult struct {
	ContentID string `json:"contentId"`
	Passed    bool   `json:"passed"`
	Score     int    `json:"score"`
	XPAwarded int    `json:"xpAwarded"`
	Feedback  string `json:"feedback"`
}
