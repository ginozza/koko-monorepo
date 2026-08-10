# Contexto para Creación de Cursos — Koko

Este documento es el estándar oficial para crear y mejorar cursos en Koko. Debe compartirse como contexto con cualquier LLM (ChatGPT, Claude, etc.) para que genere cursos consistentes, académicamente rigurosos y listos para importar.

El formato de importación es JSON. La guía completa de campos está en [`guia_formato_json_koko.md`](./guia_formato_json_koko.md). Este documento se enfoca en el **diseño instruccional**: cómo estructurar, nombrar y dosificar el contenido.

---

## Principios de calidad — ¡BUSCAR INFORMACIÓN, NO USAR SOLO ENTRENAMIENTO!

**Regla #1: No te quedes con lo que sabes de tu entrenamiento.** El contenido debe ser preciso, actualizado y profundo. Para cada tema del curso:

1. **Busca información actualizada en la web** antes de redactar. Usa fuentes académicas, documentación oficial, libros de referencia, papers.
2. **Verifica datos técnicos**: versiones de lenguajes, cambios en APIs, mejores prácticas actuales. Lo que era cierto en 2023 puede no serlo hoy.
3. **Cita referencias** cuando sea relevante (en el `readingContent` puedes incluir enlaces y citas).
4. **Profundiza**: no hagas resúmenes superficiales. Si el tema es álgebra lineal, explicá eigenvalues con ejemplos numéricos. Si es compiladores, mostrá el pipeline completo con fragmentos de código real.
5. **No inventes**: si no estás seguro de un dato técnico, búscalo. Es mejor una lectura más corta pero precisa que una larga con errores.

### Variedad de tono y estilo

No todas las clases deben ser iguales. Varía el estilo según el tema y el propósito pedagógico:

- **Estilo académico puro**: para fundamentos teóricos (matemáticas, algoritmos, arquitectura). Texto denso, definiciones formales, demostraciones, referencias a papers. Usar tablas markdown para comparativas, listas para taxonomías.
- **Estilo ilustrativo**: para temas aplicados (frameworks, herramientas, patrones de diseño). Diagramas, ejemplos de código comentados línea por línea, analogías visuales, casos de estudio reales.
- **Estilo conversacional guiado**: para introducciones y conclusiones de clase. Preguntas retóricas, escenarios hipotéticos ("¿qué pasaría si...?"), conexiones con temas anteriores.

Una misma clase puede combinar estilos: empezar con una pregunta disparadora, desarrollar la teoría formal, y cerrar con un ejemplo aplicado.

### Diagramas, gráficos e imágenes

Koko soporta imágenes en el contenido mediante **hotlinking de URLs externas** usando sintaxis markdown estándar:

```markdown
![Descripción de la imagen](https://ejemplo.com/imagen.png)
```

**IMPORTANTE**: No hay sistema de upload de imágenes. Las URLs deben ser accesibles públicamente (HTTPS). El LLM debe:

1. **Buscar diagramas existentes** en Wikimedia Commons, documentación oficial, papers con licencias abiertas (CC BY, MIT, dominio público)
2. **Generar diagramas como código** cuando sea posible y convertirlos a referencias (Mermaid via servicios externos, ASCII art inline)
3. **Para gráficos y visualizaciones**: describirlos con texto estructurado (tablas, listas, fragmentos de código comentado) cuando no se encuentre una imagen adecuada
4. **Usar ASCII art** para diagramas simples directamente en el `readingContent` (árboles, pilas, flujos, arquitecturas simples)

#### Dónde SÍ funcionan las imágenes

| Actividad | Campo | Soporte |
|---|---|---|
| `reading` | `readingContent` | `![alt](url)` en markdown |
| `code` / `lab` | `prompt` (statement) | `![alt](url)` en markdown |
| `forum` | `prompt` (statement) | `![alt](url)` en markdown |

**Ejemplo en reading:**
```markdown
## Arquitectura de un compilador

El proceso de compilación se divide en fases bien definidas:

![Fases de compilación](https://upload.wikimedia.org/wikipedia/commons/compiler-phases.png)

### 1. Análisis léxico

El analizador léxico (lexer) convierte una secuencia de caracteres...
```

