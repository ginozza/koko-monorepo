package usecase

import (
	"bytes"
	"context"
	"crypto/hmac"
	crand "crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"hash/fnv"
	"io"
	"log"
	"math"
	"math/big"
	"net/http"
	netmail "net/mail"
	"net/url"
	"os"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"

	"koko/api/internal/domain"
	"koko/api/internal/mail"
	"koko/api/internal/nvidia"
	"koko/api/internal/repository"
)

const avatarPresetCount = 10

const (
	courseReadOnlyXP           = 10
	courseMultipleChoiceXP     = 20
	courseVideoXP              = 15
	courseCodeExerciseXP       = 30
	courseLabExerciseXP        = 40
	courseExamExerciseXP       = 50
	courseCompletionBonusXP    = 100
	liveAttendance25MinXP      = 40
	verifiedMonitorCommentXP   = 10
	communitySpeakThreadXP     = 2
	communitySpeakThreadMaxXP  = 40
	liveAttendanceMinDuration  = 25 * time.Minute
	executionQuotaMaxCredits   = 9
	executionQuotaRefillAmount = 2
	executionQuotaRefillEvery  = 12 * time.Hour
	executionRateWindow        = 60 * time.Second
	executionRateMaxEvents     = 24
)

var (
	reUpper  = regexp.MustCompile(`[A-Z]`)
	reLower  = regexp.MustCompile(`[a-z]`)
	reDigit  = regexp.MustCompile(`[0-9]`)
	reSymbol = regexp.MustCompile(`[!@#$%^&*(),.?":{}|<>~` + "`" + `;\-_+=[\]\\'\/]`)
)

var (
	ErrExecutionQuotaExhausted = errors.New("execution quota exhausted")
	ErrExecutionRateLimited    = errors.New("execution rate limited")
	ErrTrialCompleted          = errors.New("free trial completed")
	ErrIdempotencyConflict     = errors.New("idempotency conflict")
	ErrProposalAlreadyReviewed = errors.New("proposal already reviewed")
	ErrChallengeNotUnlocked    = errors.New("debes desbloquear este parcial antes de pedir pistas")
	ErrChallengeNotFound       = errors.New("parcial no encontrado")
)

const (
	defaultIconItemID        = "icon-default-terminal"
	legacyMonitorFrameItemID = "frame-monitor-dragon-scales"
	monitorBadgeItemID       = "badge-mentor-sigil"
	defaultBaseAvatarPreset  = 2
)

var shopIconAvatarPresetMap = map[int]bool{
	0: true,
	6: true,
	7: true,
	8: true,
}

var baseAvatarPresetPool = []int{1, 2, 3, 4, 5, 9}

type PlatformService struct {
	repo             repository.Repository
	jwtSecret        []byte
	executorURL      string
	executorToken    string
	googleClientID   string
	httpClient       *http.Client
	mailer           mail.Mailer
	paymentConfig    PaymentConfig
	founderName      string
	founderEmail     string
	storage          *StorageService
	graphics         *GraphicsService
	nvidiaClient     *nvidia.Client
	proposalReviewMu sync.Mutex
}

func (s *PlatformService) SetNvidiaClient(client *nvidia.Client) {
	s.nvidiaClient = client
}

func (s *PlatformService) Storage() *StorageService {
	return s.storage
}

func (s *PlatformService) Graphics() *GraphicsService {
	return s.graphics
}

type Claims struct {
	UserID string      `json:"userId"`
	Role   domain.Role `json:"role"`
	Plan   domain.Plan `json:"plan"`
	jwt.RegisteredClaims
}

type ExecuteRequest struct {
	Language       string   `json:"language"`
	RuntimeProfile string   `json:"runtimeProfile,omitempty"`
	Libraries      []string `json:"libraries,omitempty"`
	Code           string   `json:"code"`
	Stdin          string   `json:"stdin"`
	TimeoutSeconds int      `json:"timeoutSeconds"`
	// Preview-mode fields: when content isn't in the DB the frontend can
	// supply the expected output and test cases directly.
	ExpectedOutput   string            `json:"expectedOutput,omitempty"`
	TestCases        []domain.TestCase `json:"testCases,omitempty"`
	ValidationScript string            `json:"validationScript,omitempty"`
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
	RuntimeMS int64                   `json:"runtimeMs"`
	TimeoutS  int                     `json:"timeoutSeconds"`
	Quota     struct {
		Applies            bool `json:"applies"`
		CreditsRemaining   *int `json:"creditsRemaining,omitempty"`
		RateLimitRemaining int  `json:"rateLimitRemaining"`
		RetryAfterSeconds  *int `json:"retryAfterSeconds,omitempty"`
	} `json:"quota"`
}

type ContentCatalogSnapshot struct {
	CourseCount   int `json:"courseCount"`
	ClassCount    int `json:"classCount"`
	ActivityCount int `json:"activityCount"`
}

type ContentCatalogComparison struct {
	BaseVersion       int                    `json:"baseVersion"`
	TargetVersion     int                    `json:"targetVersion"`
	Base              ContentCatalogSnapshot `json:"base"`
	Target            ContentCatalogSnapshot `json:"target"`
	AddedCourseIDs    []string               `json:"addedCourseIds"`
	RemovedCourseIDs  []string               `json:"removedCourseIds"`
	ModifiedCourseIDs []string               `json:"modifiedCourseIds"`
}

type CourseProgressUpsertRequest struct {
	ClassIndex     int            `json:"classIndex"`
	PageIndex      int            `json:"pageIndex"`
	ViewMode       string         `json:"viewMode"`
	ActivityScores map[string]int `json:"activityScores"`
	Completed      bool           `json:"completed"`
}

type ProfileUpdateRequest struct {
	Name         string   `json:"name"`
	Username     string   `json:"username"`
	Email        string   `json:"email"`
	University   string   `json:"university"`
	Bio          string   `json:"bio"`
	Links        []string `json:"links"`
	AvatarPreset int      `json:"avatarPreset"`
}

type ClientErrorTelemetryRequest struct {
	Message        string `json:"message"`
	Stack          string `json:"stack"`
	ComponentStack string `json:"componentStack"`
	Route          string `json:"route"`
	Source         string `json:"source"`
	UserAgent      string `json:"userAgent"`
	Href           string `json:"href"`
	Timestamp      string `json:"timestamp"`
}

type AccessAttemptAuditRequest struct {
	Target  string `json:"target"`
	Outcome string `json:"outcome"`
	Source  string `json:"source"`
	Reason  string `json:"reason"`
}

type ProposalSubmissionRequest struct {
	Operation    string               `json:"operation"`
	EntityID     string               `json:"entityId"`
	Target       string               `json:"target"`
	Title        string               `json:"title"`
	Summary      string               `json:"summary"`
	LearningPath *domain.LearningPath `json:"learningPath"`
	GuidedCourse *domain.GuidedCourse `json:"guidedCourse"`
	Module       *domain.Module       `json:"module"`
	Lesson       *domain.Lesson       `json:"lesson"`
	Content      *domain.ContentItem  `json:"content"`
	XPConfig     *domain.XPConfig     `json:"xpConfig"`
}

type AdminCreateUserRequest struct {
	Name          string     `json:"name"`
	Username      string     `json:"username"`
	Email         string     `json:"email"`
	Password      string     `json:"password"`
	Plan          string     `json:"plan"`
	Role          string     `json:"role"`
	PlanExpiresAt *time.Time `json:"planExpiresAt,omitempty"`
}

type AdminUpdateUserPlanRequest struct {
	Plan          string     `json:"plan"`
	PlanExpiresAt *time.Time `json:"planExpiresAt,omitempty"`
}

type AdminCreateMonitorRequest struct {
	Name         string   `json:"name"`
	Username     string   `json:"username"`
	Email        string   `json:"email"`
	Password     string   `json:"password"`
	University   string   `json:"university"`
	Bio          string   `json:"bio"`
	Links        []string `json:"links"`
	AvatarPreset int      `json:"avatarPreset"`
	CourseIDs    []string `json:"courseIds"`
	HoursTaught  float64  `json:"hoursTaught"`
}

type AdminUpdateMonitorRequest struct {
	Name         *string   `json:"name"`
	Username     *string   `json:"username"`
	Email        *string   `json:"email"`
	Password     *string   `json:"password"`
	University   *string   `json:"university"`
	Bio          *string   `json:"bio"`
	Links        *[]string `json:"links"`
	AvatarPreset *int      `json:"avatarPreset"`
	CourseIDs    *[]string `json:"courseIds"`
	HoursTaught  *float64  `json:"hoursTaught"`
}

type MonitorPerformance struct {
	MonitorID                 string   `json:"monitorId"`
	Name                      string   `json:"name"`
	Username                  string   `json:"username"`
	Plan                      string   `json:"plan"`
	HoursTaught               float64  `json:"hoursTaught"`
	CourseIDs                 []string `json:"courseIds"`
	CourseCount               int      `json:"courseCount"`
	StudentsInDesignedCourses int      `json:"studentsInDesignedCourses"`
}

type RefundEligibility struct {
	Eligible        bool   `json:"eligible"`
	Tier            string `json:"tier"`
	Reason          string `json:"reason"`
	DeductionCOP    int    `json:"deductionCop"`
	CreditAmountCOP int    `json:"creditAmountCop"`
}

type PaymentActivitySummary struct {
	Logins           int `json:"logins"`
	CodeExecutions   int `json:"codeExecutions"`
	CoursesStarted   int `json:"coursesStarted"`
	CoursesCompleted int `json:"coursesCompleted"`
}

type PaymentConfig struct {
	Provider       string
	ProviderKey    string
	ProviderSecret string
	WebhookSecret  string
}

type googleTokenInfo struct {
	Aud           string `json:"aud"`
	Sub           string `json:"sub"`
	Email         string `json:"email"`
	EmailVerified string `json:"email_verified"`
	Name          string `json:"name"`
	Exp           string `json:"exp"`
}

func NewPlatformService(repo repository.Repository, jwtSecret, executorURL, executorToken, googleClientID, founderName string, mailer mail.Mailer, pc PaymentConfig) *PlatformService {
	svc := &PlatformService{
		repo:           repo,
		jwtSecret:      []byte(jwtSecret),
		executorURL:    strings.TrimRight(executorURL, "/"),
		executorToken:  executorToken,
		googleClientID: strings.TrimSpace(googleClientID),
		httpClient:     &http.Client{Timeout: 20 * time.Second},
		mailer:         mailer,
		paymentConfig:  pc,
		founderName:    founderName,
		storage:        NewStorageService(),
		graphics:       NewGraphicsService(),
		nvidiaClient:   nvidia.NewClient(os.Getenv("NVIDIA_API_KEY"), os.Getenv("NVIDIA_MODEL"), os.Getenv("NVIDIA_BASE_URL")),
	}
	return svc
}

func (s *PlatformService) SeedDemoUsers() {
	if os.Getenv("ENABLE_DEMO_SEED") != "true" {
		return
	}

	type seedUser struct {
		email    string
		password string
		name     string
		username string
		role     domain.Role
		plan     domain.Plan
	}

	seeds := []seedUser{
		{os.Getenv("SEED_ADMIN_EMAIL"), os.Getenv("SEED_ADMIN_PASSWORD"), "Admin", "admin", domain.RoleAdmin, domain.PlanPlus},
		{os.Getenv("SEED_INSTRUCTOR_EMAIL"), os.Getenv("SEED_INSTRUCTOR_PASSWORD"), "Instructor", "instructor", domain.RoleInstructor, domain.PlanPro},
		{os.Getenv("SEED_BASE_EMAIL"), os.Getenv("SEED_BASE_PASSWORD"), "Estudiante Base", "estudiante_base", domain.RoleUser, domain.PlanBase},
		{os.Getenv("SEED_GUIDED_EMAIL"), os.Getenv("SEED_GUIDED_PASSWORD"), "Estudiante Pro", "estudiante_pro", domain.RoleUser, domain.PlanPro},
		{os.Getenv("SEED_JUAN_EMAIL"), os.Getenv("SEED_JUAN_PASSWORD"), "Juan", "juan", domain.RoleUser, domain.PlanPro},
	}

	for _, seed := range seeds {
		if seed.email == "" || seed.password == "" {
			continue
		}
		if _, ok := s.repo.GetUserByEmail(seed.email); ok {
			continue
		}
		hashed, err := HashPassword(seed.password)
		if err != nil {
			log.Printf("seed: failed to hash password for %s: %v", seed.email, err)
			continue
		}
		user := domain.User{
			ID:           uuid.New().String(),
			Name:         seed.name,
			Username:     seed.username,
			Email:        seed.email,
			Password:     hashed,
			Role:         seed.role,
			Plan:         seed.plan,
			IsActive:     true,
			GlobalXP:     0,
			Level:        1,
			AvatarPreset: 0,
			CreatedAt:    time.Now(),
		}
		s.repo.SaveUser(user)
		log.Printf("seed: created %s user %s (%s)", seed.role, seed.email, seed.plan)
	}
}

func HashPassword(password string) (string, error) {
	hashed, err := bcrypt.GenerateFromPassword([]byte(password), 12)
	return string(hashed), err
}

func (s *PlatformService) Login(email, password string) (string, domain.User, error) {
	user, ok := s.repo.Authenticate(email, password)
	if !ok {
		return "", domain.User{}, errors.New("invalid credentials")
	}
	if !user.IsActive {
		return "", domain.User{}, errors.New("account disabled")
	}

	if user.DeleteRequestedAt != nil {
		user.DeleteRequestedAt = nil
		s.repo.SaveUser(user)
	}

	user = s.ensureUsername(user)

	signed, err := s.issueToken(user)
	if err != nil {
		return "", domain.User{}, err
	}

	return signed, sanitizeUser(user), nil
}

func (s *PlatformService) Register(username, email, password, birthDate string) (string, domain.User, bool, error) {
	input, err := s.currentLegalAcceptanceInput()
	if err != nil {
		return "", domain.User{}, false, err
	}
	input.Source = "legacy_internal"
	return s.RegisterWithLegalAcceptance(username, email, password, birthDate, input)
}

func (s *PlatformService) currentLegalAcceptanceInput() (domain.LegalAcceptanceInput, error) {
	input := domain.LegalAcceptanceInput{}
	for _, document := range s.repo.ListPublishedLegalDocuments() {
		switch document.DocumentType {
		case domain.LegalDocumentTerms:
			input.TermsVersion = document.Version
		case domain.LegalDocumentPrivacy:
			input.PrivacyVersion = document.Version
		}
	}
	if _, err := s.ValidateLegalAcceptance(input); err != nil {
		return domain.LegalAcceptanceInput{}, err
	}
	return input, nil
}

func (s *PlatformService) RegisterWithLegalAcceptance(username, email, password, birthDate string, legalInput domain.LegalAcceptanceInput) (string, domain.User, bool, error) {
	if _, exists := s.repo.GetUserByEmail(email); exists {
		return "", domain.User{}, false, errors.New("email already registered")
	}
	if _, err := s.ValidateLegalAcceptance(legalInput); err != nil {
		return "", domain.User{}, false, err
	}

	requestedUsername := normalizeUsername(strings.TrimSpace(username))
	if requestedUsername != "" && !isUsernameFormatValid(requestedUsername) {
		return "", domain.User{}, false, errors.New("invalid username")
	}

	resolvedUsername, err := s.resolveAvailableUsername(requestedUsername, email)
	if err != nil {
		return "", domain.User{}, false, err
	}

	hashed, err := bcrypt.GenerateFromPassword([]byte(password), 12)
	if err != nil {
		return "", domain.User{}, false, err
	}

	user := domain.User{
		ID:             "u-" + uuid.New().String(),
		Name:           resolvedUsername,
		Username:       resolvedUsername,
		University:     "",
		Bio:            "",
		Links:          []string{},
		Email:          email,
		AvatarPreset:   randomAvatarPreset(),
		Password:       string(hashed),
		Role:           domain.RoleUser,
		Plan:           domain.PlanFreeTrial, // Nuevos usuarios empiezan con prueba gratuita
		IsActive:       true,
		GlobalXP:       0,
		DomainXP:       map[string]int{},
		Level:          1,
		Streak:         0,
		Achievements:   []string{},
		UnlockedItems:  []string{},
		EquippedFrame:  "",
		EquippedIcon:   "",
		EquippedBadges: []string{},
		BirthDate:      birthDate,
	}

	s.repo.SaveUser(user)
	if err := s.recordLegalAcceptances(&user, legalInput); err != nil {
		return "", domain.User{}, false, err
	}
	s.audit(user.ID, "signup_password", "user", user.ID)

	signed, err := s.issueToken(user)
	if err != nil {
		return "", domain.User{}, false, err
	}

	go s.mailer.Send(email, "Bienvenido a Koko", mail.WelcomeTemplate(resolvedUsername))

	return signed, sanitizeUser(user), true, nil
}

func (s *PlatformService) LoginWithGoogle(idToken string) (string, domain.User, bool, error) {
	return s.LoginWithGoogleWithLegalAcceptance(idToken, domain.LegalAcceptanceInput{})
}

func (s *PlatformService) LoginWithGoogleWithLegalAcceptance(idToken string, legalInput domain.LegalAcceptanceInput) (string, domain.User, bool, error) {
	if s.googleClientID == "" {
		return "", domain.User{}, false, errors.New("google oauth not configured")
	}

	info, err := s.verifyGoogleIDToken(idToken)
	if err != nil {
		log.Printf("[OAUTH] Google token verification failed: %v", err)
		return "", domain.User{}, false, errors.New("invalid google token")
	}
	log.Printf("[OAUTH] Google token verified for email: %s", info.Email)

	email := strings.ToLower(strings.TrimSpace(info.Email))
	if email == "" || !isTruthy(info.EmailVerified) {
		return "", domain.User{}, false, errors.New("unverified google identity")
	}

	user, ok := s.repo.GetUserByEmail(email)
	created := false
	if !ok {
		if _, err := s.ValidateLegalAcceptance(legalInput); err != nil {
			return "", domain.User{}, false, errors.New("legal acceptance required")
		}
		if strings.TrimSpace(legalInput.BirthDate) == "" {
			return "", domain.User{}, false, errors.New("birth date required")
		}
		resolvedUsername, resolveErr := s.resolveAvailableUsername("", email)
		if resolveErr != nil {
			return "", domain.User{}, false, resolveErr
		}

		name := strings.TrimSpace(info.Name)
		if name == "" {
			name = resolvedUsername
		}

		user = domain.User{
			ID:             "u-google-" + strings.ReplaceAll(info.Sub, "-", ""),
			Name:           name,
			Username:       resolvedUsername,
			University:     "",
			Bio:            "",
			Links:          []string{},
			Email:          email,
			AvatarPreset:   randomAvatarPreset(),
			Role:           domain.RoleUser,
			Plan:           domain.PlanFreeTrial, // Usuarios nuevos OAuth empiezan con prueba gratuita
			IsActive:       true,
			GlobalXP:       0,
			DomainXP:       map[string]int{},
			Level:          1,
			Streak:         0,
			Achievements:   []string{},
			UnlockedItems:  []string{},
			EquippedFrame:  "",
			EquippedIcon:   "",
			EquippedBadges: []string{},
			BirthDate:      legalInput.BirthDate,
		}
		if user.ID == "u-google-" {
			user.ID = "u-google-" + uuid.New().String()
		}
		s.repo.SaveUser(user)
		if err := s.recordLegalAcceptances(&user, legalInput); err != nil {
			return "", domain.User{}, false, err
		}
		s.audit(user.ID, "oauth_signup_google", "user", user.ID)
		go s.mailer.Send(email, "Bienvenido a Koko", mail.WelcomeTemplate(resolvedUsername))
		created = true
	} else {
		if !user.IsActive {
			return "", domain.User{}, false, errors.New("account disabled")
		}
		if strings.TrimSpace(user.Username) == "" {
			resolvedUsername, resolveErr := s.resolveAvailableUsername("", email)
			if resolveErr != nil {
				return "", domain.User{}, false, resolveErr
			}
			user.Username = resolvedUsername
			s.repo.SaveUser(user)
		}
		s.audit(user.ID, "oauth_login_google", "user", user.ID)
	}

	if user.DeleteRequestedAt != nil {
		user.DeleteRequestedAt = nil
		s.repo.SaveUser(user)
	}

	user = s.ensureUsername(user)

	signed, err := s.issueToken(user)
	if err != nil {
		return "", domain.User{}, false, err
	}

	requiresBilling := created
	return signed, sanitizeUser(user), requiresBilling, nil
}

func (s *PlatformService) RequestPasswordReset(email string) string {
	user, ok := s.repo.GetUserByEmail(email)
	if !ok {
		return ""
	}

	code := secureRandomCode(8)

	// We save code:email as the token to ensure it's specific to the user request
	token := code + ":" + email
	s.repo.SavePasswordResetToken(token, user.ID, 15*time.Minute)

	s.sendResetEmail(email, user.Name, code)

	s.repo.AddAuditLog(domain.AuditLog{
		ActorID:   user.ID,
		Action:    "password_reset_requested",
		Entity:    "user",
		EntityID:  user.ID,
		CreatedAt: time.Now(),
	})

	return code
}

func secureRandomCode(length int) string {
	const charset = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
	b := make([]byte, length)
	for i := range b {
		idx, _ := crand.Int(crand.Reader, big.NewInt(int64(len(charset))))
		b[i] = charset[idx.Int64()]
	}
	return string(b)
}

func ValidateStrongPassword(password string) error {
	if len(password) < 12 {
		return errors.New("la contraseña debe tener al menos 12 caracteres")
	}
	hasUpper := reUpper.MatchString(password)
	hasLower := reLower.MatchString(password)
	hasNumber := reDigit.MatchString(password)
	hasSymbol := reSymbol.MatchString(password)

	if !hasUpper || !hasLower || !hasNumber || !hasSymbol {
		return errors.New("la contraseña debe incluir mayúsculas, minúsculas, números y símbolos")
	}
	return nil
}

func (s *PlatformService) sendResetEmail(email, name, code string) {
	s.mailer.Send(email, "Restablecer tu contraseña en Koko", mail.PasswordResetTemplate(name, code))
}

func (s *PlatformService) ResetPassword(tokenWithEmail, newPassword string) error {
	userID, ok := s.repo.ConsumePasswordResetToken(strings.TrimSpace(tokenWithEmail))
	if !ok {
		return errors.New("código inválido o expirado")
	}

	if err := ValidateStrongPassword(newPassword); err != nil {
		return err
	}

	hashed, err := bcrypt.GenerateFromPassword([]byte(newPassword), bcrypt.DefaultCost)
	if err != nil {
		return err
	}

	if !s.repo.SetUserPassword(userID, string(hashed)) {
		return errors.New("usuario no encontrado")
	}

	// Invalidate all existing JWTs by recording the password change timestamp
	s.repo.RecordPasswordChanged(userID)

	s.repo.AddAuditLog(domain.AuditLog{
		ActorID:   userID,
		Action:    "password_reset_completed",
		Entity:    "user",
		EntityID:  userID,
		CreatedAt: time.Now(),
	})
	return nil
}

func (s *PlatformService) CheckAuthRateLimit(key string, limit int, window time.Duration) (bool, time.Duration, error) {
	allowed, retryAfter, err := s.repo.CheckRateLimit(key, limit, window)
	if err != nil {
		return false, window, err
	}
	return allowed, retryAfter, nil
}

// --- Mentoring ---

func (s *PlatformService) ScheduleMentoring(userID, sessionID string) error {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return errors.New("usuario no encontrado")
	}

	// Base, Pro, and Plus can all book. FreeTrial cannot.
	if user.Plan == domain.PlanFreeTrial {
		return errors.New("el agendamiento de monitorías requiere un plan activo (Base, Pro o Plus)")
	}

	session, ok := s.repo.GetSession(sessionID)
	if !ok {
		return errors.New("sesión no encontrada")
	}

	if session.Status != domain.SessionStatusUpcoming {
		return errors.New("esta sesión ya no está disponible para agendamiento")
	}

	if session.ScheduledAt.Before(time.Now()) {
		return errors.New("no puedes agendar una sesión que ya pasó")
	}

	// Check if user is already booked
	bookings := s.repo.ListUserBookings(userID)
	for _, b := range bookings {
		if b.ID == sessionID {
			return errors.New("ya estás agendado para esta sesión")
		}
	}

	// Pro and Plus get free access. Base must pay the per-seat price set by the monitor.
	if user.Plan == domain.PlanBase && session.PricePerSeat > 0 {
		return errors.New("esta sesión requiere pago. Usa el botón de pago para reservar.")
	}

	return s.repo.BookSession(userID, sessionID)
}

func (s *PlatformService) ListMyBookings(userID string) []domain.MentoringSession {
	return s.repo.ListUserBookings(userID)
}

// SendMentoringReminders finds sessions starting within the next hour and emails
// booked users a reminder with the session link. Returns the number of reminders sent.
func (s *PlatformService) SendMentoringReminders() int {
	repo := s.repo.(*repository.PostgresRepository)
	windowEnd := time.Now().Add(1 * time.Hour)
	sessions := repo.ListSessionsStartingSoon(windowEnd)

	sent := 0
	for _, session := range sessions {
		users := repo.ListBookedUsersForSession(session.ID)
		scheduledStr := session.ScheduledAt.Format("2 de enero de 2006, 15:04")
		for _, u := range users {
			html := mail.MentoringReminderTemplate(
				u.Name, session.Title, session.MonitorName,
				session.SessionURL, scheduledStr, session.DurationMinutes,
			)
			go s.mailer.Send(u.Email, "Recordatorio: "+session.Title, html)
			sent++
		}
	}
	return sent
}

