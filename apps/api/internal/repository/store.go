// AppendAuditLog agrega un registro de auditoría
func (s *MemoryStore) AppendAuditLog(log domain.AuditLog) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.auditLogs = append(s.auditLogs, log)
}
package repository

import (
	"database/sql"
	"errors"
	"os"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"

	"koko/api/internal/domain"
)

var (
	ErrInvalidUserID = errors.New("invalid user id")
)

type MemoryStore struct {
	mu                             sync.RWMutex
	db                             *sql.DB
	users                          map[string]domain.User
	usersByEmail                   map[string]string
	usersByUsername                map[string]string
	passwordResets                 map[string]passwordResetRecord
	learningPaths                  map[string]domain.LearningPath
	guidedCourses                  map[string]domain.GuidedCourse
	modules                        map[string]domain.Module
	lessons                        map[string]domain.Lesson
	contents                       map[string]domain.ContentItem
	contentCatalog                 []byte
	contentCatalogVersions         []domain.ContentCatalogVersion
	nextContentCatalogVersion      int
	publishedContentCatalogVersion int
	progress                       map[string]domain.Progress
	courseProgress                 map[string]domain.CourseProgress
	courseEnrollments              map[string]domain.CourseEnrollment
	mentoringSessions              map[string]domain.MentoringSession
	courseMetadata                 map[string]domain.CourseMetadata
	courseReviews                  map[string][]domain.CourseReview
	posts                          map[string]domain.CommunityPost
	replies                        map[string][]domain.CommunityReply
	reports                        []domain.CommunityReport
	shopCatalog                    []domain.ShopItem
	auditLogs                      []domain.AuditLog
	payments                       []domain.PaymentEvent
	xpConfig                       domain.XPConfig
	proposals                      map[string]domain.ContentProposal
	authRateLimit                  domain.AuthRateLimitConfig
	executionEvents                map[string][]time.Time
}

type passwordResetRecord struct {
	UserID    string
	ExpiresAt time.Time
}

func seedCredential(emailEnvKey, passwordEnvKey, fallbackEmail string) (string, string) {
	email := strings.TrimSpace(os.Getenv(emailEnvKey))
	if email == "" {
		email = fallbackEmail
	}

	password := os.Getenv(passwordEnvKey)
	if strings.TrimSpace(password) == "" {
		password = ""
	}

	return email, password
}

func demoSeedEnabled() bool {
	value := strings.ToLower(strings.TrimSpace(os.Getenv("ENABLE_DEMO_SEED")))
	if value == "" {
		return true
	}
	switch value {
	case "1", "true", "yes", "on":
		return true
	default:
		return false
	}
}

func NewMemoryStore() *MemoryStore {
	s := &MemoryStore{
		users:                          make(map[string]domain.User),
		usersByEmail:                   make(map[string]string),
		usersByUsername:                make(map[string]string),
		passwordResets:                 make(map[string]passwordResetRecord),
		learningPaths:                  make(map[string]domain.LearningPath),
		guidedCourses:                  make(map[string]domain.GuidedCourse),
		modules:                        make(map[string]domain.Module),
		lessons:                        make(map[string]domain.Lesson),
		contents:                       make(map[string]domain.ContentItem),
		contentCatalog:                 nil,
		contentCatalogVersions:         []domain.ContentCatalogVersion{},
		nextContentCatalogVersion:      1,
		publishedContentCatalogVersion: 0,
		progress:                       make(map[string]domain.Progress),
		courseProgress:                 make(map[string]domain.CourseProgress),
		courseEnrollments:              make(map[string]domain.CourseEnrollment),
		mentoringSessions:              make(map[string]domain.MentoringSession),
		courseMetadata:                 make(map[string]domain.CourseMetadata),
		courseReviews:                  make(map[string][]domain.CourseReview),
		posts:                          make(map[string]domain.CommunityPost),
		replies:                        make(map[string][]domain.CommunityReply),
		reports:                        []domain.CommunityReport{},
		auditLogs:                      []domain.AuditLog{},
		payments:                       []domain.PaymentEvent{},
		proposals:                      make(map[string]domain.ContentProposal),
		executionEvents:                make(map[string][]time.Time),
	}
	s.seed()
	return s
}

func enrollmentKey(userID, courseID string) string {
	return strings.TrimSpace(userID) + "|" + strings.TrimSpace(courseID)
}

func (s *MemoryStore) GetCourseEnrollment(userID, courseID string) (domain.CourseEnrollment, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	item, ok := s.courseEnrollments[enrollmentKey(userID, courseID)]
	return item, ok
}

func (s *MemoryStore) EnrollInCourse(userID, courseID string) domain.CourseEnrollment {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := time.Now()
	key := enrollmentKey(userID, courseID)
	if existing, ok := s.courseEnrollments[key]; ok {
		if existing.Status == "" {
			existing.Status = domain.EnrollmentStatusEnrolled
		}
		if existing.CreatedAt.IsZero() {
			existing.CreatedAt = now
		}
		existing.UpdatedAt = now
		s.courseEnrollments[key] = existing
		if err := s.persistCourseEnrollment(existing); err != nil {
			logPersistenceError("enroll_existing", err)
		}
		return existing
	}
	item := domain.CourseEnrollment{
		UserID:    strings.TrimSpace(userID),
		CourseID:  strings.TrimSpace(courseID),
		Status:    domain.EnrollmentStatusEnrolled,
		CreatedAt: now,
		UpdatedAt: now,
	}
	s.courseEnrollments[key] = item
	if err := s.persistCourseEnrollment(item); err != nil {
		logPersistenceError("enroll_new", err)
	}
	return item
}

func (s *MemoryStore) MarkCourseCompleted(userID, courseID string) (domain.CourseEnrollment, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := time.Now()
	key := enrollmentKey(userID, courseID)
	item, ok := s.courseEnrollments[key]
	if !ok {
		return domain.CourseEnrollment{}, false
	}
	item.Status = domain.EnrollmentStatusCompleted
	item.UpdatedAt = now
	if item.CreatedAt.IsZero() {
		item.CreatedAt = now
	}
	s.courseEnrollments[key] = item
	if err := s.persistCourseEnrollment(item); err != nil {
		logPersistenceError("complete_enrollment", err)
	}
	return item, true
}

func (s *MemoryStore) ListSessions(courseID, status string) []domain.MentoringSession {
	s.mu.RLock()
	defer s.mu.RUnlock()
	filterCourseID := strings.TrimSpace(courseID)
	filterStatus := strings.TrimSpace(status)
	items := make([]domain.MentoringSession, 0, len(s.mentoringSessions))
	for _, item := range s.mentoringSessions {
		if filterCourseID != "" {
			matched := item.CourseID == filterCourseID
			if !matched {
				for _, sessionCourseID := range item.CourseIDs {
					if sessionCourseID == filterCourseID {
						matched = true
						break
					}
				}
			}
			if !matched {
				continue
			}
		}
		if len(item.CourseIDs) == 0 && item.CourseID != "" {
			item.CourseIDs = []string{item.CourseID}
		}
		if item.CourseID == "" && len(item.CourseIDs) > 0 {
			item.CourseID = item.CourseIDs[0]
		}
		if filterCourseID != "" && item.CourseID == "" {
			continue
		}
		if filterStatus != "" && string(item.Status) != filterStatus {
			continue
		}
		items = append(items, item)
	}
	sort.Slice(items, func(i, j int) bool {
		return items[i].ScheduledAt.Before(items[j].ScheduledAt)
	})
	return items
}

func (s *MemoryStore) GetSession(id string) (domain.MentoringSession, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	item, ok := s.mentoringSessions[strings.TrimSpace(id)]
	return item, ok
}

func (s *MemoryStore) UpsertSession(item domain.MentoringSession) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.mentoringSessions[item.ID] = item
	if err := s.persistMentoringSession(item); err != nil {
		logPersistenceError("upsert_session", err)
	}
}

func (s *MemoryStore) DeleteSession(id string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	id = strings.TrimSpace(id)
	if _, ok := s.mentoringSessions[id]; !ok {
		return false
	}
	delete(s.mentoringSessions, id)
	if err := s.deleteMentoringSession(id); err != nil {
		logPersistenceError("delete_session", err)
	}
	return true
}

func (s *MemoryStore) GetCourseMetadata(courseID string) (domain.CourseMetadata, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	item, ok := s.courseMetadata[strings.TrimSpace(courseID)]
	return item, ok
}

func (s *MemoryStore) UpsertCourseMetadata(item domain.CourseMetadata) {
	s.mu.Lock()
	defer s.mu.Unlock()
	item.CourseID = strings.TrimSpace(item.CourseID)
	item.WhatYouWillLearn = normalizeStringSlice(item.WhatYouWillLearn)
	item.Skills = normalizeStringSlice(item.Skills)
	if item.UpdatedAt.IsZero() {
		item.UpdatedAt = time.Now()
	}
	s.courseMetadata[item.CourseID] = item
	if err := s.persistCourseMetadata(item); err != nil {
		logPersistenceError("upsert_course_metadata", err)
	}
}

func (s *MemoryStore) ListCourseReviews(courseID string, limit int) []domain.CourseReview {
	s.mu.RLock()
	defer s.mu.RUnlock()
	items := append([]domain.CourseReview{}, s.courseReviews[strings.TrimSpace(courseID)]...)
	sort.Slice(items, func(i, j int) bool {
		return items[i].CreatedAt.After(items[j].CreatedAt)
	})
	if limit > 0 && len(items) > limit {
		items = items[:limit]
	}
	return items
}

func (s *MemoryStore) UpsertCourseReview(item domain.CourseReview) domain.CourseReview {
	s.mu.Lock()
	defer s.mu.Unlock()
	courseID := strings.TrimSpace(item.CourseID)
	items := s.courseReviews[courseID]
	replaced := false
	for idx, existing := range items {
		if existing.ID == item.ID {
			items[idx] = item
			replaced = true
			break
		}
	}
	if !replaced {
		items = append(items, item)
	}
	s.courseReviews[courseID] = items
	if err := s.persistCourseReview(item); err != nil {
		logPersistenceError("upsert_course_review", err)
	}
	return item
}