#### Dónde NO funcionan las imágenes

| Actividad | Qué se muestra | Alternativa |
|---|---|---|
| `mcq` | Enunciado, opciones, explicaciones | Usar descripciones verbales precisas. Si la pregunta depende de una imagen, moverla a un `reading` previo y referenciarla: "Según el diagrama de la lectura anterior..." |
| `true_false` | Enunciado y explicación | Misma estrategia: lectura previa con la imagen, pregunta que referencia el concepto |
| `fill_blank` | Enunciado | Texto plano con `___` |
| `short_answer` | Enunciado | Texto plano |
| `output_prediction` | Enunciado + código | El código se renderiza con highlight.js |
| `matching` | Pares izquierda/derecha | Usar terminología precisa y unívoca |
| `exam` (mcq) | Preguntas y opciones | Igual que MCQ — lectura previa con imágenes |
| `project` | Enunciado | Texto plano |

**Regla práctica**: si una pregunta necesita una imagen para entenderse, poné la imagen en un `reading` justo antes de la pregunta, y en el enunciado de la pregunta referenciá el concepto de la lectura. Esto mantiene el contenido accesible y no rompe el flujo.

---

## Flujo para mejorar un curso existente con ChatGPT

Este es el flujo más común. Permite tomar un curso ya creado en Koko, mejorarlo con IA, y re-importarlo:

1. **Descargar el curso**: En Administración de Contenido, botón **Descargar** en la tarjeta del curso. Se descarga un `.json`.

2. **Compartir con ChatGPT/Claude**: Subí el JSON junto con este documento (`CONTEXTO_CREACION_CURSOS.md`). Decile algo como:
   > "Mejora este curso de Koko siguiendo el estándar del documento. Agregá más ejercicios de código, mejorá las explicaciones de los MCQ, revisá que los short_answer no sean de justificación, y asegurate de que cada clase termine con un code. Devolveme solo el JSON mejorado."

3. **Recibir el JSON mejorado**: El LLM te devuelve un JSON con la misma estructura pero mejorado. Verificá que mantenga el mismo `id` de curso.

4. **Re-importar**: Hay dos formas:
   - **Reemplazar** (recomendado): Abrí el curso en el editor (botón **Editar**), y usá el botón **Reemplazar** en la barra superior. Seleccioná el JSON mejorado. Esto actualiza el curso manteniendo su ID, status, y autoría.
   - **Importar como actualización**: Usá el botón **Importar** en la pestaña principal. Si el JSON tiene el mismo `id` que un curso existente, lo **reemplaza** automáticamente. Si tiene un `id` nuevo, lo agrega como curso nuevo.

5. **Revisar**: Abrí el curso en el editor y revisá los cambios antes de publicar.

### Tres modos de uso

**Modo A — Desde cero (sin material fuente):** Solo se comparte este documento. El LLM debe generar el curso basándose en su conocimiento del tema, siguiendo las reglas de estructura, tipos de actividad y convenciones aquí definidas. Ideal para cursos sobre temas bien establecidos donde no hay una cátedra específica que replicar.

**Modo B — Desde material fuente:** Se comparte este documento junto con PDFs, parciales, apuntes o guías de cátedra de una clase universitaria real. El LLM debe adaptar ese material al formato Koko, siguiendo las reglas de la sección 6 (Adaptación desde material fuente).

En ambos modos, el resultado debe ser un JSON válido según [`guia_formato_json_koko.md`](./guia_formato_json_koko.md) y pasar la checklist de la sección 7.

---

## 0. Modo de uso — Compartir con material fuente

Este archivo se entrega al LLM **junto con** el material de la clase real (PDF del programa de la materia, apuntes, parciales, guías de cátedra). El LLM debe:

