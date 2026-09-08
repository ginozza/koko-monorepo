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
	ContentExam             ContentType = "exam"
	ContentProject          ContentType = "project"
	ContentLab              ContentType = "lab"
	ContentReading          ContentType = "reading"
	ContentMCQ              ContentType = "mcq"
	ContentVideo            ContentType = "video"
	ContentTrueFalse        ContentType = "true_false"
	ContentFillBlank        ContentType = "fill_blank"
	ContentShortAnswer      ContentType = "short_answer"
	ContentOutputPrediction ContentType = "output_prediction"
	ContentMatching         ContentType = "matching"
	ContentCode             ContentType = "code"
	ContentForum            ContentType = "forum"
	ContentProcess          ContentType = "process"
)

type RuntimeProfile string

const (
	RuntimeProfileMinimal   RuntimeProfile = "minimal"
	RuntimeProfilePosix     RuntimeProfile = "posix"
	RuntimeProfileLibraries RuntimeProfile = "libs"
	RuntimeProfilePosixLibs RuntimeProfile = "posix-libs"
)

type LegalDocumentType string

const (
	LegalDocumentTerms   LegalDocumentType = "terms"
	LegalDocumentPrivacy LegalDocumentType = "privacy"
)

type LegalDocument struct {
	DocumentType         LegalDocumentType `json:"type"`
	Version              string            `json:"version"`
	Title                string            `json:"title"`
	DocumentURL          string            `json:"url"`
	ContentHash          string            `json:"contentHash"`
	EffectiveAt          time.Time         `json:"effectiveAt"`
	RequiresReacceptance bool              `json:"requiresReacceptance"`
}

type LegalAcceptance struct {
	UserID       string            `json:"userId"`
	DocumentType LegalDocumentType `json:"type"`
	Version      string            `json:"version"`
	ContentHash  string            `json:"contentHash"`
	AcceptedAt   time.Time         `json:"acceptedAt"`
	Source       string            `json:"source"`
	IPHash       string            `json:"-"`
	UserAgent    string            `json:"-"`
}

type LegalAcceptanceInput struct {
	TermsVersion   string
	PrivacyVersion string
	BirthDate      string
	Source         string
	IPHash         string
	UserAgent      string
}

type User struct {
	ID                     string         `json:"id"`
	Name                   string         `json:"name"`
	Username               string         `json:"username"`
	University             string         `json:"university"`
	Bio                    string         `json:"bio"`
	Links                  []string       `json:"links"`
	Email                  string         `json:"email"`
	AvatarPreset           int            `json:"avatarPreset"`
	Password               string         `json:"-"`
	Role                   Role           `json:"role"`
	Plan                   Plan           `json:"plan"`
	IsActive               bool           `json:"isActive"`
	MonitorCourseIDs       []string       `json:"monitorCourseIds"`
	HoursTaught            float64        `json:"hoursTaught"`
	GlobalXP               int            `json:"globalXp"`
	DomainXP               map[string]int `json:"-"`
	Skills                 map[string]int `json:"skills"`
	Level                  int            `json:"level"`
	Streak                 int            `json:"streak"`
	Achievements           []string       `json:"achievements"`
	UnlockedItems          []string       `json:"unlockedItems"`
	EquippedFrame          string         `json:"equippedFrame"`
	EquippedBadge          string         `json:"equippedBadge"`
	EquippedBadges         []string       `json:"equippedBadges"`
	EquippedIcon           string         `json:"equippedIcon"`
	MentoringSessionsUsed  int            `json:"mentoringSessionsUsed"`
	CreatedAt              time.Time      `json:"createdAt"`
	PlanExpiresAt          *time.Time     `json:"planExpiresAt,omitempty"`
	TrialSandboxCompleted  bool           `json:"-"`
	DeleteRequestedAt      *time.Time     `json:"deleteRequestedAt,omitempty"`
	BirthDate              string         `json:"birthDate,omitempty"` // YYYY-MM-DD
	AcceptedTermsVersion   string         `json:"-"`
	AcceptedPrivacyVersion string         `json:"-"`
	ConsentTimestamp       *time.Time     `json:"-"`
	ExecutionCredits       int            `json:"executionCredits"`
	ExecutionCreditsAt     time.Time      `json:"executionCreditsAt"`
}

