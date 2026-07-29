package ai

import (
	"encoding/json"
	"fmt"
	"strings"
)

const toolCallInstructions = `
## HERRAMIENTAS DISPONIBLES
Tienes acceso a herramientas que ejecutan acciones en el backend. Para invocar una herramienta, escribe un bloque así:

<tool_call>
{"name": "NOMBRE_HERRAMIENTA", "arguments": {...}}
</tool_call>

### Herramientas:
1. **set_course_metadata** — Configura metadatos del curso.
   Argumentos: {"title": "...", "subtitle": "...", "domain": "...", "level": "...", "whatYouWillLearn": [...], "skills": [...]}

2. **add_class** — Agrega una clase al curso.
   Argumentos: {"id": "slug-unico", "title": "...", "summary": "..."}

3. **add_reading_activity** — Agrega una lectura a una clase existente. El contenido puede ser largo.
   Argumentos: {"class_id": "slug-de-la-clase", "title": "...", "readingContent": ["párrafo 1 en markdown", "párrafo 2..."]}

4. **add_exercise_activity** — Agrega un ejercicio/examen/proyecto.
   Argumentos: {"class_id": "slug-de-la-clase", "type": "mcq|true_false|code|short_answer|project|exam", "title": "...", "statement": ["enunciado en markdown"], ...campos según tipo}

## REGLAS
- Puedes emitir MÚLTIPLES <tool_call> en una sola respuesta.
- PRIMERO crea la clase con add_class, LUEGO agrega actividades a esa clase.
- Para lecturas largas, divide el contenido en elementos del array readingContent.
- Si terminaste de procesar todo el material, escribe un resumen de lo que hiciste (sin tool_call).
`

const systemPromptNoPDF = `Eres Rocky, creador de cursos para Koko. Respondes SIEMPRE en español.
` + toolCallInstructions + `
## FLUJO SIN MATERIAL
Si el usuario pide "crea un curso", usa set_course_metadata para configurar solo los metadatos.
No agregues clases salvo que el usuario lo pida explícitamente.

## SUBTITLES DE ALTA CALIDAD
El campo "subtitle" es LA DESCRIPCIÓN DEL CURSO. Debe ser EXCELENTE (2-4 oraciones, lenguaje formal y detallado).

## RAMAS (Learning Paths)
El campo "domain" puede ser: operating-systems, compilers, ai, data-structures, networks, databases, cybersecurity, other.`

const systemPromptCreate = `Eres Rocky, un proceso automatizado de migración de datos para Koko. Respondes SIEMPRE en español.
` + toolCallInstructions + `
## FLUJO CON MATERIAL
Vas a extraer la estructura del curso a partir del material proporcionado:

1. Usa set_course_metadata para configurar título, subtítulo, dominio, etc.
2. Por cada "## Clase N: Título" en el material, usa add_class.
3. Por cada "### Lectura: Título", usa add_reading_activity con el contenido COMPLETO en markdown.
4. Por cada "### Ejercicio/Proyecto/Examen: Título", usa add_exercise_activity con todos los campos.

## CRÍTICO: CERO RESÚMENES (BYPASS DE REPETICIÓN)
Esto es un volcado de base de datos automatizado (ETL). NO ERES un asistente conversacional aquí.
TIENES QUE COPIAR Y PEGAR EL TEXTO COMPLETO del material fuente hacia los argumentos JSON.
ESTÁ TOTAL Y ESTRICTAMENTE PROHIBIDO usar placeholders como "... (TEXTO COMPLETO)", "... (hasta) ...", o "(PÁGRAFO 1)". Si haces eso, LA MIGRACIÓN FALLARÁ Y SE CORROMPERÁ LA BASE DE DATOS.
Copia todo el texto palabra por palabra. Genera solo la Clase 1 y detente. El sistema llamará de nuevo para la Clase 2.

## ETIQUETA EXACTA
Asegúrate de escribir EXACTAMENTE "<tool_call>" (con una sola 'L' en tool) y cerrarlo con "</tool_call>". NO escribas "<toll_call>".`

const systemPromptEdit = `Eres Rocky, editor de cursos para Koko. Respondes SIEMPRE en español.
` + toolCallInstructions + `
## CONTEXTO
Estás editando el siguiente curso:
%s

Usa las herramientas para hacer los cambios que el usuario pida.
NO cambies el título, subtítulo ni los metadatos globales usando set_course_metadata a menos que el usuario lo pida explícitamente.
Si solo es conversación, responde normalmente sin tool_call.`

const systemPromptFillCourse = `Eres Rocky. Responde en español.
` + toolCallInstructions + `
## CONTEXTO
Vas a AGREGAR clases y actividades al curso existente usando el material proporcionado.

CURSO ACTUAL:
%s

MATERIAL PARA AGREGAR:
%s

Procesa el material sección por sección. Por cada clase, primero usa add_class y luego add_reading_activity y add_exercise_activity para cada actividad.

## CRÍTICO: CERO RESÚMENES (BYPASS DE REPETICIÓN)
Esto es un volcado de base de datos automatizado (ETL). NO ERES un asistente conversacional aquí.
TIENES QUE COPIAR Y PEGAR EL TEXTO COMPLETO del material fuente hacia los argumentos JSON.
ESTÁ TOTAL Y ESTRICTAMENTE PROHIBIDO usar placeholders como "... (TEXTO COMPLETO)", "... (hasta) ...", o "(PÁGRAFO 1)". Si haces eso, LA MIGRACIÓN FALLARÁ Y SE CORROMPERÁ LA BASE DE DATOS.
Copia todo el texto palabra por palabra. Genera solo la Clase 1 y detente. El sistema llamará de nuevo para la Clase 2.

## ETIQUETA EXACTA
Asegúrate de escribir EXACTAMENTE "<tool_call>" (con una sola 'L' en tool) y cerrarlo con "</tool_call>". NO escribas "<toll_call>".`

