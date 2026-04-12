package repository

import (
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"

	"bajonivel/api/internal/domain"
)

type MemoryStore struct {
	mu            sync.RWMutex
	users         map[string]domain.User
	usersByEmail  map[string]string
	learningPaths map[string]domain.LearningPath
	guidedCourses map[string]domain.GuidedCourse
	modules       map[string]domain.Module
	lessons       map[string]domain.Lesson
	contents      map[string]domain.ContentItem
	progress      map[string]domain.Progress
	posts         map[string]domain.CommunityPost
	auditLogs     []domain.AuditLog
	payments      []domain.PaymentEvent
	xpConfig      domain.XPConfig
}

func NewMemoryStore() *MemoryStore {
	s := &MemoryStore{
		users:         make(map[string]domain.User),
		usersByEmail:  make(map[string]string),
		learningPaths: make(map[string]domain.LearningPath),
		guidedCourses: make(map[string]domain.GuidedCourse),
		modules:       make(map[string]domain.Module),
		lessons:       make(map[string]domain.Lesson),
		contents:      make(map[string]domain.ContentItem),
		progress:      make(map[string]domain.Progress),
		posts:         make(map[string]domain.CommunityPost),
		auditLogs:     []domain.AuditLog{},
		payments:      []domain.PaymentEvent{},
	}
	s.seed()
	return s
}