func normalizeStringSlice(values []string) []string {
	if len(values) == 0 {
		return []string{}
	}
	result := make([]string, 0, len(values))
	seen := map[string]bool{}
	for _, value := range values {
		cleaned := strings.TrimSpace(value)
		if cleaned == "" || seen[cleaned] {
			continue
		}
		seen[cleaned] = true
		result = append(result, cleaned)
	}
	return result
}

func (s *MemoryStore) seed() {
	s.xpConfig = domain.XPConfig{
		Exercise: 8,
		Exam:     24,
		Project:  32,
		Lab:      16,
		DomainMultiplier: map[string]float64{
			"compilers":         1,
			"operating-systems": 1,
			"ai":                1,
		},
	}

	s.authRateLimit = domain.AuthRateLimitConfig{
		WindowSeconds: 300,
		MaxEvents:     20,
	}

	adminEmail, adminPassword := seedCredential("SEED_ADMIN_EMAIL", "SEED_ADMIN_PASSWORD", "u-admin@seed.local")
	baseEmail, basePassword := seedCredential("SEED_BASE_EMAIL", "SEED_BASE_PASSWORD", "u-base@seed.local")
	guidedEmail, guidedPassword := seedCredential("SEED_GUIDED_EMAIL", "SEED_GUIDED_PASSWORD", "u-guided@seed.local")
	juanEmail, juanPassword := seedCredential("SEED_JUAN_EMAIL", "SEED_JUAN_PASSWORD", "u-juan@seed.local")

	seedUsers := []domain.User{
		{ID: "u-admin", Name: "Juan Simancas", Username: "juansadmin", University: "Universidad de los Andes", Bio: "Administrador principal para control academico y operaciones.", Links: []string{"https://github.com/juansimancas007"}, Email: adminEmail, AvatarPreset: 4, Password: adminPassword, Role: domain.RoleAdmin, Plan: domain.PlanGuided, GlobalXP: 1800, DomainXP: map[string]int{"compilers": 700, "operating-systems": 600, "ai": 500}, Level: 6, Streak: 30, Achievements: []string{"Admin Operativo", "Control de Moderacion"}},
		{ID: "u-instructor", Name: "Monitora Linux", Username: "monitora.linux", University: "Universidad de los Andes", Bio: "Monitoría académica enfocada en Linux internals, scheduler y memoria virtual.", Links: []string{}, Email: "u-instructor@seed.local", AvatarPreset: 1, Password: "", Role: domain.RoleInstructor, Plan: "", GlobalXP: 0, DomainXP: map[string]int{}, Level: 1, Streak: 0, Achievements: []string{"Cuenta monitor creada"}},
		{ID: "u-instructor-2", Name: "Monitor Kernel", Username: "monitor.kernel", University: "Universidad Nacional", Bio: "Apoyo en laboratorios de sistemas: debugging, procesos e IPC.", Links: []string{}, Email: "u-instructor-2@seed.local", AvatarPreset: 6, Password: "", Role: domain.RoleInstructor, Plan: "", GlobalXP: 0, DomainXP: map[string]int{}, Level: 1, Streak: 0, Achievements: []string{"Cuenta monitor creada"}},
	}

	if demoSeedEnabled() {
		seedUsers = append(seedUsers,
			domain.User{ID: "u-base", Name: "Estudiante Base", Username: "hornoautomatamago", University: "Universidad del Valle", Bio: "Estudiante autodidacta de compiladores y sistemas.", Links: []string{"https://leetcode.com"}, Email: baseEmail, AvatarPreset: 2, Password: basePassword, Role: domain.RoleUser, Plan: domain.PlanBase, GlobalXP: 210, DomainXP: map[string]int{"compilers": 120, "operating-systems": 60, "ai": 30}, Level: 1, Streak: 4, Achievements: []string{"Primer Commit Mental"}},
			domain.User{ID: "u-guided", Name: "Estudiante Guided", Username: "pinguinodinamico", University: "Universidad de los Andes", Bio: "Enfocado en laboratorios guiados con feedback de monitoría.", Links: []string{"https://huggingface.co"}, Email: guidedEmail, AvatarPreset: 3, Password: guidedPassword, Role: domain.RoleUser, Plan: domain.PlanGuided, GlobalXP: 460, DomainXP: map[string]int{"compilers": 200, "operating-systems": 150, "ai": 110}, Level: 2, Streak: 9, Achievements: []string{"Ciclo de Estudio 7d"}, ExecutionCredits: 5, ExecutionCreditsAt: time.Now()},
			domain.User{ID: "u-plus", Name: "Estudiante Plus", Username: "plusmaster", University: "Universidad Nacional", Bio: "Usuario de ejemplo para el plan Plus.", Links: []string{"https://koko.com"}, Email: "u-plus@seed.local", AvatarPreset: 5, Password: "pluspass", Role: domain.RoleUser, Plan: domain.PlanPlus, GlobalXP: 999, DomainXP: map[string]int{"compilers": 333, "operating-systems": 333, "ai": 333}, Level: 3, Streak: 7, Achievements: []string{"Plus Pioneer"}, ExecutionCredits: 10, ExecutionCreditsAt: time.Now()},
			domain.User{ID: "u-juan", Name: "Juan Simancas", Username: "juansimancas007", University: "Universidad de los Andes", Bio: "Perfil de pruebas para validar tienda, badges e iconos.", Links: []string{"https://github.com/juansimancas007"}, Email: juanEmail, AvatarPreset: 4, Password: juanPassword, Role: domain.RoleUser, Plan: domain.PlanGuided, GlobalXP: 3500, DomainXP: map[string]int{"compilers": 900, "operating-systems": 800, "ai": 700}, Level: 12, Streak: 12, Achievements: []string{"Tester de Cosmeticos"}, EquippedIcon: "", ExecutionCredits: 5, ExecutionCreditsAt: time.Now()},
		)
	}

	for _, user := range seedUsers {
		if !user.IsActive {
			user.IsActive = true
		}
		if user.Password != "" {
			if hashed, err := bcrypt.GenerateFromPassword([]byte(user.Password), bcrypt.DefaultCost); err == nil {
				user.Password = string(hashed)
			}
		}
		s.users[user.ID] = user
		s.usersByEmail[strings.ToLower(user.Email)] = user.ID
		if key := normalizeUsernameKey(user.Username); key != "" {
			s.usersByUsername[key] = user.ID
		}
		s.progress[user.ID] = domain.Progress{
			UserID:             user.ID,
			CompletedLessons:   map[string]bool{},
			CompletedContent:   map[string]int{},
			LastCompletionDate: "",
		}
	}

	s.shopCatalog = []domain.ShopItem{
		{
			ID:          "icon-default-terminal",
			Kind:        "icon",
			Name:        "Cursor Terminal",
			Description: "Foto premium azul oscuro con estética de consola clásica.",
			XPPrice:     900,
			Rarity:      "common",
			Preview:     "terminal",
		},
		{
			ID:          "frame-neon-grid",
			Kind:        "frame",
			Name:        "Frame Neon Grid",
			Description: "Marco con líneas de laboratorio y glow cian sutil.",
			XPPrice:     700,
			Rarity:      "base",
			Preview:     "grid",
		},
		{
			ID:          "badge-bootcamp",
			Kind:        "badge",
			Name:        "Bootcamp Core",
			Description: "Insignia de disciplina para estudiantes activos.",
			XPPrice:     850,
			Rarity:      "common",
			Preview:     "bootcamp",
		},
		{
			ID:          "icon-stack-rider",
			Kind:        "icon",
			Name:        "Stack Rider",
			Description: "Icono para quienes iteran rápido y depuran sin miedo.",
			XPPrice:     1200,
			Rarity:      "common",
			Preview:     "stack-rider",
		},
		{
			ID:          "badge-seven-day",
			Kind:        "badge",
			Name:        "Racha 7D",
			Description: "Insignia de constancia semanal en tus rutas.",
			XPPrice:     1800,
			Rarity:      "rare",
			Preview:     "7d",
		},
		{
			ID:          "frame-carbon",
			Kind:        "frame",
			Name:        "Carbon Shell",
			Description: "Frame premium inspirado en hardware retro y chasis de laboratorio.",
			XPPrice:     2300,
			Rarity:      "rare",
			Preview:     "carbon",
		},
		{
			ID:          "icon-quantum-scan",
			Kind:        "icon",
			Name:        "Quantum Scan",
			Description: "Icono raro con presencia de radar técnico para perfiles avanzados.",
			XPPrice:     2600,
			Rarity:      "rare",
			Preview:     "quantum-scan",
		},
		{
			ID:          "badge-mentor-sigil",
			Kind:        "badge",
			Name:        "Mentor Sigil",
			Description: "Insignia especial de criterio y apoyo académico entre pares.",
			XPPrice:     3000,
			Rarity:      "rare",
			Preview:     "mentor-sigil",
		},
		{
			ID:          "frame-solar-ring",
			Kind:        "frame",
			Name:        "Solar Ring",
			Description: "Frame épico con halo energético para destacar tu perfil.",
			XPPrice:     4200,
			Rarity:      "epic",
			Preview:     "solar-ring",
		},
		{
			ID:          "badge-compiler-ace",
			Kind:        "badge",
			Name:        "Compiler Ace",
			Description: "Insignia épica para dominadores de compiladores.",
			XPPrice:     3900,
			Rarity:      "epic",
			Preview:     "compiler-ace",
		},
		{
			ID:          "icon-arc-crown",
			Kind:        "icon",
			Name:        "Arc Crown",
			Description: "Icono épico para quienes lideran rankings con impacto técnico.",
			XPPrice:     5000,
			Rarity:      "epic",
			Preview:     "arc-crown",
		},
	}

	if !demoSeedEnabled() {
		s.reports = []domain.CommunityReport{}
		s.auditLogs = []domain.AuditLog{}
		s.payments = []domain.PaymentEvent{}
		return
	}

	learningPaths := []domain.LearningPath{
		{
			ID:          "lp-compilers",
			Slug:        "compiladores-fundamentos",
			Domain:      "compilers",
			Title:       "Compiladores: Analisis y Traduccion",
			Description: "Ruta academica basada en el Dragon Book: analisis lexico, parsing LL/LR y traduccion dirigida por sintaxis.",
			Level:       "advanced",
			ModuleIDs:   []string{"mod-comp-lex", "mod-comp-parse"},
		},
		{
			ID:          "lp-os",
			Slug:        "sistemas-operativos-profundo",
			Domain:      "operating-systems",
			Title:       "Sistemas Operativos: Procesos, Memoria y Concurrencia",
			Description: "Ruta rigurosa con foco en procesos, fork/exec, IPC, semaforos y estructuras internas de Linux.",
			Level:       "advanced",
			ModuleIDs:   []string{"mod-os-proc", "mod-os-conc"},
		},
		{
			ID:          "lp-ai",
			Slug:        "ia-fundamentos-matematicos",
			Domain:      "ai",
			Title:       "IA: Fundamentos Matematicos y Modelos Iniciales",
			Description: "Ruta para construir intuicion tecnica en algebra lineal, optimizacion y modelos introductorios de ML.",
			Level:       "intermediate",
			ModuleIDs:   []string{"mod-ai-math", "mod-ai-models"},
		},
	}

	for _, lp := range learningPaths {
		s.learningPaths[lp.ID] = lp
	}

	guidedCourses := []domain.GuidedCourse{
		{
			ID:             "gc-compilers",
			LearningPathID: "lp-compilers",
			Title:          "Curso Guiado: Parsing LR con Mentor",
			Description:    "Profundizacion en automatones LR con videos, laboratorios y revision de parciales.",
			RequiresPlan:   domain.PlanGuided,
			ModuleIDs:      []string{"mod-gc-comp-video"},
		},
		{
			ID:             "gc-os",
			LearningPathID: "lp-os",
			Title:          "Curso Guiado: Linux Internals Aplicado",
			Description:    "Laboratorios guiados sobre scheduler, memoria virtual y debugging de kernel space.",
			RequiresPlan:   domain.PlanGuided,
			ModuleIDs:      []string{"mod-gc-os-video", "mod-gc-os-mem"},
		},
	}

	for _, gc := range guidedCourses {
		s.guidedCourses[gc.ID] = gc
	}

	modules := []domain.Module{
		{ID: "mod-comp-lex", LearningPathID: "lp-compilers", Title: "Analisis Lexico", Order: 1, LessonIDs: []string{"lesson-comp-lex-1"}},
		{ID: "mod-comp-parse", LearningPathID: "lp-compilers", Title: "Parsing LL y LR", Order: 2, LessonIDs: []string{"lesson-comp-parse-1"}},
		{ID: "mod-os-proc", LearningPathID: "lp-os", Title: "Procesos, fork y memoria", Order: 1, LessonIDs: []string{"lesson-os-proc-1"}},
		{ID: "mod-os-conc", LearningPathID: "lp-os", Title: "Concurrencia POSIX", Order: 2, LessonIDs: []string{"lesson-os-conc-1"}},
		{ID: "mod-ai-math", LearningPathID: "lp-ai", Title: "Fundamentos Matematicos", Order: 1, LessonIDs: []string{"lesson-ai-math-1"}},
		{ID: "mod-ai-models", LearningPathID: "lp-ai", Title: "Modelos Introductorios", Order: 2, LessonIDs: []string{"lesson-ai-models-1"}},
		{ID: "mod-gc-comp-video", LearningPathID: "lp-compilers", GuidedCourseID: "gc-compilers", Title: "Laboratorio Guiado LR", Order: 1, LessonIDs: []string{"lesson-gc-comp-1"}},
		{ID: "mod-gc-os-video", LearningPathID: "lp-os", GuidedCourseID: "gc-os", Title: "Linux Internals: Scheduler y Procesos", Order: 1, LessonIDs: []string{"lesson-gc-os-1", "lesson-gc-os-2"}},
		{ID: "mod-gc-os-mem", LearningPathID: "lp-os", GuidedCourseID: "gc-os", Title: "Linux Internals: Memoria Virtual", Order: 2, LessonIDs: []string{"lesson-gc-os-3"}},
	}

	for _, m := range modules {
		if m.CreatedAt.IsZero() {
			m.CreatedAt = time.Now().Add(-72 * time.Hour)
		}
		if m.UpdatedAt.IsZero() {
			m.UpdatedAt = m.CreatedAt
		}
		s.modules[m.ID] = m
	}

	lessons := []domain.Lesson{
		{
			ID:         "lesson-comp-lex-1",
			ModuleID:   "mod-comp-lex",
			Title:      "Tokenización y Expresiones Regulares",
			Summary:    "Implementación de scanners deterministas (DFA) para la identificación de unidades léxicas.",
			Theory:     "Un analizador léxico (scanner) transforma un flujo de caracteres en una secuencia de tokens. Este proceso se basa formalmente en expresiones regulares que definen patrones léxicos (identificadores, literales, palabras clave). La implementación estándar utiliza un Autómata Finito Determinista (DFA) generado mediante la construcción de subconjuntos a partir de un NFA, minimizando estados para optimizar el rendimiento de la lectura del código fuente.",
			ContentIDs: []string{"content-ex-lexer", "content-lab-lexer-rust"},
		},
		{
			ID:         "lesson-comp-parse-1",
			ModuleID:   "mod-comp-parse",
			Title:      "Análisis Sintáctico: LL(1) vs LR",
			Summary:    "Construcción de tablas de parsing y resolución de conflictos shift/reduce.",
			Theory:     "El análisis sintáctico verifica que la secuencia de tokens cumpla con la gramática libre de contexto del lenguaje. Los parsers descendentes (LL) utilizan derivación izquierda y requieren gramáticas no recursivas por la izquierda, mientras que los parsers ascendentes (LR/LALR) utilizan derivación derecha en reversa, permitiendo gramáticas más potentes mediante el uso de pilas de estados y autómatas de ítems LR(0)/LR(1).",
			ContentIDs: []string{"content-exam-lr", "content-project-parser"},
		},
		{
			ID:         "lesson-os-proc-1",
			ModuleID:   "mod-os-proc",
			Title:      "Primitivas de Procesos: fork, exec y señales",
			Summary:    "Modelado de jerarquías de procesos y comunicación mediante pipes y memoria compartida.",
			Theory:     "En sistemas POSIX, un proceso se crea mediante la copia exacta del espacio de direcciones del padre (fork) y la posterior sustitución por un nuevo binario (exec). El sistema operativo gestiona el Bloque de Control de Procesos (PCB), permitiendo la comunicación asíncrona mediante señales y la transferencia de datos a través de mecanismos de IPC como tuberías anónimas, sockets de dominio Unix y memoria compartida protegida por semáforos.",
			ContentIDs: []string{"content-lab-fork-c", "content-project-ipc"},
		},
		{
			ID:         "lesson-os-conc-1",
			ModuleID:   "mod-os-conc",
			Title:      "Threads POSIX y secciones criticas",
			Summary:    "Diseña proteccion de recursos compartidos con mutex y semaforos.",
			Theory:     "Las condiciones de carrera se eliminan con exclusiones mutuas y orden estricto de adquisicion. El objetivo es seguridad y liveness.",
			ContentIDs: []string{"content-ex-threads"},
		},
		{
			ID:         "lesson-ai-math-1",
			ModuleID:   "mod-ai-math",
			Title:      "Gradiente, perdida y convergencia",
			Summary:    "Aplica derivadas para optimizar funciones de costo.",
			Theory:     "La derivada indica la direccion de mayor crecimiento. Gradient descent avanza en direccion opuesta para minimizar la funcion objetivo.",
			ContentIDs: []string{"content-exam-gradient"},
		},
		{
			ID:         "lesson-ai-models-1",
			ModuleID:   "mod-ai-models",
			Title:      "Perceptron y frontera lineal",
			Summary:    "Implementa clasificacion binaria con producto punto.",
			Theory:     "Un perceptron separa clases linealmente con pesos y sesgo. Si z = w.x + b es positivo, se clasifica como clase 1.",
			ContentIDs: []string{"content-project-perceptron", "content-lab-metrics-cpp"},
		},
		{
			ID:         "lesson-gc-comp-1",
			ModuleID:   "mod-gc-comp-video",
			Title:      "Video guiado: construccion de automata LR",
			Summary:    "Sesion con instructor sobre conflicto shift/reduce y diseno de gramatica.",
			Theory:     "Esta leccion guiada se apoya en video y laboratorio para resolver conflictos con precedencia y asociatividad.",
			VideoURL:   "https://videos.koko.dev/compilers/lr-lab-01",
			ContentIDs: []string{"content-guided-lab-lr"},
		},
		{
			ID:         "lesson-gc-os-1",
			ModuleID:   "mod-gc-os-video",
			Title:      "Video guiado: scheduler y latencia",
			Summary:    "Analisis de latencia bajo carga y tuning de prioridades.",
			Theory:     "El scheduler balancea fairness y throughput. Se observan metricas reales de latencia y starvation.",
			VideoURL:   "https://videos.koko.dev/os/scheduler-lab-01",
			MonitorIDs: []string{"u-instructor", "u-instructor-2"},
			ContentIDs: []string{"content-guided-ex-sched", "content-guided-lab-scheduler", "content-guided-exam-sched"},
		},
		{
			ID:         "lesson-gc-os-2",
			ModuleID:   "mod-gc-os-video",
			Title:      "Teoría aplicada: estados de proceso y señales",
			Summary:    "Modelo de estados, señales y observabilidad con herramientas de usuario.",
			Theory:     "Se revisan estados de proceso (R/S/D/Z), señales comunes, y cómo inspeccionar con ps/top/strace de forma responsable.",
			MonitorIDs: []string{"u-instructor"},
			ContentIDs: []string{"content-guided-ex-signals", "content-guided-project-proc"},
		},
		{
			ID:         "lesson-gc-os-3",
			ModuleID:   "mod-gc-os-mem",
			Title:      "Video guiado: memoria virtual y page faults",
			Summary:    "Entiende tablas de páginas, TLB y fallos de página en Linux.",
			Theory:     "Exploramos demanda de páginas, swapping, y cómo leer métricas para entender presión de memoria.",
			VideoURL:   "https://videos.koko.dev/os/vm-01",
			MonitorIDs: []string{"u-instructor-2"},
			ContentIDs: []string{"content-guided-lab-vm", "content-guided-exam-vm"},
		},
	}

	for _, l := range lessons {
		if len(l.MonitorIDs) == 0 {
			l.MonitorIDs = []string{"u-instructor"}
		}
		if l.CreatedAt.IsZero() {
			l.CreatedAt = time.Now().Add(-48 * time.Hour)
		}
		if l.UpdatedAt.IsZero() {
			l.UpdatedAt = l.CreatedAt
		}
		s.lessons[l.ID] = l
	}

	content := []domain.ContentItem{
		{
			ID:                      "content-ex-lexer",
			LessonID:                "lesson-comp-lex-1",
			Type:                    domain.ContentExercise,
			Title:                   "Ejercicio: contador de tokens",
			Statement:               "Lee una linea y devuelve la cantidad de tokens separados por espacios (ignora espacios repetidos).",
			Language:                "python",
			TestCases:               []domain.TestCase{{Input: "int x = 10;\n", ExpectedOutput: "4"}, {Input: "while (x < y)\n", ExpectedOutput: "4"}},
			XPReward:                70,
			ExecutionTimeoutSeconds: 4,
			ConsumesExecutionQuota:  false,
		},
		{
			ID:                      "content-lab-lexer-rust",
			LessonID:                "lesson-comp-lex-1",
			Type:                    domain.ContentLab,
			Title:                   "Lab: normalizacion de entrada",
			Statement:               "Lee una linea y devuelve la misma linea sin espacios al inicio/final en mayusculas.",
			Language:                "rust",
			TestCases:               []domain.TestCase{{Input: "  token  \n", ExpectedOutput: "TOKEN"}, {Input: " parser\n", ExpectedOutput: "PARSER"}},
			XPReward:                90,
			ExecutionTimeoutSeconds: 5,
			ConsumesExecutionQuota:  true,
		},
		{
			ID:                      "content-exam-lr",
			LessonID:                "lesson-comp-parse-1",
			Type:                    domain.ContentExam,
			Title:                   "Examen: balance de parentesis",
			Statement:               "Recibe una cadena con parentesis y devuelve BALANCED o ERROR segun corresponda.",
			Language:                "cpp",
			TestCases:               []domain.TestCase{{Input: "(()())\n", ExpectedOutput: "BALANCED"}, {Input: "(()\n", ExpectedOutput: "ERROR"}},
			XPReward:                120,
			ExecutionTimeoutSeconds: 6,
			ConsumesExecutionQuota:  true,
		},
		{
			ID:                      "content-project-parser",
			LessonID:                "lesson-comp-parse-1",
			Type:                    domain.ContentProject,
			Title:                   "Proyecto: evaluador de suma",
			Statement:               "Lee dos enteros y devuelve su suma. Este microproyecto evalua integracion scanner-parser-semantica.",
			Language:                "c",
			TestCases:               []domain.TestCase{{Input: "4 9\n", ExpectedOutput: "13"}, {Input: "-3 1\n", ExpectedOutput: "-2"}},
			XPReward:                200,
			ExecutionTimeoutSeconds: 7,
			ConsumesExecutionQuota:  true,
		},
		{
			ID:                      "content-lab-fork-c",
			LessonID:                "lesson-os-proc-1",
			Type:                    domain.ContentLab,
			Title:                   "Lab: eco de procesos",
			Statement:               "Lee una palabra y devuelvela invertida.",
			Language:                "c",
			TestCases:               []domain.TestCase{{Input: "kernel\n", ExpectedOutput: "lenrek"}, {Input: "pipe\n", ExpectedOutput: "epip"}},
			XPReward:                90,
			ExecutionTimeoutSeconds: 5,
			ConsumesExecutionQuota:  true,
		},
		{
			ID:                      "content-project-ipc",
			LessonID:                "lesson-os-proc-1",
			Type:                    domain.ContentProject,
			Title:                   "Proyecto: checksum IPC",
			Statement:               "Lee una linea y devuelve la suma ASCII de todos sus caracteres.",
			Language:                "python",
			TestCases:               []domain.TestCase{{Input: "abc\n", ExpectedOutput: "294"}, {Input: "A\n", ExpectedOutput: "65"}},
			XPReward:                200,
			ExecutionTimeoutSeconds: 7,
			ConsumesExecutionQuota:  true,
		},
		{
			ID:                      "content-ex-threads",
			LessonID:                "lesson-os-conc-1",
			Type:                    domain.ContentExercise,
			Title:                   "Ejercicio: suma concurrente validada",
			Statement:               "Lee N y luego N enteros. Devuelve la suma total.",
			Language:                "cpp",
			TestCases:               []domain.TestCase{{Input: "5\n1 2 3 4 5\n", ExpectedOutput: "15"}, {Input: "3\n10 -2 7\n", ExpectedOutput: "15"}},
			XPReward:                70,
			ExecutionTimeoutSeconds: 6,
			ConsumesExecutionQuota:  false,
		},
		{
			ID:                      "content-exam-gradient",
			LessonID:                "lesson-ai-math-1",
			Type:                    domain.ContentExam,
			Title:                   "Examen: derivada de f(x)=x^2",
			Statement:               "Lee un entero x y devuelve la derivada 2*x.",
			Language:                "python",
			TestCases:               []domain.TestCase{{Input: "7\n", ExpectedOutput: "14"}, {Input: "-4\n", ExpectedOutput: "-8"}},
			XPReward:                120,
			ExecutionTimeoutSeconds: 4,
			ConsumesExecutionQuota:  false,
		},
		{
			ID:                      "content-project-perceptron",
			LessonID:                "lesson-ai-models-1",
			Type:                    domain.ContentProject,
			Title:                   "Proyecto: clasificador lineal",
			Statement:               "Lee w1 w2 b x1 x2 y devuelve 1 si w1*x1 + w2*x2 + b >= 0, de lo contrario 0.",
			Language:                "rust",
			TestCases:               []domain.TestCase{{Input: "1 1 -1 1 1\n", ExpectedOutput: "1"}, {Input: "1 -1 0 2 5\n", ExpectedOutput: "0"}},
			XPReward:                200,
			ExecutionTimeoutSeconds: 8,
			ConsumesExecutionQuota:  false,
		},
		{
			ID:                      "content-lab-metrics-cpp",
			LessonID:                "lesson-ai-models-1",
			Type:                    domain.ContentLab,
			Title:                   "Lab: precision basica",
			Statement:               "Lee TP FP y devuelve precision = TP/(TP+FP) con dos decimales.",
			Language:                "cpp",
			TestCases:               []domain.TestCase{{Input: "8 2\n", ExpectedOutput: "0.80"}, {Input: "3 1\n", ExpectedOutput: "0.75"}},
			XPReward:                90,
			ExecutionTimeoutSeconds: 5,
			ConsumesExecutionQuota:  false,
		},
		{
			ID:                      "content-guided-lab-lr",
			LessonID:                "lesson-gc-comp-1",
			Type:                    domain.ContentLab,
			Title:                   "Lab guiado: conflicto shift/reduce",
			Statement:               "Lee una cadena de parentesis y devuelve SHIFT si inicia con '(' y REDUCE si inicia con ')'.",
			Language:                "python",
			TestCases:               []domain.TestCase{{Input: "(()\n", ExpectedOutput: "SHIFT"}, {Input: ")()\n", ExpectedOutput: "REDUCE"}},
			XPReward:                90,
			ExecutionTimeoutSeconds: 5,
			ConsumesExecutionQuota:  true,
		},
		{
			ID:                      "content-guided-lab-scheduler",
			LessonID:                "lesson-gc-os-1",
			Type:                    domain.ContentLab,
			Title:                   "Lab guiado: prioridad de tareas",
			Statement:               "Lee p1 p2 y devuelve HIGH si p1<p2, LOW en caso contrario.",
			Language:                "c",
			TestCases:               []domain.TestCase{{Input: "1 5\n", ExpectedOutput: "HIGH"}, {Input: "8 2\n", ExpectedOutput: "LOW"}},
			XPReward:                90,
			ExecutionTimeoutSeconds: 5,
			ConsumesExecutionQuota:  true,
			MonitorIDs:              []string{"u-instructor", "u-instructor-2"},
		},
		{
			ID:                      "content-guided-ex-sched",
			LessonID:                "lesson-gc-os-1",
			Type:                    domain.ContentExercise,
			Title:                   "Ejercicio: métricas de latencia (simplificado)",
			Statement:               "Lee dos enteros a b y devuelve su diferencia absoluta.",
			Language:                "python",
			TestCases:               []domain.TestCase{{Input: "10 7\n", ExpectedOutput: "3"}, {Input: "3 19\n", ExpectedOutput: "16"}},
			XPReward:                70,
			ExecutionTimeoutSeconds: 4,
			ConsumesExecutionQuota:  false,
			MonitorIDs:              []string{"u-instructor"},
		},
		{
			ID:                      "content-guided-exam-sched",
			LessonID:                "lesson-gc-os-1",
			Type:                    domain.ContentExam,
			Title:                   "Examen: orden de ejecución",
			Statement:               "Lee N y luego N enteros. Devuelve el máximo.",
			Language:                "cpp",
			TestCases:               []domain.TestCase{{Input: "5\n1 9 2 3 7\n", ExpectedOutput: "9"}, {Input: "3\n-1 -2 -3\n", ExpectedOutput: "-1"}},
			XPReward:                120,
			ExecutionTimeoutSeconds: 6,
			ConsumesExecutionQuota:  false,
			MonitorIDs:              []string{"u-instructor-2"},
		},
		{
			ID:                      "content-guided-ex-signals",
			LessonID:                "lesson-gc-os-2",
			Type:                    domain.ContentExercise,
			Title:                   "Ejercicio: normalización de estados",
			Statement:               "Lee una palabra y devuélvela en minúsculas.",
			Language:                "python",
			TestCases:               []domain.TestCase{{Input: "RUNNING\n", ExpectedOutput: "running"}, {Input: "Stopped\n", ExpectedOutput: "stopped"}},
			XPReward:                70,
			ExecutionTimeoutSeconds: 4,
			ConsumesExecutionQuota:  false,
			MonitorIDs:              []string{"u-instructor"},
		},
		{
			ID:                      "content-guided-project-proc",
			LessonID:                "lesson-gc-os-2",
			Type:                    domain.ContentProject,
			Title:                   "Proyecto: contador de syscalls (toy)",
			Statement:               "Lee una línea (string). Devuelve cuántos caracteres alfabéticos contiene.",
			Language:                "rust",
			TestCases:               []domain.TestCase{{Input: "openat(3, \"x\")\n", ExpectedOutput: "7"}, {Input: "1234\n", ExpectedOutput: "0"}},
			XPReward:                200,
			ExecutionTimeoutSeconds: 8,
			ConsumesExecutionQuota:  false,
			MonitorIDs:              []string{"u-instructor-2"},
		},
		{
			ID:                      "content-guided-lab-vm",
			LessonID:                "lesson-gc-os-3",
			Type:                    domain.ContentLab,
			Title:                   "Lab: page faults (toy)",
			Statement:               "Lee N y luego N enteros. Devuelve cuántos son negativos.",
			Language:                "c",
			TestCases:               []domain.TestCase{{Input: "5\n-1 0 3 -9 2\n", ExpectedOutput: "2"}, {Input: "3\n1 2 3\n", ExpectedOutput: "0"}},
			XPReward:                90,
			ExecutionTimeoutSeconds: 6,
			ConsumesExecutionQuota:  true,
			MonitorIDs:              []string{"u-instructor-2"},
		},
		{
			ID:                      "content-guided-exam-vm",
			LessonID:                "lesson-gc-os-3",
			Type:                    domain.ContentExam,
			Title:                   "Examen: TLB hits (simplificado)",
			Statement:               "Lee a b c. Devuelve a*b + c.",
			Language:                "python",
			TestCases:               []domain.TestCase{{Input: "2 5 1\n", ExpectedOutput: "11"}, {Input: "-1 3 4\n", ExpectedOutput: "1"}},
			XPReward:                120,
			ExecutionTimeoutSeconds: 4,
			ConsumesExecutionQuota:  false,
			MonitorIDs:              []string{"u-instructor"},
		},
	}

	for _, c := range content {
		if c.RuntimeProfile == "" {
			switch strings.ToLower(strings.TrimSpace(c.Language)) {
			case "c":
				c.RuntimeProfile = domain.RuntimeProfilePosix
				c.RequiresPosix = true
			case "cpp", "c++", "rust":
				c.RuntimeProfile = domain.RuntimeProfilePosixLibs
				c.RequiresPosix = true
				c.RequiresLibraries = true
			default:
				c.RuntimeProfile = domain.RuntimeProfileMinimal
			}
		}
		if len(c.MonitorIDs) == 0 {
			c.MonitorIDs = []string{"u-instructor"}
		}
		if c.CreatedAt.IsZero() {
			c.CreatedAt = time.Now().Add(-24 * time.Hour)
		}
		if c.UpdatedAt.IsZero() {
			c.UpdatedAt = c.CreatedAt
		}
		s.contents[c.ID] = c
	}

	posts := []domain.CommunityPost{
		{ID: "post-1", AuthorID: "u-instructor", Author: "Instructora Sistemas", Category: "compilers", Title: "Sesion abierta de dudas de LR", Body: "Hoy 7PM revisamos conflictos shift/reduce y preguntas de parcial.", CreatedAt: time.Now().Add(-6 * time.Hour)},
		{ID: "post-2", AuthorID: "u-guided", Author: "Estudiante Guided", Category: "operating-systems", Title: "Fork/Exec: resumen de estudio", Body: "Comparto mapa mental de fork-exec-senales para preparacion del examen.", CreatedAt: time.Now().Add(-2 * time.Hour)},
	}

	for _, p := range posts {
		s.posts[p.ID] = p
	}

	seedReplies := []domain.CommunityReply{
		{ID: "reply-1", PostID: "post-1", AuthorID: "u-guided", Author: "Estudiante Guided", AuthorAvatarPreset: 3, Body: "Gracias por abrirla, justo tenía la misma duda para el parcial.", CreatedAt: time.Now().Add(-5 * time.Hour)},
		{ID: "reply-2", PostID: "post-2", AuthorID: "u-instructor", Author: "Instructora Sistemas", AuthorAvatarPreset: 1, Body: "Buen resumen. Si quieres, puedo adjuntar una rúbrica rápida para estudiar IPC.", CreatedAt: time.Now().Add(-90 * time.Minute)},
	}

	for _, reply := range seedReplies {
		s.replies[reply.PostID] = append(s.replies[reply.PostID], reply)
	}

	s.payments = []domain.PaymentEvent{
		{ID: "pay-1", UserID: "u-guided", Plan: domain.PlanGuided, AmountCOP: 89000, Status: "paid", CreatedAt: time.Now().Add(-24 * time.Hour)},
		{ID: "pay-2", UserID: "u-base", Plan: domain.PlanBase, AmountCOP: 39000, Status: "paid", CreatedAt: time.Now().Add(-48 * time.Hour)},
		{ID: "pay-3", UserID: "u-guided", Plan: domain.PlanGuided, AmountCOP: 89000, Status: "pending", CreatedAt: time.Now().Add(-1 * time.Hour)},
	}
}