1. **Seguir el orden natural de los temas** del material fuente — no imponer un orden artificial
2. **Extraer ejercicios de parciales reales** y adaptarlos al formato Koko
3. **Modificar ligeramente** los ejercicios de parcial para evitar problemas legales:
   - Cambiar valores numéricos, nombres de variables, datos de entrada
   - Reformular preguntas manteniendo el concepto evaluado
   - Invertir la lógica (ej. "¿cuál es correcto?" → "¿cuál es incorrecto?")
   - Combinar ejercicios similares en uno nuevo equivalente
4. **Mantener la densidad y profundidad académica** del material fuente — esto es universitario, no un tutorial básico
5. **Complementar vacíos**: si el material fuente no cubre algún tema importante del curso, agregarlo con el mismo nivel de rigor
6. **No diluir**: un parcial universitario tiene cierta dificultad — los ejercicios de Koko deben reflejar ese nivel

---

## 1. Reglas de estructura

### Por curso
- **4 a 8 clases** por curso
- Cada clase cubre **un tema o unidad temática** del material fuente
- La **última clase es SIEMPRE un examen** (`type: "exam"`) que cubre todo el curso
- El examen debe incluir preguntas de todos los tipos vistos en el curso

### Por clase
- **3 lecturas** en promedio, intercaladas con ejercicios
- Cada lectura introduce un concepto nuevo
- Después de cada lectura, al menos un ejercicio de verificación (mcq, true_false, fill_blank)
- **Cada clase termina con un ejercicio de código** (type: `code`) que integra lo aprendido
- Estructura típica de una clase:
  ```
  Lectura 1 (teoría)
  → MCQ o true_false (verificación rápida)
  → Lectura 2 (profundización)
  → Fill blank o short_answer (precisión técnica)
  → Lectura 3 (aplicación)
  → Output prediction (razonamiento)
  → Código (ejercicio integrador final)
  ```
- **Labs solo para Python** (`language: "python"`, `type: "lab"`). Si el curso es de C, usa `type: "code"` en su lugar

---

## 2. Tipos de actividad y cuándo usarlos

### `reading` — Lectura teórica
**Cuándo**: introducir un concepto nuevo, explicar teoría, mostrar ejemplos.
**Contenido**: `readingContent` en markdown. Usa ejemplos de código con sintaxis resaltada, diagramas en texto, listas, referencias.
**Extensión**: 3-6 párrafos sustanciales. No menos de 2 párrafos.

### `mcq` — Opción múltiple
**Cuándo**: verificar comprensión puntual de un concepto. Puede tener una o varias respuestas correctas.
**Buenas prácticas**:
- 4 opciones, ninguna obvia por descarte
- Los distractores deben ser verosímiles (errores comunes, conceptos relacionados pero incorrectos)
- Incluir `optionExplanations` para cada opción (explica por qué es correcta o incorrecta)
- Usar `correctIndexes` (plural) incluso si solo hay una correcta: `[0]`

### `true_false` — Verdadero/Falso
**Cuándo**: afirmaciones concretas y verificables objetivamente.
**Buenas prácticas**:
- La afirmación debe ser inequívocamente verdadera o falsa
- Incluir `explicitExplanation` que explique la respuesta correcta
- No usar para opiniones o matices

### `fill_blank` — Completar espacio en blanco
**Cuándo**: vocabulario técnico, sintaxis exacta, nombres de funciones o comandos.
**Buenas prácticas**:
- Una o pocas palabras por espacio
- La respuesta debe ser determinística (no sinónimos)
- Usar `___` en el enunciado `prompt` para marcar los espacios
- Incluir `explicitExplanation`

### `short_answer` — Respuesta corta
**Cuándo**: SOLO para respuestas concretas de 1-2 palabras.
**Ejemplos válidos**:
- "¿Qué comando de Git crea una nueva rama?" → `git branch`
- "¿Qué keyword de C asigna memoria dinámica?" → `malloc`
- "¿Cuál es el valor de retorno de main() si el programa termina exitosamente?" → `0`
**NUNCA usar para**:
- Preguntas de justificación ("¿Por qué...?")
- Identificación de conceptos abstractos ("¿Qué tipo de sistema operativo es Linux?")
- Explicaciones abiertas ("Describe cómo funciona...")
- Preguntas donde existan múltiples respuestas correctas o sinónimos válidos