func (s *PlatformService) issueToken(user domain.User) (string, error) {

	now := time.Now()
	jti := uuid.NewString()
	claims := Claims{
		UserID: user.ID,
		Role:   user.Role,
		Plan:   user.Plan,
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        jti,
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(24 * time.Hour)),
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString(s.jwtSecret)
}

func (s *PlatformService) Logout(tokenStr string) {
	// Parse without verifying to get the JTI (since we already verified in middleware, but here we just need the claims)
	token, _, err := new(jwt.Parser).ParseUnverified(tokenStr, &Claims{})
	if err != nil {
		return
	}

	if claims, ok := token.Claims.(*Claims); ok {
		// Blacklist for 24h (same as token expiration)
		s.repo.BlacklistToken(claims.ID, 24*time.Hour)
	}
}

func (s *PlatformService) IsTokenInvalid(tokenID string) bool {
	return s.repo.IsTokenBlacklisted(tokenID)
}

func (s *PlatformService) verifyGoogleIDToken(idToken string) (googleTokenInfo, error) {
	endpoint := "https://oauth2.googleapis.com/tokeninfo?id_token=" + url.QueryEscape(strings.TrimSpace(idToken))
	req, err := http.NewRequest(http.MethodGet, endpoint, nil)
	if err != nil {
		return googleTokenInfo{}, err
	}

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return googleTokenInfo{}, err
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 300 {
		body, _ := io.ReadAll(resp.Body)
		return googleTokenInfo{}, fmt.Errorf("google tokeninfo validation failed: %s (body: %s)", resp.Status, string(body))
	}

	var info googleTokenInfo
	if err := json.NewDecoder(resp.Body).Decode(&info); err != nil {
		return googleTokenInfo{}, err
	}

	if strings.TrimSpace(info.Aud) != s.googleClientID {
		log.Printf("[OAUTH] Audience mismatch: got %s, want %s", info.Aud, s.googleClientID)
		return googleTokenInfo{}, errors.New("google audience mismatch")
	}

	if expUnix, err := strconv.ParseInt(strings.TrimSpace(info.Exp), 10, 64); err == nil {
		if time.Now().After(time.Unix(expUnix, 0)) {
			return googleTokenInfo{}, errors.New("google token expired")
		}
	}

	return info, nil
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

	if s.IsTokenInvalid(claims.ID) {
		return domain.User{}, errors.New("sesión invalidada o cerrada")
	}

	// Reject tokens issued before the user's last password change
	if claims.IssuedAt != nil {
		pwdChangedUnix := s.repo.GetPasswordChangedUnix(claims.UserID)
		if pwdChangedUnix > 0 && claims.IssuedAt.Unix() < pwdChangedUnix {
			return domain.User{}, errors.New("token invalidated by password change")
		}
	}

	user, exists := s.repo.GetUser(claims.UserID)
	if !exists {
		return domain.User{}, errors.New("user not found")
	}
	if !user.IsActive {
		return domain.User{}, errors.New("user inactive")
	}
	if user.PlanExpiresAt != nil && time.Now().After(*user.PlanExpiresAt) {
		return domain.User{}, errors.New("plan expired")
	}

	user = s.ensureUsername(user)

	return sanitizeUser(user), nil
}

func (s *PlatformService) GetUserByID(userID string) (domain.User, bool) {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return domain.User{}, false
	}
	user = s.ensureUsername(user)
	return sanitizeUser(user), true
}

func (s *PlatformService) UpdateProfile(userID string, req ProfileUpdateRequest) (domain.User, error) {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return domain.User{}, errors.New("user not found")
	}

	username := normalizeUsername(strings.TrimSpace(req.Username))
	if !isUsernameFormatValid(username) {
		return domain.User{}, errors.New("invalid username")
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	if email == "" {
		return domain.User{}, errors.New("invalid email")
	}
	if _, err := netmail.ParseAddress(email); err != nil {
		return domain.User{}, errors.New("invalid email")
	}

	if currentOwner, exists := s.repo.GetUserByEmail(email); exists && currentOwner.ID != userID {
		return domain.User{}, errors.New("email already in use")
	}

	if currentOwner, exists := s.repo.GetUserByUsername(username); exists && currentOwner.ID != userID {
		return domain.User{}, errors.New("username already in use")
	}

	name := normalizeProfileName(req.Name)
	if name == "" {
		name = username
	}

	bio := normalizeProfileBio(req.Bio)
	university := normalizeProfileUniversity(req.University)
	links, linksErr := normalizeProfileLinks(req.Links)
	if linksErr != nil {
		return domain.User{}, linksErr
	}

	if req.AvatarPreset < 0 || req.AvatarPreset >= avatarPresetCount {
		return domain.User{}, errors.New("invalid avatar preset")
	}
	if isShopIconAvatarPreset(req.AvatarPreset) {
		return domain.User{}, errors.New("avatar preset locked: unlock in shop")
	}

	previousEmail := strings.TrimSpace(user.Email)
	previousUsername := user.Username
	user.Name = name
	user.Username = username
	user.Email = email
	user.University = university
	user.Bio = bio
	user.Links = links
	user.AvatarPreset = req.AvatarPreset
	s.repo.SaveUser(user)

	if !strings.EqualFold(previousEmail, email) {
		s.audit(userID, "update_email", "user", userID)
	}
	if !strings.EqualFold(strings.TrimSpace(previousUsername), username) {
		s.audit(userID, "update_username", "user", userID)
	}
	s.audit(userID, "update_profile", "user", userID)

	return sanitizeUser(user), nil
}

func (s *PlatformService) GetPublicProfileByUsername(usernameRaw string) (domain.PublicProfile, bool) {
	username := normalizeUsername(strings.TrimSpace(usernameRaw))
	if username == "" {
		return domain.PublicProfile{}, false
	}

	user, ok := s.repo.GetUserByUsername(username)
	if !ok {
		return domain.PublicProfile{}, false
	}
	if !user.IsActive {
		return domain.PublicProfile{}, false
	}

	return s.mapPublicProfile(user), true
}

func (s *PlatformService) GetPublicProfileByID(userID string) (domain.PublicProfile, bool) {
	user, ok := s.repo.GetUser(strings.TrimSpace(userID))
	if !ok {
		return domain.PublicProfile{}, false
	}
	if !user.IsActive {
		return domain.PublicProfile{}, false
	}

	return s.mapPublicProfile(user), true
}

func (s *PlatformService) mapPublicProfile(user domain.User) domain.PublicProfile {
	user = s.ensureUsername(user)
	badges := equippedBadges(user)
	return domain.PublicProfile{
		ID:           user.ID,
		Name:         user.Name,
		Username:     user.Username,
		University:   user.University,
		Bio:          user.Bio,
		Links:        append([]string{}, user.Links...),
		AvatarPreset: user.AvatarPreset,
		Level:        user.Level,
		Streak:       user.Streak,
		GlobalXP:     user.GlobalXP,
		Skills:       user.Skills,
		Achievements: append([]string{}, user.Achievements...),
		Badge:        firstBadgeID(badges),
		Badges:       badges,
		Frame:        user.EquippedFrame,
		Icon:         user.EquippedIcon,
	}
}

func (s *PlatformService) UpdateMembership(userID, planRaw string) (domain.User, error) {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return domain.User{}, errors.New("user not found")
	}

	plan := normalizePlan(domain.Plan(strings.ToLower(strings.TrimSpace(planRaw))))
	if plan != domain.PlanBase && plan != domain.PlanPro && plan != domain.PlanPlus && plan != domain.PlanFreeTrial {
		return domain.User{}, errors.New("invalid plan")
	}
	// Paid subscriptions are activated by verified payments or the audited admin
	// endpoint, never by a learner's self-service membership request.
	if plan != domain.PlanFreeTrial {
		return domain.User{}, ErrPaymentRequired
	}

	user.Plan = plan
	expiresAt := time.Now().Add(30 * 24 * time.Hour)
	user.PlanExpiresAt = &expiresAt
	if plan == domain.PlanFreeTrial {
		user.TrialSandboxCompleted = false
	}
	s.repo.SaveUser(user)
	s.audit(userID, "update_plan", "user", userID)

	return sanitizeUser(user), nil
}

func (s *PlatformService) ListLearningPaths(offset, limit int) ([]domain.LearningPath, int) {
	return s.repo.ListLearningPaths(offset, limit)
}

func (s *PlatformService) GetLearningPath(id string) (domain.LearningPath, bool) {
	return s.repo.GetLearningPath(id)
}

func (s *PlatformService) ListGuidedCourses(plan domain.Plan, offset, limit int) ([]map[string]interface{}, int) {
	courses, total := s.repo.ListGuidedCourses(offset, limit)
	plan = normalizePlan(plan)
	result := make([]map[string]interface{}, 0, len(courses))
	for _, course := range courses {
		requiresPlan := normalizePlan(course.RequiresPlan)
		available := planAllowsAccess(plan, requiresPlan)
		pathDomain := "unknown"
		if path, ok := s.repo.GetLearningPath(course.LearningPathID); ok {
			pathDomain = path.Domain
		}
		moduleIDs := course.ModuleIDs
		if moduleIDs == nil {
			moduleIDs = []string{}
		}
		result = append(result, map[string]interface{}{
			"id":             course.ID,
			"learningPathId": course.LearningPathID,
			"title":          course.Title,
			"description":    course.Description,
			"requiresPlan":   requiresPlan,
			"moduleIds":      moduleIDs,
			"moduleCount":    len(moduleIDs),
			"domain":         pathDomain,
			"available":      available,
		})
	}
	return result, total
}

func (s *PlatformService) GetGuidedCourse(id string, plan domain.Plan) (map[string]interface{}, bool) {
	course, ok := s.repo.GetGuidedCourse(id)
	if !ok {
		return map[string]interface{}{}, false
	}
	plan = normalizePlan(plan)
	requiresPlan := normalizePlan(course.RequiresPlan)
	available := planAllowsAccess(plan, requiresPlan)
	pathDomain := "unknown"
	if path, ok := s.repo.GetLearningPath(course.LearningPathID); ok {
		pathDomain = path.Domain
	}
	return map[string]interface{}{
		"id":             course.ID,
		"learningPathId": course.LearningPathID,
		"title":          course.Title,
		"description":    course.Description,
		"requiresPlan":   requiresPlan,
		"moduleIds":      course.ModuleIDs,
		"moduleCount":    len(course.ModuleIDs),
		"domain":         pathDomain,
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
	if user.DomainXP == nil {
		user.DomainXP = map[string]int{}
	}

	return map[string]interface{}{
		"userId":             userID,
		"globalXp":           user.GlobalXP,
		"domainXp":           user.DomainXP,
		"skills":             user.Skills,
		"level":              user.Level,
		"streak":             user.Streak,
		"achievements":       user.Achievements,
		"completedLessons":   progress.CompletedLessons,
		"completedContent":   progress.CompletedContent,
		"lastCompletionDate": progress.LastCompletionDate,
	}
}

func (s *PlatformService) ListRankings(limit int) []domain.RankingEntry {
	if limit <= 0 {
		limit = 20
	}
	return s.repo.ListRankings(limit)
}

// GetLearningProfile computes the 6 normalised axes (0-100) for a user's
// learning profile. All values are derived from existing audit_logs and
// course_progress rows — no extra tracking infrastructure required.
//
// Axes:
//   - Consistency : % of the last 30 days the user was active (≥1 event/day)
//   - Code        : pass-rate (score==100) on code/lab submissions
//   - Theory      : pass-rate on mcq/exam submissions
//   - Velocity    : completions per active day, capped and normalised to 0-100
//   - Persistence : % of content items passed on the very first attempt
//   - Depth       : % of activity slots (in course_progress) fully completed
func (s *PlatformService) GetLearningProfile(userID string) domain.LearningProfile {
	r := s.repo.GetLearningProfileRaw(userID)
	return normalizeLearningProfile(r)
}

func normalizeLearningProfile(r domain.LearningProfileRaw) domain.LearningProfile {
	pct := func(num, den int) float64 {
		if den <= 0 {
			return 0
		}
		v := float64(num) / float64(den) * 100
		if v > 100 {
			v = 100
		}
		return math.Round(v)
	}

	avg := func(sum, count int) float64 {
		if count <= 0 {
			return 0
		}
		return math.Round(float64(sum)/float64(count)*10) / 10
	}

	// Consistency: active days / 30
	consistency := pct(r.ActiveDaysLast30, 30)

	// Code: pass rate on code/lab/exercise/project submissions
	code := pct(r.CodeSubmissionsPassed, r.CodeSubmissionsTotal)

	// Theory: pass rate on mcq/exam/true_false/fill_blank/short_answer/output_prediction/matching
	theory := pct(r.TheorySubmissionsPassed, r.TheorySubmissionsTotal)

	// Velocity: completions per active day, normalised against a "good" pace of 5/day → 100
	velocity := 0.0
	if r.TotalDaysActive > 0 {
		rate := float64(r.CompletedActivities) / float64(r.TotalDaysActive)
		velocity = math.Round(math.Min(100, rate/5*100))
	}

	// Persistence: % of unique contents passed on first attempt
	persistence := pct(r.ContentsPassedFirst, r.UniqueContentsAttempted)

	// Depth: % of activity slots in course_progress with score >= 100
	depth := pct(r.ActivitiesCompleted, r.ActivitiesSeen)

	// Retry rate: % of attempted contents that needed more than one try
	retryRate := pct(r.ContentsNeedingRetry, r.UniqueContentsAttempted)

	return domain.LearningProfile{
		Consistency: consistency,
		Code:        code,
		Theory:      theory,
		Velocity:    velocity,
		Persistence: persistence,
		Depth:       depth,

		CodeAttempts:   r.CodeSubmissionsTotal,
		CodePassed:     r.CodeSubmissionsPassed,
		AvgCodeScore:   avg(r.CodeScoreSum, r.CodeSubmissionsTotal),
		TheoryAttempts: r.TheorySubmissionsTotal,
		TheoryPassed:   r.TheorySubmissionsPassed,
		AvgTheoryScore: avg(r.TheoryScoreSum, r.TheorySubmissionsTotal),
		RetryRate:      retryRate,
		ActiveDays:     r.ActiveDaysLast30,
		TotalSeen:      r.ActivitiesSeen,
		TotalCompleted: r.ActivitiesCompleted,
	}
}

func (s *PlatformService) ListShopItems() []domain.ShopItem {
	return s.repo.ListShopItems()
}

func (s *PlatformService) GetShopState(userID string) (map[string]interface{}, error) {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return map[string]interface{}{}, errors.New("user not found")
	}

	user = s.ensureUsername(user)
	badges := equippedBadges(user)
	return map[string]interface{}{
		"xp":            user.GlobalXP,
		"items":         s.repo.ListShopItems(),
		"unlockedItems": append([]string{}, user.UnlockedItems...),
		"equipped": map[string]interface{}{
			"icon":   user.EquippedIcon,
			"frame":  user.EquippedFrame,
			"badge":  firstBadgeID(badges),
			"badges": badges,
		},
	}, nil
}

func (s *PlatformService) UnlockShopItem(userID, itemID string) (map[string]interface{}, error) {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return map[string]interface{}{}, errors.New("user not found")
	}

	user = s.ensureUsername(user)
	itemID = strings.TrimSpace(itemID)
	if itemID == "" {
		return map[string]interface{}{}, errors.New("invalid item")
	}

	item, found := findShopItem(s.repo.ListShopItems(), itemID)
	if !found {
		return map[string]interface{}{}, errors.New("item not found")
	}

	if contains(user.UnlockedItems, item.ID) {
		return s.GetShopState(userID)
	}

	if user.GlobalXP < item.XPPrice {
		return map[string]interface{}{}, errors.New("xp insuficiente para desbloquear este item")
	}

	user.GlobalXP -= item.XPPrice
	user.UnlockedItems = append(user.UnlockedItems, item.ID)
	if item.Kind == "badge" {
		user.EquippedBadges = appendUniqueStrings(user.EquippedBadges, item.ID)
		if user.EquippedBadge == "" {
			user.EquippedBadge = item.ID
		}
	}

	s.repo.SaveUser(user)
	s.audit(userID, "unlock_shop_item", "shop_item", item.ID)
	return s.GetShopState(userID)
}

func (s *PlatformService) EquipShopItem(userID, itemID string) (map[string]interface{}, error) {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return map[string]interface{}{}, errors.New("user not found")
	}

	user = s.ensureUsername(user)
	itemID = strings.TrimSpace(itemID)
	if itemID == "" {
		return map[string]interface{}{}, errors.New("invalid item")
	}

	if itemID == "none-frame" {
		user.EquippedFrame = ""
		s.repo.SaveUser(user)
		s.audit(userID, "equip_shop_item", "shop_item", itemID)
		return s.GetShopState(userID)
	}

	if itemID == "none-icon" {
		user.EquippedIcon = ""
		s.repo.SaveUser(user)
		s.audit(userID, "equip_shop_item", "shop_item", itemID)
		return s.GetShopState(userID)
	}

	item, found := findShopItem(s.repo.ListShopItems(), itemID)
	if !found {
		return map[string]interface{}{}, errors.New("item not found")
	}
	if !contains(user.UnlockedItems, item.ID) {
		return map[string]interface{}{}, errors.New("item is locked")
	}

	switch item.Kind {
	case "icon":
		user.EquippedIcon = item.ID
	case "frame":
		user.EquippedFrame = item.ID
	case "badge":
		user.EquippedBadges = appendUniqueStrings(user.EquippedBadges, item.ID)
		if user.EquippedBadge == "" {
			user.EquippedBadge = item.ID
		}
	default:
		return map[string]interface{}{}, errors.New("invalid item kind")
	}

	s.repo.SaveUser(user)
	s.audit(userID, "equip_shop_item", "shop_item", item.ID)
	return s.GetShopState(userID)
}

func (s *PlatformService) GetCourseProgress(userID, courseID string) domain.CourseProgress {
	courseID = strings.TrimSpace(courseID)
	if courseID == "" {
		return domain.CourseProgress{}
	}

	if item, ok := s.repo.GetCourseProgress(userID, courseID); ok {
		if item.ActivityScores == nil {
			item.ActivityScores = map[string]int{}
		}
		return item
	}

	return domain.CourseProgress{
		UserID:         userID,
		CourseID:       courseID,
		ClassIndex:     0,
		PageIndex:      0,
		ViewMode:       "page",
		ActivityScores: map[string]int{},
		Completed:      false,
		UpdatedAt:      time.Now(),
	}
}

func (s *PlatformService) ListMyCourseProgress(userID string) []domain.CourseProgress {
	return s.repo.ListCourseProgressByUser(userID)
}

func (s *PlatformService) SaveCourseProgress(userID, courseID string, req CourseProgressUpsertRequest) (domain.CourseProgress, error) {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return domain.CourseProgress{}, errors.New("user not found")
	}
	if IsTrialLearner(user) && !s.TrialProgressAllowed(strings.TrimSpace(courseID), req) {
		return domain.CourseProgress{}, ErrTrialCompleted
	}

	courseID = strings.TrimSpace(courseID)
	if courseID == "" {
		return domain.CourseProgress{}, errors.New("course id is required")
	}

	if req.ClassIndex < 0 || req.PageIndex < 0 {
		return domain.CourseProgress{}, errors.New("invalid class or page index")
	}

	viewMode := strings.ToLower(strings.TrimSpace(req.ViewMode))
	if viewMode == "" {
		viewMode = "page"
	}
	if viewMode != "page" && viewMode != "exam" {
		return domain.CourseProgress{}, errors.New("invalid view mode")
	}

	previousProgress, previousExists := s.repo.GetCourseProgress(userID, courseID)
	previousActivityScores := map[string]int{}
	if previousExists && previousProgress.ActivityScores != nil {
		previousActivityScores = previousProgress.ActivityScores
	}

	// Never downgrade a completed course back to incomplete.
	// If the DB already has completed=true, preserve it regardless of what the client sends.
	effectiveCompleted := req.Completed
	if previousExists && previousProgress.Completed {
		effectiveCompleted = true
	}

	item := domain.CourseProgress{
		UserID:         userID,
		CourseID:       courseID,
		ClassIndex:     req.ClassIndex,
		PageIndex:      req.PageIndex,
		ViewMode:       viewMode,
		ActivityScores: req.ActivityScores,
		Completed:      effectiveCompleted,
		UpdatedAt:      time.Now(),
	}
	if item.ActivityScores == nil {
		item.ActivityScores = map[string]int{}
	}

	s.repo.SaveCourseProgress(item)
	// Ensure enrollment exists once progress is recorded.
	s.repo.EnrollInCourse(userID, courseID)
	if item.Completed {
		_, _ = s.repo.MarkCourseCompleted(userID, courseID)
		_ = s.AutoIssueBadgeOnCourseCompletion(userID, courseID)
		go s.checkAndAwardMilestones(userID)
	}

	completedActivities := 0
	activityXPAwarded := 0
	if item.Completed && !previousProgress.Completed {
		// Only award completion bonus XP the first time the course is completed
		activityXPAwarded += courseCompletionBonusXP
	}
	for activityID, score := range item.ActivityScores {
		if score < 100 {
			continue
		}
		if previousActivityScores[activityID] >= 100 {
			continue
		}
		completedActivities++
		activityXPAwarded += xpForCourseActivity(courseID, activityID)
	}

	readXPAwarded := 0
	if activityXPAwarded == 0 && shouldAwardReadOnlyXP(previousExists, previousProgress, item) {
		readXPAwarded = courseReadOnlyXP
	}

	totalAwarded := activityXPAwarded + readXPAwarded

	if totalAwarded > 0 {
		skillRewards := make(map[string]int)
		for activityID, score := range item.ActivityScores {
			if score < 100 {
				continue
			}
			content, ok := s.repo.GetContent(activityID)
			if ok && content.SkillRewards != nil {
				for skill, points := range content.SkillRewards {
					skillRewards[skill] += points
				}
			}
		}

		s.awardFlatXP(userID, totalAwarded, skillRewards, "award_course_activity_xp", "course_progress", courseID, map[string]string{
			"completedActivities": strconv.Itoa(completedActivities),
			"activityXpAwarded":   strconv.Itoa(activityXPAwarded),
			"readXpAwarded":       strconv.Itoa(readXPAwarded),
		})
	}

	s.audit(userID, "save_course_progress", "course_progress", courseID)
	return item, nil
}

func (s *PlatformService) GetMyCourseEnrollment(userID, courseID string) (domain.CourseEnrollment, bool) {
	return s.repo.GetCourseEnrollment(userID, courseID)
}

func (s *PlatformService) EnrollInCourse(userID, courseID string) (domain.CourseEnrollment, error) {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return domain.CourseEnrollment{}, errors.New("user not found")
	}
	courseID = strings.TrimSpace(courseID)
	if IsTrialLearner(user) && courseID != TrialCourseID {
		return domain.CourseEnrollment{}, ErrTrialCompleted
	}
	if courseID == "" {
		return domain.CourseEnrollment{}, errors.New("invalid course id")
	}
	if _, ok := s.repo.GetGuidedCourse(courseID); !ok {
		return domain.CourseEnrollment{}, errors.New("guided course not found")
	}
	item := s.repo.EnrollInCourse(userID, courseID)
	s.audit(userID, "enroll_course", "guided_course", courseID)
	return item, nil
}

func (s *PlatformService) GetCourseMetadata(courseID string) domain.CourseMetadata {
	courseID = strings.TrimSpace(courseID)
	if courseID == "" {
		return domain.CourseMetadata{}
	}
	item, ok := s.repo.GetCourseMetadata(courseID)
	if !ok {
		item = domain.CourseMetadata{
			CourseID:               courseID,
			WhatYouWillLearn:       []string{},
			Skills:                 []string{},
			EstimatedDurationHours: 0,
			Level:                  domain.CourseLevelIntermediate,
		}
	}
	reviews := s.repo.ListCourseReviews(courseID, 0)
	total := 0.0
	for _, review := range reviews {
		total += review.Rating
	}
	if len(reviews) > 0 {
		item.RatingAverage = total / float64(len(reviews))
		item.RatingCount = len(reviews)
	}
	return item
}

func (s *PlatformService) ListCourseMonitors(courseID string) []domain.PublicProfile {
	courseID = strings.TrimSpace(courseID)
	if courseID == "" {
		return []domain.PublicProfile{}
	}
	course, ok := s.repo.GetGuidedCourse(courseID)
	if !ok {
		return []domain.PublicProfile{}
	}
	monitorIDs := map[string]bool{}
	for _, monitorID := range course.MonitorIDs {
		if strings.TrimSpace(monitorID) != "" {
			monitorIDs[monitorID] = true
		}
	}
	for _, moduleID := range course.ModuleIDs {
		module, exists := s.repo.GetModule(moduleID)
		if !exists {
			continue
		}
		for _, lessonID := range module.LessonIDs {
			lesson, lessonExists := s.repo.GetLesson(lessonID)
			if !lessonExists {
				continue
			}
			for _, monitorID := range lesson.MonitorIDs {
				if strings.TrimSpace(monitorID) != "" {
					monitorIDs[monitorID] = true
				}
			}
			for _, contentID := range lesson.ContentIDs {
				content, contentExists := s.repo.GetContent(contentID)
				if !contentExists {
					continue
				}
				for _, monitorID := range content.MonitorIDs {
					if strings.TrimSpace(monitorID) != "" {
						monitorIDs[monitorID] = true
					}
				}
			}
		}
	}
	result := make([]domain.PublicProfile, 0, len(monitorIDs))
	for monitorID := range monitorIDs {
		profile, exists := s.GetPublicProfileByID(monitorID)
		if !exists {
			if user, userExists := s.repo.GetUserByUsername(monitorID); userExists {
				profile, exists = s.GetPublicProfileByID(user.ID)
			}
		}
		if exists {
			result = append(result, profile)
		}
	}
	sort.Slice(result, func(i, j int) bool {
		return strings.ToLower(result[i].Username) < strings.ToLower(result[j].Username)
	})
	return result
}