func (s *MemoryStore) Authenticate(email, password string) (domain.User, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	userID, ok := s.usersByEmail[strings.ToLower(email)]
	if !ok {
		return domain.User{}, false
	}
	user := s.users[userID]
	if !user.IsActive {
		return domain.User{}, false
	}
	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(password)); err != nil {
		// Legacy fallback for plain-text demo records (migrate transparently).
		if user.Password != password {
			return domain.User{}, false
		}
		if hashed, hashErr := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost); hashErr == nil {
			user.Password = string(hashed)
			s.users[userID] = user
			if err := s.persistUser(user); err != nil {
				logPersistenceError("auth_rehash_password", err)
			}
		}
	}
	if strings.TrimSpace(user.Password) == "" {
		return domain.User{}, false
	}
	return user, true
}

func (s *MemoryStore) GetUserByEmail(email string) (domain.User, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	userID, ok := s.usersByEmail[strings.ToLower(strings.TrimSpace(email))]
	if !ok {
		return domain.User{}, false
	}
	user, ok := s.users[userID]
	return user, ok
}

func (s *MemoryStore) GetUser(id string) (domain.User, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	user, ok := s.users[id]
	return user, ok
}

func (s *MemoryStore) SaveUser(user domain.User) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if existing, ok := s.users[user.ID]; ok {
		oldEmailKey := strings.ToLower(strings.TrimSpace(existing.Email))
		if oldEmailKey != "" {
			delete(s.usersByEmail, oldEmailKey)
		}
		oldUsernameKey := normalizeUsernameKey(existing.Username)
		if oldUsernameKey != "" {
			delete(s.usersByUsername, oldUsernameKey)
		}
	}
	s.users[user.ID] = user
	emailKey := strings.ToLower(strings.TrimSpace(user.Email))
	if emailKey != "" {
		s.usersByEmail[emailKey] = user.ID
	}
	if key := normalizeUsernameKey(user.Username); key != "" {
		s.usersByUsername[key] = user.ID
	}
	if err := s.persistUser(user); err != nil {
		logPersistenceError("save_user", err)
	}
}