### `output_prediction` — Predecir salida
**Cuándo**: fragmento de código con salida determinística y no ambigua.
**Buenas prácticas**:
- El código debe ser autocontenido (no depender de estado externo)
- La salida debe ser exacta (espacios, saltos de línea, puntuación)
- Incluir `explicitExplanation` que explique paso a paso la ejecución

### `matching` — Emparejar columnas
**Cuándo**: relacionar conceptos con definiciones, comandos con su función, estructuras con su propósito.
**Buenas prácticas**:
- Mínimo 3 pares, máximo 6
- Cada par debe tener una relación unívoca (sin ambigüedad)
- Los elementos de la derecha deben ser todos del mismo tipo (todas definiciones, todas funciones, etc.)

### `code` — Ejercicio de código
**Cuándo**: implementar una solución con test cases verificables.
**Buenas prácticas**:
- Proporcionar `starterCode` con la estructura base
- 2-4 `testCases` que cubran: caso normal, caso borde, caso de error
- Al menos un test case debe ser `"hidden": true`
- Incluir `expectedOutput` para feedback inmediato

### `lab` — Laboratorio
**Cuándo**: SOLO para Python. Ejercicios más extensos con librerías.
**Buenas prácticas**:
- Usar `requiresLibraries: true` y listar las librerías en `libraries`
- Test cases más complejos que un code normal
- Adecuado para: pandas, numpy, matplotlib, flask, etc.

### `exam` — Examen
**Cuándo**: ÚNICAMENTE como última clase del curso.
**Buenas prácticas**:
- `examMode: "mcq"` para preguntas teóricas (usa `examQuestions`)
- `examMode: "code"` para ejercicios prácticos (usa `testCases`)
- Cubrir todos los temas del curso
- 5-15 preguntas en modo mcq
- Incluir al menos un ejercicio de código en el examen

---

## 3. Convenciones de nombres

### Clases
- Formato: `"Clase N: Título Descriptivo"`
- Ejemplos: `"Clase 1: Introducción a los Sistemas Operativos"`, `"Clase 3: Algoritmos de Planificación"`
- La numeración es secuencial (1, 2, 3...)
- La última clase siempre: `"Clase N: Examen: Título del Curso"`

### Actividades
- **Lecturas**: `"Tema: Subtítulo"` — ej. `"Procesos: estados y transiciones"`, `"Memoria virtual: paginación por demanda"`
- **Ejercicios**: `"Ejercicio N"` — numeración secuencial dentro de la clase (1, 2, 3...)
- **Código final de clase**: `"Ejercicio N: Título descriptivo"` — ej. `"Ejercicio 4: Implementar round-robin scheduler"`
- **Examen**: preguntas del examen = `"Pregunta 1"`, `"Pregunta 2"`, etc.

### IDs
- Cursos: `{dominio}-{slug}-{random}` — ej. `so-planificacion-cpu-a1b2c3`
- Clases: `class-{N}` — ej. `class-1`, `class-2`
- Actividades: `act-{clase}-{tipo}-{N}` — ej. `act-c1-reading-1`, `act-c3-code-4`

---

## 4. Ejemplo completo

Curso de 3 clases (2 temáticas + 1 examen) sobre un tema de Sistemas Operativos:

```json
{
  "id": "so-planificacion-ab123",
  "title": "Planificación de Procesos en Sistemas Operativos",
  "subtitle": "Algoritmos de planificación, evaluación y casos de estudio",
  "domain": "so",
  "tier": "pro",
  "status": "draft",
  "level": "intermediate",
  "whatYouWillLearn": [
    "Identificar los criterios de evaluación de planificadores",
    "Comparar algoritmos FCFS, SJF, Round-Robin y prioridades",
    "Calcular tiempos de espera, retorno y respuesta",
    "Implementar un simulador de planificación en C"
  ],
  "skills": ["sistemas-operativos", "planificacion", "algoritmos", "c"],
  "classes": [
    {
      "id": "class-1",
      "title": "Clase 1: Fundamentos de Planificación",
      "summary": "Conceptos básicos de planificación de CPU, métricas y algoritmo FCFS.",
      "activities": [
        {
          "id": "act-c1-reading-1",
          "title": "Conceptos: CPU burst, dispatcher y colas",
          "type": "reading",
          "readingContent": "## Planificación de CPU\n\nLa planificación de CPU es la base de los sistemas operativos multiprogramados...\n\n### Ráfagas de CPU\n\nUn proceso alterna entre ráfagas de CPU (cálculo)...\n\n### El dispatcher\n\nEl dispatcher entrega el control de la CPU al proceso seleccionado..."
        },
        {
          "id": "act-c1-mcq-1",
          "title": "Ejercicio 1",
          "type": "mcq",
          "prompt": "¿Cuál de las siguientes NO es una métrica de evaluación de planificadores?",
          "options": [
            "Tiempo de retorno (turnaround)",
            "Throughput",
            "Fragmentación interna",
            "Tiempo de espera"
          ],
          "correctIndexes": [2],
          "optionExplanations": [
            "El tiempo de retorno SÍ es una métrica de planificación.",
            "El throughput SÍ es una métrica de planificación.",
            "Correcto. La fragmentación interna es un problema de asignación de memoria, no de planificación de CPU.",
            "El tiempo de espera SÍ es una métrica de planificación."
          ]
        },
        {
          "id": "act-c1-reading-2",
          "title": "Algoritmos: FCFS y SJF",
          "type": "reading",
          "readingContent": "## First-Come, First-Served (FCFS)\n\nEs el algoritmo más simple. Los procesos se ejecutan en el orden en que llegan...\n\n### Ejemplo numérico\n\n| Proceso | Llegada | Ráfaga |\n|--------|---------|--------|\n| P1 | 0 | 12 |\n| P2 | 1 | 4 |\n| P3 | 2 | 6 |"
        },
        {
          "id": "act-c1-fill-1",
          "title": "Ejercicio 2",
          "type": "fill_blank",
          "prompt": "El algoritmo ___ ejecuta los procesos en el orden en que llegan a la cola de listos, sin considerar su duración.",
          "blankAnswer": "FCFS",
          "explicitExplanation": "FCFS (First-Come, First-Served) es el algoritmo más simple: primero en llegar, primero en servirse."
        },
        {
          "id": "act-c1-reading-3",
          "title": "Caso de estudio: efecto convoy en FCFS",
          "type": "reading",
          "readingContent": "## El problema del efecto convoy\n\nEn FCFS, un proceso largo que se ejecuta primero bloquea a todos los procesos cortos que llegan después..."
        },
        {
          "id": "act-c1-pred-1",
          "title": "Ejercicio 3",
          "type": "output_prediction",
          "prompt": "Dada la siguiente tabla de procesos con algoritmo FCFS, calcula el tiempo de espera promedio:",
          "predictionCode": "Procesos: P1(llegada=0, rafaga=8), P2(llegada=1, rafaga=4), P3(llegada=2, rafaga=2)\n\nOrden de ejecución: P1 → P2 → P3\n\nP1: espera 0\nP2: espera 8 - 1 = 7\nP3: espera 12 - 2 = 10\n\nPromedio = (0 + 7 + 10) / 3",
          "predictionOutput": "5.67",
          "explicitExplanation": "Con FCFS, P1 no espera. P2 espera a que P1 termine (8 unidades desde que P2 llegó en t=1 → espera 7). P3 espera a P1 y P2 (12 unidades desde que llegó en t=2 → espera 10). El promedio es (0+7+10)/3 ≈ 5.67."
        },
        {
          "id": "act-c1-code-1",
          "title": "Ejercicio 4: Simulador FCFS",
          "type": "code",
          "language": "c",
          "prompt": "Implementa un programa en C que reciba una lista de procesos (nombre, llegada, ráfaga) y calcule los tiempos de espera y retorno usando el algoritmo FCFS.",
          "starterCode": "#include <stdio.h>\n\ntypedef struct {\n  char name[20];\n  int arrival;\n  int burst;\n} Process;\n\n// Implementa fcfs_schedule aqui\n\nint main() {\n  // Leer entrada y calcular\n  return 0;\n}",
          "testCases": [
            { "id": "tc1", "input": "3\nP1 0 8\nP2 1 4\nP3 2 2", "expectedOutput": "P1: espera=0 retorno=8\nP2: espera=7 retorno=11\nP3: espera=10 retorno=12\nPromedio espera=5.67 retorno=10.33" },
            { "id": "tc2", "input": "2\nA 0 10\nB 3 5", "expectedOutput": "A: espera=0 retorno=10\nB: espera=7 retorno=12\nPromedio espera=3.50 retorno=11.00", "hidden": true }
          ]
        }
      ]
    },
    {
      "id": "class-2",
      "title": "Clase 2: Algoritmos Avanzados de Planificación",
      "summary": "Round-Robin, prioridades, colas multinivel y evaluación comparativa.",
      "activities": [
        {
          "id": "act-c2-reading-1",
          "title": "Round-Robin y quantum de tiempo",
          "type": "reading",
          "readingContent": "## Round-Robin (RR)\n\nRound-Robin resuelve el problema del efecto convoy usando un quantum de tiempo..."
        },
        {
          "id": "act-c2-tf-1",
          "title": "Ejercicio 1",
          "type": "true_false",
          "prompt": "Un quantum de tiempo muy pequeño en Round-Robin puede degradar el rendimiento porque aumenta la sobrecarga de cambios de contexto.",
          "trueFalseAnswer": true,
          "explicitExplanation": "Con quantum muy pequeño (ej. 1ms), el sistema pasa más tiempo cambiando de contexto que ejecutando procesos. Lo ideal es que el quantum sea mucho mayor que el tiempo de cambio de contexto (típicamente 10-100ms)."
        },
        {
          "id": "act-c2-reading-2",
          "title": "Planificación por prioridades y colas multinivel",
          "type": "reading",
          "readingContent": "## Prioridades\n\nCada proceso tiene una prioridad asignada...\n\n### Colas multinivel\n\nSepara procesos en colas según su tipo (interactivos, batch, tiempo real)..."
        },
        {
          "id": "act-c2-match-1",
          "title": "Ejercicio 2",
          "type": "matching",
          "prompt": "Relaciona cada algoritmo con su característica principal:",
          "matchingPairs": [
            { "id": "p1", "left": "FCFS", "right": "Orden de llegada, sin preferencia" },
            { "id": "p2", "left": "SJF", "right": "Menor ráfaga primero" },
            { "id": "p3", "left": "Round-Robin", "right": "Quantum de tiempo fijo" },
            { "id": "p4", "left": "Prioridades", "right": "Procesos urgentes primero" }
          ]
        },
        {
          "id": "act-c2-reading-3",
          "title": "Evaluación comparativa de algoritmos",
          "type": "reading",
          "readingContent": "## Comparación de algoritmos\n\n| Algoritmo | Throughput | T. Retorno | T. Espera | Overhead |\n|-----------|-----------|------------|-----------|----------|\n| FCFS | Bajo | Alto | Alto | Bajo |"
        },
        {
          "id": "act-c2-sa-1",
          "title": "Ejercicio 3",
          "type": "short_answer",
          "prompt": "¿Qué algoritmo de planificación puede causar inanición (starvation) si no se implementa envejecimiento (aging)?",
          "shortAnswer": "prioridades",
          "explicitExplanation": "La planificación por prioridades puede causar inanición si procesos de baja prioridad nunca reciben CPU porque siempre hay procesos de mayor prioridad listos. El envejecimiento aumenta gradualmente la prioridad de los procesos que esperan."
        },
        {
          "id": "act-c2-code-1",
          "title": "Ejercicio 4: Simulador Round-Robin",
          "type": "code",
          "language": "c",
          "prompt": "Implementa un simulador de planificación Round-Robin con quantum configurable. El programa debe calcular tiempos de espera y retorno para cada proceso.",
          "starterCode": "#include <stdio.h>\n\n#define MAX_PROCESSES 10\n\ntypedef struct {\n  char name[20];\n  int arrival, burst, remaining;\n  int waiting, turnaround;\n} Process;\n\nvoid round_robin(Process p[], int n, int quantum) {\n  // Implementa aqui\n}\n\nint main() {\n  return 0;\n}",
          "testCases": [
            { "id": "tc1", "input": "3 4\nP1 0 12\nP2 1 4\nP3 2 6", "expectedOutput": "P1: espera=8 retorno=20\nP2: espera=6 retorno=10\nP3: espera=10 retorno=16" },
            { "id": "tc2", "input": "3 2\nA 0 5\nB 0 3\nC 0 2", "expectedOutput": "A: espera=5 retorno=10\nB: espera=4 retorno=7\nC: espera=4 retorno=6", "hidden": true }
          ]
        }
      ]
    },
    {
      "id": "class-3",
      "title": "Clase 3: Examen: Planificación de Procesos",
      "summary": "Examen final del curso de planificación de procesos.",
      "activities": [
        {
          "id": "act-c3-exam-1",
          "title": "Examen Final",
          "type": "exam",
          "examMode": "mcq",
          "prompt": "Responde todas las preguntas. Cubren todos los temas vistos en el curso.",
          "examQuestions": [
            {
              "id": "q1",
              "statement": "¿Cuál de los siguientes algoritmos garantiza el menor tiempo de espera promedio?",
              "options": ["FCFS", "SJF", "Round-Robin", "Prioridades"],
              "correctIndex": 1
            },
            {
              "id": "q2",
              "statement": "En Round-Robin con quantum = 3ms y cambio de contexto = 1ms, ¿cuál es el overhead relativo por quantum?",
              "options": ["5%", "25%", "33%", "50%"],
              "correctIndex": 1
            },
            {
              "id": "q3",
              "statement": "El efecto convoy en FCFS ocurre cuando:",
              "options": [
                "Procesos largos bloquean a procesos cortos",
                "Procesos cortos bloquean a procesos largos",
                "El quantum es demasiado grande",
                "Hay demasiados cambios de contexto"
              ],
              "correctIndex": 0
            }
          ]
        }
      ]
    }
  ]
}
```

