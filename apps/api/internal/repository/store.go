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

	"bajonivel/api/internal/domain"
)

var (
	ErrInvalidRoomID  = errors.New("invalid room id")
	ErrInvalidUserID  = errors.New("invalid user id")
	ErrLiveRoomClosed = errors.New("live room closed")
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
	posts                          map[string]domain.CommunityPost
	replies                        map[string][]domain.CommunityReply
	reports                        []domain.CommunityReport
	shopCatalog                    []domain.ShopItem
	liveParticipants               map[string]map[string]domain.LiveParticipant
	liveMessages                   map[string][]domain.LiveMessage
	liveRecordings                 map[string][]domain.LiveRoomRecording
	activeLiveRecordingByRoom      map[string]string
	closedLiveRooms                map[string]time.Time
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
		posts:                          make(map[string]domain.CommunityPost),
		replies:                        make(map[string][]domain.CommunityReply),
		reports:                        []domain.CommunityReport{},
		liveParticipants:               make(map[string]map[string]domain.LiveParticipant),
		liveMessages:                   make(map[string][]domain.LiveMessage),
		liveRecordings:                 make(map[string][]domain.LiveRoomRecording),
		activeLiveRecordingByRoom:      make(map[string]string),
		closedLiveRooms:                make(map[string]time.Time),
		auditLogs:                      []domain.AuditLog{},
		payments:                       []domain.PaymentEvent{},
		proposals:                      make(map[string]domain.ContentProposal),
		executionEvents:                make(map[string][]time.Time),
	}
	s.seed()
	return s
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
	}

	if demoSeedEnabled() {
		seedUsers = append(seedUsers,
			domain.User{ID: "u-base", Name: "Estudiante Base", Username: "hornoautomatamago", University: "Universidad del Valle", Bio: "Estudiante autodidacta de compiladores y sistemas.", Links: []string{"https://leetcode.com"}, Email: baseEmail, AvatarPreset: 2, Password: basePassword, Role: domain.RoleUser, Plan: domain.PlanBase, GlobalXP: 210, DomainXP: map[string]int{"compilers": 120, "operating-systems": 60, "ai": 30}, Level: 1, Streak: 4, Achievements: []string{"Primer Commit Mental"}},
			domain.User{ID: "u-guided", Name: "Estudiante Guided", Username: "pinguinodinamico", University: "Universidad de los Andes", Bio: "Enfocado en laboratorios guiados con feedback de monitoría.", Links: []string{"https://huggingface.co"}, Email: guidedEmail, AvatarPreset: 3, Password: guidedPassword, Role: domain.RoleUser, Plan: domain.PlanGuided, GlobalXP: 460, DomainXP: map[string]int{"compilers": 200, "operating-systems": 150, "ai": 110}, Level: 2, Streak: 9, Achievements: []string{"Ciclo de Estudio 7d"}, ExecutionCredits: 5, ExecutionCreditsAt: time.Now()},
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
			ModuleIDs:      []string{"mod-gc-os-video"},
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
		{ID: "mod-gc-os-video", LearningPathID: "lp-os", GuidedCourseID: "gc-os", Title: "Laboratorio Guiado de Scheduler", Order: 1, LessonIDs: []string{"lesson-gc-os-1"}},
	}

	for _, m := range modules {
		s.modules[m.ID] = m
	}

	lessons := []domain.Lesson{
		{
			ID:         "lesson-comp-lex-1",
			ModuleID:   "mod-comp-lex",
			Title:      "Tokenizacion y expresiones regulares",
			Summary:    "Construye el scanner y valida tokens validos vs errores lexico.",
			Theory:     "Un analizador lexico convierte una secuencia de caracteres en tokens. Define reglas regulares, prioridades y manejo de errores para entradas invalidas.",
			ContentIDs: []string{"content-ex-lexer", "content-lab-lexer-rust"},
		},
		{
			ID:         "lesson-comp-parse-1",
			ModuleID:   "mod-comp-parse",
			Title:      "LL(1), LR(0) y decisiones de parsing",
			Summary:    "Construye tablas y valida derivaciones con conflictos shift/reduce.",
			Theory:     "El parsing sintactico decide si una cadena pertenece al lenguaje. LL usa derivacion izquierda predictiva; LR usa automatas de items para derivacion derecha en reversa.",
			ContentIDs: []string{"content-exam-lr", "content-project-parser"},
		},
		{
			ID:         "lesson-os-proc-1",
			ModuleID:   "mod-os-proc",
			Title:      "fork/exec, señales e IPC",
			Summary:    "Modela procesos reales y sincroniza comunicacion con pipes y memoria compartida.",
			Theory:     "fork duplica el proceso actual, exec reemplaza la imagen de proceso. Las señales coordinan eventos asincronos y los pipes conectan flujos entre procesos.",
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
			VideoURL:   "https://videos.bajonivel.dev/compilers/lr-lab-01",
			ContentIDs: []string{"content-guided-lab-lr"},
		},
		{
			ID:         "lesson-gc-os-1",
			ModuleID:   "mod-gc-os-video",
			Title:      "Video guiado: scheduler y latencia",
			Summary:    "Analisis de latencia bajo carga y tuning de prioridades.",
			Theory:     "El scheduler balancea fairness y throughput. Se observan metricas reales de latencia y starvation.",
			VideoURL:   "https://videos.bajonivel.dev/os/scheduler-lab-01",
			ContentIDs: []string{"content-guided-lab-scheduler"},
		},
	}

	for _, l := range lessons {
		if len(l.MonitorIDs) == 0 {
			l.MonitorIDs = []string{"u-instructor"}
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
	if item.ID == "" {
		item.ID = "mod-" + uuid.NewString()[:8]
	}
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
	if item.ID == "" {
		item.ID = "lesson-" + uuid.NewString()[:8]
	}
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
	if item.ID == "" {
		item.ID = "content-" + uuid.NewString()[:8]
	}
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
	}
	return current
}

func (s *MemoryStore) SaveProgress(progress domain.Progress) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.progress[progress.UserID] = progress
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
}

