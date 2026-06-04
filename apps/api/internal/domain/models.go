package domain

import (
	"encoding/json"
	"time"
)

type Role string

const (
	RoleAdmin      Role = "admin"
	RoleInstructor Role = "instructor"
	RoleUser       Role = "user"
)

type Plan string

const (
	PlanBase      Plan = "base"
	PlanPro       Plan = "pro"
	PlanPlus      Plan = "plus"
	PlanFreeTrial Plan = "free_trial"
)

type ContentType string

const (
	ContentExercise ContentType = "exercise"
	ContentExam     ContentType = "exam"
	ContentProject  ContentType = "project"
	ContentLab      ContentType = "lab"
)

type RuntimeProfile string

const (
	RuntimeProfileMinimal   RuntimeProfile = "minimal"
	RuntimeProfilePosix     RuntimeProfile = "posix"
	RuntimeProfileLibraries RuntimeProfile = "libs"
	RuntimeProfilePosixLibs RuntimeProfile = "posix-libs"
)

type User struct {
	ID                    string         `json:"id"`
	Name                  string         `json:"name"`
	Username              string         `json:"username"`
	University            string         `json:"university"`
	Bio                   string         `json:"bio"`
	Links                 []string       `json:"links"`
	Email                 string         `json:"email"`
	AvatarPreset          int            `json:"avatarPreset"`
	Password              string         `json:"-"`
	Role                  Role           `json:"role"`
	Plan                  Plan           `json:"plan"`
	IsActive              bool           `json:"isActive"`
	MonitorCourseIDs      []string       `json:"monitorCourseIds"`
	HoursTaught           float64        `json:"hoursTaught"`
	GlobalXP              int            `json:"globalXp"`
	DomainXP              map[string]int `json:"-"`
	Skills                map[string]int `json:"skills"`
	Level                 int            `json:"level"`
	Streak                int            `json:"streak"`
	Achievements          []string       `json:"achievements"`
	UnlockedItems         []string       `json:"unlockedItems"`
	EquippedFrame         string         `json:"equippedFrame"`
	EquippedBadge         string         `json:"equippedBadge"`
	EquippedBadges        []string       `json:"equippedBadges"`
	EquippedIcon          string         `json:"equippedIcon"`
	MentoringSessionsUsed int            `json:"mentoringSessionsUsed"`
	PlanExpiresAt         *time.Time     `json:"-"`
	TrialSandboxCompleted bool           `json:"-"`
	ExecutionCredits      int            `json:"executionCredits"`
	ExecutionCreditsAt    time.Time      `json:"executionCreditsAt"`
}

type PublicProfile struct {
	ID           string   `json:"id"`
	Name         string   `json:"name"`
	Username     string   `json:"username"`
	University   string   `json:"university"`
	Bio          string   `json:"bio"`
	Links        []string `json:"links"`
	AvatarPreset int      `json:"avatarPreset"`
	Level        int            `json:"level"`
	Streak       int            `json:"streak"`
	GlobalXP     int            `json:"globalXp"`
	Skills       map[string]int `json:"skills"`
	Achievements []string       `json:"achievements"`
	Badge        string   `json:"badge"`
	Badges       []string `json:"badges"`
	Frame        string   `json:"frame"`
	Icon         string   `json:"icon"`
}

type ShopItem struct {
	ID          string `json:"id"`
	Kind        string `json:"kind"`
	Name        string `json:"name"`
	Description string `json:"description"`
	XPPrice     int    `json:"xpPrice"`
	Rarity      string `json:"rarity"`
	Preview     string `json:"preview"`
}

type RankingEntry struct {
	Rank         int    `json:"rank"`
	UserID       string `json:"userId"`
	Name         string `json:"name"`
	Username     string `json:"username"`
	AvatarPreset int    `json:"avatarPreset"`
	Level        int    `json:"level"`
	Streak       int    `json:"streak"`
	GlobalXP     int    `json:"globalXp"`
	Badge        string `json:"badge"`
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
	VideoURL       string   `json:"videoUrl,omitempty"`
	RequiresPlan   Plan     `json:"requiresPlan"`
	ModuleIDs      []string `json:"moduleIds"`
	MonitorIDs     []string `json:"monitorIds,omitempty"`
}