type PublicProfile struct {
	ID           string         `json:"id"`
	Name         string         `json:"name"`
	Username     string         `json:"username"`
	University   string         `json:"university"`
	Bio          string         `json:"bio"`
	Links        []string       `json:"links"`
	AvatarPreset int            `json:"avatarPreset"`
	Level        int            `json:"level"`
	Streak       int            `json:"streak"`
	GlobalXP     int            `json:"globalXp"`
	Skills       map[string]int `json:"skills"`
	Achievements []string       `json:"achievements"`
	Badge        string         `json:"badge"`
	Badges       []string       `json:"badges"`
	Frame        string         `json:"frame"`
	Icon         string         `json:"icon"`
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
	ID             string    `json:"id"`
	LearningPathID string    `json:"learningPathId"`
	GuidedCourseID string    `json:"guidedCourseId,omitempty"`
	Title          string    `json:"title"`
	Order          int       `json:"order"`
	LessonIDs      []string  `json:"lessonIds"`
	CreatedAt      time.Time `json:"createdAt"`
	UpdatedAt      time.Time `json:"updatedAt"`
}

type Lesson struct {
	ID         string    `json:"id"`
	ModuleID   string    `json:"moduleId"`
	Title      string    `json:"title"`
	Summary    string    `json:"summary"`
	Theory     string    `json:"theory"`
	VideoURL   string    `json:"videoUrl,omitempty"`
	MonitorIDs []string  `json:"monitorIds"`
	ContentIDs []string  `json:"contentIds"`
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
	EstimatedTimeMinutes    int            `json:"estimatedMinutes,omitempty"`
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
	ValidationScript        string         `json:"validationScript,omitempty"`
	Options                 []string       `json:"options,omitempty"`
	CorrectIndexes          []int          `json:"correctIndexes,omitempty"`
	OptionExplanations      []string       `json:"optionExplanations,omitempty"`
	CreatedAt               time.Time      `json:"createdAt"`
	UpdatedAt               time.Time      `json:"updatedAt"`
}