func (s *MemoryStore) DeleteUser(id string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()

	id = strings.TrimSpace(id)
	if id == "" {
		return false
	}

	user, ok := s.users[id]
	if !ok {
		return false
	}

	user.IsActive = false
	s.users[id] = user

	if err := s.persistUser(user); err != nil {
		logPersistenceError("deactivate_user", err)
	}

	return true
}

func (s *MemoryStore) SetUserActive(id string, isActive bool) (domain.User, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	id = strings.TrimSpace(id)
	if id == "" {
		return domain.User{}, false
	}

	user, ok := s.users[id]
	if !ok {
		return domain.User{}, false
	}

	user.IsActive = isActive
	s.users[id] = user

	if err := s.persistUser(user); err != nil {
		logPersistenceError("set_user_active", err)
	}

	return user, true
}

func (s *MemoryStore) HardDeleteUser(id string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()

	id = strings.TrimSpace(id)
	if id == "" {
		return false
	}

	user, ok := s.users[id]
	if !ok {
		return false
	}

	delete(s.users, id)
	delete(s.progress, id)

	for key, item := range s.courseProgress {
		if strings.TrimSpace(item.UserID) == id {
			delete(s.courseProgress, key)
		}
	}

	if emailKey := strings.ToLower(strings.TrimSpace(user.Email)); emailKey != "" {
		if ownerID, exists := s.usersByEmail[emailKey]; exists && ownerID == id {
			delete(s.usersByEmail, emailKey)
		}
	}

	if usernameKey := normalizeUsernameKey(user.Username); usernameKey != "" {
		if ownerID, exists := s.usersByUsername[usernameKey]; exists && ownerID == id {
			delete(s.usersByUsername, usernameKey)
		}
	}

	if s.db != nil {
		if _, err := s.db.Exec(`DELETE FROM users WHERE id = $1`, id); err != nil {
			logPersistenceError("hard_delete_user", err)
		}
		if _, err := s.db.Exec(`DELETE FROM user_progress WHERE user_id = $1`, id); err != nil {
			logPersistenceError("hard_delete_user_progress", err)
		}
		if _, err := s.db.Exec(`DELETE FROM course_progress WHERE user_id = $1`, id); err != nil {
			logPersistenceError("hard_delete_course_progress", err)
		}
		if _, err := s.db.Exec(`DELETE FROM course_enrollments WHERE user_id = $1`, id); err != nil {
			logPersistenceError("hard_delete_course_enrollments", err)
		}
		if _, err := s.db.Exec(`DELETE FROM course_reviews WHERE user_id = $1`, id); err != nil {
			logPersistenceError("hard_delete_course_reviews", err)
		}
	}

	return true
}

