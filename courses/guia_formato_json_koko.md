# Guía de Formato JSON para Cursos — Koko

## Importar cursos

En la página de **Administración de Contenido** (`/instructor/content`), usa el botón **Importar** para subir uno o varios cursos desde un archivo `.json`. El archivo puede contener un solo curso o un arreglo de cursos.

La validación es estricta: si hay cualquier error en el archivo, no se importa nada y se muestran todos los errores para que puedas corregirlos. Los campos desconocidos se ignoran (forward compatibility).

También puedes usar el botón **Descargar** de un curso existente para exportarlo como `.json` — es un buen punto de partida.

---

## Estructura general

```jsonc
// Un solo curso:
{ "id": "...", "title": "...", ... }

// O varios cursos:
[{ "id": "...", "title": "...", ... }, { "id": "...", "title": "...", ... }]
```

---

## Metadatos del curso

| Campo | Requerido | Tipo | Descripción |
|---|---|---|---|
| `id` | Sí | string | Identificador único. Usa el esquema `dominio-slug-random` (ej. `compilers-intro-c-a1b2c3`) |
| `title` | Sí | string | Título del curso |
| `subtitle` | No | string | Descripción corta |
| `videoUrl` | No | string | URL del video de introducción (YouTube, etc.) |
| `domain` | Sí | string | Dominio del curso. Ej: `compilers`, `os`, `networks`, `ai` |
| `tier` | Sí | `"base"` o `"pro"` | Tier del curso |
| `status` | Sí | `"draft"` o `"pending"` o `"published"` | Al importar se fuerza a `"draft"` |
| `level` | Sí | `"beginner"` o `"intermediate"` o `"advanced"` | También acepta los nombres en español: `"Principiante"`, `"Intermedio"`, `"Avanzado"` |
| `createdBy` | No | string | Username del autor. Si no se especifica, se usa el usuario que importa |
| `createdAt` | No | string (ISO 8601) | Fecha de creación. Si no se especifica, se usa la fecha actual |
| `coMonitors` | No | string | Co-monitores |
| `whatYouWillLearn` | No | string[] | Lista de objetivos de aprendizaje |
| `skills` | No | string[] | Lista de habilidades |
| `estimatedHours` | No | number (entero) | Horas estimadas. Se recalcula automáticamente |
| `completionXP` | No | number (entero) | XP al completar. Se recalcula automáticamente |
| `classes` | Sí | Class[] | Arreglo de clases. No puede estar vacío |

### Ejemplo de metadatos

```json
{
  "id": "compilers-intro-abc123",
  "title": "Introducción a Compiladores",
  "subtitle": "Aprende cómo funcionan los compiladores desde cero",
  "domain": "compilers",
  "tier": "pro",
  "status": "draft",
  "level": "intermediate",
  "whatYouWillLearn": [
    "Entender las fases de un compilador",
    "Construir un analizador léxico"
  ],
  "skills": ["compiladores", "parsing", "lexing"],
  "classes": [ ... ]
}
```

---

## Clase (`Class`)

| Campo | Requerido | Tipo | Descripción |
|---|---|---|---|
| `id` | Sí | string | Identificador único de la clase |
| `title` | Sí | string | Título de la clase |
| `summary` | No | string | Resumen de la clase |
| `activities` | Sí | Activity[] | Arreglo de actividades. No puede estar vacío |

Los IDs de clase deben ser únicos dentro del curso. Lo mismo aplica para los IDs de actividad dentro de una clase.

---

## Actividad — Campos comunes

| Campo | Requerido | Tipo | Descripción |
|---|---|---|---|
| `id` | Sí | string | Identificador único de la actividad |
| `title` | Sí | string | Título de la actividad |
| `type` | Sí | string | Tipo de actividad (ver tabla abajo) |
| `prompt` | No | string | Enunciado o instrucción |
| `estimatedMinutes` | No | number (entero >= 0) | Minutos estimados |

### Tipos de actividad (`type`)

| Tipo | Descripción |
|---|---|
| `reading` | Lectura / contenido teórico |
| `mcq` | Pregunta de opción múltiple (A, B, C, D...) |
| `true_false` | Verdadero o falso |
| `fill_blank` | Completar el espacio en blanco |
| `short_answer` | Respuesta corta |
| `output_prediction` | Predecir la salida de un código |
| `matching` | Emparejar columnas |
| `code` | Ejercicio de código |
| `lab` | Laboratorio de código |
| `exam` | Examen (MCQ o código) |
| `video` | Video (YouTube, Bunny, etc.) |
| `project` | Proyecto |

---

## Tipos de actividad en detalle

### 1. `reading` — Lectura

```json
{
  "id": "act-reading-1",
  "title": "Fases de un compilador",
  "type": "reading",
  "readingContent": "Un compilador transforma código fuente en código objeto a través de varias fases..."
}
```