func (c *ContentItem) ExtraJSON() json.RawMessage {
	// Parse type-specific metadata from ReadingContent prefix FIRST
	// so that fields like estimatedMinutes get populated before we build the extra map.
	if meta := parseTypeMeta(c.ReadingContent); meta != nil {
		if est, ok := meta["estimatedMinutes"].(float64); ok {
			c.EstimatedTimeMinutes = int(est)
		}
	}

	extra := map[string]interface{}{}
	if c.ReadingContent != "" {
		extra["readingContent"] = c.ReadingContent
	}
	if c.ValidationScript != "" {
		extra["validationScript"] = c.ValidationScript
	}
	if c.EstimatedTimeMinutes > 0 {
		extra["estimatedMinutes"] = c.EstimatedTimeMinutes
	}
	if len(c.Options) > 0 {
		extra["options"] = c.Options
	}
	if len(c.CorrectIndexes) > 0 {
		extra["correctIndexes"] = c.CorrectIndexes
	}
	if len(c.OptionExplanations) > 0 {
		extra["optionExplanations"] = c.OptionExplanations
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
		ReadingContent     string   `json:"readingContent"`
		ValidationScript   string   `json:"validationScript"`
		Options            []string `json:"options"`
		CorrectIndexes     []int    `json:"correctIndexes"`
		OptionExplanations []string `json:"optionExplanations"`
		EstimatedMinutes   int      `json:"estimatedMinutes"`
	}
	if json.Unmarshal(raw, &extra) == nil {
		c.ReadingContent = extra.ReadingContent
		c.ValidationScript = extra.ValidationScript
		c.Options = extra.Options
		c.CorrectIndexes = extra.CorrectIndexes
		c.OptionExplanations = extra.OptionExplanations
		c.EstimatedTimeMinutes = extra.EstimatedMinutes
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
	UserID    string           `json:"userId"`
	CourseID  string           `json:"courseId"`
	Status    EnrollmentStatus `json:"status"`
	CreatedAt time.Time        `json:"createdAt"`
	UpdatedAt time.Time        `json:"updatedAt"`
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
	CourseID               string      `json:"courseId"`
	WhatYouWillLearn       []string    `json:"whatYouWillLearn"`
	Skills                 []string    `json:"skills"`
	EstimatedDurationHours float64     `json:"estimatedDurationHours"`
	Level                  CourseLevel `json:"level"`
	RatingAverage          float64     `json:"ratingAverage"`
	RatingCount            int         `json:"ratingCount"`
	UpdatedAt              time.Time   `json:"updatedAt"`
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
	OptionID    string    `json:"optionId"`
	PollID      string    `json:"pollId"`
	ScheduledAt time.Time `json:"scheduledAt"`
	CreatedAt   time.Time `json:"createdAt"`
	VoteCount   int       `json:"voteCount,omitempty"`
	WeightedSum int       `json:"weightedSum,omitempty"`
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
	CourseID         string      `json:"courseId,omitempty"`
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
	Context      []string            `json:"@context"`
	Type         []string            `json:"type"`
	ID           string              `json:"id"`
	Recipient    map[string]string   `json:"recipient"`
	Badge        map[string]any      `json:"badge"`
	Verification map[string]string   `json:"verification"`
	IssuedOn     string              `json:"issuedOn"`
	Evidence     []map[string]string `json:"evidence,omitempty"`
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
	ProposalTargetLearningPath  ProposalTarget = "learning_path"
	ProposalTargetGuidedCourse  ProposalTarget = "guided_course"
	ProposalTargetModule        ProposalTarget = "module"
	ProposalTargetLesson        ProposalTarget = "lesson"
	ProposalTargetContent       ProposalTarget = "content"
	ProposalTargetXPConfig      ProposalTarget = "xp_config"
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
	MonthlyRevenue             []MonthlyAggregation   `json:"monthlyRevenue"`
	MonthlyRegistrations       []MonthlyCount         `json:"monthlyRegistrations"`
	PlanDistribution           map[string]int         `json:"planDistribution"`
	PaymentSummary             map[string]int         `json:"paymentSummary"`
	TotalSessions              int                    `json:"totalSessions"`
	AvgSessionFillRate         float64                `json:"avgSessionFillRate"`
	DAU                        int                    `json:"dau"`
	MAU                        int                    `json:"mau"`
	ChurnRate                  float64                `json:"churnRate"`
	CourseCompletionRate       float64                `json:"courseCompletionRate"`
	MRRGrowthRate              float64                `json:"mrrGrowthRate"`
	ARPU                       int                    `json:"arpu"`
	TopCourses                 []CourseEnrollmentStat `json:"topCourses"`
	ClientErrorsByRoute        []RouteErrorStat       `json:"clientErrorsByRoute"`
	MonthlyInfraCost           int                    `json:"monthlyInfraCost"`
	MonthlyServicesCost        int                    `json:"monthlyServicesCost"`
	MonthlyMarketingCost       int                    `json:"monthlyMarketingCost"`
	NetProfit                  int                    `json:"netProfit"`
	ProfitMargin               float64                `json:"profitMargin"`
	ReinvestmentRecommendation string                 `json:"reinvestmentRecommendation"`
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

// LearningProfileRaw contains raw counts and aggregates from the DB,
// used by the usecase layer to compute the normalized 0-100 axes.
type LearningProfileRaw struct {
	// Code axis: submissions of type code/lab/exercise/project
	CodeSubmissionsTotal  int
	CodeSubmissionsPassed int // score == 100
	CodeScoreSum          int // sum of all code scores (for avg)

	// Theory axis: submissions of type mcq/exam/true_false/fill_blank/short_answer/output_prediction/matching
	TheorySubmissionsTotal  int
	TheorySubmissionsPassed int
	TheoryScoreSum          int // sum of all theory scores (for avg)

	// Persistence axis: unique content items attempted, and how many needed >1 attempt
	UniqueContentsAttempted int
	ContentsPassedFirst     int // passed on first attempt
	ContentsNeedingRetry    int // required more than one attempt

	// Consistency axis: distinct active days in last 30 days
	ActiveDaysLast30 int

	// Velocity axis: completed lessons and first activity timestamp
	CompletedActivities int
	FirstActivityAt     int64 // unix seconds, 0 if no activity
	TotalDaysActive     int   // days between first activity and now (clamped)

	// Depth axis: total activities with score>=100 vs total activities seen
	ActivitiesCompleted int
	ActivitiesSeen      int
}

// LearningProfile is the normalized 0-100 representation sent to clients.
type LearningProfile struct {
	Consistency float64 `json:"consistency"` // % active days last 30
	Code        float64 `json:"code"`        // pass rate on code/lab/exercise/project
	Theory      float64 `json:"theory"`      // pass rate on mcq/exam and theory types
	Velocity    float64 `json:"velocity"`    // completions per active day, normalized
	Persistence float64 `json:"persistence"` // % passed on first try
	Depth       float64 `json:"depth"`       // % of seen activities fully completed

	// Granular detail for tooltips (raw counts, not normalized)
	CodeAttempts   int     `json:"codeAttempts"`
	CodePassed     int     `json:"codePassed"`
	AvgCodeScore   float64 `json:"avgCodeScore"` // 0-100
	TheoryAttempts int     `json:"theoryAttempts"`
	TheoryPassed   int     `json:"theoryPassed"`
	AvgTheoryScore float64 `json:"avgTheoryScore"` // 0-100
	RetryRate      float64 `json:"retryRate"`      // % of contents that needed >1 attempt
	ActiveDays     int     `json:"activeDays"`     // raw active days in last 30
	TotalSeen      int     `json:"totalSeen"`      // total activity slots seen
	TotalCompleted int     `json:"totalCompleted"` // activity slots with score >= 100
}

// ---------------------------------------------------------------------------
// Milestone system
// ---------------------------------------------------------------------------

// MilestoneID is the stable identifier stored in User.Achievements.
// Never rename an existing ID — it would orphan earned achievements.
type MilestoneID string

const (
	MilestoneFirstSubmission   MilestoneID = "milestone_first_submission"
	MilestoneFirstPerfect      MilestoneID = "milestone_first_perfect"
	MilestoneCourseCompleted   MilestoneID = "milestone_first_course"
	MilestoneStreak7           MilestoneID = "milestone_streak_7"
	MilestoneStreak30          MilestoneID = "milestone_streak_30"
	MilestoneLevel5            MilestoneID = "milestone_level_5"
	MilestoneLevel10           MilestoneID = "milestone_level_10"
	MilestoneLevel25           MilestoneID = "milestone_level_25"
	Milestone10Submissions     MilestoneID = "milestone_10_submissions"
	Milestone50Submissions     MilestoneID = "milestone_50_submissions"
	MilestoneFirstTheory       MilestoneID = "milestone_first_theory"
	Milestone3CoursesCompleted MilestoneID = "milestone_3_courses"
)

// Milestone describes a single achievement with its display metadata and XP reward.
type Milestone struct {
	ID          MilestoneID `json:"id"`
	Label       string      `json:"label"`       // Short name shown in UI
	Description string      `json:"description"` // What the user did to earn it
	Icon        string      `json:"icon"`        // Lucide icon name (frontend resolves)
	XPReward    int         `json:"xpReward"`
}

// MilestoneCatalog is the authoritative list of all possible milestones.
// Order does not matter — evaluation is done by ID lookup.
var MilestoneCatalog = []Milestone{
	{
		ID:          MilestoneFirstSubmission,
		Label:       "Primer envío",
		Description: "Enviaste tu primera solución de código.",
		Icon:        "Code",
		XPReward:    25,
	},
	{
		ID:          MilestoneFirstPerfect,
		Label:       "Solución perfecta",
		Description: "Obtuviste 100% en un ejercicio de código.",
		Icon:        "Star",
		XPReward:    50,
	},
	{
		ID:          MilestoneFirstTheory,
		Label:       "Primer examen",
		Description: "Completaste tu primera actividad teórica (MCQ, examen u otro).",
		Icon:        "BookOpen",
		XPReward:    25,
	},
	{
		ID:          MilestoneCourseCompleted,
		Label:       "Curso completado",
		Description: "Terminaste tu primer curso guiado.",
		Icon:        "GraduationCap",
		XPReward:    100,
	},
	{
		ID:          Milestone3CoursesCompleted,
		Label:       "Trilogía",
		Description: "Completaste 3 cursos guiados.",
		Icon:        "Trophy",
		XPReward:    200,
	},
	{
		ID:          MilestoneStreak7,
		Label:       "Racha de 7 días",
		Description: "Mantuviste actividad durante 7 días consecutivos.",
		Icon:        "Flame",
		XPReward:    75,
	},
	{
		ID:          MilestoneStreak30,
		Label:       "Racha de 30 días",
		Description: "Mantuviste actividad durante 30 días consecutivos.",
		Icon:        "Zap",
		XPReward:    300,
	},
	{
		ID:          MilestoneLevel5,
		Label:       "Nivel 5",
		Description: "Alcanzaste el nivel 5.",
		Icon:        "TrendingUp",
		XPReward:    50,
	},
	{
		ID:          MilestoneLevel10,
		Label:       "Nivel 10",
		Description: "Alcanzaste el nivel 10.",
		Icon:        "TrendingUp",
		XPReward:    100,
	},
	{
		ID:          MilestoneLevel25,
		Label:       "Nivel 25",
		Description: "Alcanzaste el nivel 25.",
		Icon:        "TrendingUp",
		XPReward:    250,
	},
	{
		ID:          Milestone10Submissions,
		Label:       "10 envíos",
		Description: "Realizaste 10 envíos de ejercicios.",
		Icon:        "Send",
		XPReward:    50,
	},
	{
		ID:          Milestone50Submissions,
		Label:       "50 envíos",
		Description: "Realizaste 50 envíos de ejercicios.",
		Icon:        "Send",
		XPReward:    150,
	},
}

// MilestoneByID returns a Milestone by its ID. Second return is false if not found.
func MilestoneByID(id MilestoneID) (Milestone, bool) {
	for _, m := range MilestoneCatalog {
		if m.ID == id {
			return m, true
		}
	}
	return Milestone{}, false
}

// CheckoutResponse holds the data needed by the Wompi Widget to render the payment form.
type CheckoutResponse struct {
	Reference string `json:"reference"`
	AmountCOP int    `json:"amountCop"`
	Signature string `json:"signature"`
	PublicKey string `json:"publicKey"`
	AmountInCents int `json:"amountInCents"`
	Currency string `json:"currency"`
	Months int `json:"months"`
	Mode string `json:"mode"`
}

// Transaction represents a payment transaction initialized with Wompi.
type Transaction struct {
	ID                 string    `json:"id"`
	UserID             string    `json:"userId"`
	Reference          string    `json:"reference"`
	WompiTransactionID *string   `json:"wompiTransactionId,omitempty"`
	AmountCOP          int       `json:"amountCop"`
	AmountInCents      int       `json:"amountInCents"`
	Currency           string    `json:"currency"`
	PeriodMonths       int       `json:"periodMonths"`
	CheckoutKey        string    `json:"-"`
	FulfillmentStatus  string    `json:"fulfillmentStatus"`
	AppliedAt          *time.Time `json:"appliedAt,omitempty"`
	Plan               Plan      `json:"plan"`
	Status             string    `json:"status"` // pending, approved, declined, error
	SessionID          *string   `json:"sessionId,omitempty"`
	PaymentType        string    `json:"paymentType"` // e.g. "subscription", "mentoring"
	BillingMode        string    `json:"billingMode"` // "monthly", "semester", "duo"
	CreatedAt          time.Time `json:"createdAt"`
	UpdatedAt          time.Time `json:"updatedAt"`
}

// UserSubscription represents the recurring subscription configuration for a user.
type UserSubscription struct {
	UserID                string     `json:"userId"`
	Plan                  Plan       `json:"plan"`
	PlanExpiresAt         *time.Time `json:"planExpiresAt,omitempty"`
	TrialSandboxCompleted bool       `json:"trialSandboxCompleted"`
	WompiSubscriptionID   *string    `json:"wompiSubscriptionId,omitempty"`
	PaymentSourceID       *string    `json:"paymentSourceId,omitempty"`
	SubscriptionStatus    string     `json:"subscriptionStatus"` // active, past_due, canceled
	UpdatedAt             time.Time  `json:"updatedAt"`

	// Duo fields
	BillingMode  string  `json:"billingMode"` // monthly, semester, duo
	ParentUserID *string `json:"parentUserId,omitempty"`
	SeatsTotal   int     `json:"seatsTotal"`
	SeatsUsed    int     `json:"seatsUsed"`
}

type SubscriptionInvite struct {
	ID          string    `json:"id"`
	PayerUserID string    `json:"payerUserId"`
	InviteCode  string    `json:"inviteCode"`
	Status      string    `json:"status"` // pending, redeemed
	RedeemedBy  *string   `json:"redeemedBy,omitempty"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
}
type LabChallenge struct {
	ID               string         `json:"id"`
	Title            string         `json:"title"`
	Topic            string         `json:"topic"`
	Difficulty       string         `json:"difficulty"`
	Prompt           string         `json:"prompt"`
	StarterCode      string         `json:"starter_code"`
	SolutionCode     string         `json:"solution_code"`
	ValidationScript string         `json:"validation_script"`
	EvaluationType   string         `json:"evaluation_type,omitempty"`
	TestCases        []TestCase     `json:"test_cases,omitempty"`
	InputFiles       []LabInputFile `json:"input_files,omitempty"`
}

// LabInputFile is an instructional input fixture. It is deliberately separate
// from validation scripts so students can inspect the data they work with
// without receiving private tests or solution material.
type LabInputFile struct {
	Name        string `json:"name"`
	Content     string `json:"content"`
	Description string `json:"description,omitempty"`
}

type UserLabUnlock struct {
	UserID       string `json:"user_id"`
	ChallengeID  string `json:"challenge_id"`
	UnlockedAt   time.Time
	PlanAtUnlock string `json:"unlocked_at"`
}
