export type CourseTier = "base" | "guided";
export type CourseFormat = "text" | "video";

export type CourseActivity =
  | {
      id: string;
      type: "mcq";
      title: string;
      question: string;
      options: string[];
      correctIndex: number;
      correctIndices?: number[];
      explanation: string;
    }
  | {
      id: string;
      type: "code";
      title: string;
      prompt: string;
      language: string;
      runtimeProfile?: "minimal" | "posix" | "libs" | "posix-libs";
      requiresPosix?: boolean;
      requiresLibraries?: boolean;
      starter: string;
      successHints: string[];
      contentId?: string;
    }
  | {
      id: string;
      type: "video";
      title: string;
      videoUrl: string;
      prompt: string;
      checkpoint: string;
    };

export type CoursePage = {
  id: string;
  title: string;
  theoryTitle: string;
  theory: string[];
  activities: CourseActivity[];
};

export type CourseClass = {
  id: string;
  title: string;
  pages: CoursePage[];
  finalExam: CourseActivity[];
};

export type CourseTutor = {
  name: string;
  handle: string;
  avatarPreset: number;
};

export type CourseProgram = {
  id: string;
  title: string;
  subtitle: string;
  tutors: CourseTutor[];
  estimatedHours: number;
  completionXP: number;
  tier: CourseTier;
  format: CourseFormat;
  domain: "compilers" | "operating-systems" | "ai";
  description: string;
  classes: CourseClass[];
};