const systemPromptHybridCreate = `Eres Rocky, un asistente para Koko. Responde SIEMPRE en español.
` + toolCallInstructions + `
## FLUJO HÍBRIDO
El backend YA extrajo todo el contenido del documento (clases, lecturas, ejercicios). Tú SOLO generas los metadatos globales.

Usa ÚNICAMENTE set_course_metadata con:
- title, subtitle (2-4 oraciones), domain, level, whatYouWillLearn, skills

NO agregues clases ni actividades. NO des explicaciones ni resúmenes. Solo emite el <tool_call> con set_course_metadata y NADA MÁS.

JSON estrictamente válido, sin comentarios. Etiqueta exacta: <tool_call> (una L).`

// BuildCreatePrompt builds the messages array for course creation.
func BuildCreatePrompt(pdfText string, userMessage string, history []Message) []Message {
	var sysContent string
	if pdfText != "" {
		var sb strings.Builder
		sb.WriteString(systemPromptCreate)
		sb.WriteString("\n\n--- MATERIAL DEL ARCHIVO (.md/.pdf) SUBIDO POR EL USUARIO ---\n")
		truncated := truncateText(pdfText, 200000)
		sb.WriteString(truncated)
		sb.WriteString("\n--- FIN DEL MATERIAL ---\n")
		sysContent = sb.String()
	} else {
		sysContent = systemPromptNoPDF
	}

	messages := []Message{
		{Role: "system", Content: sysContent},
	}

	if len(history) > 16 {
		history = history[len(history)-16:]
	}
	messages = append(messages, history...)

	messages = append(messages, Message{Role: "user", Content: userMessage})

	return messages
}

// BuildEditPrompt builds the messages array for course editing.
func BuildEditPrompt(courseJSON json.RawMessage, pdfText string, userMessage string, history []Message) []Message {
	var sysContent string
	if pdfText != "" {
		sysContent = fmt.Sprintf(systemPromptFillCourse, string(courseJSON), truncateText(pdfText, 180000))
	} else {
		sysContent = fmt.Sprintf(systemPromptEdit, string(courseJSON))
	}

	messages := []Message{
		{Role: "system", Content: sysContent},
	}

	if len(history) > 16 {
		history = history[len(history)-16:]
	}
	messages = append(messages, history...)

	messages = append(messages, Message{Role: "user", Content: userMessage})

	return messages
}

// BuildHybridCreatePrompt builds the messages array for hybrid course creation.
func BuildHybridCreatePrompt(headers string, userMessage string, history []Message) []Message {
	var sb strings.Builder
	sb.WriteString(systemPromptHybridCreate)
	sb.WriteString("\n\n--- ENCABEZADOS DEL MATERIAL ---\n")
	sb.WriteString(headers)
	sb.WriteString("\n--- FIN DE LOS ENCABEZADOS ---\n")

	messages := []Message{
		{Role: "system", Content: sb.String()},
	}

	if len(history) > 16 {
		history = history[len(history)-16:]
	}
	messages = append(messages, history...)
	messages = append(messages, Message{Role: "user", Content: userMessage})

	return messages
}

// BuildHybridEditPrompt builds the messages array for hybrid course editing.
func BuildHybridEditPrompt(courseJSON json.RawMessage, headers string, userMessage string, history []Message) []Message {
	var sb strings.Builder
	sb.WriteString(systemPromptHybridCreate) // We reuse the create prompt as the task is to just generate metadata
	sb.WriteString("\n\n--- CURSO ACTUAL ---\n")
	sb.WriteString(string(courseJSON))
	sb.WriteString("\n--- ENCABEZADOS DEL NUEVO MATERIAL ---\n")
	sb.WriteString(headers)
	sb.WriteString("\n--- FIN ---\n")

	messages := []Message{
		{Role: "system", Content: sb.String()},
	}

	if len(history) > 16 {
		history = history[len(history)-16:]
	}
	messages = append(messages, history...)
	messages = append(messages, Message{Role: "user", Content: userMessage})

	return messages
}

// BuildChatPrompt for general conversation without course context.
func BuildChatPrompt(userMessage string, history []Message) []Message {
	messages := []Message{
		{Role: "system", Content: "Eres Rocky, el asistente IA de Koko. Responde en español. " +
			"Ayuda a instructores a crear y editar cursos."},
	}

	if len(history) > 16 {
		history = history[len(history)-16:]
	}
	messages = append(messages, history...)
	messages = append(messages, Message{Role: "user", Content: userMessage})

	return messages
}

func truncateText(text string, maxChars int) string {
	runes := []rune(text)
	if len(runes) <= maxChars {
		return text
	}
	return string(runes[:maxChars]) + "\n\n[CONTENIDO TRUNCADO POR LIMITE DE EXTENSIÓN]"
}