func (s *MemoryStore) ListCourseProgressByUser(userID string) []domain.CourseProgress {
	s.mu.RLock()
	defer s.mu.RUnlock()

	items := make([]domain.CourseProgress, 0)
	for _, item := range s.courseProgress {
		if item.UserID != userID {
			continue
		}
		items = append(items, item)
	}

	sort.Slice(items, func(i, j int) bool {
		return items[i].UpdatedAt.After(items[j].UpdatedAt)
	})

	return items
}

func (s *MemoryStore) UpsertLiveParticipant(roomID string, participant domain.LiveParticipant) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if _, closed := s.closedLiveRooms[roomID]; closed {
		return
	}

	if _, ok := s.liveParticipants[roomID]; !ok {
		s.liveParticipants[roomID] = map[string]domain.LiveParticipant{}
	}

	existing, ok := s.liveParticipants[roomID][participant.UserID]
	if ok {
		participant.JoinedAt = existing.JoinedAt
		participant.MicOn = existing.MicOn
		participant.CamOn = existing.CamOn
		participant.ShareOn = existing.ShareOn
		participant.VoiceRequested = existing.VoiceRequested
	} else if participant.JoinedAt.IsZero() {
		participant.JoinedAt = time.Now()
		participant.MicOn = false
		participant.CamOn = false
		participant.VoiceRequested = false
	}
	if participant.LastSeenAt.IsZero() {
		participant.LastSeenAt = time.Now()
	}

	s.liveParticipants[roomID][participant.UserID] = participant
}

func (s *MemoryStore) SetLiveParticipantMedia(roomID, userID string, micOn, camOn, shareOn bool) (domain.LiveParticipant, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	participants, ok := s.liveParticipants[roomID]
	if !ok {
		return domain.LiveParticipant{}, false
	}

	item, ok := participants[userID]
	if !ok {
		return domain.LiveParticipant{}, false
	}

	item.MicOn = micOn
	item.CamOn = camOn
	item.ShareOn = shareOn
	item.LastSeenAt = time.Now()
	participants[userID] = item

	return item, true
}