func (s *MemoryStore) RefillExecutionCredits(userID string, now time.Time, maxCredits int, refillAmount int, refillInterval time.Duration) (domain.User, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	user, ok := s.users[userID]
	if !ok {
		return domain.User{}, false
	}

	if maxCredits <= 0 {
		maxCredits = 9
	}
	if refillAmount <= 0 {
		refillAmount = 2
	}
	if refillInterval <= 0 {
		refillInterval = 12 * time.Hour
	}

	last := user.ExecutionCreditsAt
	if last.IsZero() {
		last = now
	}

	elapsed := now.Sub(last)
	if elapsed >= refillInterval {
		steps := int(elapsed / refillInterval)
		user.ExecutionCredits += steps * refillAmount
		if user.ExecutionCredits > maxCredits {
			user.ExecutionCredits = maxCredits
		}
		user.ExecutionCreditsAt = last.Add(time.Duration(steps) * refillInterval)
	}

	s.users[userID] = user
	if err := s.persistUser(user); err != nil {
		logPersistenceError("refill_execution_credits", err)
	}

	return user, true
}

func (s *MemoryStore) ConsumeExecutionCredit(userID string, now time.Time, maxCredits int, refillAmount int, refillInterval time.Duration) (domain.User, bool, bool) {
	user, ok := s.RefillExecutionCredits(userID, now, maxCredits, refillAmount, refillInterval)
	if !ok {
		return domain.User{}, false, false
	}

	if user.ExecutionCredits <= 0 {
		return user, true, false
	}

	user.ExecutionCredits--
	user.ExecutionCreditsAt = now
	s.mu.Lock()
	s.users[user.ID] = user
	s.mu.Unlock()
	if err := s.persistUser(user); err != nil {
		logPersistenceError("consume_execution_credit", err)
	}
	return user, true, true
}