func (s *PlatformService) UpsertCourseMetadata(actorID string, item domain.CourseMetadata) (domain.CourseMetadata, error) {
	courseID := strings.TrimSpace(item.CourseID)
	if courseID == "" {
		return domain.CourseMetadata{}, errors.New("invalid course id")
	}
	item.CourseID = courseID
	if item.Level == "" {
		item.Level = domain.CourseLevelIntermediate
	}
	item.UpdatedAt = time.Now()
	s.repo.UpsertCourseMetadata(item)
	s.audit(actorID, "upsert_course_metadata", "guided_course", courseID)
	return s.GetCourseMetadata(courseID), nil
}

func (s *PlatformService) ListCourseReviews(courseID string, limit int) []domain.CourseReview {
	if limit <= 0 {
		limit = 3
	}
	// Fetch a broad set, then rank by a composite score:
	// score = rating * 0.7 + normalized_comment_length * 0.3
	// This surfaces well-rated reviews that also have substantive comments.
	all := s.repo.ListCourseReviews(courseID, 100)
	if len(all) == 0 {
		return all
	}

	// Find max comment length for normalization
	maxLen := 1
	for _, r := range all {
		if l := len(r.Comment); l > maxLen {
			maxLen = l
		}
	}

	type scored struct {
		review domain.CourseReview
		score  float64
	}
	ranked := make([]scored, len(all))
	for i, r := range all {
		normalized := float64(len(r.Comment)) / float64(maxLen)
		ranked[i] = scored{review: r, score: r.Rating*0.7 + normalized*0.3*5}
	}
	sort.Slice(ranked, func(i, j int) bool {
		return ranked[i].score > ranked[j].score
	})

	if limit > len(ranked) {
		limit = len(ranked)
	}
	result := make([]domain.CourseReview, limit)
	for i := 0; i < limit; i++ {
		result[i] = ranked[i].review
	}
	return result
}

func (s *PlatformService) UpsertCourseReview(userID, courseID string, rating float64, comment string) (domain.CourseReview, error) {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return domain.CourseReview{}, errors.New("user not found")
	}
	courseID = strings.TrimSpace(courseID)
	if courseID == "" {
		return domain.CourseReview{}, errors.New("invalid course id")
	}
	if rating < 0 || rating > 5 {
		return domain.CourseReview{}, errors.New("invalid rating")
	}
	comment = strings.TrimSpace(comment)
	if comment == "" {
		return domain.CourseReview{}, errors.New("comment is required")
	}

	existing := s.repo.ListCourseReviews(courseID, 0)
	var current *domain.CourseReview
	for idx := range existing {
		if existing[idx].UserID == userID {
			current = &existing[idx]
			break
		}
	}

	now := time.Now()
	item := domain.CourseReview{
		ID:        fmt.Sprintf("review-%s-%s", courseID, userID),
		CourseID:  courseID,
		UserID:    userID,
		UserName:  userDisplayName(user),
		Rating:    rating,
		Comment:   comment,
		CreatedAt: now,
		UpdatedAt: now,
	}
	if current != nil {
		item.CreatedAt = current.CreatedAt
	}
	item = s.repo.UpsertCourseReview(item)
	meta := s.GetCourseMetadata(courseID)
	meta.RatingAverage = 0
	meta.RatingCount = len(s.repo.ListCourseReviews(courseID, 0))
	s.repo.UpsertCourseMetadata(meta)
	s.audit(userID, "upsert_course_review", "guided_course", courseID)
	return item, nil
}

func (s *PlatformService) ListSessions(courseID, status string) []domain.MentoringSession {
	items := s.repo.ListSessions(courseID, status)
	now := time.Now()
	for idx := range items {
		end := items[idx].ScheduledAt.Add(time.Duration(items[idx].DurationMinutes) * time.Minute)
		switch {
		case now.Before(items[idx].ScheduledAt):
			items[idx].Status = domain.SessionStatusUpcoming
		case now.After(end):
			items[idx].Status = domain.SessionStatusEnded
		default:
			items[idx].Status = domain.SessionStatusLive
		}
	}
	return items
}

func (s *PlatformService) GetSession(id string) (domain.MentoringSession, bool) {
	item, ok := s.repo.GetSession(id)
	if !ok {
		return domain.MentoringSession{}, false
	}
	now := time.Now()
	end := item.ScheduledAt.Add(time.Duration(item.DurationMinutes) * time.Minute)
	switch {
	case now.Before(item.ScheduledAt):
		item.Status = domain.SessionStatusUpcoming
	case now.After(end):
		item.Status = domain.SessionStatusEnded
	default:
		item.Status = domain.SessionStatusLive
	}
	return item, true
}

func (s *PlatformService) UpsertSession(actor domain.User, item domain.MentoringSession) (domain.MentoringSession, error) {
	if strings.TrimSpace(item.ID) == "" {
		item.ID = fmt.Sprintf("session-%d", time.Now().UnixNano())
	}
	if item.CreatedAt.IsZero() {
		item.CreatedAt = time.Now()
	}
	item.UpdatedAt = time.Now()
	if strings.TrimSpace(item.MonitorID) == "" {
		item.MonitorID = actor.ID
	}
	if strings.TrimSpace(item.MonitorName) == "" {
		item.MonitorName = actor.Name
	}
	if strings.TrimSpace(item.MonitorUsername) == "" {
		item.MonitorUsername = actor.Username
	}
	item.CourseIDs = normalizeMonitorCourseIDs(item.CourseIDs)
	if len(item.CourseIDs) == 0 && strings.TrimSpace(item.CourseID) != "" {
		item.CourseIDs = []string{strings.TrimSpace(item.CourseID)}
	}
	if len(item.CourseIDs) > 0 {
		item.CourseID = item.CourseIDs[0]
	}
	s.repo.UpsertSession(item)
	return item, nil
}

func (s *PlatformService) RequestAccountDeletion(userID string) error {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return errors.New("user not found")
	}

	now := time.Now()
	user.DeleteRequestedAt = &now
	s.repo.SaveUser(user)
	s.audit(userID, "request_account_deletion", "user", userID)
	return nil
}

func (s *PlatformService) DeleteSession(actor domain.User, sessionID string) error {
	item, ok := s.repo.GetSession(sessionID)
	if !ok {
		return errors.New("session not found")
	}
	if actor.Role != domain.RoleAdmin && item.MonitorID != actor.ID {
		return errors.New("insufficient role")
	}
	if ok := s.repo.DeleteSession(sessionID); !ok {
		return errors.New("session not found")
	}
	return nil
}

func (s *PlatformService) ListMyActivity(userID string, limit int) []domain.AuditLog {
	if limit <= 0 {
		limit = 12
	}
	if limit > 40 {
		limit = 40
	}

	allowed := map[string]struct{}{
		"save_course_progress":        {},
		"submit_content":              {},
		"award_course_activity_xp":    {},
		"unlock_shop_item":            {},
		"equip_shop_item":             {},
		"community_speak_thread_xp":   {},
		"verified_monitor_comment_xp": {},
		"live_attendance_25m_xp":      {},
		"client_error":                {},
	}

	items := s.repo.ListAuditLogs()
	result := make([]domain.AuditLog, 0, limit)
	for _, item := range items {
		if item.ActorID != userID {
			continue
		}
		if _, ok := allowed[item.Action]; !ok {
			continue
		}
		result = append(result, item)
		if len(result) >= limit {
			break
		}
	}

	return result
}

func (s *PlatformService) RecordClientError(userID string, req ClientErrorTelemetryRequest) error {
	message := strings.TrimSpace(req.Message)
	if message == "" {
		return errors.New("error message is required")
	}
	if len(message) > 2000 {
		return errors.New("error message is too long")
	}
	if len(req.Stack) > 20000 || len(req.ComponentStack) > 8000 {
		return errors.New("stack payload is too long")
	}

	route := normalizeClientErrorRoute(req.Route)
	source := strings.ToLower(strings.TrimSpace(req.Source))
	if source == "" {
		source = "web"
	}

	timestamp := time.Now()
	if parsed, err := time.Parse(time.RFC3339, strings.TrimSpace(req.Timestamp)); err == nil {
		timestamp = parsed
	}

	meta := map[string]string{
		"source":      trimForAudit(source, 40),
		"message":     trimForAudit(message, 180),
		"fingerprint": telemetryFingerprint(route, message, req.Stack, req.ComponentStack),
	}
	if userAgent := strings.TrimSpace(req.UserAgent); userAgent != "" {
		meta["userAgent"] = trimForAudit(userAgent, 120)
	}
	if href := strings.TrimSpace(req.Href); href != "" {
		meta["href"] = trimForAudit(href, 180)
	}

	s.repo.AddAuditLog(domain.AuditLog{
		ActorID:   userID,
		Action:    "client_error",
		Entity:    "frontend",
		EntityID:  route,
		Meta:      meta,
		CreatedAt: timestamp,
	})

	return nil
}

func (s *PlatformService) RecordAccessAttempt(userID string, req AccessAttemptAuditRequest) error {
	target := strings.TrimSpace(req.Target)
	if target == "" {
		return errors.New("target is required")
	}

	outcome := strings.ToLower(strings.TrimSpace(req.Outcome))
	if outcome == "" {
		outcome = "denied"
	}

	source := strings.ToLower(strings.TrimSpace(req.Source))
	if source == "" {
		source = "web"
	}

	reason := strings.TrimSpace(req.Reason)

	meta := map[string]string{
		"outcome": trimForAudit(outcome, 30),
		"source":  trimForAudit(source, 40),
	}
	if reason != "" {
		meta["reason"] = trimForAudit(reason, 120)
	}

	s.repo.AddAuditLog(domain.AuditLog{
		ActorID:   userID,
		Action:    "access_attempt",
		Entity:    "access_control",
		EntityID:  trimForAudit(target, 140),
		Meta:      meta,
		CreatedAt: time.Now(),
	})

	return nil
}

func (s *PlatformService) RecordMonitorLoginAttempt(actorID, outcome, reason string) {
	actor := strings.TrimSpace(actorID)
	if actor == "" {
		actor = "anonymous"
	}

	outcome = strings.ToLower(strings.TrimSpace(outcome))
	if outcome == "" {
		outcome = "unknown"
	}

	meta := map[string]string{
		"outcome": trimForAudit(outcome, 30),
	}
	if strings.TrimSpace(reason) != "" {
		meta["reason"] = trimForAudit(reason, 120)
	}

	s.repo.AddAuditLog(domain.AuditLog{
		ActorID:   trimForAudit(actor, 80),
		Action:    "monitor_login_attempt",
		Entity:    "auth_monitor_login",
		EntityID:  trimForAudit(outcome, 30),
		Meta:      meta,
		CreatedAt: time.Now(),
	})
}

func (s *PlatformService) SubmitContent(userID, contentID string, req ExecuteRequest) (SubmissionReport, error) {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return SubmissionReport{}, errors.New("user not found")
	}
	user = s.ensureUsername(user)
	if IsTrialLearner(user) && !s.TrialContentAllowed(contentID) {
		return SubmissionReport{}, ErrTrialCompleted
	}

	content, ok := s.repo.GetContent(contentID)
	if !ok {
		// Preview/unpublished content: use defaults from the request
		if req.Language == "" {
			return SubmissionReport{}, errors.New("content not found and no language specified")
		}
		// Build test cases from what the frontend sent
		previewTestCases := req.TestCases
		if len(previewTestCases) == 0 && req.ExpectedOutput != "" {
			previewTestCases = []domain.TestCase{{Input: "", ExpectedOutput: req.ExpectedOutput}}
		}
		// Filter out empty placeholder test cases the editor always seeds
		filtered := make([]domain.TestCase, 0, len(previewTestCases))
		for _, tc := range previewTestCases {
			if strings.TrimSpace(tc.Input) != "" || strings.TrimSpace(tc.ExpectedOutput) != "" {
				filtered = append(filtered, tc)
			}
		}
		// If all test cases were empty placeholders, fall back to expectedOutput
		if len(filtered) == 0 && req.ExpectedOutput != "" {
			filtered = []domain.TestCase{{Input: "", ExpectedOutput: req.ExpectedOutput}}
		}
		content = domain.ContentItem{
			ID:                      contentID,
			Type:                    domain.ContentCode,
			Language:                req.Language,
			RuntimeProfile:          domain.RuntimeProfile(req.RuntimeProfile),
			Libraries:               req.Libraries,
			TestCases:               filtered,
			ExecutionTimeoutSeconds: 6,
		}
	}

	now := time.Now()
	allowed, retryAfter, rateRemaining := s.repo.RegisterExecutionAttempt(userID, now, executionRateWindow, executionRateMaxEvents)
	// Auditoría de intento de ejecución
	s.repo.AddAuditLog(domain.AuditLog{
		ID:       "exec-" + userID + "-" + contentID + "-" + now.Format("20060102T150405.000"),
		ActorID:  userID,
		Action:   "sandbox_execute_attempt",
		Entity:   "content",
		EntityID: contentID,
		Meta: map[string]string{
			"allowed":       fmt.Sprintf("%v", allowed),
			"rateRemaining": fmt.Sprintf("%d", rateRemaining),
			"retryAfter":    fmt.Sprintf("%v", retryAfter),
		},
		CreatedAt: now,
	})
	if !allowed {
		seconds := int(retryAfter.Seconds())
		err := fmt.Errorf("%w: retry in %ds", ErrExecutionRateLimited, seconds)
		return SubmissionReport{
			Quota: struct {
				Applies            bool `json:"applies"`
				CreditsRemaining   *int `json:"creditsRemaining,omitempty"`
				RateLimitRemaining int  `json:"rateLimitRemaining"`
				RetryAfterSeconds  *int `json:"retryAfterSeconds,omitempty"`
			}{
				Applies:            false,
				RateLimitRemaining: 0,
				RetryAfterSeconds:  &seconds,
			},
		}, err
	}

	if req.Language == "" {
		req.Language = content.Language
	}
	if req.RuntimeProfile == "" {
		req.RuntimeProfile = string(content.RuntimeProfile)
	}
	if len(req.Libraries) == 0 {
		req.Libraries = content.Libraries
	}
	runtimeProfile := normalizeRuntimeProfile(req.RuntimeProfile)
	if runtimeProfile == "" {
		runtimeProfile = defaultRuntimeProfileForLanguage(req.Language)
	}

	if req.Code == "" {
		return SubmissionReport{}, errors.New("code is required")
	}

	consumesQuota := content.Type == domain.ContentLab
	quotaRemaining := (*int)(nil)
	if consumesQuota {
		creditUser, ok, allowed := s.repo.ConsumeExecutionCredit(userID, executionQuotaMaxCredits, executionQuotaRefillAmount, executionQuotaRefillEvery)
		if !ok {
			return SubmissionReport{}, errors.New("user not found")
		}
		if !allowed {
			current := creditUser.ExecutionCredits
			quotaRemaining = &current
			return SubmissionReport{
				Quota: struct {
					Applies            bool `json:"applies"`
					CreditsRemaining   *int `json:"creditsRemaining,omitempty"`
					RateLimitRemaining int  `json:"rateLimitRemaining"`
					RetryAfterSeconds  *int `json:"retryAfterSeconds,omitempty"`
				}{
					Applies:            true,
					CreditsRemaining:   quotaRemaining,
					RateLimitRemaining: rateRemaining,
				},
			}, ErrExecutionQuotaExhausted
		}
		current := creditUser.ExecutionCredits
		quotaRemaining = &current
	}

	timeoutSeconds := content.ExecutionTimeoutSeconds
	if timeoutSeconds < 12 {
		timeoutSeconds = 12
	}
	if timeoutSeconds > 25 {
		timeoutSeconds = 25
	}
	started := time.Now()

	testCases := content.TestCases
	hasSyntheticTestCase := false

	// Always extract expectedOutput from metadata — it may supplement or replace testCases
	expectedOutput := ""
	if extraJSON := content.ExtraJSON(); len(extraJSON) > 0 {
		var extra map[string]interface{}
		if err := json.Unmarshal(extraJSON, &extra); err == nil {
			if eo, ok := extra["expectedOutput"].(string); ok {
				expectedOutput = eo
			}
		}
	}
	// Fall back to the value the frontend sent if the stored metadata is missing it
	if expectedOutput == "" && strings.TrimSpace(req.ExpectedOutput) != "" {
		expectedOutput = strings.TrimSpace(req.ExpectedOutput)
	}

	if len(testCases) == 0 {
		// No explicit test cases: use expectedOutput as single test case
		testCases = []domain.TestCase{{Input: "", ExpectedOutput: expectedOutput}}
		if expectedOutput == "" {
			hasSyntheticTestCase = true
		}
	} else if expectedOutput != "" {
		// Has both testCases and expectedOutput: add expectedOutput as an extra test case
		// only if it's not already covered by one of the existing test cases
		alreadyCovered := false
		for _, tc := range testCases {
			if strings.TrimSpace(tc.Input) == "" && normalizeOutput(tc.ExpectedOutput) == normalizeOutput(expectedOutput) {
				alreadyCovered = true
				break
			}
		}
		if !alreadyCovered {
			testCases = append(testCases, domain.TestCase{Input: "", ExpectedOutput: expectedOutput})
		}
	}
	testResults := make([]TestCaseResult, 0, len(testCases))
	passedCount := 0

	for _, tc := range testCases {
		// Pass "" for validation script in normal test case mode
		actual, err := s.execute(req.Language, runtimeProfile, req.Libraries, req.Code, tc.Input, "", timeoutSeconds)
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

	// Override with ValidationScript if provided
	if content.ValidationScript != "" {
		actual, err := s.execute(req.Language, runtimeProfile, req.Libraries, req.Code, "", content.ValidationScript, timeoutSeconds)
		if err != nil {
			testResults = []TestCaseResult{{Input: "Auditor Interno", Expected: "Exito", Actual: err.Error(), Passed: false}}
			passedCount = 0
			testCases = []domain.TestCase{{}} // Dummy array of 1 to simulate denominator
		} else {
			testResults = []TestCaseResult{{Input: "Auditor Interno", Expected: "Exito", Actual: actual, Passed: true}}
			passedCount = 1
			testCases = []domain.TestCase{{}} // Dummy array of 1 to simulate denominator
		}
	}

	score := 0
	if len(testCases) > 0 {
		score = int(float64(passedCount) / float64(len(testCases)) * 100)
	}
	passed := score == 100 && !hasSyntheticTestCase

	xpAwarded := s.applyProgress(userID, content, score)
	feedback := fmt.Sprintf("%d/%d casos correctos.", passedCount, len(testCases))
	if passed {
		feedback = "Validacion completa superada."
	}

	runtimeMS := time.Since(started).Milliseconds()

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
			"type":           string(content.Type),
			"score":          fmt.Sprintf("%d", score),
			"timeoutSeconds": fmt.Sprintf("%d", timeoutSeconds),
			"quota":          fmt.Sprintf("%t", consumesQuota),
			"runtimeMs":      fmt.Sprintf("%d", runtimeMS),
			"rateRemaining":  fmt.Sprintf("%d", rateRemaining),
			"runtimeProfile": string(runtimeProfile),
		},
		CreatedAt: time.Now(),
	})
	go s.checkAndAwardMilestones(userID)

	return SubmissionReport{
		Result:    result,
		TestCases: testResults,
		RuntimeMS: runtimeMS,
		TimeoutS:  timeoutSeconds,
		Quota: struct {
			Applies            bool `json:"applies"`
			CreditsRemaining   *int `json:"creditsRemaining,omitempty"`
			RateLimitRemaining int  `json:"rateLimitRemaining"`
			RetryAfterSeconds  *int `json:"retryAfterSeconds,omitempty"`
		}{
			Applies:            consumesQuota,
			CreditsRemaining:   quotaRemaining,
			RateLimitRemaining: rateRemaining,
		},
	}, nil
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

	newLevel := user.GlobalXP/100 + 1
	if newLevel > user.Level {
		user.Level = newLevel
	}

	lastDate := previousDate
	today := time.Now().Format("2006-01-02")
	if lastDate == "" {
		// First ever activity
		user.Streak = 1
	} else if lastDate == today {
		// Same day, already counted — ensure at least 1
		if user.Streak == 0 {
			user.Streak = 1
		}
	} else {
		// Check if lastDate was exactly yesterday
		yesterday := time.Now().AddDate(0, 0, -1).Format("2006-01-02")
		if lastDate == yesterday {
			user.Streak++
		} else {
			// Gap of 2+ days — reset streak
			user.Streak = 1
		}
	}

	s.repo.SaveUser(user)
	go s.checkAndAwardMilestones(userID)
	return xpAwarded
}

func (s *PlatformService) ListPosts(includeHidden bool, search string) []domain.CommunityPost {
	return s.repo.ListPosts(includeHidden, search)
}

func (s *PlatformService) GetPost(postID string) (domain.CommunityPost, bool) {
	post, ok := s.repo.GetPost(strings.TrimSpace(postID))
	if !ok || post.Hidden {
		return domain.CommunityPost{}, false
	}
	return post, true
}

func (s *PlatformService) CreatePost(userID, title, body, category string) (domain.CommunityPost, error) {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return domain.CommunityPost{}, errors.New("user not found")
	}

	title = strings.TrimSpace(title)
	body = strings.TrimSpace(body)
	normalizedCategory, err := normalizeCommunityCategory(category)
	if err != nil {
		return domain.CommunityPost{}, err
	}
	if len(title) < 4 || len(body) < 8 {
		return domain.CommunityPost{}, errors.New("invalid post content")
	}

	post := domain.CommunityPost{
		ID:        "post-" + uuid.NewString(),
		AuthorID:  userID,
		Author:    user.Name,
		Category:  normalizedCategory,
		Title:     title,
		Body:      body,
		CreatedAt: time.Now(),
	}
	post = s.repo.AddPost(post)

	s.repo.AddAuditLog(domain.AuditLog{ActorID: userID, Action: "create_post", Entity: "community_post", CreatedAt: time.Now()})
	if user.Role == domain.RoleUser {
		s.awardFlatXP(userID, communitySpeakThreadXP, nil, "community_speak_thread_xp", "community_post", post.ID, nil)
	}
	return post, nil
}

func (s *PlatformService) ListPostReplies(postID string) []domain.CommunityReply {
	return s.repo.ListPostReplies(strings.TrimSpace(postID))
}

func (s *PlatformService) CreatePostReply(userID, postID, body string) (domain.CommunityReply, error) {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return domain.CommunityReply{}, errors.New("user not found")
	}

	postID = strings.TrimSpace(postID)
	body = strings.TrimSpace(body)
	if postID == "" || len(body) < 2 {
		return domain.CommunityReply{}, errors.New("invalid reply content")
	}

	if _, ok := s.repo.GetPost(postID); !ok {
		return domain.CommunityReply{}, errors.New("post not found")
	}

	reply := domain.CommunityReply{
		ID:                 "reply-" + uuid.NewString(),
		PostID:             postID,
		AuthorID:           userID,
		Author:             user.Name,
		AuthorAvatarPreset: user.AvatarPreset,
		Body:               body,
		CreatedAt:          time.Now(),
	}

	stored, ok := s.repo.AddPostReply(reply)
	if !ok {
		return domain.CommunityReply{}, errors.New("post not found")
	}

	s.repo.AddAuditLog(domain.AuditLog{ActorID: userID, Action: "create_reply", Entity: "community_reply", EntityID: stored.ID, CreatedAt: time.Now()})
	if user.Role == domain.RoleUser {
		s.awardFlatXP(userID, communitySpeakThreadXP, nil, "community_speak_thread_xp", "community_reply", stored.ID, map[string]string{"postId": postID})
	}

	return stored, nil
}

func (s *PlatformService) VerifyReply(moderatorID, replyID string) (domain.CommunityReply, error) {
	moderator, ok := s.repo.GetUser(moderatorID)
	if !ok {
		return domain.CommunityReply{}, errors.New("user not found")
	}
	if moderator.Role != domain.RoleAdmin && moderator.Role != domain.RoleInstructor {
		return domain.CommunityReply{}, errors.New("insufficient role")
	}

	replyID = strings.TrimSpace(replyID)
	if replyID == "" {
		return domain.CommunityReply{}, errors.New("reply not found")
	}

	reply, ok := s.repo.GetReply(replyID)
	if !ok {
		return domain.CommunityReply{}, errors.New("reply not found")
	}
	if reply.AuthorID == moderatorID {
		return domain.CommunityReply{}, errors.New("cannot verify own reply")
	}
	if reply.VerifiedByMonitor {
		return domain.CommunityReply{}, errors.New("reply already verified")
	}

	now := time.Now()
	reply.VerifiedByMonitor = true
	reply.VerifiedBy = moderatorID
	reply.VerifiedAt = &now
	if !s.repo.UpdatePostReply(reply) {
		return domain.CommunityReply{}, errors.New("reply not found")
	}

	s.repo.AddAuditLog(domain.AuditLog{
		ActorID:  moderatorID,
		Action:   "verify_reply",
		Entity:   "community_reply",
		EntityID: reply.ID,
		Meta: map[string]string{
			"postId":   reply.PostID,
			"authorId": reply.AuthorID,
		},
		CreatedAt: now,
	})

	if reply.AuthorID != "" {
		if author, authorExists := s.repo.GetUser(reply.AuthorID); authorExists && author.Role == domain.RoleUser {
			if !s.hasAuditAction(reply.AuthorID, "verified_monitor_comment_xp", "community_reply", reply.ID) {
				s.awardFlatXP(reply.AuthorID, verifiedMonitorCommentXP, nil, "verified_monitor_comment_xp", "community_reply", reply.ID, map[string]string{
					"postId":    reply.PostID,
					"monitorId": moderatorID,
				})
			}
		}
	}

	return reply, nil
}