Campos adicionales: `readingContent` (string).

---

### 2. `mcq` — Opción múltiple

```json
{
  "id": "act-mcq-1",
  "title": "¿Qué es un lexema?",
  "type": "mcq",
  "prompt": "Selecciona la definición correcta de lexema:",
  "options": [
    "Una secuencia de caracteres que forman un token",
    "Un tipo de dato en C",
    "Una fase del compilador",
    "Un error de sintaxis"
  ],
  "correctIndexes": [0],
  "optionExplanations": [
    "Correcto. Un lexema es la secuencia de caracteres que coincide con un patrón y forma un token.",
    "Incorrecto. Un lexema no es un tipo de dato.",
    "",
    ""
  ]
}
```

| Campo | Requerido | Tipo | Descripción |
|---|---|---|---|
| `options` | Sí | string[] | Mínimo 2 opciones, ninguna vacía |
| `correctIndexes` | Sí | number[] | Índices base-0 de las respuestas correctas. No puede estar vacío |
| `optionExplanations` | No | string[] | Explicaciones opcionales por opción. Mismo largo que `options`. Vacío = sin explicación |

**IMPORTANTE:** `correctIndexes` usa índices base-0. Con 4 opciones, los índices válidos son 0, 1, 2, 3. Un índice fuera de rango produce un error de validación.

---

### 3. `true_false` — Verdadero/Falso

```json
{
  "id": "act-tf-1",
  "title": "¿C es un lenguaje compilado?",
  "type": "true_false",
  "prompt": "El lenguaje C es un lenguaje compilado, no interpretado.",
  "trueFalseAnswer": true,
  "explicitExplanation": "C es un lenguaje compilado: el código fuente se traduce a código máquina antes de ejecutarse, a diferencia de los lenguajes interpretados."
}
```

| Campo | Requerido | Tipo | Descripción |
|---|---|---|---|
| `trueFalseAnswer` | No | boolean | `true` = verdadero, `false` = falso. Default: `true` |
| `explicitExplanation` | No | string | Explicación opcional que se muestra al responder correctamente |

---

### 4. `fill_blank` — Completar espacio en blanco

```json
{
  "id": "act-fb-1",
  "title": "Completa la frase",
  "type": "fill_blank",
  "prompt": "Completa: La fase que convierte tokens en un árbol sintáctico se llama ___.",
  "blankAnswer": "parsing",
  "explicitExplanation": "El parsing es la segunda fase del compilador: toma los tokens del análisis léxico y construye un árbol sintáctico (AST)."
}
```

| Campo | Requerido | Tipo | Descripción |
|---|---|---|---|
| `blankAnswer` | Sí | string | Respuesta correcta |
| `explicitExplanation` | No | string | Explicación opcional que se muestra al completar |

---

### 5. `short_answer` — Respuesta corta

```json
{
  "id": "act-sa-1",
  "title": "Explica el concepto",
  "type": "short_answer",
  "prompt": "Explica brevemente qué es la tabla de símbolos en un compilador.",
  "shortAnswer": "Es una estructura de datos que almacena información sobre identificadores.",
  "explicitExplanation": "La tabla de símbolos permite al compilador hacer verificación de tipos y resolver referencias entre identificadores durante el análisis semántico."
}
```

| Campo | Requerido | Tipo | Descripción |
|---|---|---|---|
| `shortAnswer` | Sí | string | Respuesta esperada |
| `explicitExplanation` | No | string | Explicación opcional que se muestra al responder |

---

### 6. `output_prediction` — Predicción de salida

```json
{
  "id": "act-op-1",
  "title": "Predice la salida",
  "type": "output_prediction",
  "prompt": "¿Qué imprime este código?",
  "predictionCode": "#include <stdio.h>\nint main() {\n  int x = 5;\n  printf(\"%d\", x++);\n  return 0;\n}",
  "predictionOutput": "5",
  "explicitExplanation": "El operador `x++` es un post-incremento: devuelve el valor actual de x (5) y luego lo incrementa. Por eso se imprime 5, no 6."
}
```

| Campo | Requerido | Tipo | Descripción |
|---|---|---|---|
| `predictionCode` | Sí | string | Código a analizar |
| `predictionOutput` | Sí | string | Salida esperada |
| `explicitExplanation` | No | string | Explicación opcional que se muestra al responder correctamente |

---

### 7. `matching` — Emparejar

```json
{
  "id": "act-match-1",
  "title": "Empareja cada fase con su salida",
  "type": "matching",
  "prompt": "Relaciona cada fase del compilador con lo que produce:",
  "matchingPairs": [
    { "id": "p1", "left": "Análisis léxico", "right": "Tokens" },
    { "id": "p2", "left": "Análisis sintáctico", "right": "AST" },
    { "id": "p3", "left": "Análisis semántico", "right": "AST anotado" },
    { "id": "p4", "left": "Generación de código", "right": "Código ensamblador" }
  ]
}
```

