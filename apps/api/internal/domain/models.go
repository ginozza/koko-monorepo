package domain

import (
	"encoding/json"
	"strings"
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
	ContentExercise        ContentType = "exercise"
	ContentExam            ContentType = "exam"
	ContentProject         ContentType = "project"
	ContentLab             ContentType = "lab"
	ContentReading         ContentType = "reading"
	ContentMCQ             ContentType = "mcq"
	ContentVideo           ContentType = "video"
	ContentTrueFalse       ContentType = "true_false"
	ContentFillBlank       ContentType = "fill_blank"
	ContentShortAnswer     ContentType = "short_answer"
	ContentOutputPrediction ContentType = "output_prediction"
	ContentMatching        ContentType = "matching"
	ContentCode            ContentType = "code"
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
	CreatedAt             time.Time      `json:"createdAt"`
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
	Libraries               []string       `json:"libraries,omitempty"`
	MonitorIDs              []string       `json:"monitorIds"`
	TestCases               []TestCase     `json:"testCases"`
	XPReward                int            `json:"xpReward"`
	SkillRewards            map[string]int `json:"skillRewards,omitempty"`
	ExecutionTimeoutSeconds int            `json:"executionTimeoutSeconds,omitempty"`
	ConsumesExecutionQuota  bool           `json:"consumesExecutionQuota,omitempty"`
	ReadingContent          string         `json:"readingContent,omitempty"`
	Options                 []string       `json:"options,omitempty"`
	CorrectIndexes          []int          `json:"correctIndexes,omitempty"`
	CreatedAt               time.Time      `json:"createdAt"`
	UpdatedAt               time.Time      `json:"updatedAt"`
}

func (c *ContentItem) ExtraJSON() json.RawMessage {
	extra := map[string]interface{}{}
	if c.ReadingContent != "" {
		extra["readingContent"] = c.ReadingContent
	}
	if len(c.Options) > 0 {
		extra["options"] = c.Options
	}
	if len(c.CorrectIndexes) > 0 {
		extra["correctIndexes"] = c.CorrectIndexes
	}
	// Include type-specific metadata extracted from ReadingContent prefix
	if meta := parseTypeMeta(c.ReadingContent); meta != nil {
		if sc, ok := meta["starterCode"].(string); ok && sc != "" {
			extra["starterCode"] = sc
		}
		if eo, ok := meta["expectedOutput"].(string); ok && eo != "" {
			extra["expectedOutput"] = eo
		}
		if libs, ok := meta["libraries"].([]interface{}); ok && len(libs) > 0 {
			extra["libraries"] = libs
		}
	}
	if len(extra) == 0 {
		return nil
	}
	b, _ := json.Marshal(extra)
	return b
}

func parseTypeMeta(readingContent string) map[string]interface{} {
	sep := "\n---\n"
	idx := strings.Index(readingContent, sep)
	if idx < 0 {
		return nil
	}
	var meta map[string]interface{}
	if err := json.Unmarshal([]byte(readingContent[:idx]), &meta); err != nil {
		return nil
	}
	return meta
}

func (c *ContentItem) SetExtraFromJSON(raw []byte) {
	if len(raw) == 0 {
		return
	}
	var extra struct {
		ReadingContent string   `json:"readingContent"`
		Options        []string `json:"options"`
		CorrectIndexes []int    `json:"correctIndexes"`
	}
	if json.Unmarshal(raw, &extra) == nil {
		c.ReadingContent = extra.ReadingContent
		c.Options = extra.Options
		c.CorrectIndexes = extra.CorrectIndexes
	}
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
	EstimatedDurationHours  float64     `json:"estimatedDurationHours"`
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
	PricePerSeat     int             `json:"pricePerSeat"`
	CreatedAt        time.Time       `json:"createdAt"`
	UpdatedAt        time.Time       `json:"updatedAt"`
}

type PollStatus string

const (
	PollStatusOpen      PollStatus = "open"
	PollStatusResolved  PollStatus = "resolved"
	PollStatusCancelled PollStatus = "cancelled"
)

type SessionPoll struct {
	PollID     string     `json:"pollId"`
	SessionID  string     `json:"sessionId"`
	MonitorID  string     `json:"monitorId"`
	Status     PollStatus `json:"status"`
	CreatedAt  time.Time  `json:"createdAt"`
	ResolvedAt *time.Time `json:"resolvedAt,omitempty"`
}