func (s *PlatformService) ReportPost(userID, postID, reason string) (domain.CommunityReport, error) {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return domain.CommunityReport{}, errors.New("user not found")
	}

	postID = strings.TrimSpace(postID)
	reason = strings.TrimSpace(reason)
	if postID == "" {
		return domain.CommunityReport{}, errors.New("post not found")
	}
	if reason == "" {
		reason = "Requiere revisión académica"
	}
	if len(reason) < 6 || len(reason) > 240 {
		return domain.CommunityReport{}, errors.New("invalid report reason")
	}

	post, ok := s.repo.GetPost(postID)
	if !ok {
		return domain.CommunityReport{}, errors.New("post not found")
	}
	if post.AuthorID == userID {
		return domain.CommunityReport{}, errors.New("cannot report own post")
	}

	openReports := s.repo.ListPostReports("open")
	for _, item := range openReports {
		if item.PostID == postID && item.ReporterID == userID {
			return domain.CommunityReport{}, errors.New("post already reported")
		}
	}

	report := domain.CommunityReport{
		PostID:     postID,
		ReporterID: userID,
		Reporter:   user.Name,
		Reason:     reason,
		Status:     "open",
		CreatedAt:  time.Now(),
	}

	stored, ok := s.repo.AddPostReport(report)
	if !ok {
		return domain.CommunityReport{}, errors.New("post not found")
	}

	s.repo.AddAuditLog(domain.AuditLog{ActorID: userID, Action: "report_post", Entity: "community_report", EntityID: stored.ID, CreatedAt: time.Now()})
	return stored, nil
}

func (s *PlatformService) ReportReply(userID, replyID, reason string) (domain.CommunityReport, error) {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return domain.CommunityReport{}, errors.New("user not found")
	}

	replyID = strings.TrimSpace(replyID)
	reason = strings.TrimSpace(reason)
	if replyID == "" {
		return domain.CommunityReport{}, errors.New("reply not found")
	}
	if reason == "" {
		reason = "Requiere revisión académica"
	}
	if len(reason) < 6 || len(reason) > 240 {
		return domain.CommunityReport{}, errors.New("invalid report reason")
	}

	reply, ok := s.repo.GetReply(replyID)
	if !ok {
		return domain.CommunityReport{}, errors.New("reply not found")
	}

	if reply.AuthorID == userID {
		return domain.CommunityReport{}, errors.New("cannot report own reply")
	}

	if _, ok := s.repo.GetPost(reply.PostID); !ok {
		return domain.CommunityReport{}, errors.New("post not found")
	}

	openReports := s.repo.ListPostReports("open")
	for _, item := range openReports {
		if item.ReplyID == replyID && item.ReporterID == userID {
			return domain.CommunityReport{}, errors.New("reply already reported")
		}
	}

	report := domain.CommunityReport{
		PostID:     reply.PostID,
		ReplyID:    reply.ID,
		ReporterID: userID,
		Reporter:   user.Name,
		Reason:     reason,
		Status:     "open",
		CreatedAt:  time.Now(),
	}

	stored, ok := s.repo.AddPostReport(report)
	if !ok {
		return domain.CommunityReport{}, errors.New("reply not found")
	}

	s.repo.AddAuditLog(domain.AuditLog{ActorID: userID, Action: "report_reply", Entity: "community_report", EntityID: stored.ID, CreatedAt: time.Now()})
	return stored, nil
}

func (s *PlatformService) ListOpenPostReports() []domain.CommunityReport {
	return s.repo.ListPostReports("open")
}

func (s *PlatformService) ReviewPostReport(actorID, reportID, decision string) (domain.CommunityReport, error) {
	if _, ok := s.repo.GetUser(actorID); !ok {
		return domain.CommunityReport{}, errors.New("user not found")
	}

	reportID = strings.TrimSpace(reportID)
	if reportID == "" {
		return domain.CommunityReport{}, errors.New("report not found")
	}

	report, ok := s.repo.GetPostReport(reportID)
	if !ok {
		return domain.CommunityReport{}, errors.New("report not found")
	}
	if strings.ToLower(strings.TrimSpace(report.Status)) != "open" {
		return domain.CommunityReport{}, errors.New("report already processed")
	}

	normalizedDecision := strings.ToLower(strings.TrimSpace(decision))
	if normalizedDecision != "resolved" && normalizedDecision != "dismissed" {
		return domain.CommunityReport{}, errors.New("invalid review decision")
	}

	now := time.Now()
	report.Status = normalizedDecision
	report.ReviewedBy = actorID
	report.ReviewedAt = &now

	if ok := s.repo.UpdatePostReport(report); !ok {
		return domain.CommunityReport{}, errors.New("report not found")
	}

	auditAction := "resolve_post_report"
	if normalizedDecision == "dismissed" {
		auditAction = "dismiss_post_report"
	}
	s.repo.AddAuditLog(domain.AuditLog{ActorID: actorID, Action: auditAction, Entity: "community_report", EntityID: report.ID, CreatedAt: now})
	return report, nil
}

func (s *PlatformService) ListReportHistory(status string, days int) ([]domain.CommunityReport, error) {
	normalizedStatus := strings.ToLower(strings.TrimSpace(status))
	statusFilter := ""
	if normalizedStatus == "" || normalizedStatus == "all" {
		statusFilter = ""
	} else if normalizedStatus == "resolved" || normalizedStatus == "dismissed" {
		statusFilter = normalizedStatus
	} else {
		return nil, errors.New("invalid report status filter")
	}

	if days <= 0 || days > 365 {
		return nil, errors.New("invalid report history window")
	}

	items := s.repo.ListPostReports(statusFilter)
	cutoff := time.Now().Add(-time.Duration(days) * 24 * time.Hour)
	result := make([]domain.CommunityReport, 0, len(items))
	for _, item := range items {
		reference := reportReferenceTime(item)
		if reference.Before(cutoff) {
			continue
		}
		result = append(result, item)
	}

	sort.Slice(result, func(i, j int) bool {
		iRef := reportReferenceTime(result[i])
		jRef := reportReferenceTime(result[j])
		if iRef.Equal(jRef) {
			return result[i].CreatedAt.After(result[j].CreatedAt)
		}
		return iRef.After(jRef)
	})

	return result, nil
}

func (s *PlatformService) ListUsers() []domain.User {
	users := s.repo.ListUsers()
	result := make([]domain.User, 0, len(users))
	for _, user := range users {
		result = append(result, sanitizeUser(user))
	}
	return result
}

func (s *PlatformService) ListMonitorAccounts() []domain.User {
	users := s.repo.ListUsers()
	result := make([]domain.User, 0)
	for _, user := range users {
		if user.Role != domain.RoleInstructor {
			continue
		}
		user = s.ensureUsername(user)
		result = append(result, sanitizeUser(user))
	}

	sort.Slice(result, func(i, j int) bool {
		return strings.ToLower(strings.TrimSpace(result[i].Username)) < strings.ToLower(strings.TrimSpace(result[j].Username))
	})

	return result
}