func (s *MemoryStore) SetLiveParticipantVoiceRequest(roomID, userID string, voiceRequested bool) (domain.LiveParticipant, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	participants, ok := s.liveParticipants[roomID]
	if !ok {
		return domain.LiveParticipant{}, false
	}

	item, ok := participants[userID]
	if !ok {
		return domain.LiveParticipant{}, false
	}

	item.VoiceRequested = voiceRequested
	item.LastSeenAt = time.Now()
	participants[userID] = item

	return item, true
}

func (s *MemoryStore) RemoveLiveParticipant(roomID, userID string) {
	s.mu.Lock()
	defer s.mu.Unlock()

	participants, ok := s.liveParticipants[roomID]
	if !ok {
		return
	}

	delete(participants, userID)
	if len(participants) == 0 {
		delete(s.liveParticipants, roomID)
	}
}

func (s *MemoryStore) CloseLiveRoom(roomID string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()

	roomID = strings.TrimSpace(roomID)
	if roomID == "" {
		return false
	}

	_, hadParticipants := s.liveParticipants[roomID]
	_, hadMessages := s.liveMessages[roomID]
	_, alreadyClosed := s.closedLiveRooms[roomID]

	delete(s.liveParticipants, roomID)
	delete(s.liveMessages, roomID)
	s.closedLiveRooms[roomID] = time.Now()

	return hadParticipants || hadMessages || !alreadyClosed
}

func (s *MemoryStore) IsLiveRoomClosed(roomID string) bool {
	s.mu.RLock()
	defer s.mu.RUnlock()

	_, ok := s.closedLiveRooms[strings.TrimSpace(roomID)]
	return ok
}

func (s *MemoryStore) StartLiveRoomRecording(roomID, actorID, storageProvider string) (domain.LiveRoomRecording, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	roomID = strings.TrimSpace(roomID)
	actorID = strings.TrimSpace(actorID)
	storageProvider = strings.TrimSpace(storageProvider)
	if roomID == "" {
		return domain.LiveRoomRecording{}, ErrInvalidRoomID
	}
	if actorID == "" {
		return domain.LiveRoomRecording{}, ErrInvalidUserID
	}
	if storageProvider == "" {
		storageProvider = "manual"
	}

	if _, closed := s.closedLiveRooms[roomID]; closed {
		return domain.LiveRoomRecording{}, ErrLiveRoomClosed
	}

	if activeID := s.activeLiveRecordingByRoom[roomID]; activeID != "" {
		for _, item := range s.liveRecordings[roomID] {
			if item.ID == activeID {
				return item, nil
			}
		}
	}

	now := time.Now()
	item := domain.LiveRoomRecording{
		ID:              "rec-" + uuid.NewString()[:8],
		RoomID:          roomID,
		EgressID:        "",
		StartedBy:       actorID,
		StorageProvider: storageProvider,
		AssetPath:       "",
		PlaybackURL:     "",
		Status:          domain.LiveRoomRecordingStatusRecording,
		StartedAt:       now,
		EndedAt:         nil,
		DurationSeconds: 0,
	}

	items := append([]domain.LiveRoomRecording{item}, s.liveRecordings[roomID]...)
	s.liveRecordings[roomID] = items
	s.activeLiveRecordingByRoom[roomID] = item.ID

	if err := s.persistLiveRecording(item); err != nil {
		logPersistenceError("start_live_room_recording", err)
	}

	return item, nil
}