func (s *MemoryStore) GetUserByUsername(username string) (domain.User, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	userID, ok := s.usersByUsername[normalizeUsernameKey(username)]
	if !ok {
		return domain.User{}, false
	}
	user, ok := s.users[userID]
	return user, ok
}

func (s *MemoryStore) SetUserPassword(userID, passwordHash string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()

	user, ok := s.users[userID]
	if !ok {
		return false
	}
	user.Password = strings.TrimSpace(passwordHash)
	s.users[userID] = user
	if err := s.persistUser(user); err != nil {
		logPersistenceError("set_user_password", err)
	}
	return true
}

func (s *MemoryStore) CreatePasswordResetToken(userID string, ttl time.Duration) string {
	s.mu.Lock()
	defer s.mu.Unlock()

	token := uuid.NewString()
	s.passwordResets[token] = passwordResetRecord{
		UserID:    userID,
		ExpiresAt: time.Now().Add(ttl),
	}
	return token
}

func (s *MemoryStore) ConsumePasswordResetToken(token string) (string, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	record, ok := s.passwordResets[strings.TrimSpace(token)]
	if !ok {
		return "", false
	}
	delete(s.passwordResets, strings.TrimSpace(token))

	if time.Now().After(record.ExpiresAt) {
		return "", false
	}

	return record.UserID, true
}

func (s *MemoryStore) ListUsers() []domain.User {
	s.mu.RLock()
	defer s.mu.RUnlock()

	users := make([]domain.User, 0, len(s.users))
	for _, user := range s.users {
		users = append(users, user)
	}
	sort.Slice(users, func(i, j int) bool { return users[i].Name < users[j].Name })
	return users
}

func (s *MemoryStore) ListShopItems() []domain.ShopItem {
	s.mu.RLock()
	defer s.mu.RUnlock()

	items := make([]domain.ShopItem, len(s.shopCatalog))
	copy(items, s.shopCatalog)
	return items
}

func (s *MemoryStore) ListLearningPaths() []domain.LearningPath {
	s.mu.RLock()
	defer s.mu.RUnlock()

	items := make([]domain.LearningPath, 0, len(s.learningPaths))
	for _, item := range s.learningPaths {
		items = append(items, item)
	}
	sort.Slice(items, func(i, j int) bool { return items[i].Title < items[j].Title })
	return items
}

func (s *MemoryStore) GetLearningPath(id string) (domain.LearningPath, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	item, ok := s.learningPaths[id]
	return item, ok
}

func (s *MemoryStore) UpsertLearningPath(item domain.LearningPath) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if item.ID == "" {
		item.ID = "lp-" + uuid.NewString()[:8]
	}
	s.learningPaths[item.ID] = item
}

func (s *MemoryStore) DeleteLearningPath(id string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	id = strings.TrimSpace(id)
	if id == "" {
		return false
	}
	if _, ok := s.learningPaths[id]; !ok {
		return false
	}
	delete(s.learningPaths, id)
	return true
}

func (s *MemoryStore) ListGuidedCourses() []domain.GuidedCourse {
	s.mu.RLock()
	defer s.mu.RUnlock()

	items := make([]domain.GuidedCourse, 0, len(s.guidedCourses))
	for _, item := range s.guidedCourses {
		items = append(items, item)
	}
	sort.Slice(items, func(i, j int) bool { return items[i].Title < items[j].Title })
	return items
}

func (s *MemoryStore) GetGuidedCourse(id string) (domain.GuidedCourse, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	item, ok := s.guidedCourses[id]
	return item, ok
}

func (s *MemoryStore) UpsertGuidedCourse(item domain.GuidedCourse) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if item.ID == "" {
		item.ID = "gc-" + uuid.NewString()[:8]
	}
	if item.RequiresPlan == "" {
		item.RequiresPlan = domain.PlanGuided
	}
	s.guidedCourses[item.ID] = item
}

func (s *MemoryStore) DeleteGuidedCourse(id string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	id = strings.TrimSpace(id)
	if id == "" {
		return false
	}
	if _, ok := s.guidedCourses[id]; !ok {
		return false
	}
	delete(s.guidedCourses, id)
	return true
}

func (s *MemoryStore) GetModule(id string) (domain.Module, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	item, ok := s.modules[id]
	return item, ok
}

func (s *MemoryStore) UpsertModule(item domain.Module) {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := time.Now()
	if existing, ok := s.modules[item.ID]; ok && item.CreatedAt.IsZero() {
		item.CreatedAt = existing.CreatedAt
	}
	if item.ID == "" {
		item.ID = "mod-" + uuid.NewString()[:8]
	}
	if item.CreatedAt.IsZero() {
		item.CreatedAt = now
	}
	item.UpdatedAt = now
	s.modules[item.ID] = item
}

func (s *MemoryStore) DeleteModule(id string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	id = strings.TrimSpace(id)
	if id == "" {
		return false
	}
	if _, ok := s.modules[id]; !ok {
		return false
	}
	delete(s.modules, id)
	return true
}

func (s *MemoryStore) GetLesson(id string) (domain.Lesson, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	item, ok := s.lessons[id]
	return item, ok
}

func (s *MemoryStore) UpsertLesson(item domain.Lesson) {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := time.Now()
	if existing, ok := s.lessons[item.ID]; ok && item.CreatedAt.IsZero() {
		item.CreatedAt = existing.CreatedAt
	}
	if item.ID == "" {
		item.ID = "lesson-" + uuid.NewString()[:8]
	}
	if item.CreatedAt.IsZero() {
		item.CreatedAt = now
	}
	item.UpdatedAt = now
	s.lessons[item.ID] = item
}

func (s *MemoryStore) DeleteLesson(id string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	id = strings.TrimSpace(id)
	if id == "" {
		return false
	}
	if _, ok := s.lessons[id]; !ok {
		return false
	}
	delete(s.lessons, id)
	return true
}

func (s *MemoryStore) GetContent(id string) (domain.ContentItem, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	item, ok := s.contents[id]
	return item, ok
}

func (s *MemoryStore) UpsertContent(item domain.ContentItem) {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := time.Now()
	if existing, ok := s.contents[item.ID]; ok && item.CreatedAt.IsZero() {
		item.CreatedAt = existing.CreatedAt
	}
	if item.ID == "" {
		item.ID = "content-" + uuid.NewString()[:8]
	}
	if item.CreatedAt.IsZero() {
		item.CreatedAt = now
	}
	item.UpdatedAt = now
	s.contents[item.ID] = item
}

func (s *MemoryStore) DeleteContent(id string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	id = strings.TrimSpace(id)
	if id == "" {
		return false
	}
	if _, ok := s.contents[id]; !ok {
		return false
	}
	delete(s.contents, id)
	return true
}

func (s *MemoryStore) GetContentCatalog() ([]byte, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	if len(s.contentCatalog) == 0 {
		return nil, false
	}
	return append([]byte(nil), s.contentCatalog...), true
}