func (s *PlatformService) CreateUser(actorID string, req AdminCreateUserRequest) (domain.User, error) {
	if _, ok := s.repo.GetUser(actorID); !ok {
		return domain.User{}, errors.New("actor not found")
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	if email == "" {
		return domain.User{}, errors.New("invalid email")
	}
	if _, err := netmail.ParseAddress(email); err != nil {
		return domain.User{}, errors.New("invalid email")
	}

	for _, u := range s.repo.ListUsers() {
		if strings.ToLower(strings.TrimSpace(u.Email)) == email {
			return domain.User{}, errors.New("email already in use")
		}
	}

	username := strings.TrimSpace(req.Username)
	if username == "" {
		return domain.User{}, errors.New("invalid username")
	}
	for _, u := range s.repo.ListUsers() {
		if strings.ToLower(strings.TrimSpace(u.Username)) == strings.ToLower(username) {
			return domain.User{}, errors.New("username already in use")
		}
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return domain.User{}, err
	}

	roleStr := strings.TrimSpace(req.Role)
	if roleStr == "" {
		roleStr = string(domain.RoleUser)
	}
	planStr := strings.TrimSpace(req.Plan)
	if planStr == "" {
		planStr = string(domain.PlanBase)
	}

	user := domain.User{
		ID:              uuid.New().String(),
		Name:            strings.TrimSpace(req.Name),
		Username:        username,
		Email:           email,
		Password:        string(hash),
		Role:            domain.Role(roleStr),
		Plan:            normalizePlan(domain.Plan(planStr)),
		PlanExpiresAt:   req.PlanExpiresAt,
		IsActive:        true,
		DomainXP:        make(map[string]int),
		Skills:          make(map[string]int),
		Level:           1,
		Achievements:    []string{},
		UnlockedItems:   []string{},
		EquippedBadges:  []string{},
		MonitorCourseIDs: []string{},
	}

	s.repo.SaveUser(user)

	s.audit(actorID, "create_user", "user", user.ID)

	return sanitizeUser(user), nil
}


func (s *PlatformService) CreateMonitorAccount(actorID string, req AdminCreateMonitorRequest) (domain.User, error) {
	if _, ok := s.repo.GetUser(actorID); !ok {
		return domain.User{}, errors.New("user not found")
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	if email == "" {
		return domain.User{}, errors.New("invalid email")
	}
	if _, err := netmail.ParseAddress(email); err != nil {
		return domain.User{}, errors.New("invalid email")
	}
	if _, exists := s.repo.GetUserByEmail(email); exists {
		return domain.User{}, errors.New("email already in use")
	}

	requestedUsername := normalizeUsername(strings.TrimSpace(req.Username))
	if requestedUsername != "" {
		if !isUsernameFormatValid(requestedUsername) {
			return domain.User{}, errors.New("invalid username")
		}
		if owner, exists := s.repo.GetUserByUsername(requestedUsername); exists && owner.ID != "" {
			return domain.User{}, errors.New("username already in use")
		}
	}

	username, err := s.resolveAvailableUsername(requestedUsername, email)
	if err != nil {
		return domain.User{}, err
	}

	links, linksErr := normalizeProfileLinks(req.Links)
	if linksErr != nil {
		return domain.User{}, linksErr
	}

	avatarPreset := req.AvatarPreset
	if avatarPreset < 0 || avatarPreset >= avatarPresetCount || isShopIconAvatarPreset(avatarPreset) {
		avatarPreset = defaultBaseAvatarPreset
	}

	if req.HoursTaught < 0 {
		return domain.User{}, errors.New("invalid taught hours")
	}

	hashed, hashErr := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if hashErr != nil {
		return domain.User{}, hashErr
	}

	name := normalizeProfileName(req.Name)
	if name == "" {
		name = username
	}

	monitor := domain.User{
		ID:               "u-" + uuid.New().String(),
		Name:             name,
		Username:         username,
		University:       normalizeProfileUniversity(req.University),
		Bio:              normalizeProfileBio(req.Bio),
		Links:            links,
		Email:            email,
		AvatarPreset:     avatarPreset,
		Password:         string(hashed),
		Role:             domain.RoleInstructor,
		Plan:             "",
		IsActive:         true,
		MonitorCourseIDs: normalizeMonitorCourseIDs(req.CourseIDs),
		HoursTaught:      req.HoursTaught,
		GlobalXP:         0,
		DomainXP:         map[string]int{},
		Level:            1,
		Streak:           0,
		Achievements:     []string{"Cuenta monitor creada"},
		UnlockedItems:    []string{},
		EquippedFrame:    "",
		EquippedIcon:     "",
		EquippedBadges:   []string{},
	}

	s.repo.SaveUser(monitor)
	s.audit(actorID, "create_monitor_account", "user", monitor.ID)

	return sanitizeUser(monitor), nil
}

func (s *PlatformService) UpdateMonitorAccount(actorID, monitorID string, req AdminUpdateMonitorRequest) (domain.User, error) {
	if _, ok := s.repo.GetUser(actorID); !ok {
		return domain.User{}, errors.New("user not found")
	}

	monitorID = strings.TrimSpace(monitorID)
	if monitorID == "" {
		return domain.User{}, errors.New("monitor not found")
	}

	monitor, ok := s.repo.GetUser(monitorID)
	if !ok {
		return domain.User{}, errors.New("monitor not found")
	}
	if monitor.Role != domain.RoleInstructor {
		return domain.User{}, errors.New("user is not a monitor")
	}

	if req.Username != nil {
		username := normalizeUsername(strings.TrimSpace(*req.Username))
		if !isUsernameFormatValid(username) {
			return domain.User{}, errors.New("invalid username")
		}
		if owner, exists := s.repo.GetUserByUsername(username); exists && owner.ID != monitor.ID {
			return domain.User{}, errors.New("username already in use")
		}
		monitor.Username = username
		if strings.TrimSpace(monitor.Name) == "" {
			monitor.Name = username
		}
	}

	if req.Email != nil {
		email := strings.ToLower(strings.TrimSpace(*req.Email))
		if email == "" {
			return domain.User{}, errors.New("invalid email")
		}
		if _, err := netmail.ParseAddress(email); err != nil {
			return domain.User{}, errors.New("invalid email")
		}
		if owner, exists := s.repo.GetUserByEmail(email); exists && owner.ID != monitor.ID {
			return domain.User{}, errors.New("email already in use")
		}
		monitor.Email = email
	}

	if req.Password != nil {
		password := strings.TrimSpace(*req.Password)
		if password == "" {
			return domain.User{}, errors.New("password cannot be empty")
		}
		hashed, err := bcrypt.GenerateFromPassword([]byte(password), 12)
		if err != nil {
			return domain.User{}, err
		}
		monitor.Password = string(hashed)
	}

	if req.Name != nil {
		name := normalizeProfileName(*req.Name)
		if name == "" {
			name = monitor.Username
		}
		monitor.Name = name
	}

	if req.University != nil {
		monitor.University = normalizeProfileUniversity(*req.University)
	}

	if req.Bio != nil {
		monitor.Bio = normalizeProfileBio(*req.Bio)
	}

	if req.Links != nil {
		links, linksErr := normalizeProfileLinks(*req.Links)
		if linksErr != nil {
			return domain.User{}, linksErr
		}
		monitor.Links = links
	}

	if req.AvatarPreset != nil {
		if *req.AvatarPreset < 0 || *req.AvatarPreset >= avatarPresetCount {
			return domain.User{}, errors.New("invalid avatar preset")
		}
		if isShopIconAvatarPreset(*req.AvatarPreset) {
			return domain.User{}, errors.New("avatar preset locked: unlock in shop")
		}
		monitor.AvatarPreset = *req.AvatarPreset
	}

	if req.CourseIDs != nil {
		monitor.MonitorCourseIDs = normalizeMonitorCourseIDs(*req.CourseIDs)
	}

	if req.HoursTaught != nil {
		if *req.HoursTaught < 0 {
			return domain.User{}, errors.New("invalid taught hours")
		}
		monitor.HoursTaught = *req.HoursTaught
	}

	monitor.Plan = ""

	s.repo.SaveUser(monitor)
	s.audit(actorID, "update_monitor_account", "user", monitor.ID)

	return sanitizeUser(monitor), nil
}

func (s *PlatformService) DeleteMonitorAccount(actorID, monitorID string) error {
	actorID = strings.TrimSpace(actorID)
	if actorID == "" {
		return errors.New("user not found")
	}
	if _, ok := s.repo.GetUser(actorID); !ok {
		return errors.New("user not found")
	}

	monitorID = strings.TrimSpace(monitorID)
	if monitorID == "" {
		return errors.New("monitor not found")
	}
	if monitorID == actorID {
		return errors.New("cannot delete your own account")
	}

	monitor, ok := s.repo.GetUser(monitorID)
	if !ok {
		return errors.New("monitor not found")
	}
	if monitor.Role != domain.RoleInstructor {
		return errors.New("user is not a monitor")
	}

	if _, updated := s.repo.SetUserActive(monitorID, false); !updated {
		return errors.New("monitor not found")
	}

	s.audit(actorID, "deactivate_monitor_account", "user", monitorID)
	return nil
}

func (s *PlatformService) SetUserAccountActive(actorID, targetUserID string, isActive bool) (domain.User, error) {
	actorID = strings.TrimSpace(actorID)
	if actorID == "" {
		return domain.User{}, errors.New("user not found")
	}
	actor, ok := s.repo.GetUser(actorID)
	if !ok {
		return domain.User{}, errors.New("user not found")
	}
	if actor.Role != domain.RoleAdmin {
		return domain.User{}, errors.New("insufficient role")
	}

	targetUserID = strings.TrimSpace(targetUserID)
	if targetUserID == "" {
		return domain.User{}, errors.New("target user not found")
	}
	target, ok := s.repo.GetUser(targetUserID)
	if !ok {
		return domain.User{}, errors.New("target user not found")
	}
	if target.ID == actorID {
		return domain.User{}, errors.New("cannot modify your own account status")
	}
	if target.Role == domain.RoleAdmin {
		return domain.User{}, errors.New("cannot modify admin account status")
	}

	updated, saved := s.repo.SetUserActive(targetUserID, isActive)
	if !saved {
		return domain.User{}, errors.New("target user not found")
	}

	if isActive {
		s.audit(actorID, "activate_user_account", "user", targetUserID)
	} else {
		s.audit(actorID, "deactivate_user_account", "user", targetUserID)
	}

	updated = s.ensureUsername(updated)
	return sanitizeUser(updated), nil
}

func (s *PlatformService) UpdateUserPlan(actorID, targetUserID string, planStr string, expiresAt *time.Time) (domain.User, error) {
	actorID = strings.TrimSpace(actorID)
	if actorID == "" {
		return domain.User{}, errors.New("user not found")
	}
	actor, ok := s.repo.GetUser(actorID)
	if !ok {
		return domain.User{}, errors.New("user not found")
	}
	if actor.Role != domain.RoleAdmin {
		return domain.User{}, errors.New("insufficient role")
	}

	targetUserID = strings.TrimSpace(targetUserID)
	if targetUserID == "" {
		return domain.User{}, errors.New("target user not found")
	}
	target, ok := s.repo.GetUser(targetUserID)
	if !ok {
		return domain.User{}, errors.New("target user not found")
	}

	normPlan := normalizePlan(domain.Plan(strings.TrimSpace(planStr)))
	target.Plan = normPlan
	target.PlanExpiresAt = expiresAt

	s.repo.SaveUser(target)

	meta := map[string]string{
		"plan": string(normPlan),
	}
	if expiresAt != nil {
		meta["planExpiresAt"] = expiresAt.Format(time.RFC3339)
	}
	s.auditWithMeta(actorID, "update_user_plan", "user", targetUserID, meta)

	target = s.ensureUsername(target)
	return sanitizeUser(target), nil
}

var ErrAccountDeletionFailed = errors.New("account deletion failed")

func (s *PlatformService) PermanentlyDeleteUserAccount(actorID, targetUserID string) error {
	actorID = strings.TrimSpace(actorID)
	if actorID == "" {
		return errors.New("user not found")
	}
	actor, ok := s.repo.GetUser(actorID)
	if !ok {
		return errors.New("user not found")
	}
	if actor.Role != domain.RoleAdmin {
		return errors.New("insufficient role")
	}

	targetUserID = strings.TrimSpace(targetUserID)
	if targetUserID == "" {
		return errors.New("target user not found")
	}
	target, ok := s.repo.GetUser(targetUserID)
	if !ok {
		return errors.New("target user not found")
	}
	if target.ID == actorID {
		return errors.New("cannot delete your own account")
	}
	if target.Role == domain.RoleAdmin {
		return errors.New("cannot delete admin account")
	}

	deleted, err := s.repo.HardDeleteUser(targetUserID)
	if err != nil {
		return fmt.Errorf("%w: %v", ErrAccountDeletionFailed, err)
	}
	if !deleted {
		return errors.New("target user not found")
	}

	s.audit(actorID, "hard_delete_user_account", "user", targetUserID)
	return nil
}

func (s *PlatformService) ListMonitorPerformance() []MonitorPerformance {
	monitors := s.ListMonitorAccounts()
	if len(monitors) == 0 {
		return []MonitorPerformance{}
	}

	learnerCourseSet := map[string]map[string]bool{}
	for _, user := range s.repo.ListUsers() {
		if user.Role != domain.RoleUser {
			continue
		}
		courseSet := map[string]bool{}
		for _, progress := range s.repo.ListCourseProgressByUser(user.ID) {
			courseID := strings.TrimSpace(progress.CourseID)
			if courseID == "" {
				continue
			}
			courseSet[courseID] = true
		}
		learnerCourseSet[user.ID] = courseSet
	}

	result := make([]MonitorPerformance, 0, len(monitors))
	for _, monitor := range monitors {
		courseIDs := normalizeMonitorCourseIDs(monitor.MonitorCourseIDs)
		courseSet := map[string]bool{}
		for _, courseID := range courseIDs {
			courseSet[courseID] = true
		}

		students := map[string]bool{}
		for learnerID, learnerCourses := range learnerCourseSet {
			for courseID := range courseSet {
				if learnerCourses[courseID] {
					students[learnerID] = true
					break
				}
			}
		}

		hoursTaught := monitor.HoursTaught
		result = append(result, MonitorPerformance{
			MonitorID:                 monitor.ID,
			Name:                      monitor.Name,
			Username:                  monitor.Username,
			Plan:                      string(monitor.Plan),
			HoursTaught:               hoursTaught,
			CourseIDs:                 courseIDs,
			CourseCount:               len(courseIDs),
			StudentsInDesignedCourses: len(students),
		})
	}

	sort.Slice(result, func(i, j int) bool {
		if result[i].HoursTaught == result[j].HoursTaught {
			if result[i].StudentsInDesignedCourses == result[j].StudentsInDesignedCourses {
				return strings.ToLower(result[i].Username) < strings.ToLower(result[j].Username)
			}
			return result[i].StudentsInDesignedCourses > result[j].StudentsInDesignedCourses
		}
		return result[i].HoursTaught > result[j].HoursTaught
	})

	return result
}

func (s *PlatformService) SubmitProposal(authorID string, req ProposalSubmissionRequest) (domain.ContentProposal, error) {
	user, ok := s.repo.GetUser(authorID)
	if !ok {
		return domain.ContentProposal{}, errors.New("user not found")
	}

	target := domain.ProposalTarget(strings.ToLower(strings.TrimSpace(req.Target)))
	if !isSupportedProposalTarget(target) {
		return domain.ContentProposal{}, errors.New("invalid proposal target")
	}

	operation := normalizeProposalOperation(req.Operation)
	if !isSupportedProposalOperation(operation) {
		return domain.ContentProposal{}, errors.New("invalid lms request operation")
	}

	entityID := resolveProposalEntityID(req, target)
	if entityID == "" {
		return domain.ContentProposal{}, errors.New("missing entity id")
	}

	title := strings.TrimSpace(req.Title)
	if len(title) < 6 || len(title) > 120 {
		return domain.ContentProposal{}, errors.New("invalid proposal title")
	}

	summary := strings.TrimSpace(req.Summary)
	if len(summary) < 12 || len(summary) > 800 {
		return domain.ContentProposal{}, errors.New("invalid proposal summary")
	}

	proposal := domain.ContentProposal{
		ID:         "prop-" + uuid.New().String()[:8],
		AuthorID:   user.ID,
		AuthorName: userDisplayName(user),
		AuthorRole: user.Role,
		Target:     target,
		Operation:  operation,
		EntityID:   entityID,
		Title:      title,
		Summary:    summary,
		Status:     domain.ProposalStatusPending,
		CreatedAt:  time.Now(),
		UpdatedAt:  time.Now(),
	}

	if err := attachProposalPayload(&proposal, req); err != nil {
		return domain.ContentProposal{}, err
	}

	stored := s.repo.CreateProposal(proposal)
	s.audit(authorID, "submit_content_request", "content_request", stored.ID)
	return stored, nil
}

func (s *PlatformService) ListMyProposals(authorID, status string) []domain.ContentProposal {
	return s.repo.ListProposalsByAuthor(authorID, status)
}

func (s *PlatformService) ListProposals(status string) []domain.ContentProposal {
	return s.repo.ListProposals(status)
}

func (s *PlatformService) ReviewProposal(actorID, proposalID, decision, note string) (domain.ContentProposal, error) {
	// Applying a proposal changes catalog state and its status. Serialize the
	// transition so a double click or two admin requests cannot apply it twice.
	s.proposalReviewMu.Lock()
	defer s.proposalReviewMu.Unlock()

	if _, ok := s.repo.GetUser(actorID); !ok {
		return domain.ContentProposal{}, errors.New("user not found")
	}

	proposalID = strings.TrimSpace(proposalID)
	if proposalID == "" {
		return domain.ContentProposal{}, errors.New("proposal not found")
	}

	proposal, ok := s.repo.GetProposal(proposalID)
	if !ok {
		return domain.ContentProposal{}, errors.New("proposal not found")
	}
	if proposal.Status != domain.ProposalStatusPending {
		return domain.ContentProposal{}, ErrProposalAlreadyReviewed
	}

	reviewDecision := strings.ToLower(strings.TrimSpace(decision))
	if reviewDecision != string(domain.ProposalStatusApproved) && reviewDecision != string(domain.ProposalStatusRejected) {
		return domain.ContentProposal{}, errors.New("invalid proposal decision")
	}

	if reviewDecision == string(domain.ProposalStatusApproved) {
		if err := s.applyApprovedProposal(proposal); err != nil {
			return domain.ContentProposal{}, err
		}
	}

	now := time.Now()
	proposal.Status = domain.ProposalStatus(reviewDecision)
	proposal.ReviewedBy = actorID
	proposal.ReviewedAt = &now
	proposal.ReviewNote = strings.TrimSpace(note)
	proposal.UpdatedAt = now

	if ok := s.repo.UpdateProposal(proposal); !ok {
		return domain.ContentProposal{}, errors.New("proposal not found")
	}

	action := "reject_content_request"
	if proposal.Status == domain.ProposalStatusApproved {
		action = "approve_content_request"
	}
	s.audit(actorID, action, "content_request", proposal.ID)
	return proposal, nil
}

func (s *PlatformService) GetAuthRateLimitConfig() domain.AuthRateLimitConfig {
	cfg := s.repo.GetAuthRateLimitConfig()
	if cfg.WindowSeconds <= 0 {
		cfg.WindowSeconds = 300
	}
	if cfg.MaxEvents <= 0 {
		cfg.MaxEvents = 20
	}
	return cfg
}

func (s *PlatformService) UpdateAuthRateLimitConfig(actorID string, cfg domain.AuthRateLimitConfig) (domain.AuthRateLimitConfig, error) {
	if _, ok := s.repo.GetUser(actorID); !ok {
		return domain.AuthRateLimitConfig{}, errors.New("user not found")
	}
	if cfg.WindowSeconds < 30 || cfg.WindowSeconds > 3600 {
		return domain.AuthRateLimitConfig{}, errors.New("invalid rate limit window")
	}
	if cfg.MaxEvents < 3 || cfg.MaxEvents > 500 {
		return domain.AuthRateLimitConfig{}, errors.New("invalid rate limit max events")
	}

	s.repo.SetAuthRateLimitConfig(cfg)
	s.audit(actorID, "update_auth_rate_limit", "rate_limit", "auth")
	return cfg, nil
}

func (s *PlatformService) UpsertLearningPath(actorID string, item domain.LearningPath) {
	s.repo.UpsertLearningPath(item)
	s.audit(actorID, "upsert_learning_path", "learning_path", item.ID)
}

func (s *PlatformService) DeleteLearningPath(id string) error {
	return s.repo.DeleteLearningPath(id)
}

func (s *PlatformService) UpsertGuidedCourse(actorID string, item domain.GuidedCourse) {
	s.repo.UpsertGuidedCourse(item)
	s.audit(actorID, "upsert_guided_course", "guided_course", item.ID)
	// Ensure metadata exists; if not, create an empty placeholder to avoid "Próximamente" UI
	if _, ok := s.repo.GetCourseMetadata(item.ID); !ok {
		emptyMeta := domain.CourseMetadata{
			CourseID:               item.ID,
			WhatYouWillLearn:       []string{},
			Skills:                 []string{},
			EstimatedDurationHours: 0,
			Level:                  "",
		}
		s.repo.UpsertCourseMetadata(emptyMeta)
	}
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

func (s *PlatformService) GetContentCatalog() ([]byte, bool) {
	return s.repo.GetContentCatalog()
}

func (s *PlatformService) ReplaceContentCatalog(actorID string, payload []byte) error {
	if len(payload) == 0 {
		return errors.New("invalid payload")
	}
	var courses []map[string]interface{}
	if json.Unmarshal(payload, &courses) == nil {
		for _, c := range courses {
			classes, _ := c["classes"].([]interface{})
			for _, cl := range classes {
				cls, _ := cl.(map[string]interface{})
				activities, _ := cls["activities"].([]interface{})
				for _, a := range activities {
					act, _ := a.(map[string]interface{})
					rc, hasRC := act["readingContent"]
					rcStr, _ := rc.(string)
					if hasRC {
						log.Printf("[CATALOG_SAVE] activity %s readingContent present=%v len=%d", act["id"], rcStr != "", len(rcStr))
					} else {
						log.Printf("[CATALOG_SAVE] activity %s readingContent MISSING from payload", act["id"])
					}
				}
			}

			// Sync whatYouWillLearn, skills and estimatedHours into course_metadata so
			// the public CourseInfo page always reflects the latest catalog values.
			courseID, _ := c["id"].(string)
			courseID = strings.TrimSpace(courseID)
			if courseID == "" {
				continue
			}

			// Extract whatYouWillLearn
			var whatYouWillLearn []string
			if raw, ok := c["whatYouWillLearn"].([]interface{}); ok {
				for _, v := range raw {
					if s, ok := v.(string); ok && strings.TrimSpace(s) != "" {
						whatYouWillLearn = append(whatYouWillLearn, s)
					}
				}
			}

			// Extract skills
			var skills []string
			if raw, ok := c["skills"].([]interface{}); ok {
				for _, v := range raw {
					if s, ok := v.(string); ok && strings.TrimSpace(s) != "" {
						skills = append(skills, s)
					}
				}
			}

			// Extract estimatedHours (catalog stores it as estimatedHours)
			var estimatedHours float64
			switch v := c["estimatedHours"].(type) {
			case float64:
				estimatedHours = v
			case int:
				estimatedHours = float64(v)
			}

			// Extract level
			level, _ := c["level"].(string)
			if level == "" {
				level = string(domain.CourseLevelIntermediate)
			}

			// Only upsert if there is actual content to write
			if len(whatYouWillLearn) > 0 || len(skills) > 0 {
				existing, exists := s.repo.GetCourseMetadata(courseID)
				meta := domain.CourseMetadata{
					CourseID:               courseID,
					WhatYouWillLearn:       whatYouWillLearn,
					Skills:                 skills,
					EstimatedDurationHours: estimatedHours,
					Level:                  domain.CourseLevel(strings.ToLower(strings.TrimSpace(level))),
					UpdatedAt:              time.Now(),
				}
				if exists {
					// Preserve existing rating data
					meta.RatingAverage = existing.RatingAverage
					meta.RatingCount = existing.RatingCount
				}
				s.repo.UpsertCourseMetadata(meta)
				log.Printf("[CATALOG_SYNC] synced metadata for course %s (learn=%d skills=%d)", courseID, len(whatYouWillLearn), len(skills))
			}
		}
	}
	s.repo.ReplaceContentCatalog(payload)
	s.repo.AppendContentCatalogVersion(actorID, payload)
	s.audit(actorID, "replace_content_catalog", "lms_catalog", "default")
	return nil
}

func (s *PlatformService) ListContentCatalogVersions(limit int) []domain.ContentCatalogVersion {
	return s.repo.ListContentCatalogVersions(limit)
}

func (s *PlatformService) GetContentCatalogState() domain.ContentCatalogState {
	return s.repo.GetContentCatalogState()
}

func (s *PlatformService) PublishContentCatalogVersion(actorID string, expectedPublishedVersion, version int, reason string) error {
	if version <= 0 {
		return errors.New("invalid version")
	}
	reason = strings.TrimSpace(reason)
	if len(reason) < 12 {
		return errors.New("release reason must have at least 12 characters")
	}

	state := s.repo.GetContentCatalogState()
	if expectedPublishedVersion != state.PublishedVersion {
		return errors.New("stale release state, refresh before publishing")
	}
	if version == state.PublishedVersion {
		return errors.New("version already published")
	}
	if ok := s.repo.SetPublishedContentCatalogVersion(version); !ok {
		return errors.New("version not found")
	}
	s.auditWithMeta(actorID, "publish_content_catalog_version", "lms_catalog", fmt.Sprintf("v%d", version), map[string]string{
		"previousPublishedVersion": strconv.Itoa(state.PublishedVersion),
		"newPublishedVersion":      strconv.Itoa(version),
		"latestVersion":            strconv.Itoa(state.LatestVersion),
		"reason":                   reason,
	})

	// Sync all published courses from the current catalog to structured tables
	catalog, ok := s.repo.GetContentCatalog()
	if ok {
		var courses []map[string]interface{}
		if err := json.Unmarshal(catalog, &courses); err == nil {
			for _, course := range courses {
				status, _ := course["status"].(string)
				if status == "published" {
					if err := s.syncCourseFromCatalog(course); err != nil {
						log.Printf("publish: failed to sync course %v: %v", course["id"], err)
					}
				}
			}
		}
	}

	return nil
}

func (s *PlatformService) RollbackContentCatalogVersion(actorID string, expectedPublishedVersion, version int, reason string) error {
	if version <= 0 {
		return errors.New("invalid version")
	}
	reason = strings.TrimSpace(reason)
	if len(reason) < 12 {
		return errors.New("rollback reason must have at least 12 characters")
	}

	state := s.repo.GetContentCatalogState()
	if expectedPublishedVersion != state.PublishedVersion {
		return errors.New("stale release state, refresh before rollback")
	}
	if state.PublishedVersion == 0 {
		return errors.New("cannot rollback without a published version")
	}
	if version == state.PublishedVersion {
		return errors.New("target version is already published")
	}

	item, ok := s.repo.GetContentCatalogVersion(version)
	if !ok {
		return errors.New("version not found")
	}
	s.repo.ReplaceContentCatalog(item.Payload)
	if ok := s.repo.SetPublishedContentCatalogVersion(version); !ok {
		return errors.New("version not found")
	}
	s.auditWithMeta(actorID, "rollback_content_catalog_version", "lms_catalog", fmt.Sprintf("v%d", version), map[string]string{
		"previousPublishedVersion": strconv.Itoa(state.PublishedVersion),
		"newPublishedVersion":      strconv.Itoa(version),
		"latestVersion":            strconv.Itoa(state.LatestVersion),
		"reason":                   reason,
	})
	return nil
}

func (s *PlatformService) CompareContentCatalogVersions(baseVersion, targetVersion int) (ContentCatalogComparison, error) {
	if baseVersion <= 0 || targetVersion <= 0 {
		return ContentCatalogComparison{}, errors.New("invalid version")
	}

	base, ok := s.repo.GetContentCatalogVersion(baseVersion)
	if !ok {
		return ContentCatalogComparison{}, errors.New("base version not found")
	}
	target, ok := s.repo.GetContentCatalogVersion(targetVersion)
	if !ok {
		return ContentCatalogComparison{}, errors.New("target version not found")
	}

	baseSnap, baseByCourse := parseContentCatalogSnapshot(base.Payload)
	targetSnap, targetByCourse := parseContentCatalogSnapshot(target.Payload)

	added := []string{}
	removed := []string{}
	modified := []string{}

	for id, targetHash := range targetByCourse {
		baseHash, exists := baseByCourse[id]
		if !exists {
			added = append(added, id)
			continue
		}
		if baseHash != targetHash {
			modified = append(modified, id)
		}
	}

	for id := range baseByCourse {
		if _, exists := targetByCourse[id]; !exists {
			removed = append(removed, id)
		}
	}

	sort.Strings(added)
	sort.Strings(removed)
	sort.Strings(modified)

	return ContentCatalogComparison{
		BaseVersion:       baseVersion,
		TargetVersion:     targetVersion,
		Base:              baseSnap,
		Target:            targetSnap,
		AddedCourseIDs:    added,
		RemovedCourseIDs:  removed,
		ModifiedCourseIDs: modified,
	}, nil
}

func parseContentCatalogSnapshot(raw []byte) (ContentCatalogSnapshot, map[string]string) {
	if len(raw) == 0 {
		return ContentCatalogSnapshot{}, map[string]string{}
	}

	var courses []map[string]interface{}
	if err := json.Unmarshal(raw, &courses); err != nil {
		return ContentCatalogSnapshot{}, map[string]string{}
	}

	snapshot := ContentCatalogSnapshot{CourseCount: len(courses)}
	fingerprints := make(map[string]string, len(courses))

	for _, course := range courses {
		id, _ := course["id"].(string)
		classesRaw, _ := course["classes"].([]interface{})
		snapshot.ClassCount += len(classesRaw)

		for _, classItem := range classesRaw {
			classMap, ok := classItem.(map[string]interface{})
			if !ok {
				continue
			}
			activitiesRaw, _ := classMap["activities"].([]interface{})
			snapshot.ActivityCount += len(activitiesRaw)
		}

		serialized, err := json.Marshal(course)
		if err != nil || id == "" {
			continue
		}
		hash := fnv.New64a()
		_, _ = hash.Write(serialized)
		fingerprints[id] = fmt.Sprintf("%x", hash.Sum64())
	}

	return snapshot, fingerprints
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

func (s *PlatformService) ListAuditLogsFiltered(action string, days, limit int) []domain.AuditLog {
	since := time.Now().AddDate(0, 0, -days)
	logs := s.repo.ListAuditLogsByAction(action, since, limit)
	if logs == nil {
		return []domain.AuditLog{}
	}
	return logs
}

func (s *PlatformService) GetMonthlyCosts() domain.MonthlyCostsConfig {
	return s.repo.GetMonthlyCosts()
}

func (s *PlatformService) UpdateMonthlyCosts(c domain.MonthlyCostsConfig) {
	s.repo.SetMonthlyCosts(c)
}

func (s *PlatformService) GetAdminTimeSeries(months int) domain.AdminTimeSeries {
	since := time.Now().AddDate(0, -months, 0)
	revenue := s.repo.GetMonthlyRevenue(since)
	registrations := s.repo.GetMonthlyUserRegistrations(since)
	planDist := s.repo.GetPlanDistribution()
	paymentSummary := s.repo.GetPaymentSummaryByStatus()
	totalSessions, avgFill := s.repo.GetMentoringSessionStats()
	dau := s.repo.CountActiveUsers(time.Now().AddDate(0, 0, -1))
	mau := s.repo.CountActiveUsers(time.Now().AddDate(0, -1, 0))
	topCourses := s.repo.GetCourseEnrollmentStats()
	clientErrs := s.repo.CountClientErrorsByRoute(time.Now().AddDate(0, 0, -30))

	// Churn rate: expired plans / total paid users
	expired := s.repo.CountExpiredPlans()
	paid := s.repo.CountPaidUsers()
	churn := 0.0
	if paid > 0 {
		churn = float64(expired) / float64(paid+expired) * 100
	}

	// Course completion rate
	totalEnr := 0
	totalCompl := 0
	for _, c := range topCourses {
		totalEnr += c.Enrollments
		totalCompl += c.Completions
	}
	complRate := 0.0
	if totalEnr > 0 {
		complRate = float64(totalCompl) / float64(totalEnr) * 100
	}

	// MRR growth rate: compare last 2 months
	mrrGrowth := 0.0
	if len(revenue) >= 2 {
		prev := revenue[len(revenue)-2].Total
		curr := revenue[len(revenue)-1].Total
		if prev > 0 {
			mrrGrowth = float64(curr-prev) / float64(prev) * 100
		}
	}

	// ARPU: total revenue this month / paid users
	arpu := 0
	if paid > 0 && len(revenue) > 0 {
		arpu = revenue[len(revenue)-1].Total / paid
	}

	if revenue == nil {
		revenue = []domain.MonthlyAggregation{}
	}
	if registrations == nil {
		registrations = []domain.MonthlyCount{}
	}
	if topCourses == nil {
		topCourses = []domain.CourseEnrollmentStat{}
	}
	if clientErrs == nil {
		clientErrs = []domain.RouteErrorStat{}
	}

	// Financial: costs from Redis (set manually by admin in dashboard)
	costs := s.repo.GetMonthlyCosts()
	infraCost := costs.InfraCost
	servicesCost := costs.ServicesCost
	marketingCost := costs.MarketingCost
	totalCosts := infraCost + servicesCost + marketingCost

	currMRR := 0
	if len(revenue) > 0 {
		currMRR = revenue[len(revenue)-1].Total
	}
	netProfit := currMRR - totalCosts
	profitMargin := 0.0
	if currMRR > 0 {
		profitMargin = float64(netProfit) / float64(currMRR) * 100
	}

	rec := "Sin datos suficientes para recomendar."
	if currMRR > 0 {
		if profitMargin > 30 {
			rec = "Margen saludable (>30%). Considera reinvertir en contenido nuevo, monitores adicionales, o acelerar marketing."
		} else if profitMargin > 10 {
			rec = "Margen positivo. Reinversion moderada: prioriza expansion de catalogo y retencion sobre adquisicion agresiva."
		} else if profitMargin > 0 {
			rec = "Margen ajustado. Reduce costos o ajusta precios antes de reinvertir fuerte. Enfocate en retencion y conversion."
		} else {
			rec = "Quemando caja. Urgente: reduce costos, sube precios, o consigue mas usuarios pagos. No reinviertas hasta margen positivo."
		}
	}

	return domain.AdminTimeSeries{
		MonthlyRevenue:             revenue,
		MonthlyRegistrations:       registrations,
		PlanDistribution:           planDist,
		PaymentSummary:             paymentSummary,
		TotalSessions:              totalSessions,
		AvgSessionFillRate:         avgFill,
		DAU:                        dau,
		MAU:                        mau,
		ChurnRate:                  churn,
		CourseCompletionRate:       complRate,
		MRRGrowthRate:              mrrGrowth,
		ARPU:                       arpu,
		TopCourses:                 topCourses,
		ClientErrorsByRoute:        clientErrs,
		MonthlyInfraCost:           infraCost,
		MonthlyServicesCost:        servicesCost,
		MonthlyMarketingCost:       marketingCost,
		NetProfit:                  netProfit,
		ProfitMargin:               profitMargin,
		ReinvestmentRecommendation: rec,
	}
}

const (
	planPriceBase = 29000
	planPricePro  = 69000
	planPricePlus = 99000
)

func planAmount(plan domain.Plan) int {
	switch normalizePlan(plan) {
	case domain.PlanBase:
		return planPriceBase
	case domain.PlanPro:
		return planPricePro
	case domain.PlanPlus:
		return planPricePlus
	default:
		return 0
	}
}

func (s *PlatformService) CreatePayment(actorID string, req domain.CreatePaymentRequest) (domain.CreatePaymentResponse, error) {
	// 1. Validate plan
	plan := normalizePlan(domain.Plan(strings.ToLower(strings.TrimSpace(req.Plan))))
	if plan != domain.PlanBase && plan != domain.PlanPro && plan != domain.PlanPlus {
		return domain.CreatePaymentResponse{}, errors.New("invalid plan: must be base, pro, or plus")
	}

	// 2. Ensure idempotency key is provided
	idempotencyKey := strings.TrimSpace(req.IdempotencyKey)
	if idempotencyKey == "" {
		return domain.CreatePaymentResponse{}, errors.New("idempotencyKey is required")
	}

	// 3. Check idempotency in Redis
	if cached, ok := s.repo.GetIdempotencyResult(idempotencyKey); ok {
		var cachedResp domain.CreatePaymentResponse
		if err := json.Unmarshal([]byte(cached), &cachedResp); err == nil {
			return cachedResp, ErrIdempotencyConflict
		}
	}

	// 4. Check idempotency in DB
	if existing, ok := s.repo.GetPaymentByKey(idempotencyKey); ok {
		resp := domain.CreatePaymentResponse{
			PaymentID: existing.ID,
			Status:    string(existing.Status),
			AmountCOP: existing.AmountCOP,
			Plan:      string(existing.Plan),
		}
		respJSON, _ := json.Marshal(resp)
		s.repo.SetIdempotencyResult(idempotencyKey, string(respJSON), 24*time.Hour)
		return resp, ErrIdempotencyConflict
	}

	// 5. Calculate amount
	amount := planAmount(plan)
	if amount <= 0 {
		return domain.CreatePaymentResponse{}, errors.New("unsupported plan")
	}

	// 6. Create payment_event
	payment := domain.PaymentEvent{
		ID:             fmt.Sprintf("pay-%d", time.Now().UnixNano()),
		UserID:         actorID,
		Plan:           plan,
		AmountCOP:      amount,
		Status:         domain.PaymentPending,
		IdempotencyKey: idempotencyKey,
		Provider:       s.paymentConfig.Provider,
		CreatedAt:      time.Now(),
	}
	if err := s.repo.CreatePayment(payment); err != nil {
		return domain.CreatePaymentResponse{}, fmt.Errorf("failed to create payment: %w", err)
	}

	// 7. Build provider config for the frontend
	providerConfig := make(map[string]any)
	if s.paymentConfig.Provider != "" {
		providerConfig["provider"] = s.paymentConfig.Provider
		providerConfig["publicKey"] = s.paymentConfig.ProviderKey // Public key only — safe for frontend exposure
		providerConfig["currency"] = "COP"
		providerConfig["amountInCents"] = amount * 100
	}

	resp := domain.CreatePaymentResponse{
		PaymentID:      payment.ID,
		Status:         string(payment.Status),
		AmountCOP:      amount,
		Plan:           string(plan),
		ProviderConfig: providerConfig,
	}

	// 8. Store idempotency result
	respJSON, _ := json.Marshal(resp)
	s.repo.SetIdempotencyResult(idempotencyKey, string(respJSON), 24*time.Hour)

	return resp, nil
}

func (s *PlatformService) ProcessPaymentWebhook(req domain.PaymentWebhookRequest) error {
	ref := strings.TrimSpace(req.Reference)
	if ref == "" {
		return errors.New("reference is required")
	}

	// 1. Verify webhook signature (mandatory)
	if s.paymentConfig.WebhookSecret == "" {
		return errors.New("webhook secret not configured")
	}
	sig := strings.TrimSpace(req.Signature)
	if sig == "" {
		return errors.New("webhook signature is required")
	}
	payloadStr := ref + req.Status + fmt.Sprintf("%d", req.Amount)
	mac := hmac.New(sha256.New, []byte(s.paymentConfig.WebhookSecret))
	mac.Write([]byte(payloadStr))
	expectedSig := hex.EncodeToString(mac.Sum(nil))
	if !hmac.Equal([]byte(expectedSig), []byte(sig)) {
		return errors.New("invalid webhook signature")
	}

	// 2. Map provider status to our status
	var newStatus domain.PaymentStatus
	switch strings.ToLower(strings.TrimSpace(req.Status)) {
	case "approved":
		newStatus = domain.PaymentCompleted
	case "rejected", "declined", "failed":
		newStatus = domain.PaymentFailed
	case "refunded":
		newStatus = domain.PaymentRefunded
	default:
		newStatus = domain.PaymentPending
	}

	// 3. Find payment by provider reference — search by ID and by reference
	payment, ok := s.repo.GetPayment(ref)
	if !ok {
		return fmt.Errorf("payment not found: %s", ref)
	}

	// 4. Update payment status
	if err := s.repo.UpdatePaymentStatus(payment.ID, newStatus, ref); err != nil {
		return fmt.Errorf("failed to update payment status: %w", err)
	}

	// 5. If approved, activate the plan
	if newStatus == domain.PaymentCompleted {
		user, ok := s.repo.GetUser(payment.UserID)
		if !ok {
			return errors.New("user not found")
		}
		user.Plan = payment.Plan
		expiresAt := time.Now().Add(30 * 24 * time.Hour)
		user.PlanExpiresAt = &expiresAt
		s.repo.SaveUser(user)
		s.audit(payment.UserID, "payment_completed", "payment", payment.ID)
	}

	return nil
}

func (s *PlatformService) GetPayment(id string) (domain.PaymentEvent, bool) {
	return s.repo.GetPayment(id)
}

func (s *PlatformService) CheckIdempotency(key string) (string, bool) {
	return s.repo.GetIdempotencyResult(key)
}

func (s *PlatformService) GetMetrics() map[string]interface{} {
	base := s.repo.CountMetrics()
	users := s.repo.ListUsers()
	totalXP := 0
	adminCount := 0
	monitorCount := 0
	learnerCount := 0
	for _, user := range users {
		totalXP += user.GlobalXP
		switch user.Role {
		case domain.RoleAdmin:
			adminCount++
		case domain.RoleInstructor:
			monitorCount++
		default:
			learnerCount++
		}
	}
	avgXP := 0
	if len(users) > 0 {
		avgXP = totalXP / len(users)
	}

	basePlan := 0
	proPlan := 0
	plusPlan := 0
	trialPlan := 0
	for _, user := range users {
		plan := normalizePlan(user.Plan)
		switch plan {
		case domain.PlanPro:
			proPlan++
		case domain.PlanPlus:
			plusPlan++
		case domain.PlanFreeTrial:
			trialPlan++
		default:
			basePlan++
		}
	}

	return map[string]interface{}{
		"counts":          base,
		"averageGlobalXp": avgXP,
		"roles": map[string]int{
			"admin":   adminCount,
			"monitor": monitorCount,
			"learner": learnerCount,
		},
		"plans": map[string]int{
			"base":       basePlan,
			"pro":        proPlan,
			"plus":       plusPlan,
			"free_trial": trialPlan,
		},
	}
}

func isSupportedProposalTarget(target domain.ProposalTarget) bool {
	switch target {
	case domain.ProposalTargetLearningPath,
		domain.ProposalTargetGuidedCourse,
		domain.ProposalTargetModule,
		domain.ProposalTargetLesson,
		domain.ProposalTargetContent,
		domain.ProposalTargetXPConfig,
		domain.ProposalTargetCatalogCourse:
		return true
	default:
		return false
	}
}

func normalizeProposalOperation(raw string) domain.ProposalOperation {
	switch domain.ProposalOperation(strings.ToLower(strings.TrimSpace(raw))) {
	case domain.ProposalOperationCreate:
		return domain.ProposalOperationCreate
	case domain.ProposalOperationRollout:
		return domain.ProposalOperationRollout
	case domain.ProposalOperationDelete:
		return domain.ProposalOperationDelete
	default:
		return domain.ProposalOperationUpdate
	}
}

func isSupportedProposalOperation(operation domain.ProposalOperation) bool {
	switch operation {
	case domain.ProposalOperationCreate, domain.ProposalOperationUpdate, domain.ProposalOperationDelete, domain.ProposalOperationRollout:
		return true
	default:
		return false
	}
}

func resolveProposalEntityID(req ProposalSubmissionRequest, target domain.ProposalTarget) string {
	if id := strings.TrimSpace(req.EntityID); id != "" {
		return id
	}

	switch target {
	case domain.ProposalTargetLearningPath:
		if req.LearningPath != nil {
			return strings.TrimSpace(req.LearningPath.ID)
		}
	case domain.ProposalTargetGuidedCourse:
		if req.GuidedCourse != nil {
			return strings.TrimSpace(req.GuidedCourse.ID)
		}
	case domain.ProposalTargetModule:
		if req.Module != nil {
			return strings.TrimSpace(req.Module.ID)
		}
	case domain.ProposalTargetLesson:
		if req.Lesson != nil {
			return strings.TrimSpace(req.Lesson.ID)
		}
	case domain.ProposalTargetContent:
		if req.Content != nil {
			return strings.TrimSpace(req.Content.ID)
		}
	case domain.ProposalTargetXPConfig:
		return "global"
	case domain.ProposalTargetCatalogCourse:
		return strings.TrimSpace(req.EntityID)
	}

	return ""
}

func attachProposalPayload(proposal *domain.ContentProposal, req ProposalSubmissionRequest) error {
	if proposal.Operation == domain.ProposalOperationDelete {
		return nil
	}

	switch proposal.Target {
	case domain.ProposalTargetLearningPath:
		if req.LearningPath == nil {
			return errors.New("missing learning path payload")
		}
		payload := *req.LearningPath
		proposal.LearningPath = &payload
	case domain.ProposalTargetGuidedCourse:
		if req.GuidedCourse == nil {
			return errors.New("missing guided course payload")
		}
		payload := *req.GuidedCourse
		proposal.GuidedCourse = &payload
	case domain.ProposalTargetModule:
		if req.Module == nil {
			return errors.New("missing module payload")
		}
		payload := *req.Module
		proposal.Module = &payload
	case domain.ProposalTargetLesson:
		if req.Lesson == nil {
			return errors.New("missing lesson payload")
		}
		payload := *req.Lesson
		payload.MonitorIDs = normalizeMonitorIDs(payload.MonitorIDs)
		if len(payload.MonitorIDs) == 0 {
			return errors.New("lesson payload requires monitor association")
		}
		proposal.Lesson = &payload
	case domain.ProposalTargetContent:
		if req.Content == nil {
			return errors.New("missing content payload")
		}
		payload := *req.Content
		payload.MonitorIDs = normalizeMonitorIDs(payload.MonitorIDs)
		if len(payload.MonitorIDs) == 0 {
			return errors.New("content payload requires monitor association")
		}
		proposal.Content = &payload
	case domain.ProposalTargetXPConfig:
		if req.XPConfig == nil {
			return errors.New("missing xp config payload")
		}
		payload := *req.XPConfig
		proposal.XPConfig = &payload
	case domain.ProposalTargetCatalogCourse:
		// No extra payload needed, we'll use the ID to find it in the catalog
		return nil
	default:
		return errors.New("invalid proposal target")
	}

	return nil
}

func (s *PlatformService) applyApprovedProposal(proposal domain.ContentProposal) error {
	if proposal.Operation == domain.ProposalOperationDelete {
		entityID := strings.TrimSpace(proposal.EntityID)
		if entityID == "" {
			return errors.New("request payload missing entity id")
		}

		switch proposal.Target {
		case domain.ProposalTargetLearningPath:
			if err := s.repo.DeleteLearningPath(entityID); err != nil {
				return fmt.Errorf("learning path not found: %w", err)
			}
		case domain.ProposalTargetGuidedCourse:
			if !s.repo.DeleteGuidedCourse(entityID) {
				return errors.New("guided course not found")
			}
		case domain.ProposalTargetModule:
			if !s.repo.DeleteModule(entityID) {
				return errors.New("module not found")
			}
		case domain.ProposalTargetLesson:
			if !s.repo.DeleteLesson(entityID) {
				return errors.New("lesson not found")
			}
		case domain.ProposalTargetContent:
			if !s.repo.DeleteContent(entityID) {
				return errors.New("content not found")
			}
		case domain.ProposalTargetXPConfig:
			return errors.New("xp config cannot be deleted")
		default:
			return errors.New("invalid proposal target")
		}

		return nil
	}

	switch proposal.Target {
	case domain.ProposalTargetLearningPath:
		if proposal.LearningPath == nil {
			return errors.New("proposal payload missing learning path")
		}
		s.repo.UpsertLearningPath(*proposal.LearningPath)
	case domain.ProposalTargetGuidedCourse:
		if proposal.GuidedCourse == nil {
			return errors.New("proposal payload missing guided course")
		}
		s.repo.UpsertGuidedCourse(*proposal.GuidedCourse)
	case domain.ProposalTargetModule:
		if proposal.Module == nil {
			return errors.New("proposal payload missing module")
		}
		s.repo.UpsertModule(*proposal.Module)
	case domain.ProposalTargetLesson:
		if proposal.Lesson == nil {
			return errors.New("proposal payload missing lesson")
		}
		s.repo.UpsertLesson(*proposal.Lesson)
	case domain.ProposalTargetContent:
		if proposal.Content == nil {
			return errors.New("proposal payload missing content")
		}
		s.repo.UpsertContent(*proposal.Content)
	case domain.ProposalTargetXPConfig:
		if proposal.XPConfig == nil {
			return errors.New("proposal payload missing xp config")
		}
		s.repo.SetXPConfig(*proposal.XPConfig)
	case domain.ProposalTargetCatalogCourse:
		return s.applyCatalogCourseApproval(proposal.EntityID)
	default:
		return errors.New("invalid proposal target")
	}

	return nil
}

func normalizeMonitorIDs(raw []string) []string {
	if len(raw) == 0 {
		return nil
	}

	result := make([]string, 0, len(raw))
	seen := make(map[string]struct{}, len(raw))
	for _, value := range raw {
		id := strings.TrimSpace(value)
		if id == "" {
			continue
		}
		if _, exists := seen[id]; exists {
			continue
		}
		seen[id] = struct{}{}
		result = append(result, id)
	}

	if len(result) == 0 {
		return nil
	}

	return result
}

func normalizeRuntimeProfile(value string) domain.RuntimeProfile {
	switch strings.ToLower(strings.TrimSpace(value)) {
	case string(domain.RuntimeProfilePosix):
		return domain.RuntimeProfilePosix
	case string(domain.RuntimeProfileLibraries):
		return domain.RuntimeProfileLibraries
	case string(domain.RuntimeProfilePosixLibs):
		return domain.RuntimeProfilePosixLibs
	case string(domain.RuntimeProfileMinimal):
		return domain.RuntimeProfileMinimal
	default:
		return ""
	}
}

func defaultRuntimeProfileForLanguage(language string) domain.RuntimeProfile {
	switch strings.ToLower(strings.TrimSpace(language)) {
	case "c":
		return domain.RuntimeProfilePosix
	case "cpp", "c++", "rust":
		return domain.RuntimeProfilePosixLibs
	case "python":
		return domain.RuntimeProfileMinimal
	default:
		return domain.RuntimeProfileMinimal
	}
}

func (s *PlatformService) execute(language string, runtimeProfile domain.RuntimeProfile, libraries []string, code, stdin, validationScript string, timeoutSeconds int) (string, error) {
	if timeoutSeconds < 12 {
		timeoutSeconds = 12
	}
	if timeoutSeconds > 25 {
		timeoutSeconds = 25
	}

	payload := ExecuteRequest{
		Language:         strings.ToLower(language),
		RuntimeProfile:   string(runtimeProfile),
		Libraries:        libraries,
		Code:             code,
		Stdin:            stdin,
		TimeoutSeconds:   timeoutSeconds,
		ValidationScript: validationScript,
	}
	body, _ := json.Marshal(payload)

	req, err := http.NewRequest(http.MethodPost, s.executorURL+"/execute", bytes.NewReader(body))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/json")
	if s.executorToken != "" {
		req.Header.Set("Authorization", "Bearer "+s.executorToken)
	}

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

	ctx, cancel := context.WithTimeout(context.Background(), time.Duration(timeoutSeconds+10)*time.Second)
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
			if resultResp.StatusCode >= 300 {
				resultResp.Body.Close()
				if resultResp.StatusCode == http.StatusNotFound {
					return "", errors.New("execution job expired or not found")
				}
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

type LabExecutionResult struct {
	Output   string `json:"output"`
	Stderr   string `json:"stderr"`
	ExitCode int    `json:"exitCode"`
	Error    string `json:"error,omitempty"`
}

func (s *PlatformService) ExecuteLab(language, validationScript, code, stdin string) (LabExecutionResult, error) {
	var res LabExecutionResult
	timeoutSeconds := 15

	payload := ExecuteRequest{
		Language:         strings.ToLower(language),
		RuntimeProfile:   string(domain.RuntimeProfileMinimal),
		Code:             code,
		Stdin:            stdin,
		TimeoutSeconds:   timeoutSeconds,
		ValidationScript: validationScript,
	}
	body, _ := json.Marshal(payload)

	req, err := http.NewRequest(http.MethodPost, s.executorURL+"/execute", bytes.NewReader(body))
	if err != nil {
		return res, err
	}
	req.Header.Set("Content-Type", "application/json")
	if s.executorToken != "" {
		req.Header.Set("Authorization", "Bearer "+s.executorToken)
	}

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return res, err
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 300 {
		return res, fmt.Errorf("executor enqueue failed: %s", resp.Status)
	}

	var queued executeQueueResponse
	if err := json.NewDecoder(resp.Body).Decode(&queued); err != nil {
		return res, err
	}

	ctx, cancel := context.WithTimeout(context.Background(), time.Duration(timeoutSeconds+10)*time.Second)
	defer cancel()

	ticker := time.NewTicker(300 * time.Millisecond)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			res.Error = "execution timeout"
			return res, errors.New("execution timeout")
		case <-ticker.C:
			url := fmt.Sprintf("%s/jobs/%s", s.executorURL, queued.JobID)
			resultReq, _ := http.NewRequest(http.MethodGet, url, nil)
			resultResp, err := s.httpClient.Do(resultReq)
			if err != nil {
				continue
			}
			if resultResp.StatusCode >= 300 {
				resultResp.Body.Close()
				if resultResp.StatusCode == http.StatusNotFound {
					res.Error = "execution job expired or not found"
					return res, errors.New(res.Error)
				}
				continue
			}
			var result executeResultResponse
			_ = json.NewDecoder(resultResp.Body).Decode(&result)
			resultResp.Body.Close()
			if result.Status == "queued" || result.Status == "running" {
				continue
			}

			res.Output = result.Stdout
			res.Stderr = result.Stderr
			res.ExitCode = result.ExitCode
			if result.Status == "failed" {
				res.Error = result.ErrorMessage
				if res.Error == "" {
					res.Error = "execution failed"
				}
			}
			return res, nil
		}
	}
}

func (s *PlatformService) GetLabHint(ctx context.Context, userID, challengeID, code, lastOutput string) (string, error) {
	if s.nvidiaClient == nil {
		return "", errors.New("servicio de pistas no inicializado")
	}

	// Verify user has unlocked this challenge
	unlocks := s.GetUserLabUnlocks(userID)
	hasAccess := false
	for _, u := range unlocks {
		if u.ChallengeID == challengeID {
			hasAccess = true
			break
		}
	}
	if !hasAccess {
		return "", ErrChallengeNotUnlocked
	}

	// Cooldown check per user
	if err := s.nvidiaClient.CheckCooldown(userID); err != nil {
		return "", err
	}

	// Fetch challenge details
	catalog := s.GetLabCatalog()
	var challenge *domain.LabChallenge
	for _, c := range catalog {
		if c.ID == challengeID {
			challenge = &c
			break
		}
	}
	if challenge == nil {
		return "", ErrChallengeNotFound
	}

	req := nvidia.HintRequest{
		ChallengeID:     challenge.ID,
		ChallengeTitle:  challenge.Title,
		ChallengeTopic:  challenge.Topic,
		ChallengePrompt: challenge.Prompt,
		Code:            code,
		LastOutput:      lastOutput,
	}

	return s.nvidiaClient.GenerateHint(ctx, req)
}

func normalizeClientErrorRoute(route string) string {
	route = strings.TrimSpace(route)
	if route == "" {
		return "unknown"
	}
	return trimForAudit(route, 120)
}

func trimForAudit(value string, maxLen int) string {
	if maxLen <= 0 {
		return ""
	}
	value = strings.TrimSpace(value)
	if len(value) <= maxLen {
		return value
	}
	return value[:maxLen]
}

func telemetryFingerprint(parts ...string) string {
	hasher := fnv.New64a()
	for _, part := range parts {
		_, _ = hasher.Write([]byte(strings.TrimSpace(part)))
		_, _ = hasher.Write([]byte("|"))
	}
	return fmt.Sprintf("%x", hasher.Sum64())
}

func xpForCourseActivity(_ string, activityID string) int {
	id := strings.ToLower(strings.TrimSpace(activityID))

	switch {
	case strings.Contains(id, "exam"):
		return courseExamExerciseXP
	case strings.Contains(id, "lab"):
		return courseLabExerciseXP
	case strings.Contains(id, "video"):
		return courseVideoXP
	case strings.Contains(id, "mcq"):
		return courseMultipleChoiceXP
	case strings.Contains(id, "code"):
		return courseCodeExerciseXP
	default:
		return courseReadOnlyXP
	}
}

func courseProgressOrdinal(item domain.CourseProgress) int {
	base := item.ClassIndex*1000 + item.PageIndex*10
	if strings.EqualFold(strings.TrimSpace(item.ViewMode), "exam") {
		return base + 9
	}
	return base
}

func shouldAwardReadOnlyXP(previousExists bool, previous domain.CourseProgress, current domain.CourseProgress) bool {
	if !strings.EqualFold(strings.TrimSpace(current.ViewMode), "page") {
		return false
	}
	if !previousExists {
		return true
	}
	return courseProgressOrdinal(current) > courseProgressOrdinal(previous)
}

func cloneAuditMeta(meta map[string]string) map[string]string {
	if len(meta) == 0 {
		return map[string]string{}
	}
	result := make(map[string]string, len(meta))
	for key, value := range meta {
		result[key] = value
	}
	return result
}

func (s *PlatformService) awardFlatXP(userID string, xp int, skillRewards map[string]int, action, entity, entityID string, meta map[string]string) int {
	if xp <= 0 {
		return 0
	}
	now := time.Now()
	if dailyCap, hasCap := dailyXPCapByAction(action); hasCap {
		alreadyAwarded := s.awardedXPForActionToday(userID, action, now)
		if alreadyAwarded >= dailyCap {
			return 0
		}
		remaining := dailyCap - alreadyAwarded
		if xp > remaining {
			xp = remaining
		}
	}
	if xp <= 0 {
		return 0
	}

	user, ok := s.repo.GetUser(userID)
	if !ok {
		return 0
	}

	if user.DomainXP == nil {
		user.DomainXP = map[string]int{}
	}

	if user.Skills == nil {
		user.Skills = map[string]int{}
	}

	for skill, points := range skillRewards {
		user.Skills[skill] += points
	}

	user.GlobalXP += xp
	newLevel := user.GlobalXP/100 + 1
	if newLevel > user.Level {
		user.Level = newLevel
	}

	s.repo.SaveUser(user)
	go s.checkAndAwardMilestones(userID)

	auditMeta := cloneAuditMeta(meta)
	auditMeta["xpAwarded"] = strconv.Itoa(xp)
	s.repo.AddAuditLog(domain.AuditLog{
		ActorID:   userID,
		Action:    action,
		Entity:    entity,
		EntityID:  entityID,
		Meta:      auditMeta,
		CreatedAt: now,
	})

	return xp
}

func dailyXPCapByAction(action string) (int, bool) {
	switch action {
	case "community_speak_thread_xp":
		return communitySpeakThreadMaxXP, true
	default:
		return 0, false
	}
}

func (s *PlatformService) awardedXPForActionToday(userID, action string, now time.Time) int {
	y, m, d := now.Date()
	since := time.Date(y, m, d, 0, 0, 0, 0, now.Location())
	count := s.repo.CountAuditActions(userID, action, "", "", since)
	return count * communitySpeakThreadXP
}

func (s *PlatformService) hasAuditAction(actorID, action, entity, entityID string) bool {
	return s.repo.CountAuditActions(actorID, action, entity, entityID, time.Time{}) > 0
}

// checkAndAwardMilestones evaluates the milestone catalog against the current
// state of the user and awards any newly-unlocked milestones (XP + achievement
// label).  It must be called AFTER the user has been persisted so that the
// saved state matches what the repo returns.
//
// Important: to avoid infinite recursion this function writes XP directly via
// AddUserXP + SaveUser rather than calling awardFlatXP.
func (s *PlatformService) checkAndAwardMilestones(userID string) {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return
	}

	// Build a set of already-earned milestone IDs for O(1) lookup.
	earned := make(map[domain.MilestoneID]bool, len(user.Achievements))
	for _, a := range user.Achievements {
		earned[domain.MilestoneID(a)] = true
	}

	// Lazily-computed stats (only queried when needed by a condition check).
	totalSubmissions := -1
	completedCourses := -1

	getSubmissions := func() int {
		if totalSubmissions < 0 {
			totalSubmissions = s.repo.CountAuditActions(userID, "submit_content", "", "", time.Time{})
		}
		return totalSubmissions
	}

	getCompletedCourses := func() int {
		if completedCourses < 0 {
			completedCourses = 0
			for _, cp := range s.repo.ListCourseProgressByUser(userID) {
				if cp.Completed {
					completedCourses++
				}
			}
		}
		return completedCourses
	}

	// Evaluate each milestone in catalog order.
	var newMilestones []domain.Milestone
	for _, m := range domain.MilestoneCatalog {
		if earned[m.ID] {
			continue
		}

		unlocked := false
		switch m.ID {
		case domain.MilestoneFirstSubmission:
			unlocked = getSubmissions() >= 1
		case domain.MilestoneFirstPerfect:
			unlocked = s.repo.CountAuditActions(userID, "submit_content", "", "", time.Time{}) > 0 &&
				s.repo.CountAuditActions(userID, "submit_content", "content", "", time.Time{}) > 0 &&
				// Check via audit meta would require a custom query; use the profile raw instead.
				func() bool {
					raw := s.repo.GetLearningProfileRaw(userID)
					return raw.CodeSubmissionsPassed >= 1 || raw.TheorySubmissionsPassed >= 1
				}()
		case domain.MilestoneFirstTheory:
			unlocked = func() bool {
				raw := s.repo.GetLearningProfileRaw(userID)
				return raw.TheorySubmissionsTotal >= 1
			}()
		case domain.MilestoneCourseCompleted:
			unlocked = getCompletedCourses() >= 1
		case domain.Milestone3CoursesCompleted:
			unlocked = getCompletedCourses() >= 3
		case domain.MilestoneStreak7:
			unlocked = user.Streak >= 7
		case domain.MilestoneStreak30:
			unlocked = user.Streak >= 30
		case domain.MilestoneLevel5:
			unlocked = user.Level >= 5
		case domain.MilestoneLevel10:
			unlocked = user.Level >= 10
		case domain.MilestoneLevel25:
			unlocked = user.Level >= 25
		case domain.Milestone10Submissions:
			unlocked = getSubmissions() >= 10
		case domain.Milestone50Submissions:
			unlocked = getSubmissions() >= 50
		}

		if unlocked {
			newMilestones = append(newMilestones, m)
		}
	}

	if len(newMilestones) == 0 {
		return
	}

	// Re-fetch the user to apply all changes atomically in a single SaveUser.
	user, ok = s.repo.GetUser(userID)
	if !ok {
		return
	}
	for _, m := range newMilestones {
		user.Achievements = append(user.Achievements, string(m.ID))
		user.GlobalXP += m.XPReward
	}
	// Recalculate level after bonus XP.
	newLevel := user.GlobalXP/100 + 1
	if newLevel > user.Level {
		user.Level = newLevel
	}
	s.repo.SaveUser(user)

	// Audit each milestone grant separately for traceability.
	for _, m := range newMilestones {
		s.repo.AddAuditLog(domain.AuditLog{
			ActorID:  userID,
			Action:   "milestone_unlocked",
			Entity:   "user",
			EntityID: userID,
			Meta: map[string]string{
				"milestoneId": string(m.ID),
				"xpReward":    strconv.Itoa(m.XPReward),
			},
			CreatedAt: time.Now(),
		})
	}
}

func (s *PlatformService) hasLiveAttendanceAwardToday(userID, roomID string, now time.Time) bool {
	y, m, d := now.Date()
	since := time.Date(y, m, d, 0, 0, 0, 0, now.Location())
	return s.repo.CountAuditActions(userID, "live_attendance_25m_xp", "live_room", roomID, since) > 0
}

func (s *PlatformService) audit(actorID, action, entity, entityID string) {
	s.auditWithMeta(actorID, action, entity, entityID, nil)
}

func (s *PlatformService) auditWithMeta(actorID, action, entity, entityID string, meta map[string]string) {
	s.repo.AddAuditLog(domain.AuditLog{
		ID:        uuid.New().String(),
		ActorID:   actorID,
		Action:    action,
		Entity:    entity,
		EntityID:  entityID,
		Meta:      cloneAuditMeta(meta),
		CreatedAt: time.Now(),
	})
}

func sanitizeUser(user domain.User) domain.User {
	user.Password = ""
	return user
}

func normalizePlan(plan domain.Plan) domain.Plan {
	raw := strings.ToLower(strings.TrimSpace(string(plan)))
	switch raw {
	case "guided":
		return domain.PlanPro
	case "pro":
		return domain.PlanPro
	case "plus":
		return domain.PlanPlus
	case "free_trial":
		return domain.PlanFreeTrial
	case "base":
		return domain.PlanBase
	default:
		return plan
	}
}

func planAllowsAccess(plan domain.Plan, required domain.Plan) bool {
	plan = normalizePlan(plan)
	required = normalizePlan(required)
	switch required {
	case domain.PlanPlus:
		return plan == domain.PlanPlus
	case domain.PlanPro:
		return plan == domain.PlanPro || plan == domain.PlanPlus
	case domain.PlanBase:
		return plan == domain.PlanBase || plan == domain.PlanPro || plan == domain.PlanPlus || plan == domain.PlanFreeTrial
	case domain.PlanFreeTrial:
		return plan == domain.PlanFreeTrial
	default:
		return false
	}
}

func normalizeUsername(value string) string {
	normalized := strings.ToLower(strings.TrimSpace(value))
	if len(normalized) > 40 {
		normalized = normalized[:40]
	}
	return normalized
}

func isUsernameFormatValid(value string) bool {
	if len(value) < 3 || len(value) > 40 {
		return false
	}

	for _, r := range value {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') {
			continue
		}
		switch r {
		case '.', '-', '_':
			continue
		default:
			return false
		}
	}

	return true
}

func userDisplayName(user domain.User) string {
	if strings.TrimSpace(user.Username) != "" {
		return "@" + user.Username
	}
	if strings.TrimSpace(user.Name) != "" {
		return user.Name
	}
	return "estudiante"
}

func (s *PlatformService) ensureUsername(user domain.User) domain.User {
	changed := false
	user, cosmeticsChanged := ensureProfileCosmetics(user)
	if cosmeticsChanged {
		changed = true
	}

	normalizedPlan := normalizePlan(user.Plan)
	if normalizedPlan != user.Plan {
		user.Plan = normalizedPlan
		changed = true
	}

	if strings.TrimSpace(user.Username) != "" {
		if user.Links == nil {
			user.Links = []string{}
			changed = true
		}
		if changed {
			s.repo.SaveUser(user)
		}
		return user
	}

	resolvedUsername, err := s.resolveAvailableUsername("", user.Email)
	if err != nil {
		resolvedUsername = fmt.Sprintf("nodo%04d", randomInt(10000))
	}

	user.Username = resolvedUsername
	if strings.TrimSpace(user.Name) == "" || strings.EqualFold(strings.TrimSpace(user.Name), "estudiante") {
		user.Name = resolvedUsername
	}
	if user.Links == nil {
		user.Links = []string{}
	}
	changed = true
	if changed {
		s.repo.SaveUser(user)
	}
	return user
}

func ensureProfileCosmetics(user domain.User) (domain.User, bool) {
	changed := false
	if user.UnlockedItems == nil {
		user.UnlockedItems = []string{}
		changed = true
	}

	if contains(user.UnlockedItems, legacyMonitorFrameItemID) {
		user.UnlockedItems = removeString(user.UnlockedItems, legacyMonitorFrameItemID)
		changed = true
	}

	if contains(user.UnlockedItems, defaultIconItemID) {
		user.UnlockedItems = removeString(user.UnlockedItems, defaultIconItemID)
		changed = true
	}

	if user.EquippedIcon == defaultIconItemID {
		user.EquippedIcon = ""
		changed = true
	}

	if user.EquippedIcon != "" && !contains(user.UnlockedItems, user.EquippedIcon) {
		user.EquippedIcon = ""
		changed = true
	}

	if user.EquippedFrame != "" && !contains(user.UnlockedItems, user.EquippedFrame) {
		user.EquippedFrame = ""
		changed = true
	}

	if user.EquippedFrame == legacyMonitorFrameItemID {
		user.EquippedFrame = ""
		changed = true
	}

	if isMonitorRole(user.Role) {
		if !contains(user.UnlockedItems, monitorBadgeItemID) {
			user.UnlockedItems = append(user.UnlockedItems, monitorBadgeItemID)
			changed = true
		}
		if !contains(user.EquippedBadges, monitorBadgeItemID) {
			user.EquippedBadges = append(user.EquippedBadges, monitorBadgeItemID)
			changed = true
		}
	}

	if user.EquippedBadge != "" {
		user.EquippedBadges = appendUniqueStrings(user.EquippedBadges, user.EquippedBadge)
		user.EquippedBadge = ""
		changed = true
	}

	filteredBadges := filterUnlockedBadges(user.EquippedBadges, user.UnlockedItems)
	if len(filteredBadges) != len(user.EquippedBadges) {
		user.EquippedBadges = filteredBadges
		changed = true
	}

	if user.EquippedBadge != "" && !contains(user.UnlockedItems, user.EquippedBadge) {
		user.EquippedBadge = ""
		changed = true
	}

	if user.EquippedIcon == "" && isShopIconAvatarPreset(user.AvatarPreset) {
		user.AvatarPreset = defaultBaseAvatarPreset
		changed = true
	}

	return user, changed
}

func isMonitorRole(role domain.Role) bool {
	return role == domain.RoleInstructor
}

func findShopItem(items []domain.ShopItem, itemID string) (domain.ShopItem, bool) {
	for _, item := range items {
		if item.ID == itemID {
			return item, true
		}
	}
	return domain.ShopItem{}, false
}

func normalizeProfileName(value string) string {
	cleaned := strings.TrimSpace(value)
	if len(cleaned) > 60 {
		cleaned = cleaned[:60]
	}
	return cleaned
}

func normalizeProfileBio(value string) string {
	cleaned := strings.TrimSpace(value)
	if len(cleaned) > 280 {
		cleaned = cleaned[:280]
	}
	return cleaned
}

func normalizeProfileUniversity(value string) string {
	cleaned := strings.TrimSpace(value)
	if len(cleaned) > 120 {
		cleaned = cleaned[:120]
	}
	return cleaned
}

func normalizeProfileLinks(raw []string) ([]string, error) {
	if len(raw) == 0 {
		return []string{}, nil
	}

	result := make([]string, 0, len(raw))
	for _, item := range raw {
		cleaned := strings.TrimSpace(item)
		if cleaned == "" {
			continue
		}

		parsed, err := url.ParseRequestURI(cleaned)
		if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") {
			return nil, errors.New("invalid profile link")
		}

		result = append(result, cleaned)
		if len(result) >= 5 {
			break
		}
	}

	return result, nil
}

func normalizeMonitorCourseIDs(raw []string) []string {
	if len(raw) == 0 {
		return []string{}
	}

	result := make([]string, 0, len(raw))
	seen := map[string]bool{}
	for _, item := range raw {
		courseID := strings.TrimSpace(item)
		if courseID == "" {
			continue
		}
		if seen[courseID] {
			continue
		}
		seen[courseID] = true
		result = append(result, courseID)
		if len(result) >= 24 {
			break
		}
	}

	sort.Strings(result)
	return result
}

func (s *PlatformService) resolveAvailableUsername(requested, email string) (string, error) {
	candidates := make([]string, 0, 3)
	requested = normalizeUsername(requested)
	if requested != "" {
		candidates = append(candidates, requested)
	}

	emailHandle := ""
	if at := strings.Index(strings.TrimSpace(email), "@"); at > 0 {
		emailHandle = normalizeUsername(email[:at])
	}
	if emailHandle != "" {
		candidates = append(candidates, emailHandle)
	}

	for _, candidate := range candidates {
		if !isUsernameFormatValid(candidate) {
			continue
		}
		if owner, ok := s.repo.GetUserByUsername(candidate); ok && owner.ID != "" {
			continue
		}
		return candidate, nil
	}

	for attempt := 0; attempt < 30; attempt++ {
		candidate := randomFunnyUsername()
		if owner, ok := s.repo.GetUserByUsername(candidate); ok && owner.ID != "" {
			continue
		}
		return candidate, nil
	}

	return "", errors.New("could not resolve unique username")
}

func randomFunnyUsername() string {
	prefixes := []string{"horno", "kernel", "pinguino", "stack", "daemon", "byte", "mutex", "fork", "cache", "nucleo", "automata", "compila", "syscall", "heap"}
	suffixes := []string{"automatamago", "duendebinario", "ninjafork", "oraculocache", "monjeheap", "piratamutex", "nomadabyte", "mecanicodekernel", "elfopuntero", "magoscheduler", "zorrolambda", "sonambuloipc"}
	return prefixes[randomInt(len(prefixes))] + suffixes[randomInt(len(suffixes))]
}

func randomInt(max int) int {
	if max <= 1 {
		return 0
	}
	b := make([]byte, 2)
	if _, err := crand.Read(b); err != nil {
		return int(time.Now().UnixNano() % int64(max))
	}
	return int(binary.BigEndian.Uint16(b)) % max
}

func xpForContentType(contentType domain.ContentType, cfg domain.XPConfig) int {
	switch contentType {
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

	lines := strings.Split(cleaned, "\n")
	for i, line := range lines {
		lines[i] = strings.TrimSpace(line)
	}

	return strings.TrimSpace(strings.Join(lines, "\n"))
}

func contains(items []string, target string) bool {
	for _, item := range items {
		if item == target {
			return true
		}
	}
	return false
}

func removeString(items []string, target string) []string {
	if len(items) == 0 {
		return []string{}
	}
	filtered := make([]string, 0, len(items))
	for _, item := range items {
		if item == target {
			continue
		}
		filtered = append(filtered, item)
	}
	return filtered
}

func appendUniqueStrings(items []string, target string) []string {
	target = strings.TrimSpace(target)
	if target == "" {
		return items
	}
	if contains(items, target) {
		return items
	}
	return append(items, target)
}

func filterUnlockedBadges(badges []string, unlocked []string) []string {
	if len(badges) == 0 {
		return []string{}
	}
	filtered := make([]string, 0, len(badges))
	for _, badgeID := range badges {
		if contains(unlocked, badgeID) {
			filtered = appendUniqueStrings(filtered, badgeID)
		}
	}
	return filtered
}

func equippedBadges(user domain.User) []string {
	badges := append([]string{}, user.EquippedBadges...)
	if user.EquippedBadge != "" {
		badges = appendUniqueStrings(badges, user.EquippedBadge)
	}
	return badges
}

func firstBadgeID(items []string) string {
	if len(items) == 0 {
		return ""
	}
	return items[0]
}

func normalizeCommunityCategory(raw string) (string, error) {
	normalized := strings.ToLower(strings.TrimSpace(raw))
	if normalized == "" {
		return "general", nil
	}

	allowed := map[string]bool{
		"general":           true,
		"compilers":         true,
		"operating-systems": true,
		"ai":                true,
		"data-structures":   true,
		"networks":          true,
		"databases":         true,
		"cybersecurity":     true,
	}

	if !allowed[normalized] {
		return "", errors.New("invalid category")
	}

	return normalized, nil
}

func isTruthy(value string) bool {
	v := strings.ToLower(strings.TrimSpace(value))
	return v == "true" || v == "1" || v == "yes"
}

func randomAvatarPreset() int {
	if len(baseAvatarPresetPool) == 0 {
		return defaultBaseAvatarPreset
	}
	return baseAvatarPresetPool[randomInt(len(baseAvatarPresetPool))]
}

func isShopIconAvatarPreset(preset int) bool {
	_, ok := shopIconAvatarPresetMap[preset]
	return ok
}

func (s *PlatformService) applyCatalogCourseApproval(courseID string) error {
	catalog, ok := s.repo.GetContentCatalog()
	if !ok {
		return errors.New("content catalog not found")
	}

	var courses []map[string]interface{}
	if err := json.Unmarshal(catalog, &courses); err != nil {
		return err
	}

	found := false
	for i, course := range courses {
		if id, _ := course["id"].(string); id == courseID {
			courses[i]["status"] = "published"
			found = true
			break
		}
	}

	if !found {
		return errors.New("course not found in catalog")
	}

	updated, err := json.Marshal(courses)
	if err != nil {
		return err
	}

	s.repo.ReplaceContentCatalog(updated)
	s.repo.AppendContentCatalogVersion("system-approval", updated)

	state := s.repo.GetContentCatalogState()
	if err := s.PublishContentCatalogVersion("system-approval", state.PublishedVersion, state.LatestVersion, "Auto-publicación tras aprobación de propuesta"); err != nil {
		log.Printf("publish error during approval: %v", err)
	}

	return nil
}

func (s *PlatformService) syncCourseFromCatalog(course map[string]interface{}) error {
	courseID, _ := course["id"].(string)
	title, _ := course["title"].(string)
	subtitle, _ := course["subtitle"].(string)
	domainName, _ := course["domain"].(string)
	tier, _ := course["tier"].(string)
	videoURL, _ := course["videoUrl"].(string)
	level, _ := course["level"].(string)
	createdBy, _ := course["createdBy"].(string)
	coMonitorsRaw, _ := course["coMonitors"].(string)

	level = strings.ToLower(strings.TrimSpace(level))
	switch level {
	case "principiante", "beginner":
		level = "beginner"
	case "intermedio", "intermediate":
		level = "intermediate"
	case "avanzado", "advanced":
		level = "advanced"
	default:
		level = "intermediate"
	}

	monitorIDs := make([]string, 0)
	if createdBy != "" {
		monitorIDs = append(monitorIDs, createdBy)
	}

	if coMonitorsRaw != "" {
		parts := strings.Split(coMonitorsRaw, ",")
		for _, part := range parts {
			username := strings.ToLower(strings.TrimSpace(part))
			if username == "" {
				continue
			}
			if user, ok := s.repo.GetUserByUsername(username); ok {
				if user.Role == domain.RoleAdmin || user.Role == domain.RoleInstructor {
					if user.ID != createdBy {
						monitorIDs = append(monitorIDs, user.ID)
					}
				}
			}
		}
	}

	// Map domain to existing learning path ID
	lpID := resolveLearningPathID(domainName)

	// Get or create the learning path
	lp, lpExists := s.repo.GetLearningPath(lpID)
	if !lpExists {
		// Create a new learning path only if it doesn't exist
		lp = domain.LearningPath{
			ID:          lpID,
			Slug:        domainName,
			Domain:      domainName,
			Title:       resolveLearningPathTitle(domainName),
			Description: resolveLearningPathDescription(domainName),
			Level:       level,
			ModuleIDs:   []string{},
		}
	}

	gc := domain.GuidedCourse{
		ID:             courseID,
		LearningPathID: lpID,
		Title:          title,
		Description:    subtitle,
		VideoURL:       videoURL,
		RequiresPlan:   domain.PlanBase,
		MonitorIDs:     monitorIDs,
	}
	if tier == "pro" {
		gc.RequiresPlan = domain.PlanPro
	}

	classes, _ := course["classes"].([]interface{})
	var modules []domain.Module
	var lessons []domain.Lesson
	var contents []domain.ContentItem
	moduleIDs := make([]string, 0, len(classes))

	for i, classItem := range classes {
		class, ok := classItem.(map[string]interface{})
		if !ok {
			continue
		}
		classID, _ := class["id"].(string)
		classTitle, _ := class["title"].(string)
		classSummary, _ := class["summary"].(string)

		modID := "mod-" + classID
		if modID == "mod-" {
			modID = fmt.Sprintf("mod-%s-%d", courseID, i)
		}
		lessonID := "lesson-" + classID
		if lessonID == "lesson-" {
			lessonID = fmt.Sprintf("lesson-%s-%d", courseID, i)
		}

		mod := domain.Module{
			ID: modID, LearningPathID: lpID, GuidedCourseID: courseID,
			Title: classTitle, Order: i + 1, LessonIDs: []string{lessonID},
			CreatedAt: time.Now(), UpdatedAt: time.Now(),
		}
		modules = append(modules, mod)

		activities, _ := class["activities"].([]interface{})
		contentIDs := make([]string, 0, len(activities))
		for _, activityItem := range activities {
			activity, ok := activityItem.(map[string]interface{})
			if !ok {
				continue
			}
			actID, _ := activity["id"].(string)
			actTitle, _ := activity["title"].(string)
			actType, _ := activity["type"].(string)
			actStatement := extractStringField(activity, "prompt", "statement", "enunciado")
			actLang, _ := activity["language"].(string)
			readingContent := extractStringField(activity, "readingContent")

			item := domain.ContentItem{
				ID: actID, LessonID: lessonID, Type: domain.ContentType(actType),
				Title: actTitle, Statement: actStatement, Language: actLang,
				ReadingContent: readingContent,
				XPReward:       10, CreatedAt: time.Now(), UpdatedAt: time.Now(),
				MonitorIDs: gc.MonitorIDs,
				TestCases:  make([]domain.TestCase, 0),
			}

			// Store type-specific data in ReadingContent as JSON for non-reading types
			typeMeta := buildTypeMetadata(activity, actType)
			if typeMeta != "" && actType != "reading" {
				if item.ReadingContent != "" {
					item.ReadingContent = typeMeta + "\n---\n" + item.ReadingContent
				} else {
					item.ReadingContent = typeMeta
				}
			}

			if rawOpts, ok := activity["options"].([]interface{}); ok {
				opts := make([]string, 0, len(rawOpts))
				for _, o := range rawOpts {
					if s, ok := o.(string); ok && s != "" {
						opts = append(opts, s)
					}
				}
				item.Options = opts
			}

			if rawExpl, ok := activity["optionExplanations"].([]interface{}); ok {
				explanations := make([]string, 0, len(rawExpl))
				for _, e := range rawExpl {
					if s, ok := e.(string); ok {
						explanations = append(explanations, s)
					}
				}
				item.OptionExplanations = explanations
			}

			if rawIdx, ok := activity["correctIndexes"].([]interface{}); ok {
				idxs := make([]int, 0, len(rawIdx))
				for _, idx := range rawIdx {
					if f, ok := idx.(float64); ok {
						idxs = append(idxs, int(f))
					}
				}
				item.CorrectIndexes = idxs
			}

			if rawTCs, ok := activity["testCases"].([]interface{}); ok {
				tcs := make([]domain.TestCase, 0, len(rawTCs))
				for _, t := range rawTCs {
					tc, ok := t.(map[string]interface{})
					if !ok {
						continue
					}
					input, _ := tc["input"].(string)
					expected, _ := tc["expectedOutput"].(string)
					// Skip placeholder test cases with both fields empty
					if strings.TrimSpace(input) == "" && strings.TrimSpace(expected) == "" {
						continue
					}
					tcs = append(tcs, domain.TestCase{Input: input, ExpectedOutput: expected})
				}
				item.TestCases = tcs
			}

			// Extract estimated time
			if estRaw, ok := activity["estimatedMinutes"]; ok {
				if est, ok := estRaw.(float64); ok {
					item.EstimatedTimeMinutes = int(est)
				}
			}

			// Extract validation script
			if vs, ok := activity["validationScript"].(string); ok {
				item.ValidationScript = vs
			}

			contents = append(contents, item)
			contentIDs = append(contentIDs, actID)
		}

		les := domain.Lesson{
			ID: lessonID, ModuleID: modID, Title: classTitle,
			Summary: classSummary, Theory: classSummary,
			ContentIDs: contentIDs, MonitorIDs: gc.MonitorIDs,
			CreatedAt: time.Now(), UpdatedAt: time.Now(),
		}
		lessons = append(lessons, les)
		moduleIDs = append(moduleIDs, modID)
	}

	// Accumulate module IDs in the learning path instead of replacing them
	existingModuleIDSet := make(map[string]bool)
	for _, id := range lp.ModuleIDs {
		existingModuleIDSet[id] = true
	}
	for _, id := range moduleIDs {
		if !existingModuleIDSet[id] {
			lp.ModuleIDs = append(lp.ModuleIDs, id)
		}
	}

	gc.ModuleIDs = moduleIDs

	if err := s.repo.SyncApprovedCourse(lp, gc, modules, lessons, contents); err != nil {
		log.Printf("SyncApprovedCourse error: %v", err)
		return err
	}

	// Auto-create (or update) a badge class for this course so that
	// AutoIssueBadgeOnCourseCompletion can find it by courseID.
	// The badge is keyed to the guided course ID so each course gets its own badge.
	badgeID := "badge-" + courseID
	badgeDescription := subtitle
	if badgeDescription == "" {
		badgeDescription = "Completaste el curso: " + title + "."
	}
	s.repo.CreateBadgeClass(domain.BadgeClass{
		ID:          badgeID,
		Name:        title,
		Description: badgeDescription,
		CriteriaURL: "Completar todos los módulos y actividades del curso: " + title,
		IssuerID:    "https://kokoacademy.xyz/issuers/1",
		IssuerName:  "Koko",
		IssuerURL:   "https://kokoacademy.xyz",
		IssuerEmail: "certificaciones@kokoacademy.xyz",
		// CourseID holds the guided course ID so AutoIssueBadgeOnCourseCompletion can match it.
		CourseID: courseID,
	})

	return nil
}

// extractStringField tries to get a string value from an activity map.
// The parser may output values as []interface{} (JSON array from splitIntoParagraphs),
// so it joins array elements with newlines.
func extractStringField(activity map[string]interface{}, keys ...string) string {
	for _, k := range keys {
		if v, ok := activity[k]; ok {
			switch val := v.(type) {
			case string:
				return val
			case []interface{}:
				parts := make([]string, 0, len(val))
				for _, item := range val {
					if s, ok := item.(string); ok {
						parts = append(parts, s)
					}
				}
				return strings.Join(parts, "\n\n")
			}
		}
	}
	return ""
}

// buildTypeMetadata creates a JSON string with activity-specific data
// that doesn't fit into the ContentItem struct. This is stored in ReadingContent
// for non-reading activity types so the frontend can render interactive UIs.
func buildTypeMetadata(activity map[string]interface{}, actType string) string {
	switch actType {
	case "true_false":
		tfAnswer, _ := activity["trueFalseAnswer"].(bool)
		affirmation := extractStringField(activity, "statement", "Afirmación")
		explicacion := extractStringField(activity, "explicacion")
		b, _ := json.Marshal(map[string]interface{}{
			"trueFalseAnswer": tfAnswer,
			"affirmation":     affirmation,
			"explicacion":     explicacion,
		})
		return string(b)
	case "output_prediction":
		code, _ := activity["predictionCode"].(string)
		output, _ := activity["predictionOutput"].(string)
		explicacion := extractStringField(activity, "explicacion")
		b, _ := json.Marshal(map[string]interface{}{
			"predictionCode":   code,
			"predictionOutput": output,
			"explicacion":      explicacion,
		})
		return string(b)
	case "matching":
		pairs := activity["matchingPairs"]
		instrucciones := extractStringField(activity, "statement", "Instrucciones")
		b, _ := json.Marshal(map[string]interface{}{
			"matchingPairs": pairs,
			"instrucciones": instrucciones,
		})
		return string(b)
	case "fill_blank":
		blankAnswer, _ := activity["blankAnswer"].(string)
		explicacion := extractStringField(activity, "explicacion")
		b, _ := json.Marshal(map[string]interface{}{
			"blankAnswer": blankAnswer,
			"explicacion": explicacion,
		})
		return string(b)
	case "short_answer":
		shortAnswer, _ := activity["shortAnswer"].(string)
		explicacion := extractStringField(activity, "explicacion")
		b, _ := json.Marshal(map[string]interface{}{
			"shortAnswer": shortAnswer,
			"explicacion": explicacion,
		})
		return string(b)
	case "code", "lab":
		expectedOutput, _ := activity["expectedOutput"].(string)
		starterCode, _ := activity["starterCode"].(string)
		libraries, _ := activity["libraries"].([]interface{})
		libStrs := make([]string, 0)
		if libraries != nil {
			for _, l := range libraries {
				if s, ok := l.(string); ok {
					libStrs = append(libStrs, s)
				}
			}
		}
		b, _ := json.Marshal(map[string]interface{}{
			"expectedOutput": expectedOutput,
			"starterCode":    starterCode,
			"libraries":      libStrs,
		})
		return string(b)
	case "exam":
		examMode, _ := activity["examMode"].(string)
		examQuestions := activity["examQuestions"]
		b, _ := json.Marshal(map[string]interface{}{
			"examMode":      examMode,
			"examQuestions": examQuestions,
		})
		return string(b)
	}
	return ""
}

func reportReferenceTime(item domain.CommunityReport) time.Time {
	if item.ReviewedAt != nil {
		return *item.ReviewedAt
	}
	return item.CreatedAt
}

func (s *PlatformService) CheckRefundEligibility(userID, paymentID string) RefundEligibility {
	payment, found := s.repo.GetPayment(paymentID)
	if !found || payment.UserID != userID {
		return RefundEligibility{Eligible: false, Tier: "denied", Reason: "pago no encontrado"}
	}

	if s.repo.HasRefundLock(paymentID) {
		return RefundEligibility{Eligible: false, Tier: "denied", Reason: "reembolso ya solicitado"}
	}

	refundCount, _ := s.repo.GetRefundCount(userID)
	if refundCount >= 2 {
		return RefundEligibility{Eligible: false, Tier: "denied", Reason: "limite de reembolsos alcanzado"}
	}

	hoursSincePayment := time.Since(payment.CreatedAt).Hours()
	if hoursSincePayment <= 48 {
		return RefundEligibility{Eligible: true, Tier: "full", Reason: "reembolso total disponible"}
	}
	if hoursSincePayment <= 168 {
		return RefundEligibility{Eligible: true, Tier: "partial", Reason: "reembolso parcial disponible", DeductionCOP: 5000}
	}

	return RefundEligibility{Eligible: false, Tier: "credit_only", Reason: "solo credito en plataforma", CreditAmountCOP: payment.AmountCOP / 2}
}

func (s *PlatformService) GetPaymentActivitySummary(userID, paymentID string) (PaymentActivitySummary, error) {
	payment, found := s.repo.GetPayment(paymentID)
	if !found {
		return PaymentActivitySummary{}, errors.New("payment not found")
	}
	if payment.UserID != userID {
		return PaymentActivitySummary{}, errors.New("payment does not belong to user")
	}

	since := payment.CreatedAt
	logins := s.repo.CountAuditActions(userID, "login", "", "", since)
	codeExecutions := s.repo.CountAuditActions(userID, "submit_content", "content", "", since)

	coursesStarted := 0
	coursesCompleted := 0
	for _, progress := range s.repo.ListCourseProgressByUser(userID) {
		if progress.UpdatedAt.After(since) || progress.UpdatedAt.Equal(since) {
			coursesStarted++
			if progress.Completed {
				coursesCompleted++
			}
		}
	}

	return PaymentActivitySummary{
		Logins:           logins,
		CodeExecutions:   codeExecutions,
		CoursesStarted:   coursesStarted,
		CoursesCompleted: coursesCompleted,
	}, nil
}

func (s *PlatformService) CheckExpiringPlans() []domain.User {
	return s.repo.ListExpiringSubscriptions(7)
}

// resolveLearningPathID maps a domain name to the correct learning path ID
func resolveLearningPathID(domain string) string {
	domain = strings.ToLower(strings.TrimSpace(domain))

	// Map common domain variations to canonical learning path IDs
	domainMap := map[string]string{
		"compilers":               "lp-compilers",
		"compiladores":            "lp-compilers",
		"operating-systems":       "lp-operating-systems",
		"sistemas-operativos":     "lp-operating-systems",
		"os":                      "lp-operating-systems",
		"ai":                      "lp-ai",
		"artificial-intelligence": "lp-ai",
		"inteligencia-artificial": "lp-ai",
		"data-structures":         "lp-data-structures",
		"estructuras-de-datos":    "lp-data-structures",
		"networks":                "lp-networks",
		"redes":                   "lp-networks",
		"databases":               "lp-databases",
		"bases-de-datos":          "lp-databases",
		"cybersecurity":           "lp-cybersecurity",
		"ciberseguridad":          "lp-cybersecurity",
	}

	if lpID, exists := domainMap[domain]; exists {
		return lpID
	}

	// Default: create ID from domain
	return "lp-" + domain
}

// resolveLearningPathTitle returns a display title for a domain
func resolveLearningPathTitle(domain string) string {
	domain = strings.ToLower(strings.TrimSpace(domain))

	titleMap := map[string]string{
		"compilers":               "Rama de Compiladores",
		"compiladores":            "Rama de Compiladores",
		"operating-systems":       "Rama de Sistemas Operativos",
		"sistemas-operativos":     "Rama de Sistemas Operativos",
		"os":                      "Rama de Sistemas Operativos",
		"ai":                      "Rama de Inteligencia Artificial",
		"artificial-intelligence": "Rama de Inteligencia Artificial",
		"inteligencia-artificial": "Rama de Inteligencia Artificial",
		"data-structures":         "Rama de Estructuras de Datos",
		"estructuras-de-datos":    "Rama de Estructuras de Datos",
		"networks":                "Rama de Redes",
		"redes":                   "Rama de Redes",
		"databases":               "Rama de Bases de Datos",
		"bases-de-datos":          "Rama de Bases de Datos",
		"cybersecurity":           "Rama de Ciberseguridad",
		"ciberseguridad":          "Rama de Ciberseguridad",
	}

	if title, exists := titleMap[domain]; exists {
		return title
	}

	// Default: capitalize first letter
	if len(domain) > 0 {
		return "Rama de " + strings.ToUpper(domain[:1]) + domain[1:]
	}
	return "Rama Académica"
}

// resolveLearningPathDescription returns a description for a domain
func resolveLearningPathDescription(domain string) string {
	domain = strings.ToLower(strings.TrimSpace(domain))

	descMap := map[string]string{
		"compilers":               "Teoría y práctica de compiladores, análisis léxico, sintáctico y generación de código",
		"compiladores":            "Teoría y práctica de compiladores, análisis léxico, sintáctico y generación de código",
		"operating-systems":       "Fundamentos de sistemas operativos, procesos, memoria, concurrencia y filesystems",
		"sistemas-operativos":     "Fundamentos de sistemas operativos, procesos, memoria, concurrencia y filesystems",
		"os":                      "Fundamentos de sistemas operativos, procesos, memoria, concurrencia y filesystems",
		"ai":                      "Fundamentos de inteligencia artificial, búsqueda, aprendizaje automático y procesamiento de lenguaje natural",
		"artificial-intelligence": "Fundamentos de inteligencia artificial, búsqueda, aprendizaje automático y procesamiento de lenguaje natural",
		"inteligencia-artificial": "Fundamentos de inteligencia artificial, búsqueda, aprendizaje automático y procesamiento de lenguaje natural",
	}

	if desc, exists := descMap[domain]; exists {
		return desc
	}

	return "Cursos y recursos académicos"
}

// SyncAllPublishedCourses syncs all published courses from the catalog to structured tables.
// This should be called on application startup to ensure database consistency.
func (s *PlatformService) SyncAllPublishedCourses() (int, int, error) {
	catalog, ok := s.repo.GetContentCatalog()
	if !ok {
		log.Println("[SYNC] No content catalog found in Redis")
		return 0, 0, nil
	}

	var courses []map[string]interface{}
	if err := json.Unmarshal(catalog, &courses); err != nil {
		return 0, 0, fmt.Errorf("failed to parse catalog: %w", err)
	}

	synced := 0
	failed := 0
	var validIDs []string

	for _, course := range courses {
		courseID, _ := course["id"].(string)
		status, _ := course["status"].(string)

		if status != "published" {
			log.Printf("[SYNC] Skipping unpublished course: %s", courseID)
			continue
		}

		if err := s.syncCourseFromCatalog(course); err != nil {
			log.Printf("[SYNC] Failed to sync course %s: %v", courseID, err)
			failed++
			continue
		}

		validIDs = append(validIDs, courseID)
		synced++
		log.Printf("[SYNC] Successfully synced course: %s", courseID)
	}

	if len(validIDs) > 0 {
		if err := s.repo.ArchiveMissingCourses(validIDs); err != nil {
			log.Printf("[SYNC] Warning: failed to archive missing courses: %v", err)
		}
	}

	log.Printf("[SYNC] Completed: %d synced, %d failed out of %d total courses", synced, failed, len(courses))
	return synced, failed, nil
}

// --- Session Polls ---

func (s *PlatformService) CreateSessionPoll(actor domain.User, sessionID string, dates []time.Time) (domain.SessionPollWithOptions, error) {
	session, ok := s.repo.GetSession(sessionID)
	if !ok {
		return domain.SessionPollWithOptions{}, errors.New("sesión no encontrada")
	}

	if actor.Role != domain.RoleAdmin && actor.ID != session.MonitorID {
		return domain.SessionPollWithOptions{}, errors.New("solo el monitor de la sesión puede crear encuestas")
	}

	if session.Status != domain.SessionStatusUpcoming {
		return domain.SessionPollWithOptions{}, errors.New("solo se pueden crear encuestas para sesiones próximas")
	}

	// Check no existing open poll for this session
	if existing, _ := s.repo.GetPollBySession(sessionID); existing.PollID != "" && existing.Status == domain.PollStatusOpen {
		return domain.SessionPollWithOptions{}, errors.New("ya existe una encuesta abierta para esta sesión")
	}

	if len(dates) != 3 {
		return domain.SessionPollWithOptions{}, errors.New("se requieren exactamente 3 fechas propuestas")
	}

	poll := domain.SessionPoll{
		PollID:    "poll-" + uuid.New().String()[:8],
		SessionID: sessionID,
		MonitorID: actor.ID,
		Status:    domain.PollStatusOpen,
	}
	var options []domain.SessionPollOption
	for _, d := range dates {
		options = append(options, domain.SessionPollOption{
			OptionID:    "opt-" + uuid.New().String()[:8],
			PollID:      poll.PollID,
			ScheduledAt: d,
		})
	}

	result, err := s.repo.CreatePoll(poll, options)
	if err != nil {
		return domain.SessionPollWithOptions{}, err
	}

	s.repo.AddAuditLog(domain.AuditLog{
		ID:       "log-" + uuid.New().String()[:8],
		ActorID:  actor.ID,
		Action:   "create_poll",
		Entity:   "session_poll",
		EntityID: result.PollID,
		Meta:     map[string]string{"session_id": sessionID},
	})

	withOpts, _ := s.repo.GetPollBySession(sessionID)
	return withOpts, nil
}

func (s *PlatformService) GetSessionPoll(actor domain.User, sessionID string) (domain.SessionPollWithOptions, error) {
	poll, ok := s.repo.GetPollBySession(sessionID)
	if !ok {
		return domain.SessionPollWithOptions{}, errors.New("no hay encuesta para esta sesión")
	}

	// Add current user's vote if any
	if optionID, voted := s.repo.GetUserVoteInPoll(actor.ID, poll.PollID); voted {
		poll.UserVote = &optionID
	}

	return poll, nil
}

func (s *PlatformService) CastPollVote(actor domain.User, sessionID string, optionID string) error {
	poll, ok := s.repo.GetPollBySession(sessionID)
	if !ok {
		return errors.New("no hay encuesta para esta sesión")
	}

	if poll.Status != domain.PollStatusOpen {
		return errors.New("la encuesta ya no está abierta")
	}

	if optionID == "" {
		return errors.New("debes seleccionar una opción")
	}

	// Only Plus users can vote on session schedule polls
	if actor.Plan != domain.PlanPlus {
		return errors.New("la votación de horarios es exclusiva para usuarios Plus. Mejora a Plus para participar")
	}
	weight := 1

	// Validate option belongs to this poll
	found := false
	for _, o := range poll.Options {
		if o.OptionID == optionID {
			found = true
			break
		}
	}
	if !found {
		return errors.New("opción inválida para esta encuesta")
	}

	// Check user hasn't already voted
	if _, voted := s.repo.GetUserVoteInPoll(actor.ID, poll.PollID); voted {
		return errors.New("ya has votado en esta encuesta")
	}

	if err := s.repo.CastVote(optionID, actor.ID, weight); err != nil {
		return err
	}

	s.repo.AddAuditLog(domain.AuditLog{
		ID:       "log-" + uuid.New().String()[:8],
		ActorID:  actor.ID,
		Action:   "cast_vote",
		Entity:   "session_poll",
		EntityID: poll.PollID,
		Meta:     map[string]string{"option_id": optionID, "weight": fmt.Sprintf("%d", weight)},
	})

	return nil
}

func (s *PlatformService) ResolveSessionPoll(actor domain.User, sessionID string, winningOptionID string) (time.Time, error) {
	poll, ok := s.repo.GetPollBySession(sessionID)
	if !ok {
		return time.Time{}, errors.New("no hay encuesta para esta sesión")
	}

	if poll.Status != domain.PollStatusOpen {
		return time.Time{}, errors.New("la encuesta ya fue resuelta")
	}

	// Only the session monitor or admin can resolve
	if actor.Role != domain.RoleAdmin {
		session, ok := s.repo.GetSession(sessionID)
		if !ok || actor.ID != session.MonitorID {
			return time.Time{}, errors.New("solo el monitor puede resolver la encuesta")
		}
	}

	voteCounts, totalVotes := s.repo.CountPollVotesByOption(poll.PollID)

	if totalVotes < 3 {
		return time.Time{}, fmt.Errorf("se requieren al menos 3 votos para confirmar la sesión. Votos actuales: %d", totalVotes)
	}

	// Find the winning option by vote count (no weights).
	// Tiebreaker: first option to reach the tied count wins.
	bestCount := -1
	var tiedOptionIDs []string
	selectedOptionID := ""

	for _, o := range poll.Options {
		if counts, exists := voteCounts[o.OptionID]; exists {
			count := counts[0] // voteCount (no longer using weighted sum)
			if count > bestCount {
				bestCount = count
				tiedOptionIDs = []string{o.OptionID}
			} else if count == bestCount {
				tiedOptionIDs = append(tiedOptionIDs, o.OptionID)
			}
		}
	}

	if len(tiedOptionIDs) > 1 {
		// Tiebreaker: the option that reached bestCount first wins
		earliest := time.Now().AddDate(100, 0, 0)
		for _, oid := range tiedOptionIDs {
			reachedAt, ok := s.repo.GetOptionReachedCountAt(oid, bestCount)
			if ok && reachedAt.Before(earliest) {
				earliest = reachedAt
				selectedOptionID = oid
			}
		}
	} else if len(tiedOptionIDs) == 1 {
		selectedOptionID = tiedOptionIDs[0]
	}

	// If monitor provided explicit tiebreaker, it overrides
	if winningOptionID != "" {
		selectedOptionID = winningOptionID
	}

	if selectedOptionID == "" {
		return time.Time{}, errors.New("no se pudo determinar una opción ganadora")
	}

	// Get the selected date
	var selectedDate time.Time
	for _, o := range poll.Options {
		if o.OptionID == selectedOptionID {
			selectedDate = o.ScheduledAt
			break
		}
	}

	// Resolve the poll
	now := time.Now()
	if err := s.repo.ResolvePoll(poll.PollID, now); err != nil {
		return time.Time{}, err
	}

	// Update the session's scheduled_at to the winning date
	session, _ := s.repo.GetSession(sessionID)
	session.ScheduledAt = selectedDate
	s.repo.UpsertSession(session)

	s.repo.AddAuditLog(domain.AuditLog{
		ID:       "log-" + uuid.New().String()[:8],
		ActorID:  actor.ID,
		Action:   "resolve_poll",
		Entity:   "session_poll",
		EntityID: poll.PollID,
		Meta:     map[string]string{"winning_option": selectedOptionID, "total_votes": fmt.Sprintf("%d", totalVotes)},
	})

	return selectedDate, nil
}

// --- OpenBadges ---

func (s *PlatformService) ListBadgeClasses() []domain.BadgeClass {
	return s.repo.ListBadgeClasses()
}

func (s *PlatformService) GetUserBadges(userID string) []domain.BadgeAssertion {
	assertions := s.repo.ListUserBadgeAssertions(userID)
	for i := range assertions {
		if bc, ok := s.repo.GetBadgeClass(assertions[i].BadgeClassID); ok {
			assertions[i].BadgeClass = &bc
		}
		if user, ok := s.repo.GetUser(userID); ok {
			assertions[i].UserName = user.Name
			assertions[i].UserEmail = user.Email
		}
	}
	return assertions
}

func (s *PlatformService) GetBadgeAssertionView(assertionID string) (map[string]interface{}, error) {
	a, ok := s.repo.GetBadgeAssertion(assertionID)
	if !ok {
		return nil, errors.New("certificación no encontrada")
	}
	if bc, ok := s.repo.GetBadgeClass(a.BadgeClassID); ok {
		a.BadgeClass = &bc
	}
	if user, ok := s.repo.GetUser(a.UserID); ok {
		a.UserName = user.Name
		a.UserEmail = user.Email
	}
	return map[string]interface{}{
		"id":           a.ID,
		"badgeClassId": a.BadgeClassID,
		"userId":       a.UserID,
		"courseId":     a.CourseID,
		"userName":     a.UserName,
		"userEmail":    a.UserEmail,
		"issuedOn":     a.IssuedOn,
		"badgeClass":   a.BadgeClass,
		"founderName":  s.founderName,
	}, nil
}

func (s *PlatformService) GetBadgeAssertionLD(assertionID string) (*domain.BadgeAssertionLD, error) {
	a, ok := s.repo.GetBadgeAssertion(assertionID)
	if !ok {
		return nil, errors.New("certificación no encontrada")
	}

	if a.BadgeClass == nil {
		return nil, errors.New("badge class no encontrada")
	}

	user, ok := s.repo.GetUser(a.UserID)
	if !ok {
		return nil, errors.New("usuario no encontrado")
	}

	bc := a.BadgeClass

	ld := &domain.BadgeAssertionLD{
		Context: []string{"https://w3id.org/openbadges/v3"},
		Type:    []string{"Assertion"},
		ID:      fmt.Sprintf("https://kokoacademy.xyz/api/badges/%s", a.ID),
		Recipient: map[string]string{
			"type":     "email",
			"identity": user.Email,
			"hashed":   "false",
		},
		Badge: map[string]any{
			"type":        "BadgeClass",
			"id":          fmt.Sprintf("https://kokoacademy.xyz/api/badge-classes/%s", bc.ID),
			"name":        bc.Name,
			"description": bc.Description,
			"criteria":    map[string]string{"narrative": bc.CriteriaURL},
			"issuer": map[string]string{
				"id":    bc.IssuerID,
				"name":  bc.IssuerName,
				"url":   bc.IssuerURL,
				"email": bc.IssuerEmail,
			},
		},
		Verification: map[string]string{
			"type": "HostedBadge",
		},
		IssuedOn: a.IssuedOn.Format(time.RFC3339),
	}

	if a.EvidenceURL != "" {
		ld.Evidence = []map[string]string{
			{"id": a.EvidenceURL, "type": "Evidence"},
		}
	}

	return ld, nil
}

func (s *PlatformService) AutoIssueBadgeOnCourseCompletion(userID, courseID string) error {
	bc, ok := s.repo.GetBadgeClassByCourse(courseID)
	if !ok {
		// Try matching by learning path ID
		if course, courseOk := s.repo.GetGuidedCourse(courseID); courseOk {
			bc, ok = s.repo.GetBadgeClassByCourse(course.LearningPathID)
		}
	}
	if !ok {
		// Try matching by domain prefix in course ID (e.g. "compilers" in "compilers-introduccion...")
		courseIDLower := strings.ToLower(courseID)
		for _, domain := range []string{"compilers", "operating-systems", "ai", "data-structures", "networks", "databases", "cybersecurity"} {
			if strings.Contains(courseIDLower, domain) {
				bc, ok = s.repo.GetBadgeClassByCourse("lp-" + domain)
				if ok {
					break
				}
			}
		}
	}
	if !ok {
		return nil // No badge configured, skip
	}

	if s.repo.HasBadgeAssertion(userID, bc.ID) {
		return nil // Already awarded
	}

	assertion := domain.BadgeAssertion{
		ID:           "assert-" + uuid.New().String()[:8],
		BadgeClassID: bc.ID,
		UserID:       userID,
		CourseID:     courseID,
	}
	_, err := s.repo.CreateBadgeAssertion(assertion)
	if err != nil {
		return err
	}

	s.repo.AddAuditLog(domain.AuditLog{
		ID:       "log-" + uuid.New().String()[:8],
		ActorID:  userID,
		Action:   "badge_issued",
		Entity:   "badge_assertion",
		EntityID: assertion.ID,
		Meta:     map[string]string{"badge_class_id": bc.ID, "course_id": courseID},
	})

	return nil
}

func (s *PlatformService) SaveTransaction(tx domain.Transaction) error {
	return s.repo.(*repository.PostgresRepository).SaveTransaction(tx)
}

func (s *PlatformService) ListTransactions() []domain.Transaction {
	return s.repo.(*repository.PostgresRepository).ListTransactions()
}

// CreateSessionCheckout initializes a Wompi payment for a mentoring session.
func (s *PlatformService) CreateSessionCheckout(userID, sessionID string) (*domain.CheckoutResponse, error) {
	repo := s.repo.(*repository.PostgresRepository)

	user, ok := repo.GetUser(userID)
	if !ok {
		return nil, errors.New("usuario no encontrado")
	}

	if user.Plan != domain.PlanBase {
		return nil, errors.New("solo los usuarios con plan Base necesitan pagar por sesión")
	}

	session, ok := repo.GetSession(sessionID)
	if !ok {
		return nil, errors.New("sesión no encontrada")
	}

	if session.Status != domain.SessionStatusUpcoming {
		return nil, errors.New("esta sesión ya no está disponible")
	}

	if session.ScheduledAt.Before(time.Now()) {
		return nil, errors.New("esta sesión ya pasó")
	}

	if session.PricePerSeat <= 0 {
		return nil, errors.New("esta sesión no requiere pago")
	}

	// Check not already booked
	for _, b := range repo.ListUserBookings(userID) {
		if b.ID == sessionID {
			return nil, errors.New("ya estás agendado para esta sesión")
		}
	}

	reference := uuid.New().String()
	tx := domain.Transaction{
		ID:          uuid.New().String(),
		UserID:      userID,
		Reference:   reference,
		AmountCOP:   session.PricePerSeat,
		Plan:        "mentoring",
		Status:      "pending",
		SessionID:   &sessionID,
		PaymentType: "mentoring",
	}

	if err := repo.SaveTransaction(tx); err != nil {
		return nil, err
	}

	integritySecret := os.Getenv("WOMPI_INTEGRITY_SECRET")
	pubKey := os.Getenv("WOMPI_PUBLIC_KEY")

	rawString := fmt.Sprintf("%s%dCOP%s", reference, session.PricePerSeat, integritySecret)
	hash := sha256.Sum256([]byte(rawString))
	signature := hex.EncodeToString(hash[:])

	return &domain.CheckoutResponse{
		Reference: reference,
		AmountCOP: session.PricePerSeat,
		Signature: signature,
		PublicKey: pubKey,
	}, nil
}

func (s *PlatformService) ConfirmTransaction(reference string, wompiID string, status string, paymentSourceID *int) error {
	repo := s.repo.(*repository.PostgresRepository)

	tx, ok := repo.GetTransactionByReference(reference)
	if !ok {
		return errors.New("transaction not found")
	}

	tx.WompiTransactionID = &wompiID
	tx.Status = status
	if err := repo.SaveTransaction(tx); err != nil {
		return err
	}

	if status != "APPROVED" {
		return nil
	}

	// Handle mentoring session payments: book the session directly.
	if tx.PaymentType == "mentoring" && tx.SessionID != nil {
		sessionID := *tx.SessionID
		_, sessionOk := repo.GetSession(sessionID)
		if !sessionOk {
			fmt.Printf("WARNING: mentoring payment for unknown session %s\n", sessionID)
			return nil
		}
		if err := repo.BookSession(tx.UserID, sessionID); err != nil {
			fmt.Printf("WARNING: failed to book session %s for user %s: %v\n", sessionID, tx.UserID, err)
		}
		return nil
	}

	// Handle plan subscription payments.
	u, ok := repo.GetUser(tx.UserID)
	if !ok {
		return errors.New("user not found")
	}

	// Extend or set plan expiration: always 30 days from now per successful charge.
	expires := time.Now().AddDate(0, 1, 0)
	u.PlanExpiresAt = &expires

	// Only upgrade the plan on the initial subscription charge.
	// On renewal, the user already has the plan — just extend the expiration.
	existingSub := repo.GetUserSubscription(u.ID)
	if existingSub.Plan == "" || existingSub.WompiSubscriptionID == nil {
		u.Plan = tx.Plan
	}
	repo.SaveUser(u)

	// Build subscription record.
	psIDStr := ""
	if paymentSourceID != nil {
		psIDStr = strconv.Itoa(*paymentSourceID)
	}

	sub := domain.UserSubscription{
		UserID:             u.ID,
		Plan:               u.Plan,
		SubscriptionStatus: "active",
	}

	// If we have a payment source and no existing Wompi subscription, register it with Wompi.
	if paymentSourceID != nil && existingSub.WompiSubscriptionID == nil {
		wompiSubID, err := s.createWompiSubscription(u.Email, *paymentSourceID, tx)
		if err != nil {
			// Log but don't fail: the initial payment already succeeded.
			// The subscription can be created manually or via retry.
			fmt.Printf("WARNING: failed to create Wompi subscription for user %s: %v\n", u.ID, err)
		} else {
			sub.WompiSubscriptionID = &wompiSubID
		}
	} else {
		// Preserve existing subscription data on renewal.
		sub.WompiSubscriptionID = existingSub.WompiSubscriptionID
	}

	if psIDStr != "" {
		sub.PaymentSourceID = &psIDStr
	} else if existingSub.PaymentSourceID != nil {
		sub.PaymentSourceID = existingSub.PaymentSourceID
	}

	sub.BillingMode = tx.BillingMode

	if tx.BillingMode == "duo" {
		sub.SeatsTotal = 2
		sub.SeatsUsed = 1
	} else {
		sub.SeatsTotal = 1
		sub.SeatsUsed = 1
	}

	repo.SaveUserSubscriptionFull(sub)

	if tx.BillingMode == "duo" && existingSub.WompiSubscriptionID == nil {
		// First time buying Duo, create the invite code
		invite := domain.SubscriptionInvite{
			ID:          uuid.New().String(),
			PayerUserID: u.ID,
			InviteCode:  "DUO-" + strings.ToUpper(uuid.New().String()[:8]),
			Status:      "pending",
		}
		repo.CreateSubscriptionInvite(invite)
	}

	return nil
}

// createWompiSubscription registers a recurring subscription with Wompi's API.
// Returns the Wompi subscription ID.
func (s *PlatformService) createWompiSubscription(customerEmail string, paymentSourceID int, tx domain.Transaction) (string, error) {
	privateKey := os.Getenv("WOMPI_PRIVATE_KEY")
	if privateKey == "" {
		return "", errors.New("WOMPI_PRIVATE_KEY not set")
	}

	planName := string(tx.Plan)
	planDesc := fmt.Sprintf("Plan %s - %s", planName, tx.BillingMode)

	intervalCount := 1
	if tx.BillingMode == "semester" {
		intervalCount = 6
	}

	body := map[string]interface{}{
		"customer_email":    customerEmail,
		"payment_source_id": paymentSourceID,
		"reference":         tx.Reference,
		"plan": map[string]interface{}{
			"name":            planName,
			"description":     planDesc,
			"amount_in_cents": tx.AmountCOP,
			"currency":        "COP",
			"interval":        "month",
			"interval_count":  intervalCount,
		},
	}

	payload, err := json.Marshal(body)
	if err != nil {
		return "", err
	}

	req, err := http.NewRequest("POST", "https://api.wompi.co/v1/subscriptions", bytes.NewReader(payload))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+privateKey)

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	respBody, _ := io.ReadAll(resp.Body)

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", fmt.Errorf("wompi subscriptions API returned %d: %s", resp.StatusCode, string(respBody))
	}

	var result struct {
		Data struct {
			ID string `json:"id"`
		} `json:"data"`
	}
	if err := json.Unmarshal(respBody, &result); err != nil {
		return "", fmt.Errorf("failed to parse subscription response: %w", err)
	}

	return result.Data.ID, nil
}