func (s *MemoryStore) FinalizeLiveRoomRecording(roomID, recordingID, actorID, assetPath, playbackURL string) (domain.LiveRoomRecording, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	roomID = strings.TrimSpace(roomID)
	recordingID = strings.TrimSpace(recordingID)
	actorID = strings.TrimSpace(actorID)
	assetPath = strings.TrimSpace(assetPath)
	playbackURL = strings.TrimSpace(playbackURL)
	if roomID == "" {
		return domain.LiveRoomRecording{}, false
	}

	items := s.liveRecordings[roomID]
	for idx := range items {
		item := items[idx]
		if recordingID != "" && item.ID != recordingID {
			continue
		}
		if recordingID == "" && item.Status != domain.LiveRoomRecordingStatusRecording {
			continue
		}

		now := time.Now()
		if item.Status == domain.LiveRoomRecordingStatusRecording {
			item.Status = domain.LiveRoomRecordingStatusReady
			item.EndedAt = &now
			item.DurationSeconds = int(now.Sub(item.StartedAt).Seconds())
		}
		if assetPath != "" {
			item.AssetPath = assetPath
		}
		if playbackURL != "" {
			item.PlaybackURL = playbackURL
		}
		if item.PlaybackURL == "" {
			item.PlaybackURL = "/videos/live/" + item.ID + ".mp4"
		}
		if item.AssetPath == "" {
			item.AssetPath = "live/rooms/" + roomID + "/" + item.ID + ".mp4"
		}
		if actorID != "" {
			item.StartedBy = actorID
		}

		items[idx] = item
		s.liveRecordings[roomID] = items
		if s.activeLiveRecordingByRoom[roomID] == item.ID && item.Status != domain.LiveRoomRecordingStatusRecording {
			delete(s.activeLiveRecordingByRoom, roomID)
		}

		if err := s.persistLiveRecording(item); err != nil {
			logPersistenceError("finalize_live_room_recording", err)
		}

		return item, true
	}

	return domain.LiveRoomRecording{}, false
}

func (s *MemoryStore) SetLiveRoomRecordingEgress(roomID, recordingID, egressID, assetPath, playbackURL string) (domain.LiveRoomRecording, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	roomID = strings.TrimSpace(roomID)
	recordingID = strings.TrimSpace(recordingID)
	egressID = strings.TrimSpace(egressID)
	assetPath = strings.TrimSpace(assetPath)
	playbackURL = strings.TrimSpace(playbackURL)
	if roomID == "" || recordingID == "" {
		return domain.LiveRoomRecording{}, false
	}

	items := s.liveRecordings[roomID]
	for idx := range items {
		item := items[idx]
		if item.ID != recordingID {
			continue
		}
		if egressID != "" {
			item.EgressID = egressID
		}
		if assetPath != "" {
			item.AssetPath = assetPath
		}
		if playbackURL != "" {
			item.PlaybackURL = playbackURL
		}

		items[idx] = item
		s.liveRecordings[roomID] = items
		if err := s.persistLiveRecording(item); err != nil {
			logPersistenceError("set_live_room_recording_egress", err)
		}
		return item, true
	}

	return domain.LiveRoomRecording{}, false
}

func (s *MemoryStore) GetLiveRoomRecording(roomID, recordingID string) (domain.LiveRoomRecording, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	roomID = strings.TrimSpace(roomID)
	recordingID = strings.TrimSpace(recordingID)
	if roomID == "" || recordingID == "" {
		return domain.LiveRoomRecording{}, false
	}

	for _, item := range s.liveRecordings[roomID] {
		if item.ID == recordingID {
			return item, true
		}
	}

	return domain.LiveRoomRecording{}, false
}

func (s *MemoryStore) GetActiveLiveRoomRecording(roomID string) (domain.LiveRoomRecording, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	roomID = strings.TrimSpace(roomID)
	if roomID == "" {
		return domain.LiveRoomRecording{}, false
	}

	activeID := s.activeLiveRecordingByRoom[roomID]
	if activeID == "" {
		return domain.LiveRoomRecording{}, false
	}

	for _, item := range s.liveRecordings[roomID] {
		if item.ID == activeID && item.Status == domain.LiveRoomRecordingStatusRecording {
			return item, true
		}
	}

	return domain.LiveRoomRecording{}, false
}