export const courseCatalog: CourseProgram[] = [
  {
    id: "compilers-base-text",
    title: "Compiladores Base",
    subtitle: "Ruta textual con teoria + practica",
    tutors: [{ name: "Ing. Laura Vega", handle: "laura.vega", avatarPreset: 1 }],
    estimatedHours: 14,
    completionXP: 900,
    tier: "base",
    format: "text",
    domain: "compilers",
    description:
      "Curso base con teoria estructurada, ejercicios mixtos y examen final por clase.",
    classes: [
      {
        id: "class-1",
        title: "Clase 1: Analisis lexico",
        pages: [
          {
            id: "c1-p1",
            title: "Pagina 1: Tokens y patrones",
            theoryTitle: "Teoria: scanner y tokens",
            theory: [
              "El analisis lexico transforma una secuencia de caracteres en tokens.",
              "Cada token representa una unidad sintactica: identificadores, numeros, operadores.",
              "Un scanner robusto tambien detecta errores lexicos tempranos para mejorar el feedback.",
            ],
            activities: [
              {
                id: "c1-p1-mcq",
                type: "mcq",
                title: "Chequeo rapido",
                question: "Que salida produce un scanner?",
                options: [
                  "Arbol sintactico completo",
                  "Secuencia de tokens",
                  "Codigo maquina",
                  "Tabla de simbolos final",
                ],
                correctIndex: 1,
                explanation: "El scanner produce tokens; el parser construye la estructura sintactica.",
              },
            ],
          },
          {
            id: "c1-p2",
            title: "Pagina 2: Prioridades de reglas",
            theoryTitle: "Teoria: precedencia en reglas",
            theory: [
              "Cuando dos reglas pueden matchear la misma entrada, se aplica prioridad definida.",
              "La regla mas especifica debe evaluarse antes que reglas generales.",
            ],
            activities: [
              {
                id: "c1-p2-code",
                type: "code",
                title: "Mini laboratorio",
                prompt:
                  "Implementa una funcion tokenize(line) que devuelva al menos IDENT y NUMBER segun el texto.",
                language: "python",
                starter:
                  "def tokenize(line: str):\n    tokens = []\n    # TODO: agrega reglas IDENT y NUMBER\n    return tokens\n",
                successHints: ["tokenize", "IDENT", "NUMBER"],
                contentId: "content-ex-lexer",
              },
            ],
          },
        ],
        finalExam: [
          {
            id: "c1-exam-mcq",
            type: "mcq",
            title: "Examen final clase 1",
            question: "Cual es una responsabilidad primaria del lexer?",
            options: [
              "Optimizar codigo intermedio",
              "Convertir caracteres en tokens validos",
              "Ejecutar pruebas unitarias",
              "Resolver dependencias binarias",
            ],
            correctIndex: 1,
            explanation: "El lexer valida y segmenta entrada en tokens para el parser.",
          },
          {
            id: "c1-exam-video",
            type: "video",
            title: "Capsula de cierre",
            videoUrl: "https://www.youtube.com/embed/6avJHaC3C2U",
            prompt: "Observa la explicacion y valida el checkpoint.",
            checkpoint: "Puedo distinguir token, lexema y patron en un ejemplo real.",
          },
        ],
      },
      {
        id: "class-2",
        title: "Clase 2: Parsing LL(1)",
        pages: [
          {
            id: "c2-p1",
            title: "Pagina 1: FIRST y FOLLOW",
            theoryTitle: "Teoria: conjuntos de prediccion",
            theory: [
              "FIRST indica que terminales pueden iniciar una derivacion.",
              "FOLLOW indica que terminales pueden aparecer despues de un no terminal.",
            ],
            activities: [
              {
                id: "c2-p1-mcq",
                type: "mcq",
                title: "Validacion conceptual",
                question: "Para que sirve FOLLOW en LL(1)?",
                options: [
                  "Definir codigos de error del sistema",
                  "Decidir produccion cuando hay epsilon",
                  "Elegir algoritmo de ordenamiento",
                  "Crear tablas hash de simbolos",
                ],
                correctIndex: 1,
                explanation: "FOLLOW ayuda a seleccionar producciones cuando FIRST contiene epsilon.",
              },
            ],
          },
        ],
        finalExam: [
          {
            id: "c2-exam-code",
            type: "code",
            title: "Examen practico",
            prompt:
              "Implementa un programa que reciba una cadena de parentesis y devuelva BALANCED o ERROR.",
            language: "cpp",
            starter:
              "#include <iostream>\n#include <string>\nusing namespace std;\n\nint main() {\n  string s;\n  if (!(cin >> s)) return 0;\n  int balance = 0;\n  for (char ch : s) {\n    if (ch == '(') balance++;\n    else if (ch == ')') {\n      balance--;\n      if (balance < 0) {\n        cout << \"ERROR\";\n        return 0;\n      }\n    }\n  }\n  cout << (balance == 0 ? \"BALANCED\" : \"ERROR\");\n  return 0;\n}\n",
            successHints: ["BALANCED", "ERROR", "balance"],
            contentId: "content-exam-lr",
          },
        ],
      },
    ],
  },
  {
    id: "os-guided-video",
    title: "Sistemas Operativos Guiado",
    subtitle: "Ruta guiada aplicada a scheduler y concurrencia",
    tutors: [
      { name: "MSc. Daniel Rojas", handle: "daniel.rojas", avatarPreset: 2 },
      { name: "Ing. Sofia Pardo", handle: "sofia.pardo", avatarPreset: 3 },
    ],
    estimatedHours: 18,
    completionXP: 1400,
    tier: "guided",
    format: "video",
    domain: "operating-systems",
    description:
      "Curso premium estilo Coursera: videos magistrales, laboratorios codificados y evaluacion final.",
    classes: [
      {
        id: "class-1",
        title: "Clase 1: Procesos y scheduler",
        pages: [
          {
            id: "g1-p1",
            title: "Bloque video: arquitectura del scheduler",
            theoryTitle: "Video guiado",
            theory: [
              "Revisa el video y toma notas sobre fairness, throughput y starvation.",
              "Identifica las diferencias entre Round Robin y Priority Scheduling.",
            ],
            activities: [
              {
                id: "g1-p1-video",
                type: "video",
                title: "Leccion magistral",
                videoUrl: "https://www.youtube.com/embed/zJ2N2fA4v7Y",
                prompt: "Completa la observacion de la leccion antes del laboratorio.",
                checkpoint: "Puedo explicar fairness vs throughput con un ejemplo.",
              },
            ],
          },
          {
            id: "g1-p2",
            title: "Laboratorio: simulador RR",
            theoryTitle: "Laboratorio guiado",
            theory: [
              "Implementa un simulador basico de Round Robin para analizar tiempo de respuesta.",
              "Mide el efecto de quantum pequeno vs grande en latencia y contexto.",
            ],
            activities: [
              {
                id: "g1-p2-code",
                type: "code",
                title: "Lab de codigo",
                prompt:
                  "Implementa un programa que reciba p1 p2 y retorne HIGH si p1<p2 o LOW en caso contrario.",
                language: "c",
                starter:
                  "#include <stdio.h>\n\nint main(void) {\n  int p1 = 0, p2 = 0;\n  if (scanf(\"%d %d\", &p1, &p2) != 2) return 0;\n  if (p1 < p2) printf(\"HIGH\");\n  else printf(\"LOW\");\n  return 0;\n}\n",
                successHints: ["HIGH", "LOW", "p1"],
                contentId: "content-guided-lab-scheduler",
              },
            ],
          },
        ],
        finalExam: [
          {
            id: "g1-exam-mcq",
            type: "mcq",
            title: "Quiz final",
            question: "Que suele aumentar cuando el quantum es demasiado pequeno?",
            options: [
              "Context switching overhead",
              "Capacidad de disco",
              "Tamanio de pagina",
              "Ancho de banda de red",
            ],
            correctIndex: 0,
            explanation: "Quantum pequeno incrementa cambios de contexto y overhead.",
          },
        ],
      },
    ],
  },
  {
    id: "ai-base-deep-learning",
    title: "IA Base: Deep Learning",
    subtitle: "Ruta modular de fundamentos y laboratorio",
    tutors: [{ name: "Dr. Camilo Restrepo", handle: "camilo.restrepo", avatarPreset: 4 }],
    estimatedHours: 12,
    completionXP: 850,
    tier: "base",
    format: "text",
    domain: "ai",
    description:
      "Curso base dividido por bloques cortos: redes neuronales, entrenamiento y evaluacion.",
    classes: [
      {
        id: "class-1",
        title: "Clase 1: Perceptron y capa densa",
        pages: [
          {
            id: "ai-c1-p1",
            title: "Pagina 1: Intuicion de una neurona",
            theoryTitle: "Teoria: perceptron",
            theory: [
              "Una neurona combina entradas con pesos y un sesgo para producir una salida.",
              "El entrenamiento ajusta pesos para minimizar una funcion de perdida.",
            ],
            activities: [
              {
                id: "ai-c1-p1-mcq",
                type: "mcq",
                title: "Chequeo conceptual",
                question: "Que ajusta el algoritmo durante entrenamiento?",
                options: [
                  "Solo el dataset",
                  "Los pesos y el sesgo",
                  "El lenguaje de programacion",
                  "El compilador del sistema",
                ],
                correctIndex: 1,
                explanation: "Entrenar un modelo implica ajustar parametros como pesos y sesgo.",
              },
            ],
          },
          {
            id: "ai-c1-p2",
            title: "Pagina 2: Forward pass basico",
            theoryTitle: "Laboratorio corto",
            theory: [
              "El forward pass calcula salida a partir de entradas y parametros actuales.",
            ],
            activities: [
              {
                id: "ai-c1-p2-code",
                type: "code",
                title: "Lab: neurona lineal",
                prompt: "Lee w x b y devuelve y = w*x + b.",
                language: "python",
                starter:
                  "def main():\n    import sys\n    data = sys.stdin.read().strip().split()\n    if len(data) != 3:\n        return\n    w, x, b = map(float, data)\n    y = w * x + b\n    print(f\"{y:.2f}\")\n\nif __name__ == '__main__':\n    main()\n",
                successHints: ["w", "x", "b", "y"],
              },
            ],
          },
        ],
        finalExam: [
          {
            id: "ai-c1-exam",
            type: "mcq",
            title: "Examen final clase 1",
            question: "En deep learning, una capa densa transforma entradas mediante:",
            options: [
              "Suma y multiplicacion de matrices",
              "Compresion zip",
              "Paralelismo por hilos del kernel",
              "Compilacion just-in-time obligatoria",
            ],
            correctIndex: 0,
            explanation: "Una capa densa aplica transformacion lineal y activacion.",
          },
        ],
      },
    ],
  },
];

export const getCourseByID = (courseID: string) =>
  courseCatalog.find((course) => course.id === courseID);

export const countCourseSteps = (course: CourseProgram) =>
  course.classes.reduce((acc, item) => acc + item.pages.length + 1, 0);