---

## 5. Anti-patrones — Lo que NUNCA hacer

### Estructurales
- **Clase sin ejercicio final de código**: toda clase debe terminar con un `code` o `lab`
- **Más de un examen por curso**: solo la última clase es examen
- **Examen que no está al final**: el examen SIEMPRE es la última clase
- **Clase sin lecturas**: mínimo 1 lectura por clase, idealmente 3
- **Curso de solo lecturas**: intercalar ejercicios entre lecturas

### De contenido
- **Short answer de justificación**: "¿Por qué es mejor X que Y?" → no se puede validar
- **Short answer de identificación abstracta**: "¿Qué tipo de sistema es Linux?" → respuesta ambigua
- **Short answer con múltiples respuestas válidas**: debe tener UNA sola respuesta correcta
- **MCQ con distractores obvios**: si 2 opciones son ridículas, no es una buena pregunta
- **Opciones de MCQ ambiguas**: cada opción debe ser claramente verdadera o falsa
- **Output prediction con salida no determinística**: sin random, sin timestamps, sin estado externo
- **Lab en C**: los labs son SOLO para Python

### De formato
- **IDs inconsistentes**: seguir el patrón `act-{clase}-{tipo}-{N}`
- **Ejercicios sin nombre descriptivo**: no usar "Actividad nueva" como título
- **Falta de `optionExplanations` en MCQ**: cada opción debe tener su explicación
- **Falta de `explicitExplanation` en true_false, fill_blank, short_answer, output_prediction**: incluir siempre