func (s *PlatformService) GetPendingInvitesForUser(userID string) ([]domain.SubscriptionInvite, error) {
	repo := s.repo.(*repository.PostgresRepository)
	return repo.GetPendingInvitesForUser(userID)
}

func (s *PlatformService) RedeemInvite(userID string, inviteCode string) error {
	repo := s.repo.(*repository.PostgresRepository)

	invite, ok := repo.GetSubscriptionInviteByCode(inviteCode)
	if !ok {
		return errors.New("Invalid invite code")
	}

	if invite.Status != "pending" {
		return errors.New("Invite code has already been redeemed")
	}

	if invite.PayerUserID == userID {
		return errors.New("You cannot redeem your own invite")
	}

	// Get payer subscription
	payerSub := repo.GetUserSubscription(invite.PayerUserID)
	if payerSub.Plan == "" || payerSub.SubscriptionStatus != "active" {
		return errors.New("The subscription associated with this invite is not active")
	}

	if payerSub.SeatsUsed >= payerSub.SeatsTotal {
		return errors.New("This subscription has no available seats")
	}

	// Update user plan
	user, ok := repo.GetUser(userID)
	if !ok {
		return errors.New("User not found")
	}
	user.Plan = payerSub.Plan
	user.PlanExpiresAt = payerSub.PlanExpiresAt
	repo.SaveUser(user)

	// Update guest subscription record
	guestSub := domain.UserSubscription{
		UserID:              userID,
		Plan:                payerSub.Plan,
		WompiSubscriptionID: payerSub.WompiSubscriptionID,
		PaymentSourceID:     payerSub.PaymentSourceID,
		SubscriptionStatus:  "active",
		BillingMode:         payerSub.BillingMode,
		ParentUserID:        &invite.PayerUserID,
		SeatsTotal:          1,
		SeatsUsed:           1,
	}
	repo.SaveUserSubscriptionFull(guestSub)

	// Update payer subscription seats
	payerSub.SeatsUsed += 1
	repo.SaveUserSubscriptionFull(payerSub)

	// Mark invite as redeemed
	invite.Status = "redeemed"
	invite.RedeemedBy = &userID
	repo.UpdateSubscriptionInvite(invite)

	return nil
}