| Campo | Requerido | Tipo | Descripción |
|---|---|---|---|
| `matchingPairs` | Sí | Pair[] | Mínimo 2 pares |
| `matchingPairs[].id` | Sí | string | ID único del par |
| `matchingPairs[].left` | Sí | string | Elemento izquierdo (no vacío) |
| `matchingPairs[].right` | Sí | string | Elemento derecho (no vacío) |

---

### 8. `code` / `lab` — Ejercicios de código

```json
{
  "id": "act-code-1",
  "title": "Implementa un analizador léxico",
  "type": "code",
  "language": "c",
  "prompt": "Escribe un programa que lea caracteres y produzca tokens.",
  "starterCode": "#include <stdio.h>\n\nint main() {\n  // tu codigo aqui\n  return 0;\n}",
  "testCases": [
    { "id": "tc1", "input": "int x = 5;", "expectedOutput": "KEYWORD: int\nID: x\nASSIGN: =\nNUM: 5\nSEMI: ;" },
    { "id": "tc2", "input": "float y = 3.14;", "expectedOutput": "KEYWORD: float\nID: y\nASSIGN: =\nFLOAT: 3.14\nSEMI: ;", "hidden": true }
  ]
}
```

| Campo | Requerido | Tipo | Descripción |
|---|---|---|---|
| `language` | Sí | `"python"` o `"c"` o `"cpp"` | Lenguaje (cpp se normaliza a C) |
| `starterCode` | No | string | Código inicial |
| `expectedOutput` | No | string | Descripción general de la salida esperada. Es un string descriptivo para el estudiante, NO un array de casos de prueba |
| `testCases` | Sí | TestCase[] | Mínimo 1 caso de prueba. Cada caso ejecuta el código con `input` y compara la salida real con `expectedOutput` |
| `testCases[].id` | Sí | string | ID único del caso |
| `testCases[].input` | Sí | string | Entrada que recibe el programa |
| `testCases[].expectedOutput` | Sí | string | Salida exacta que el programa debe producir para esta entrada. NO es una descripción, es la salida textual exacta |
| `testCases[].hidden` | No | boolean | Si es `true`, el estudiante no ve este caso |

**IMPORTANTE: No confundir `expectedOutput` de la actividad con `testCases[].expectedOutput`.**
- `actividad.expectedOutput` = descripción textual para el estudiante (opcional)
- `testCases[n].expectedOutput` = salida exacta que el programa debe producir (requerido, es la validación automática)

---

### 9. `exam` — Examen

#### Modo MCQ (por defecto)

```json
{
  "id": "act-exam-1",
  "title": "Examen parcial",
  "type": "exam",
  "examMode": "mcq",
  "prompt": "Responde todas las preguntas.",
  "examQuestions": [
    {
      "id": "q1",
      "statement": "¿Qué es un compilador?",
      "options": ["Un traductor de código fuente a código objeto", "Un editor de texto", "Un depurador", "Un linker"],
      "correctIndex": 0
    },
    {
      "id": "q2",
      "statement": "¿Qué fase genera el AST?",
      "options": ["Análisis léxico", "Análisis sintáctico", "Generación de código", "Optimización"],
      "correctIndex": 1
    }
  ]
}
```

| Campo | Requerido | Tipo | Descripción |
|---|---|---|---|
| `examMode` | No | `"mcq"` o `"code"` | Default: `"mcq"` |
| `examQuestions` | Sí (mcq) | Question[] | Mínimo 1 pregunta |
| `examQuestions[].id` | Sí | string | ID único |
| `examQuestions[].statement` | Sí | string | Enunciado de la pregunta |
| `examQuestions[].options` | Sí | string[] | Mínimo 2 opciones, ninguna vacía |
| `examQuestions[].correctIndex` | Sí | number | Índice base-0 de la respuesta correcta |

#### Modo Code

```json
{
  "id": "act-exam-code-1",
  "title": "Examen práctico",
  "type": "exam",
  "examMode": "code",
  "language": "python",
  "testCases": [
    { "id": "tc1", "input": "", "expectedOutput": "42" }
  ]
}
```

En modo code, las mismas reglas que `code`/`lab`.

---

### 10. `video` — Video

```json
{
  "id": "act-vid-1",
  "title": "Video introductorio",
  "type": "video",
  "videoUrl": "https://www.youtube.com/watch?v=abc123"
}
```

| Campo | Requerido | Tipo | Descripción |
|---|---|---|---|
| `videoUrl` | Al menos uno | string | URL del video (YouTube, etc.) |
| `bunnyVideoId` | Al menos uno | string | ID del video en Bunny |