func (s *MemoryStore) ReplaceContentCatalog(payload []byte) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(payload) == 0 {
		s.contentCatalog = nil
		return
	}
	s.contentCatalog = append([]byte(nil), payload...)

	// Synchronize with individual maps
	var courses []struct {
		ID               string   `json:"id"`
		Title            string   `json:"title"`
		Subtitle         string   `json:"subtitle"`
		Domain           string   `json:"domain"`
		Tier             string   `json:"tier"`
		Status           string   `json:"status"`
		CreatedBy        string   `json:"createdBy"`
		CoMonitors       string   `json:"coMonitors"`
		WhatYouWillLearn []string `json:"whatYouWillLearn"`
		Skills           []string `json:"skills"`
		Level            string   `json:"level"`
		Classes          []struct {
			ID         string `json:"id"`
			Title      string `json:"title"`
			Activities []struct {
				ID                string   `json:"id"`
				Title             string   `json:"title"`
				Type              string   `json:"type"`
				Statement         string   `json:"statement"`
				Language          string   `json:"language"`
				RequiresPosix     bool     `json:"requiresPosix"`
				RequiresLibraries bool     `json:"requiresLibraries"`
				RuntimeProfile    string   `json:"runtimeProfile"`
				ReadingContent    string   `json:"readingContent"`
				Options           []string `json:"options"`
				CorrectIndexes    []int    `json:"correctIndexes"`
				CorrectIndex      int      `json:"correctIndex"`
				EstimatedMinutes  int      `json:"estimatedMinutes"`
			} `json:"activities"`
		} `json:"classes"`
	}

	if err := json.Unmarshal(payload, &courses); err == nil {
		for _, c := range courses {
			// Extract monitor IDs
			monitors := []string{}
			if strings.TrimSpace(c.CreatedBy) != "" {
				monitors = append(monitors, strings.TrimSpace(c.CreatedBy))
			}
			if strings.TrimSpace(c.CoMonitors) != "" {
				parts := strings.Split(c.CoMonitors, ",")
				for _, p := range parts {
					if u := strings.TrimSpace(p); u != "" {
						monitors = append(monitors, u)
					}
				}
			}

			gc := domain.GuidedCourse{
				ID:             c.ID,
				Title:          c.Title,
				Description:    c.Subtitle,
				RequiresPlan:   domain.Plan(c.Tier),
				LearningPathID: c.Domain,
				MonitorIDs:     monitors,
			}
			moduleIDs := []string{}
			for i, class := range c.Classes {
				mod := domain.Module{
					ID:             class.ID,
					Title:          class.Title,
					Order:          i,
					GuidedCourseID: gc.ID,
				}
				lessonIDs := []string{}
				// Create a default lesson for each class to hold activities
				lessonID := "lesson-" + class.ID
				lesson := domain.Lesson{
					ID:       lessonID,
					ModuleID: mod.ID,
					Title:    "Contenido de " + class.Title,
					Theory:   "",
				}
				contentIDs := []string{}
				for _, act := range class.Activities {
					ci := domain.ContentItem{
						ID:                act.ID,
						LessonID:          lesson.ID,
						Title:             act.Title,
						Type:              domain.ContentType(act.Type),
						Statement:         act.Statement,
						Language:          act.Language,
						RequiresPosix:     act.RequiresPosix,
						RequiresLibraries: act.RequiresLibraries,
						RuntimeProfile:    domain.RuntimeProfile(act.RuntimeProfile),
					}
					// Map reading content if exercise is reading
					if ci.Type == "reading" {
						lesson.Theory = act.ReadingContent
					}
					s.contents[ci.ID] = ci
					contentIDs = append(contentIDs, ci.ID)
				}
				lesson.ContentIDs = contentIDs
				s.lessons[lesson.ID] = lesson
				lessonIDs = append(lessonIDs, lesson.ID)
				mod.LessonIDs = lessonIDs
				s.modules[mod.ID] = mod
				moduleIDs = append(moduleIDs, mod.ID)
			}
			gc.ModuleIDs = moduleIDs
			s.guidedCourses[gc.ID] = gc
		}
	}

	if err := s.persistContentCatalog(); err != nil {
		logPersistenceError("replace_content_catalog", err)
	}
}

func (s *MemoryStore) AppendContentCatalogVersion(actorID string, payload []byte) domain.ContentCatalogVersion {
	s.mu.Lock()
	defer s.mu.Unlock()

	item := domain.ContentCatalogVersion{
		Version:   s.nextContentCatalogVersion,
		ActorID:   strings.TrimSpace(actorID),
		CreatedAt: time.Now(),
		Payload:   append([]byte(nil), payload...),
	}
	s.nextContentCatalogVersion++
	s.contentCatalogVersions = append([]domain.ContentCatalogVersion{item}, s.contentCatalogVersions...)

	if err := s.persistContentCatalogVersion(item); err != nil {
		logPersistenceError("append_content_catalog_version", err)
	}

	return item
}

func (s *MemoryStore) ListContentCatalogVersions(limit int) []domain.ContentCatalogVersion {
	s.mu.RLock()
	defer s.mu.RUnlock()

	if limit <= 0 {
		limit = 20
	}
	if len(s.contentCatalogVersions) == 0 {
		return []domain.ContentCatalogVersion{}
	}
	if limit > len(s.contentCatalogVersions) {
		limit = len(s.contentCatalogVersions)
	}

	items := make([]domain.ContentCatalogVersion, 0, limit)
	for _, item := range s.contentCatalogVersions[:limit] {
		items = append(items, domain.ContentCatalogVersion{
			Version:   item.Version,
			ActorID:   item.ActorID,
			CreatedAt: item.CreatedAt,
		})
	}

	return items
}

func (s *MemoryStore) GetContentCatalogVersion(version int) (domain.ContentCatalogVersion, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	for _, item := range s.contentCatalogVersions {
		if item.Version == version {
			copyItem := item
			copyItem.Payload = append([]byte(nil), item.Payload...)
			return copyItem, true
		}
	}
	return domain.ContentCatalogVersion{}, false
}

func (s *MemoryStore) SetPublishedContentCatalogVersion(version int) bool {
	s.mu.Lock()
	defer s.mu.Unlock()

	exists := false
	for _, item := range s.contentCatalogVersions {
		if item.Version == version {
			exists = true
			break
		}
	}
	if !exists {
		return false
	}

	s.publishedContentCatalogVersion = version
	if err := s.persistContentCatalogState(); err != nil {
		logPersistenceError("set_published_content_catalog_version", err)
	}

	return true
}

func (s *MemoryStore) GetContentCatalogState() domain.ContentCatalogState {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return domain.ContentCatalogState{
		LatestVersion:    s.nextContentCatalogVersion - 1,
		PublishedVersion: s.publishedContentCatalogVersion,
	}
}

func (s *MemoryStore) GetProgress(userID string) domain.Progress {
	s.mu.Lock()
	defer s.mu.Unlock()

	current, ok := s.progress[userID]
	if !ok {
		current = domain.Progress{
			UserID:             userID,
			CompletedLessons:   map[string]bool{},
			CompletedContent:   map[string]int{},
			LastCompletionDate: "",
		}
		s.progress[userID] = current
		if err := s.persistUserProgress(current); err != nil {
			logPersistenceError("create_user_progress", err)
		}
	}
	return current
}

func (s *MemoryStore) SaveProgress(progress domain.Progress) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.progress[progress.UserID] = progress
	if err := s.persistUserProgress(progress); err != nil {
		logPersistenceError("save_user_progress", err)
	}
}

func courseProgressKey(userID, courseID string) string {
	return strings.TrimSpace(userID) + "|" + strings.TrimSpace(courseID)
}

func (s *MemoryStore) GetCourseProgress(userID, courseID string) (domain.CourseProgress, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	item, ok := s.courseProgress[courseProgressKey(userID, courseID)]
	return item, ok
}

func (s *MemoryStore) SaveCourseProgress(progress domain.CourseProgress) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if progress.ActivityScores == nil {
		progress.ActivityScores = map[string]int{}
	}
	s.courseProgress[courseProgressKey(progress.UserID, progress.CourseID)] = progress
	if err := s.persistCourseProgress(progress); err != nil {
		logPersistenceError("save_course_progress", err)
	}
}

func (s *MemoryStore) ListCourseProgressByUser(userID string) []domain.CourseProgress {
	s.mu.RLock()
	defer s.mu.RUnlock()

	items := make([]domain.CourseProgress, 0)
	hasProgress := make(map[string]bool)

	for _, item := range s.courseProgress {
		if item.UserID != userID {
			continue
		}
		items = append(items, item)
		hasProgress[item.CourseID] = true
	}

	for _, enrollment := range s.courseEnrollments {
		if enrollment.UserID != userID {
			continue
		}
		if !hasProgress[enrollment.CourseID] {
			items = append(items, domain.CourseProgress{
				UserID:         userID,
				CourseID:       enrollment.CourseID,
				ClassIndex:     0,
				PageIndex:      0,
				ViewMode:       "split",
				ActivityScores: map[string]int{},
				Completed:      false,
				UpdatedAt:      enrollment.CreatedAt,
			})
		}
	}

	sort.Slice(items, func(i, j int) bool {
		return items[i].UpdatedAt.After(items[j].UpdatedAt)
	})

	return items
}

func (s *MemoryStore) RegisterExecutionAttempt(userID string, now time.Time, window time.Duration, maxEvents int) (bool, time.Duration, int) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if maxEvents <= 0 {
		maxEvents = 20
	}
	if window <= 0 {
		window = 60 * time.Second
	}

	events := s.executionEvents[userID]
	cutoff := now.Add(-window)
	pruned := events[:0]
	for _, ts := range events {
		if ts.After(cutoff) {
			pruned = append(pruned, ts)
		}
	}
	events = pruned

	if len(events) >= maxEvents {
		retryAfter := window - now.Sub(events[0])
		if retryAfter < 0 {
			retryAfter = 0
		}
		s.executionEvents[userID] = events
		return false, retryAfter, 0
	}

	events = append(events, now)
	s.executionEvents[userID] = events
	remaining := maxEvents - len(events)
	if remaining < 0 {
		remaining = 0
	}
	return true, 0, remaining
}

func (s *MemoryStore) ListPosts(includeHidden bool) []domain.CommunityPost {
	s.mu.RLock()
	defer s.mu.RUnlock()

	items := make([]domain.CommunityPost, 0, len(s.posts))
	for _, item := range s.posts {
		if !includeHidden && item.Hidden {
			continue
		}
		items = append(items, item)
	}
	sort.Slice(items, func(i, j int) bool { return items[i].CreatedAt.After(items[j].CreatedAt) })
	return items
}

func (s *MemoryStore) AddPost(post domain.CommunityPost) domain.CommunityPost {
	s.mu.Lock()
	defer s.mu.Unlock()
	if post.ID == "" {
		post.ID = "post-" + uuid.NewString()[:8]
	}
	s.posts[post.ID] = post
	if err := s.persistPost(post); err != nil {
		logPersistenceError("add_post", err)
	}
	return post
}