func (s *PlatformService) LeaveDuoPlan(userID string) error {
	repo := s.repo.(*repository.PostgresRepository)

	sub := repo.GetUserSubscription(userID)
	if sub.ParentUserID == nil || *sub.ParentUserID == "" {
		return errors.New("No eres un invitado en un plan Duo, eres el pagador principal o tienes un plan individual.")
	}

	parentSub := repo.GetUserSubscription(*sub.ParentUserID)
	if parentSub.SeatsUsed > 0 {
		parentSub.SeatsUsed -= 1
		repo.SaveUserSubscriptionFull(parentSub)
	}

	// Downgrade the user to free immediately
	user, ok := repo.GetUser(userID)
	if ok {
		user.Plan = ""
		user.PlanExpiresAt = nil
		repo.SaveUser(user)
	}

	// Delete their subscription record (or remove the parent_user_id and set to empty)
	sub.Plan = ""
	sub.ParentUserID = nil
	sub.WompiSubscriptionID = nil
	sub.PaymentSourceID = nil
	sub.SubscriptionStatus = "canceled"
	sub.BillingMode = "monthly"
	sub.SeatsTotal = 1
	sub.SeatsUsed = 1
	repo.SaveUserSubscriptionFull(sub)

	return nil
}

// --- Koko Lab ---

func (s *PlatformService) GetLabCatalog() []domain.LabChallenge {
	return s.repo.GetLabCatalog()
}

func (s *PlatformService) SaveLabCatalog(catalog []domain.LabChallenge) error {
	return s.repo.SaveLabCatalog(catalog)
}

func (s *PlatformService) GetUserLabUnlocks(userID string) []domain.UserLabUnlock {
	return s.repo.GetUserLabUnlocks(userID)
}

func (s *PlatformService) SaveUserLabUnlock(unlock domain.UserLabUnlock) error {
	return s.repo.SaveUserLabUnlock(unlock)
}