type Module struct {
	ID             string   `json:"id"`
	LearningPathID string   `json:"learningPathId"`
	GuidedCourseID string   `json:"guidedCourseId,omitempty"`
	Title          string   `json:"title"`
	Order          int      `json:"order"`
	LessonIDs      []string `json:"lessonIds"`
	CreatedAt      time.Time `json:"createdAt"`
	UpdatedAt      time.Time `json:"updatedAt"`
}

type Lesson struct {
	ID         string   `json:"id"`
	ModuleID   string   `json:"moduleId"`
	Title      string   `json:"title"`
	Summary    string   `json:"summary"`
	Theory     string   `json:"theory"`
	VideoURL   string   `json:"videoUrl,omitempty"`
	MonitorIDs []string `json:"monitorIds"`
	ContentIDs []string `json:"contentIds"`
	CreatedAt  time.Time `json:"createdAt"`
	UpdatedAt  time.Time `json:"updatedAt"`
}

type TestCase struct {
	Input          string `json:"input"`
	ExpectedOutput string `json:"expectedOutput"`
}

type ContentItem struct {
	ID                      string         `json:"id"`
	LessonID                string         `json:"lessonId"`
	Type                    ContentType    `json:"type"`
	Title                   string         `json:"title"`
	Statement               string         `json:"statement"`
	Language                string         `json:"language"`
	RuntimeProfile          RuntimeProfile `json:"runtimeProfile,omitempty"`
	RequiresPosix           bool           `json:"requiresPosix,omitempty"`
	RequiresLibraries       bool           `json:"requiresLibraries,omitempty"`
	MonitorIDs              []string       `json:"monitorIds"`
	TestCases               []TestCase     `json:"testCases"`
	XPReward                int            `json:"xpReward"`
	SkillRewards            map[string]int `json:"skillRewards,omitempty"`
	ExecutionTimeoutSeconds int            `json:"executionTimeoutSeconds,omitempty"`
	ConsumesExecutionQuota  bool           `json:"consumesExecutionQuota,omitempty"`
	CreatedAt               time.Time      `json:"createdAt"`
	UpdatedAt               time.Time      `json:"updatedAt"`
}

type Progress struct {
	UserID             string          `json:"userId"`
	CompletedLessons   map[string]bool `json:"completedLessons"`
	CompletedContent   map[string]int  `json:"completedContent"`
	LastCompletionDate string          `json:"lastCompletionDate"`
}

type CourseProgress struct {
	UserID         string         `json:"userId"`
	CourseID       string         `json:"courseId"`
	ClassIndex     int            `json:"classIndex"`
	PageIndex      int            `json:"pageIndex"`
	ViewMode       string         `json:"viewMode"`
	ActivityScores map[string]int `json:"activityScores"`
	Completed      bool           `json:"completed"`
	UpdatedAt      time.Time      `json:"updatedAt"`
}

type EnrollmentStatus string

const (
	EnrollmentStatusEnrolled  EnrollmentStatus = "enrolled"
	EnrollmentStatusCompleted EnrollmentStatus = "completed"
)

type CourseEnrollment struct {
	UserID    string          `json:"userId"`
	CourseID  string          `json:"courseId"`
	Status    EnrollmentStatus `json:"status"`
	CreatedAt time.Time       `json:"createdAt"`
	UpdatedAt time.Time       `json:"updatedAt"`
}

type CourseLevel string

const (
	CourseLevelBeginner     CourseLevel = "beginner"
	CourseLevelIntermediate CourseLevel = "intermediate"
	CourseLevelAdvanced     CourseLevel = "advanced"
)