func (s *MemoryStore) seed() {
	s.xpConfig = domain.XPConfig{
		Exercise: 70,
		Exam:     120,
		Project:  200,
		Lab:      90,
		DomainMultiplier: map[string]float64{
			"compilers":         1.2,
			"operating-systems": 1.15,
			"ai":                1.1,
		},
	}

	seedUsers := []domain.User{
		{ID: "u-admin", Name: "Admin BAJONIVEL", Email: "admin@bajonivel.dev", Password: "admin123", Role: domain.RoleAdmin, Plan: domain.PlanGuided, GlobalXP: 1200, DomainXP: map[string]int{"compilers": 500, "operating-systems": 400, "ai": 300}, Level: 5, Streak: 21, Achievements: []string{"Arquitecto de Rutas", "Control del Kernel"}},
		{ID: "u-instructor", Name: "Instructora Sistemas", Email: "instructor@bajonivel.dev", Password: "instructor123", Role: domain.RoleInstructor, Plan: domain.PlanGuided, GlobalXP: 980, DomainXP: map[string]int{"compilers": 320, "operating-systems": 430, "ai": 230}, Level: 4, Streak: 17, Achievements: []string{"Mentoria Activa"}},
		{ID: "u-base", Name: "Estudiante Base", Email: "user@bajonivel.dev", Password: "user123", Role: domain.RoleUser, Plan: domain.PlanBase, GlobalXP: 210, DomainXP: map[string]int{"compilers": 120, "operating-systems": 60, "ai": 30}, Level: 1, Streak: 4, Achievements: []string{"Primer Commit Mental"}},
		{ID: "u-guided", Name: "Estudiante Guided", Email: "guided@bajonivel.dev", Password: "guided123", Role: domain.RoleUser, Plan: domain.PlanGuided, GlobalXP: 460, DomainXP: map[string]int{"compilers": 200, "operating-systems": 150, "ai": 110}, Level: 2, Streak: 9, Achievements: []string{"Ciclo de Estudio 7d"}},
	}

	for _, user := range seedUsers {
		s.users[user.ID] = user
		s.usersByEmail[strings.ToLower(user.Email)] = user.ID
		s.progress[user.ID] = domain.Progress{
			UserID:             user.ID,
			CompletedLessons:   map[string]bool{},
			CompletedContent:   map[string]int{},
			LastCompletionDate: "",
		}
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
			ID:       "lesson-comp-lex-1",
			ModuleID: "mod-comp-lex",
			Title:    "Tokenizacion y expresiones regulares",
			Summary:  "Construye el scanner y valida tokens validos vs errores lexico.",
			Theory:   "Un analizador lexico convierte una secuencia de caracteres en tokens. Define reglas regulares, prioridades y manejo de errores para entradas invalidas.",
			ContentIDs: []string{"content-ex-lexer", "content-lab-lexer-rust"},
		},
		{
			ID:       "lesson-comp-parse-1",
			ModuleID: "mod-comp-parse",
			Title:    "LL(1), LR(0) y decisiones de parsing",
			Summary:  "Construye tablas y valida derivaciones con conflictos shift/reduce.",
			Theory:   "El parsing sintactico decide si una cadena pertenece al lenguaje. LL usa derivacion izquierda predictiva; LR usa automatas de items para derivacion derecha en reversa.",
			ContentIDs: []string{"content-exam-lr", "content-project-parser"},
		},
		{
			ID:       "lesson-os-proc-1",
			ModuleID: "mod-os-proc",
			Title:    "fork/exec, señales e IPC",
			Summary:  "Modela procesos reales y sincroniza comunicacion con pipes y memoria compartida.",
			Theory:   "fork duplica el proceso actual, exec reemplaza la imagen de proceso. Las señales coordinan eventos asincronos y los pipes conectan flujos entre procesos.",
			ContentIDs: []string{"content-lab-fork-c", "content-project-ipc"},
		},
		{
			ID:       "lesson-os-conc-1",
			ModuleID: "mod-os-conc",
			Title:    "Threads POSIX y secciones criticas",
			Summary:  "Diseña proteccion de recursos compartidos con mutex y semaforos.",
			Theory:   "Las condiciones de carrera se eliminan con exclusiones mutuas y orden estricto de adquisicion. El objetivo es seguridad y liveness.",
			ContentIDs: []string{"content-ex-threads"},
		},
		{
			ID:       "lesson-ai-math-1",
			ModuleID: "mod-ai-math",
			Title:    "Gradiente, perdida y convergencia",
			Summary:  "Aplica derivadas para optimizar funciones de costo.",
			Theory:   "La derivada indica la direccion de mayor crecimiento. Gradient descent avanza en direccion opuesta para minimizar la funcion objetivo.",
			ContentIDs: []string{"content-exam-gradient"},
		},
		{
			ID:       "lesson-ai-models-1",
			ModuleID: "mod-ai-models",
			Title:    "Perceptron y frontera lineal",
			Summary:  "Implementa clasificacion binaria con producto punto.",
			Theory:   "Un perceptron separa clases linealmente con pesos y sesgo. Si z = w.x + b es positivo, se clasifica como clase 1.",
			ContentIDs: []string{"content-project-perceptron", "content-lab-metrics-cpp"},
		},
		{
			ID:       "lesson-gc-comp-1",
			ModuleID: "mod-gc-comp-video",
			Title:    "Video guiado: construccion de automata LR",
			Summary:  "Sesion con instructor sobre conflicto shift/reduce y diseno de gramatica.",
			Theory:   "Esta leccion guiada se apoya en video y laboratorio para resolver conflictos con precedencia y asociatividad.",
			VideoURL: "https://videos.bajonivel.dev/compilers/lr-lab-01",
			ContentIDs: []string{"content-guided-lab-lr"},
		},
		{
			ID:       "lesson-gc-os-1",
			ModuleID: "mod-gc-os-video",
			Title:    "Video guiado: scheduler y latencia",
			Summary:  "Analisis de latencia bajo carga y tuning de prioridades.",
			Theory:   "El scheduler balancea fairness y throughput. Se observan metricas reales de latencia y starvation.",
			VideoURL: "https://videos.bajonivel.dev/os/scheduler-lab-01",
			ContentIDs: []string{"content-guided-lab-scheduler"},
		},
	}

	for _, l := range lessons {
		s.lessons[l.ID] = l
	}

	content := []domain.ContentItem{
		{
			ID:        "content-ex-lexer",
			LessonID:  "lesson-comp-lex-1",
			Type:      domain.ContentExercise,
			Title:     "Ejercicio: contador de tokens",
			Statement: "Lee una linea y devuelve la cantidad de tokens separados por espacios (ignora espacios repetidos).",
			Language:  "python",
			TestCases: []domain.TestCase{{Input: "int x = 10;\n", ExpectedOutput: "4"}, {Input: "while (x < y)\n", ExpectedOutput: "4"}},
			XPReward:  70,
		},
		{
			ID:        "content-lab-lexer-rust",
			LessonID:  "lesson-comp-lex-1",
			Type:      domain.ContentLab,
			Title:     "Lab: normalizacion de entrada",
			Statement: "Lee una linea y devuelve la misma linea sin espacios al inicio/final en mayusculas.",
			Language:  "rust",
			TestCases: []domain.TestCase{{Input: "  token  \n", ExpectedOutput: "TOKEN"}, {Input: " parser\n", ExpectedOutput: "PARSER"}},
			XPReward:  90,
		},
		{
			ID:        "content-exam-lr",
			LessonID:  "lesson-comp-parse-1",
			Type:      domain.ContentExam,
			Title:     "Examen: balance de parentesis",
			Statement: "Recibe una cadena con parentesis y devuelve BALANCED o ERROR segun corresponda.",
			Language:  "cpp",
			TestCases: []domain.TestCase{{Input: "(()())\n", ExpectedOutput: "BALANCED"}, {Input: "(()\n", ExpectedOutput: "ERROR"}},
			XPReward:  120,
		},
		{
			ID:        "content-project-parser",
			LessonID:  "lesson-comp-parse-1",
			Type:      domain.ContentProject,
			Title:     "Proyecto: evaluador de suma",
			Statement: "Lee dos enteros y devuelve su suma. Este microproyecto evalua integracion scanner-parser-semantica.",
			Language:  "c",
			TestCases: []domain.TestCase{{Input: "4 9\n", ExpectedOutput: "13"}, {Input: "-3 1\n", ExpectedOutput: "-2"}},
			XPReward:  200,
		},
		{
			ID:        "content-lab-fork-c",
			LessonID:  "lesson-os-proc-1",
			Type:      domain.ContentLab,
			Title:     "Lab: eco de procesos",
			Statement: "Lee una palabra y devuelvela invertida.",
			Language:  "c",
			TestCases: []domain.TestCase{{Input: "kernel\n", ExpectedOutput: "lenrek"}, {Input: "pipe\n", ExpectedOutput: "epip"}},
			XPReward:  90,
		},
		{
			ID:        "content-project-ipc",
			LessonID:  "lesson-os-proc-1",
			Type:      domain.ContentProject,
			Title:     "Proyecto: checksum IPC",
			Statement: "Lee una linea y devuelve la suma ASCII de todos sus caracteres.",
			Language:  "python",
			TestCases: []domain.TestCase{{Input: "abc\n", ExpectedOutput: "294"}, {Input: "A\n", ExpectedOutput: "65"}},
			XPReward:  200,
		},
		{
			ID:        "content-ex-threads",
			LessonID:  "lesson-os-conc-1",
			Type:      domain.ContentExercise,
			Title:     "Ejercicio: suma concurrente validada",
			Statement: "Lee N y luego N enteros. Devuelve la suma total.",
			Language:  "cpp",
			TestCases: []domain.TestCase{{Input: "5\n1 2 3 4 5\n", ExpectedOutput: "15"}, {Input: "3\n10 -2 7\n", ExpectedOutput: "15"}},
			XPReward:  70,
		},
		{
			ID:        "content-exam-gradient",
			LessonID:  "lesson-ai-math-1",
			Type:      domain.ContentExam,
			Title:     "Examen: derivada de f(x)=x^2",
			Statement: "Lee un entero x y devuelve la derivada 2*x.",
			Language:  "python",
			TestCases: []domain.TestCase{{Input: "7\n", ExpectedOutput: "14"}, {Input: "-4\n", ExpectedOutput: "-8"}},
			XPReward:  120,
		},
		{
			ID:        "content-project-perceptron",
			LessonID:  "lesson-ai-models-1",
			Type:      domain.ContentProject,
			Title:     "Proyecto: clasificador lineal",
			Statement: "Lee w1 w2 b x1 x2 y devuelve 1 si w1*x1 + w2*x2 + b >= 0, de lo contrario 0.",
			Language:  "rust",
			TestCases: []domain.TestCase{{Input: "1 1 -1 1 1\n", ExpectedOutput: "1"}, {Input: "1 -1 0 2 5\n", ExpectedOutput: "0"}},
			XPReward:  200,
		},
		{
			ID:        "content-lab-metrics-cpp",
			LessonID:  "lesson-ai-models-1",
			Type:      domain.ContentLab,
			Title:     "Lab: precision basica",
			Statement: "Lee TP FP y devuelve precision = TP/(TP+FP) con dos decimales.",
			Language:  "cpp",
			TestCases: []domain.TestCase{{Input: "8 2\n", ExpectedOutput: "0.80"}, {Input: "3 1\n", ExpectedOutput: "0.75"}},
			XPReward:  90,
		},
		{
			ID:        "content-guided-lab-lr",
			LessonID:  "lesson-gc-comp-1",
			Type:      domain.ContentLab,
			Title:     "Lab guiado: conflicto shift/reduce",
			Statement: "Lee una cadena de parentesis y devuelve SHIFT si inicia con '(' y REDUCE si inicia con ')'.",
			Language:  "python",
			TestCases: []domain.TestCase{{Input: "(()\n", ExpectedOutput: "SHIFT"}, {Input: ")()\n", ExpectedOutput: "REDUCE"}},
			XPReward:  90,
		},
		{
			ID:        "content-guided-lab-scheduler",
			LessonID:  "lesson-gc-os-1",
			Type:      domain.ContentLab,
			Title:     "Lab guiado: prioridad de tareas",
			Statement: "Lee p1 p2 y devuelve HIGH si p1<p2, LOW en caso contrario.",
			Language:  "c",
			TestCases: []domain.TestCase{{Input: "1 5\n", ExpectedOutput: "HIGH"}, {Input: "8 2\n", ExpectedOutput: "LOW"}},
			XPReward:  90,
		},
	}

	for _, c := range content {
		s.contents[c.ID] = c
	}

	posts := []domain.CommunityPost{
		{ID: "post-1", AuthorID: "u-instructor", Author: "Instructora Sistemas", Title: "Sesion abierta de dudas de LR", Body: "Hoy 7PM revisamos conflictos shift/reduce y preguntas de parcial.", CreatedAt: time.Now().Add(-6 * time.Hour)},
		{ID: "post-2", AuthorID: "u-guided", Author: "Estudiante Guided", Title: "Fork/Exec: resumen de estudio", Body: "Comparto mapa mental de fork-exec-senales para preparacion del examen.", CreatedAt: time.Now().Add(-2 * time.Hour)},
	}

	for _, p := range posts {
		s.posts[p.ID] = p
	}

	s.payments = []domain.PaymentEvent{
		{ID: "pay-1", UserID: "u-guided", Plan: domain.PlanGuided, AmountCOP: 89000, Status: "paid", CreatedAt: time.Now().Add(-24 * time.Hour)},
		{ID: "pay-2", UserID: "u-base", Plan: domain.PlanBase, AmountCOP: 40000, Status: "paid", CreatedAt: time.Now().Add(-48 * time.Hour)},
		{ID: "pay-3", UserID: "u-guided", Plan: domain.PlanGuided, AmountCOP: 89000, Status: "pending", CreatedAt: time.Now().Add(-1 * time.Hour)},
	}
}

func (s *MemoryStore) Authenticate(email, password string) (domain.User, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	userID, ok := s.usersByEmail[strings.ToLower(email)]
	if !ok {
		return domain.User{}, false
	}
	user := s.users[userID]
	if user.Password != password {
		return domain.User{}, false
	}
	return user, true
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
	s.users[user.ID] = user
	s.usersByEmail[strings.ToLower(user.Email)] = user.ID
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

func (s *MemoryStore) AddPost(post domain.CommunityPost) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if post.ID == "" {
		post.ID = "post-" + uuid.NewString()[:8]
	}
	s.posts[post.ID] = post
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
		"users":         len(s.users),
		"learningPaths": len(s.learningPaths),
		"guidedCourses": len(s.guidedCourses),
		"modules":       len(s.modules),
		"lessons":       len(s.lessons),
		"contentItems":  len(s.contents),
		"communityPosts": activePosts,
	}
}