Se requiere al menos uno de los dos campos. Ambos pueden estar presentes.

---

### 11. `project` — Proyecto

```json
{
  "id": "act-proj-1",
  "title": "Proyecto final",
  "type": "project",
  "prompt": "Construye un compilador completo para un lenguaje simple."
}
```

Sin campos adicionales requeridos más allá de los comunes.

---

## Restricciones y valores válidos

### Enums

| Campo | Valores válidos |
|---|---|
| `status` | `draft`, `pending`, `published` |
| `tier` | `base`, `pro` |
| `level` | `beginner`, `intermediate`, `advanced`, `Principiante`, `Intermedio`, `Avanzado` |
| `language` | `python`, `c`, `cpp`, `c++` (cpp y c++ se normalizan a C) |
| `type` | `reading`, `mcq`, `true_false`, `fill_blank`, `short_answer`, `output_prediction`, `matching`, `code`, `lab`, `exam`, `video`, `project` |

### Reglas de índices

- `correctIndexes` (mcq): cada índice debe ser `0 <= idx < options.length`
- `correctIndex` (exam questions): debe ser `0 <= idx < options.length`
- Los índices son **base-0** (la primera opción es 0, no 1)

### Reglas de arrays

- `classes`: mínimo 1 clase
- `activities`: mínimo 1 actividad por clase
- `options` (mcq): mínimo 2 opciones
- `matchingPairs`: mínimo 2 pares
- `examQuestions` (exam mcq): mínimo 1 pregunta
- `testCases` (code/lab): mínimo 1 caso de prueba

### Unicidad de IDs

- `id` de curso: debe ser único en el catálogo. Si hay colisión, se regenera automáticamente
- `id` de clase: único dentro del curso
- `id` de actividad: único dentro de la clase
- `id` de par en matchingPairs: único dentro de la actividad
- `id` de caso en testCases: único dentro de la actividad
- `id` de pregunta en examQuestions: único dentro de la actividad

---

## Campos que se asignan automáticamente al importar

Estos campos se llenan con defaults si no están presentes en el JSON:

| Campo | Default |
|---|---|
| `status` | `"draft"` |
| `level` | `"intermediate"` |
| `createdBy` | Username del usuario que importa |
| `createdAt` | Fecha y hora actual (ISO 8601) |
| `estimatedHours` | Recalculado según actividades |
| `completionXP` | Recalculado según actividades |

---

## Ejemplo completo de curso mínimo

```json
{
  "id": "python-basico-abc123",
  "title": "Python Básico",
  "domain": "python",
  "tier": "base",
  "status": "draft",
  "level": "beginner",
  "classes": [
    {
      "id": "class-1",
      "title": "Introducción",
      "summary": "Primeros pasos con Python",
      "activities": [
        {
          "id": "act-1",
          "title": "¿Qué es Python?",
          "type": "reading",
          "readingContent": "Python es un lenguaje de programación interpretado..."
        },
        {
          "id": "act-2",
          "title": "Quiz rápido",
          "type": "mcq",
          "prompt": "¿Python es compilado o interpretado?",
          "options": ["Compilado", "Interpretado", "Ambos", "Ninguno"],
          "correctIndexes": [1],
          "optionExplanations": ["", "Correcto. Python es principalmente interpretado.", "", ""]
        },
        {
          "id": "act-3",
          "title": "Hola Mundo",
          "type": "code",
          "language": "python",
          "prompt": "Escribe un programa que imprima 'Hola Mundo'.",
          "starterCode": "# tu codigo aqui",
          "testCases": [
            { "id": "tc1", "input": "", "expectedOutput": "Hola Mundo" }
          ]
        }
      ]
    }
  ]
}
```

---

## Errores comunes

| Error | Causa | Solución |
|---|---|---|
| `'id' es requerido` | Falta el campo `id` | Agrega un `id` único |
| `'classes' no puede estar vacio` | `classes: []` | Agrega al menos una clase |
| `correctIndexes[0]=5 fuera de rango (4 opciones)` | El índice 5 no existe con solo 4 opciones | Usa índices base-0 (0-3 para 4 opciones) |
| `'options' debe tener al menos 2 opciones` | Solo hay 1 opción o es string | Agrega al menos 2 strings en el array |
| `la opcion 2 esta vacia` | Una opción es `""` | Llena todas las opciones con texto |
| `'tier' debe ser: base o pro` | `"tier": "gold"` | Usa `"base"` o `"pro"` |
| `'status' debe ser: draft, pending o published` | `"status": "archived"` | Usa un status válido |
| `id duplicado 'act-1'` | Dos actividades con el mismo ID | Usa IDs únicos por actividad |
| `JSON invalido` | Error de sintaxis en el JSON | Revisa comas, llaves, y comillas |