func (s *MemoryStore) GetPost(postID string) (domain.CommunityPost, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	post, ok := s.posts[postID]
	return post, ok
}

func (s *MemoryStore) ListPostReplies(postID string) []domain.CommunityReply {
	s.mu.RLock()
	defer s.mu.RUnlock()

	items := make([]domain.CommunityReply, len(s.replies[postID]))
	copy(items, s.replies[postID])
	sort.Slice(items, func(i, j int) bool { return items[i].CreatedAt.Before(items[j].CreatedAt) })
	return items
}

func (s *MemoryStore) GetReply(replyID string) (domain.CommunityReply, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	for _, items := range s.replies {
		for _, reply := range items {
			if reply.ID == replyID {
				return reply, true
			}
		}
	}

	return domain.CommunityReply{}, false
}

func (s *MemoryStore) AddPostReply(reply domain.CommunityReply) (domain.CommunityReply, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if _, ok := s.posts[reply.PostID]; !ok {
		return domain.CommunityReply{}, false
	}

	if reply.ID == "" {
		reply.ID = "reply-" + uuid.NewString()[:8]
	}
	s.replies[reply.PostID] = append(s.replies[reply.PostID], reply)
	if err := s.persistReply(reply); err != nil {
		logPersistenceError("add_reply", err)
	}
	return reply, true
}

func (s *MemoryStore) UpdatePostReply(reply domain.CommunityReply) bool {
	s.mu.Lock()
	defer s.mu.Unlock()

	for postID, items := range s.replies {
		for idx, item := range items {
			if item.ID != reply.ID {
				continue
			}
			reply.PostID = postID
			s.replies[postID][idx] = reply
			if err := s.persistReply(reply); err != nil {
				logPersistenceError("update_reply", err)
			}
			return true
		}
	}

	return false
}

func (s *MemoryStore) AddPostReport(report domain.CommunityReport) (domain.CommunityReport, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if _, ok := s.posts[report.PostID]; !ok {
		return domain.CommunityReport{}, false
	}

	if strings.TrimSpace(report.ReplyID) != "" {
		replies := s.replies[report.PostID]
		foundReply := false
		for _, reply := range replies {
			if reply.ID == report.ReplyID {
				foundReply = true
				break
			}
		}
		if !foundReply {
			return domain.CommunityReport{}, false
		}
	}

	if report.ID == "" {
		report.ID = "report-" + uuid.NewString()[:8]
	}
	if strings.TrimSpace(report.Status) == "" {
		report.Status = "open"
	}
	s.reports = append([]domain.CommunityReport{report}, s.reports...)
	if err := s.persistReport(report); err != nil {
		logPersistenceError("add_report", err)
	}
	return report, true
}

func (s *MemoryStore) ListPostReports(status string) []domain.CommunityReport {
	s.mu.RLock()
	defer s.mu.RUnlock()

	filter := strings.ToLower(strings.TrimSpace(status))
	items := make([]domain.CommunityReport, 0, len(s.reports))
	for _, item := range s.reports {
		if filter != "" && strings.ToLower(strings.TrimSpace(item.Status)) != filter {
			continue
		}
		items = append(items, item)
	}
	sort.Slice(items, func(i, j int) bool { return items[i].CreatedAt.After(items[j].CreatedAt) })
	return items
}

func (s *MemoryStore) GetPostReport(reportID string) (domain.CommunityReport, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	for _, item := range s.reports {
		if item.ID == reportID {
			return item, true
		}
	}

	return domain.CommunityReport{}, false
}

func (s *MemoryStore) UpdatePostReport(report domain.CommunityReport) bool {
	s.mu.Lock()
	defer s.mu.Unlock()

	for idx, item := range s.reports {
		if item.ID != report.ID {
			continue
		}
		s.reports[idx] = report
		if err := s.persistReport(report); err != nil {
			logPersistenceError("update_report", err)
		}
		return true
	}

	return false
}

func (s *MemoryStore) HidePost(postID string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	post, ok := s.posts[postID]
	if !ok {
		return false
	}
	post.Hidden = true
	s.posts[postID] = post
	if err := s.persistPost(post); err != nil {
		logPersistenceError("hide_post", err)
	}
	return true
}

func (s *MemoryStore) AddAuditLog(log domain.AuditLog) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if log.ID == "" {
		log.ID = "audit-" + uuid.NewString()[:8]
	}
	if log.CreatedAt.IsZero() {
		log.CreatedAt = time.Now()
	}
	s.auditLogs = append([]domain.AuditLog{log}, s.auditLogs...)
	if err := s.persistAuditLog(log); err != nil {
		logPersistenceError("add_audit", err)
	}
}

func (s *MemoryStore) ListAuditLogs() []domain.AuditLog {
	s.mu.RLock()
	defer s.mu.RUnlock()
	items := make([]domain.AuditLog, len(s.auditLogs))
	copy(items, s.auditLogs)
	return items
}

func (s *MemoryStore) ListPaymentEvents() []domain.PaymentEvent {
	s.mu.RLock()
	defer s.mu.RUnlock()
	items := make([]domain.PaymentEvent, len(s.payments))
	copy(items, s.payments)
	return items
}

func (s *MemoryStore) GetXPConfig() domain.XPConfig {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.xpConfig
}

func (s *MemoryStore) SetXPConfig(cfg domain.XPConfig) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.xpConfig = cfg
}

func (s *MemoryStore) GetPathByID(pathID string) (domain.LearningPath, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	item, ok := s.learningPaths[pathID]
	return item, ok
}

func (s *MemoryStore) ResolvePathDomainByContent(contentID string) string {
	s.mu.RLock()
	defer s.mu.RUnlock()

	content, ok := s.contents[contentID]
	if !ok {
		return ""
	}
	lesson, ok := s.lessons[content.LessonID]
	if !ok {
		return ""
	}
	module, ok := s.modules[lesson.ModuleID]
	if !ok {
		return ""
	}
	path, ok := s.learningPaths[module.LearningPathID]
	if !ok {
		return ""
	}
	return path.Domain
}

func (s *MemoryStore) CountMetrics() map[string]int {
	s.mu.RLock()
	defer s.mu.RUnlock()

	activePosts := 0
	for _, p := range s.posts {
		if !p.Hidden {
			activePosts++
		}
	}

	return map[string]int{
		"users":            len(s.users),
		"learningPaths":    len(s.learningPaths),
		"guidedCourses":    len(s.guidedCourses),
		"modules":          len(s.modules),
		"lessons":          len(s.lessons),
		"contentItems":     len(s.contents),
		"communityPosts":   activePosts,
		"communityReplies": len(s.replies),
		"communityReports": len(s.reports),
	}
}

func normalizeUsernameKey(username string) string {
	return strings.ToLower(strings.TrimSpace(username))
}

func (s *MemoryStore) CreateProposal(item domain.ContentProposal) domain.ContentProposal {
	s.mu.Lock()
	defer s.mu.Unlock()

	if strings.TrimSpace(item.ID) == "" {
		item.ID = "proposal-" + uuid.NewString()[:8]
	}
	if item.CreatedAt.IsZero() {
		item.CreatedAt = time.Now()
	}
	if item.UpdatedAt.IsZero() {
		item.UpdatedAt = item.CreatedAt
	}
	if strings.TrimSpace(string(item.Status)) == "" {
		item.Status = domain.ProposalStatusPending
	}

	s.proposals[item.ID] = item
	return item
}

func (s *MemoryStore) GetProposal(id string) (domain.ContentProposal, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	item, ok := s.proposals[strings.TrimSpace(id)]
	return item, ok
}

func (s *MemoryStore) UpdateProposal(item domain.ContentProposal) bool {
	s.mu.Lock()
	defer s.mu.Unlock()

	if _, ok := s.proposals[item.ID]; !ok {
		return false
	}
	if item.UpdatedAt.IsZero() {
		item.UpdatedAt = time.Now()
	}
	s.proposals[item.ID] = item
	return true
}

func (s *MemoryStore) ListProposals(status string) []domain.ContentProposal {
	s.mu.RLock()
	defer s.mu.RUnlock()

	filter := strings.ToLower(strings.TrimSpace(status))
	items := make([]domain.ContentProposal, 0, len(s.proposals))
	for _, item := range s.proposals {
		if filter != "" && filter != "all" && strings.ToLower(string(item.Status)) != filter {
			continue
		}
		items = append(items, item)
	}

	sort.Slice(items, func(i, j int) bool {
		if items[i].UpdatedAt.Equal(items[j].UpdatedAt) {
			return items[i].CreatedAt.After(items[j].CreatedAt)
		}
		return items[i].UpdatedAt.After(items[j].UpdatedAt)
	})

	return items
}

func (s *MemoryStore) ListProposalsByAuthor(authorID, status string) []domain.ContentProposal {
	s.mu.RLock()
	defer s.mu.RUnlock()

	filter := strings.ToLower(strings.TrimSpace(status))
	authorID = strings.TrimSpace(authorID)
	items := make([]domain.ContentProposal, 0, len(s.proposals))
	for _, item := range s.proposals {
		if item.AuthorID != authorID {
			continue
		}
		if filter != "" && filter != "all" && strings.ToLower(string(item.Status)) != filter {
			continue
		}
		items = append(items, item)
	}

	sort.Slice(items, func(i, j int) bool {
		if items[i].UpdatedAt.Equal(items[j].UpdatedAt) {
			return items[i].CreatedAt.After(items[j].CreatedAt)
		}
		return items[i].UpdatedAt.After(items[j].UpdatedAt)
	})

	return items
}

func (s *MemoryStore) GetAuthRateLimitConfig() domain.AuthRateLimitConfig {
	s.mu.RLock()
	defer s.mu.RUnlock()

	return s.authRateLimit
}

func (s *MemoryStore) SetAuthRateLimitConfig(cfg domain.AuthRateLimitConfig) {
	s.mu.Lock()
	defer s.mu.Unlock()

	s.authRateLimit = cfg
}