---

## 6. Adaptación desde material fuente

### De una clase universitaria (PDF, apuntes, slides)

1. **Identificar temas principales** — cada tema grande = una clase de Koko
2. **Extraer la estructura natural** — el orden de temas del PDF es el orden de clases
3. **Convertir explicaciones en lecturas** — cada sección del PDF → una actividad `reading`
4. **Convertir ejercicios de práctica en actividades**:
   - Preguntas de "verdadero o falso" → `true_false`
   - Preguntas de "seleccione la correcta" → `mcq`
   - "Complete la frase" → `fill_blank`
   - "¿Qué imprime este código?" → `output_prediction`
   - "Relacione columnas" → `matching`
   - "Implemente una función que..." → `code`
5. **Modificar ejercicios de parciales reales**:
   - Cambiar valores numéricos (ej. ráfaga de 8ms → 12ms)
   - Cambiar nombres (Proceso A → Proceso X)
   - Reformular enunciados manteniendo el concepto
   - Invertir preguntas (correcta → incorrecta)
   - Combinar 2 ejercicios similares en 1 más completo
6. **Agregar ejercicios de código** donde el material fuente no los tenga
7. **Crear el examen final** juntando preguntas representativas de cada clase

### De parciales reales

Si el material incluye parciales o exámenes reales de la materia:

1. **NO copiar textualmente** — modificar enunciados, valores, orden
2. **Mantener el nivel de dificultad** — si el parcial era difícil, los ejercicios deben serlo
3. **Distribuir las preguntas** entre las clases correspondientes por tema
4. **Reservar algunas para el examen final** (Clase N)
5. **Convertir preguntas de ensayo en code/mcq** — no hay forma de evaluar ensayos en Koko
6. **Para preguntas de desarrollo**: convertirlas en `code` con test cases que verifiquen la solución

### Mantener profundidad académica

- **No simplificar vocabulario técnico** — si el material usa "planificación expropiativa", no lo cambies a "cuando el SO quita la CPU"
- **No reducir la complejidad matemática** — si hay fórmulas, incluirlas en el `readingContent`
- **No omitir casos borde** — los test cases deben cubrir edge cases que un universitario debe manejar
- **Incluir referencias y contexto** — el `readingContent` puede citar fuentes académicas

---

## 7. Checklist de validación pre-importación

Antes de entregar el JSON, verificar:

- [ ] El JSON es válido (sin comas extra, comillas balanceadas)
- [ ] Todos los IDs son únicos dentro de su scope
- [ ] Todas las clases tienen al menos 1 lectura y 1 ejercicio de código al final
- [ ] La última clase es tipo `exam`
- [ ] No hay `short_answer` con preguntas de justificación o identificación
- [ ] Los labs (`type: "lab"`) solo usan `language: "python"`
- [ ] Todos los `correctIndexes` de MCQ son índices base-0 válidos (0 a N-1)
- [ ] Todos los `examQuestions[].correctIndex` son índices base-0 válidos
- [ ] Las `optionExplanations` están presentes en todos los MCQ
- [ ] Los `explicitExplanation` están presentes en true_false, fill_blank, short_answer, output_prediction
- [ ] Los `testCases` de code/lab tienen IDs únicos y al menos 1 está oculto
- [ ] Los `matchingPairs` tienen IDs únicos
- [ ] Los ejercicios de parciales reales fueron modificados (no copia textual)
- [ ] El nivel de dificultad es apropiado para un curso universitario
- [ ] `estimatedHours` y `completionXP` se dejan sin especificar (se recalculan automáticamente)

---

## Referencia rápida de campos por tipo

| Tipo | Campos específicos requeridos | Campos opcionales |
|---|---|---|
| `reading` | `readingContent` | — |
| `mcq` | `options` (>=2), `correctIndexes` (>=1) | `optionExplanations` |
| `true_false` | `trueFalseAnswer` | `explicitExplanation` |
| `fill_blank` | `blankAnswer` | `explicitExplanation` |
| `short_answer` | `shortAnswer` | `explicitExplanation` |
| `output_prediction` | `predictionCode`, `predictionOutput` | `explicitExplanation` |
| `matching` | `matchingPairs` (>=2, cada uno con id, left, right) | — |
| `code` / `lab` | `language`, `testCases` (>=1) | `starterCode` |
| `exam` (mcq) | `examQuestions` (>=1) | — |
| `exam` (code) | `language`, `testCases` (>=1) | `starterCode` |
| `video` | `videoUrl` o `bunnyVideoId` | — |
| `project` | — | `prompt` |