func (s *MemoryStore) ListLiveRoomRecordings(roomID string, limit int) []domain.LiveRoomRecording {
	s.mu.RLock()
	defer s.mu.RUnlock()

	items := s.liveRecordings[strings.TrimSpace(roomID)]
	if len(items) == 0 {
		return []domain.LiveRoomRecording{}
	}

	if limit <= 0 || limit >= len(items) {
		result := make([]domain.LiveRoomRecording, len(items))
		copy(result, items)
		return result
	}

	result := make([]domain.LiveRoomRecording, limit)
	copy(result, items[:limit])
	return result
}

func (s *MemoryStore) ListLiveParticipants(roomID string) []domain.LiveParticipant {
	s.mu.RLock()
	defer s.mu.RUnlock()

	participants := s.liveParticipants[roomID]
	items := make([]domain.LiveParticipant, 0, len(participants))
	for _, item := range participants {
		items = append(items, item)
	}

	sort.Slice(items, func(i, j int) bool {
		return strings.ToLower(items[i].Name) < strings.ToLower(items[j].Name)
	})

	return items
}

func (s *MemoryStore) ListActiveLiveRooms() []domain.LiveRoomCatalogEntry {
	s.mu.RLock()
	defer s.mu.RUnlock()

	rooms := make([]domain.LiveRoomCatalogEntry, 0, len(s.liveParticipants))
	for roomID, participantsMap := range s.liveParticipants {
		if _, closed := s.closedLiveRooms[roomID]; closed {
			continue
		}
		if len(participantsMap) == 0 {
			continue
		}

		entry := domain.LiveRoomCatalogEntry{
			RoomID:           roomID,
			ParticipantCount: len(participantsMap),
			Participants:     make([]domain.LiveRoomCatalogParticipant, 0, len(participantsMap)),
		}

		latestPresence := time.Time{}
		for _, participant := range participantsMap {
			entry.Participants = append(entry.Participants, domain.LiveRoomCatalogParticipant{
				UserID:       participant.UserID,
				Name:         participant.Name,
				Username:     participant.Username,
				AvatarPreset: participant.AvatarPreset,
				Role:         participant.Role,
				LastSeenAt:   participant.LastSeenAt,
			})
			if participant.LastSeenAt.After(latestPresence) {
				latestPresence = participant.LastSeenAt
			}
		}

		sort.Slice(entry.Participants, func(i, j int) bool {
			return entry.Participants[i].LastSeenAt.After(entry.Participants[j].LastSeenAt)
		})
		if len(entry.Participants) > 6 {
			entry.Participants = entry.Participants[:6]
		}

		entry.UpdatedAt = latestPresence
		rooms = append(rooms, entry)
	}

	sort.Slice(rooms, func(i, j int) bool {
		if rooms[i].ParticipantCount == rooms[j].ParticipantCount {
			return rooms[i].UpdatedAt.After(rooms[j].UpdatedAt)
		}
		return rooms[i].ParticipantCount > rooms[j].ParticipantCount
	})

	return rooms
}

func (s *MemoryStore) AddLiveMessage(message domain.LiveMessage) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if _, closed := s.closedLiveRooms[message.RoomID]; closed {
		return
	}

	items := append(s.liveMessages[message.RoomID], message)
	if len(items) > 100 {
		items = items[len(items)-100:]
	}
	s.liveMessages[message.RoomID] = items
}

func (s *MemoryStore) ListLiveMessages(roomID string, limit int) []domain.LiveMessage {
	s.mu.RLock()
	defer s.mu.RUnlock()

	items := s.liveMessages[roomID]
	if limit <= 0 || limit >= len(items) {
		result := make([]domain.LiveMessage, len(items))
		copy(result, items)
		return result
	}

	start := len(items) - limit
	result := make([]domain.LiveMessage, limit)
	copy(result, items[start:])
	return result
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