type CourseReview struct {
	ID        string    `json:"id"`
	CourseID  string    `json:"courseId"`
	UserID    string    `json:"userId"`
	UserName  string    `json:"userName"`
	Rating    float64   `json:"rating"`
	Comment   string    `json:"comment"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type CourseMetadata struct {
	CourseID                string      `json:"courseId"`
	WhatYouWillLearn        []string    `json:"whatYouWillLearn"`
	Skills                  []string    `json:"skills"`
	EstimatedDurationHours  int         `json:"estimatedDurationHours"`
	Level                   CourseLevel `json:"level"`
	RatingAverage           float64     `json:"ratingAverage"`
	RatingCount             int         `json:"ratingCount"`
	UpdatedAt               time.Time   `json:"updatedAt"`
}

type SessionPlatform string

const (
	SessionPlatformMeet  SessionPlatform = "meet"
	SessionPlatformTeams SessionPlatform = "teams"
	SessionPlatformSkype SessionPlatform = "skype"
	SessionPlatformZoom  SessionPlatform = "zoom"
	SessionPlatformOther SessionPlatform = "other"
)

type SessionStatus string

const (
	SessionStatusUpcoming SessionStatus = "upcoming"
	SessionStatusLive     SessionStatus = "live"
	SessionStatusEnded    SessionStatus = "ended"
)

// MentoringSession represents a scheduled external mentoring session.
// Monitors create sessions with an external meeting link; after the session
// ends they can attach a recording link.
type MentoringSession struct {
	ID               string          `json:"id"`
	MonitorID        string          `json:"monitorId"`
	MonitorName      string          `json:"monitorName"`
	MonitorUsername  string          `json:"monitorUsername"`
	CourseID         string          `json:"courseId,omitempty"`
	CourseIDs        []string        `json:"courseIds,omitempty"`
	Title            string          `json:"title"`
	Description      string          `json:"description"`
	Platform         SessionPlatform `json:"platform"`
	SessionURL       string          `json:"sessionUrl"`
	RecordingURL     string          `json:"recordingUrl,omitempty"`
	ScheduledAt      time.Time       `json:"scheduledAt"`
	DurationMinutes  int             `json:"durationMinutes"`
	Status           SessionStatus   `json:"status"`
	MaxAttendees     int             `json:"maxAttendees"`
	CurrentAttendees int             `json:"currentAttendees"`
	CreatedAt        time.Time       `json:"createdAt"`
	UpdatedAt        time.Time       `json:"updatedAt"`
}

type CommunityPost struct {
	ID        string    `json:"id"`
	AuthorID  string    `json:"authorId"`
	Author    string    `json:"author"`
	Category  string    `json:"category"`
	Title     string    `json:"title"`
	Body      string    `json:"body"`
	Hidden    bool      `json:"hidden"`
	CreatedAt time.Time `json:"createdAt"`
}

type CommunityReply struct {
	ID                 string     `json:"id"`
	PostID             string     `json:"postId"`
	AuthorID           string     `json:"authorId"`
	Author             string     `json:"author"`
	AuthorAvatarPreset int        `json:"authorAvatarPreset"`
	Body               string     `json:"body"`
	VerifiedByMonitor  bool       `json:"verifiedByMonitor"`
	VerifiedBy         string     `json:"verifiedBy,omitempty"`
	VerifiedAt         *time.Time `json:"verifiedAt,omitempty"`
	CreatedAt          time.Time  `json:"createdAt"`
}

type CommunityReport struct {
	ID         string     `json:"id"`
	PostID     string     `json:"postId"`
	ReplyID    string     `json:"replyId,omitempty"`
	ReporterID string     `json:"reporterId"`
	Reporter   string     `json:"reporter"`
	Reason     string     `json:"reason"`
	Status     string     `json:"status"`
	ReviewedBy string     `json:"reviewedBy,omitempty"`
	ReviewedAt *time.Time `json:"reviewedAt,omitempty"`
	CreatedAt  time.Time  `json:"createdAt"`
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

type PaymentStatus string

const (
	PaymentPending   PaymentStatus = "pending"
	PaymentCompleted PaymentStatus = "completed"
	PaymentFailed    PaymentStatus = "failed"
	PaymentRefunded  PaymentStatus = "refunded"
)

type PaymentEvent struct {
	ID                string         `json:"id"`
	UserID            string         `json:"userId"`
	Plan              Plan           `json:"plan"`
	AmountCOP         int            `json:"amountCop"`
	Status            PaymentStatus  `json:"status"`
	IdempotencyKey    string         `json:"idempotencyKey,omitempty"`
	Provider          string         `json:"provider"`
	ProviderReference string         `json:"providerReference,omitempty"`
	Description       string         `json:"description,omitempty"`
	ProviderPayload   map[string]any `json:"-"`
	ConfirmedAt       *time.Time     `json:"confirmedAt,omitempty"`
	CreatedAt         time.Time      `json:"createdAt"`
}

type CreatePaymentRequest struct {
	Plan           string `json:"plan"`
	IdempotencyKey string `json:"idempotencyKey"`
}

type CreatePaymentResponse struct {
	PaymentID      string         `json:"paymentId"`
	Status         string         `json:"status"`
	AmountCOP      int            `json:"amountCop"`
	Plan           string         `json:"plan"`
	Description    string         `json:"description,omitempty"`
	ProviderConfig map[string]any `json:"providerConfig,omitempty"`
}

type PaymentWebhookRequest struct {
	Reference string `json:"reference"`
	Status    string `json:"status"`
	Signature string `json:"signature,omitempty"`
	Amount    int    `json:"amount,omitempty"`
}

type XPConfig struct {
	Exercise         int                `json:"exercise"`
	Exam             int                `json:"exam"`
	Project          int                `json:"project"`
	Lab              int                `json:"lab"`
	DomainMultiplier map[string]float64 `json:"domainMultiplier"`
}

type ProposalStatus string

const (
	ProposalStatusPending  ProposalStatus = "pending"
	ProposalStatusApproved ProposalStatus = "approved"
	ProposalStatusRejected ProposalStatus = "rejected"
)

type ProposalTarget string

const (
	ProposalTargetLearningPath ProposalTarget = "learning_path"
	ProposalTargetGuidedCourse ProposalTarget = "guided_course"
	ProposalTargetModule       ProposalTarget = "module"
	ProposalTargetLesson       ProposalTarget = "lesson"
	ProposalTargetContent      ProposalTarget = "content"
	ProposalTargetXPConfig     ProposalTarget = "xp_config"
	ProposalTargetCatalogCourse ProposalTarget = "catalog_course"
)

type ProposalOperation string

const (
	ProposalOperationCreate  ProposalOperation = "create"
	ProposalOperationUpdate  ProposalOperation = "update"
	ProposalOperationDelete  ProposalOperation = "delete"
	ProposalOperationRollout ProposalOperation = "rollout"
)

type ContentProposal struct {
	ID           string            `json:"id"`
	AuthorID     string            `json:"authorId"`
	AuthorName   string            `json:"authorName"`
	AuthorRole   Role              `json:"authorRole"`
	Target       ProposalTarget    `json:"target"`
	Operation    ProposalOperation `json:"operation"`
	EntityID     string            `json:"entityId"`
	Title        string            `json:"title"`
	Summary      string            `json:"summary"`
	Status       ProposalStatus    `json:"status"`
	ReviewNote   string            `json:"reviewNote,omitempty"`
	ReviewedBy   string            `json:"reviewedBy,omitempty"`
	ReviewedAt   *time.Time        `json:"reviewedAt,omitempty"`
	CreatedAt    time.Time         `json:"createdAt"`
	UpdatedAt    time.Time         `json:"updatedAt"`
	LearningPath *LearningPath     `json:"learningPath,omitempty"`
	GuidedCourse *GuidedCourse     `json:"guidedCourse,omitempty"`
	Module       *Module           `json:"module,omitempty"`
	Lesson       *Lesson           `json:"lesson,omitempty"`
	Content      *ContentItem      `json:"content,omitempty"`
	XPConfig     *XPConfig         `json:"xpConfig,omitempty"`
}

type AuthRateLimitConfig struct {
	WindowSeconds int `json:"windowSeconds"`
	MaxEvents     int `json:"maxEvents"`
}

type SubmissionResult struct {
	ContentID string `json:"contentId"`
	Passed    bool   `json:"passed"`
	Score     int    `json:"score"`
	XPAwarded int    `json:"xpAwarded"`
	Feedback  string `json:"feedback"`
}

type ContentCatalogVersion struct {
	Version   int             `json:"version"`
	ActorID   string          `json:"actorId"`
	CreatedAt time.Time       `json:"createdAt"`
	Payload   json.RawMessage `json:"payload,omitempty"`
}

type ContentCatalogState struct {
	LatestVersion    int `json:"latestVersion"`
	PublishedVersion int `json:"publishedVersion"`
}