type SessionPollOption struct {
	OptionID     string    `json:"optionId"`
	PollID       string    `json:"pollId"`
	ScheduledAt  time.Time `json:"scheduledAt"`
	CreatedAt    time.Time `json:"createdAt"`
	VoteCount    int       `json:"voteCount,omitempty"`
	WeightedSum  int       `json:"weightedSum,omitempty"`
}

type SessionPollVote struct {
	OptionID  string    `json:"optionId"`
	UserID    string    `json:"userId"`
	Weight    int       `json:"weight"`
	CreatedAt time.Time `json:"createdAt"`
}

type SessionPollWithOptions struct {
	SessionPoll
	Options    []SessionPollOption `json:"options"`
	TotalVotes int                 `json:"totalVotes"`
	UserVote   *string             `json:"userVote,omitempty"`
}

type BadgeClass struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	Description string    `json:"description"`
	ImageURL    string    `json:"imageUrl"`
	CriteriaURL string    `json:"criteriaUrl"`
	IssuerID    string    `json:"issuerId"`
	IssuerName  string    `json:"issuerName"`
	IssuerURL   string    `json:"issuerUrl"`
	IssuerEmail string    `json:"issuerEmail"`
	CourseID    string    `json:"courseId"`
	CreatedAt   time.Time `json:"createdAt"`
}

type BadgeAssertion struct {
	ID               string      `json:"id"`
	BadgeClassID     string      `json:"badgeClassId"`
	UserID           string      `json:"userId"`
	IssuedOn         time.Time   `json:"issuedOn"`
	EvidenceURL      string      `json:"evidenceUrl"`
	Revoked          bool        `json:"revoked"`
	RevocationReason string      `json:"revocationReason"`
	BadgeClass       *BadgeClass `json:"badgeClass,omitempty"`
	UserName         string      `json:"userName,omitempty"`
	UserEmail        string      `json:"userEmail,omitempty"`
	CreatedAt        time.Time   `json:"createdAt"`
}

type BadgeAssertionLD struct {
	Context      []string              `json:"@context"`
	Type         []string              `json:"type"`
	ID           string                `json:"id"`
	Recipient    map[string]string     `json:"recipient"`
	Badge        map[string]any        `json:"badge"`
	Verification map[string]string     `json:"verification"`
	IssuedOn     string                `json:"issuedOn"`
	Evidence     []map[string]string   `json:"evidence,omitempty"`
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

type MonthlyAggregation struct {
	Month string `json:"month"`
	Total int    `json:"total"`
	Count int    `json:"count"`
}

type MonthlyCount struct {
	Month string `json:"month"`
	Count int    `json:"count"`
}

type AdminTimeSeries struct {
	MonthlyRevenue       []MonthlyAggregation `json:"monthlyRevenue"`
	MonthlyRegistrations []MonthlyCount       `json:"monthlyRegistrations"`
	PlanDistribution     map[string]int       `json:"planDistribution"`
	PaymentSummary       map[string]int       `json:"paymentSummary"`
	TotalSessions        int                  `json:"totalSessions"`
	AvgSessionFillRate   float64              `json:"avgSessionFillRate"`
	DAU                  int                  `json:"dau"`
	MAU                  int                  `json:"mau"`
	ChurnRate            float64              `json:"churnRate"`
	CourseCompletionRate float64              `json:"courseCompletionRate"`
	MRRGrowthRate           float64                `json:"mrrGrowthRate"`
	ARPU                    int                    `json:"arpu"`
	TopCourses              []CourseEnrollmentStat `json:"topCourses"`
	ClientErrorsByRoute     []RouteErrorStat       `json:"clientErrorsByRoute"`
	MonthlyInfraCost        int                    `json:"monthlyInfraCost"`
	MonthlyServicesCost     int                    `json:"monthlyServicesCost"`
	MonthlyMarketingCost    int                    `json:"monthlyMarketingCost"`
	NetProfit               int                    `json:"netProfit"`
	ProfitMargin            float64                `json:"profitMargin"`
	ReinvestmentRecommendation string              `json:"reinvestmentRecommendation"`
}

type CourseEnrollmentStat struct {
	CourseID    string `json:"courseId"`
	Title       string `json:"title"`
	Enrollments int    `json:"enrollments"`
	Completions int    `json:"completions"`
}

type RouteErrorStat struct {
	Route string `json:"route"`
	Count int    `json:"count"`
}

type DailyActiveUser struct {
	Date  string `json:"date"`
	Count int    `json:"count"`
}

type MonthlyCostsConfig struct {
	InfraCost     int `json:"infraCost"`
	ServicesCost  int `json:"servicesCost"`
	MarketingCost int `json:"marketingCost"`
}
