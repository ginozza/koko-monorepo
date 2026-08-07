package ai

import (
	"testing"
)

func TestParseMarkdownCourse(t *testing.T) {
	markdown := `
# Mi Curso de Prueba
Este curso es genial.

## Clase 1: Introducción
Hola a todos.

### Lectura: Conceptos básicos
Este es el primer párrafo de la lectura.

Este es el segundo párrafo.

### Ejercicio: Variables
Crea una variable llamada x y asignale el valor 10.

## Clase 2: Avanzado
### Examen: Prueba final
Pregunta 1: ¿Qué es C?
`

	classes, err := ParseMarkdownCourse(markdown)
	if err != nil {
		t.Fatalf("Unexpected error: %v", err)
	}

	if len(classes) != 2 {
		t.Fatalf("Expected 2 classes, got %d", len(classes))
	}

	class1 := classes[0]
	if class1["title"] != "Introducción" {
		t.Errorf("Expected title 'Introducción', got '%v'", class1["title"])
	}
	if class1["id"] != "introducci-n" {
		t.Errorf("Expected slug 'introducci-n', got '%v'", class1["id"])
	}

	activities1 := class1["activities"].([]map[string]interface{})
	if len(activities1) != 2 {
		t.Fatalf("Expected 2 activities in class 1, got %d", len(activities1))
	}

	if activities1[0]["title"] != "Conceptos básicos" {
		t.Errorf("Expected activity title 'Conceptos básicos', got '%v'", activities1[0]["title"])
	}
	if activities1[0]["type"] != "reading" {
		t.Errorf("Expected activity type 'reading', got '%v'", activities1[0]["type"])
	}
	paras := activities1[0]["readingContent"].([]string)
	if len(paras) != 2 {
		t.Fatalf("Expected 2 paragraphs in reading, got %d", len(paras))
	}
	if paras[0] != "Este es el primer párrafo de la lectura." {
		t.Errorf("Paragraph 1 mismatch: '%s'", paras[0])
	}

	if activities1[1]["title"] != "Variables" {
		t.Errorf("Expected activity title 'Variables', got '%v'", activities1[1]["title"])
	}
	if activities1[1]["type"] != "code" {
		t.Errorf("Expected activity type 'code', got '%v'", activities1[1]["type"])
	}

	class2 := classes[1]
	if class2["title"] != "Avanzado" {
		t.Errorf("Expected title 'Avanzado', got '%v'", class2["title"])
	}
	activities2 := class2["activities"].([]map[string]interface{})
	if len(activities2) != 1 {
		t.Fatalf("Expected 1 activity in class 2, got %d", len(activities2))
	}
	if activities2[0]["title"] != "Prueba final" {
		t.Errorf("Expected activity title 'Prueba final', got '%v'", activities2[0]["title"])
	}
	if activities2[0]["type"] != "exam" {
		t.Errorf("Expected activity type 'exam', got '%v'", activities2[0]["type"])
	}
}

func TestGenerateMetadataPrompt(t *testing.T) {
	markdown := `
# Curso de Go
Este texto se ignora.
## Clase 1: Intro
### Lectura: 1
`
	prompt := GenerateMetadataPrompt(markdown)
	expected := "# Curso de Go\n## Clase 1: Intro\n### Lectura: 1\n"
	if prompt != expected {
		t.Errorf("Expected prompt:\n%q\nGot:\n%q", expected, prompt)
	}
}

func TestParseExamWithQuestions(t *testing.T) {
	markdown := `
# Curso de SO

## Clase 1: Evaluación Final

### Examen: Control de Flujo en C

**Tipo:** exam
**Modalidad:** mcq
**Minutos estimados:** 25
**Preguntas:**

1. ¿Cuál es el valor de verdad de la expresión if(-5) en C?
  - A) Falso B) Verdadero, porque es distinto de cero C) Error de compilación D) Depende del compilador
**Correcta:** B

2. ¿Qué estructura garantiza al menos una ejecución?
  - A) for
  - B) while
  - C) do-while
  - D) while(1)
**Correcta:** C

3. ¿Dónde se almacenan las variables locales?
- A) Heap B) Text segment C) Stack D) Registros permanentes
**Correcta:** C
`

	classes, err := ParseMarkdownCourse(markdown)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(classes) != 1 {
		t.Fatalf("expected 1 class, got %d", len(classes))
	}

	acts := classes[0]["activities"].([]map[string]interface{})
	if len(acts) != 1 {
		t.Fatalf("expected 1 activity, got %d", len(acts))
	}

	exam := acts[0]
	if exam["type"] != "exam" {
		t.Errorf("expected type 'exam', got '%v'", exam["type"])
	}
	if exam["examMode"] != "mcq" {
		t.Errorf("expected examMode 'mcq', got '%v'", exam["examMode"])
	}

	questions := exam["examQuestions"].([]map[string]interface{})
	if len(questions) != 3 {
		t.Fatalf("expected 3 questions, got %d", len(questions))
	}

	q1 := questions[0]
	if q1["statement"] != "¿Cuál es el valor de verdad de la expresión if(-5) en C?" {
		t.Errorf("q1 statement mismatch: '%v'", q1["statement"])
	}
	if len(q1["options"].([]string)) != 4 {
		t.Errorf("q1 expected 4 options, got %d", len(q1["options"].([]string)))
	}
	if q1["correctIndex"] != 1 {
		t.Errorf("q1 correctIndex expected 1 (B), got %v", q1["correctIndex"])
	}

	q2 := questions[1]
	if q2["correctIndex"] != 2 {
		t.Errorf("q2 correctIndex expected 2 (C), got %v", q2["correctIndex"])
	}
	if len(q2["options"].([]string)) != 4 {
		t.Errorf("q2 expected 4 options, got %d", len(q2["options"].([]string)))
	}

	q3 := questions[2]
	if q3["correctIndex"] != 2 {
		t.Errorf("q3 correctIndex expected 2 (C), got %v", q3["correctIndex"])
	}
	if len(q3["options"].([]string)) != 4 {
		t.Errorf("q3 expected 4 options, got %d", len(q3["options"].([]string)))
	}
}

func TestParseExamWithoutQuestions(t *testing.T) {
	markdown := `
## Clase 1: Avanzado
### Examen: Prueba final
Pregunta 1: ¿Qué es C?
`

	classes, err := ParseMarkdownCourse(markdown)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	acts := classes[0]["activities"].([]map[string]interface{})
	exam := acts[0]
	if exam["type"] != "exam" {
		t.Errorf("expected 'exam', got '%v'", exam["type"])
	}
	if exam["examMode"] != "mcq" {
		t.Errorf("expected default examMode 'mcq', got '%v'", exam["examMode"])
	}
}

func TestParseMarkdownClassSummary(t *testing.T) {
	markdown := `
# Curso de C para Sistemas Operativos

## Clase 1: Decisiones en Código

### Resumen: Esta clase introduce el concepto de control de flujo y las estructuras condicionales de C.

### Lectura: Conceptos básicos
**Tipo:** reading
**Minutos estimados:** 25
Contenido de la lectura.

## Clase 2: Bucles

### Resumen: Esta clase profundiza en las tres estructuras de iteración de C: for, while y do-while.

### Ejercicio: Práctica de bucles
**Tipo:** mcq
**Pregunta:** ¿Qué bucle se ejecuta al menos una vez?
**Opciones:**
- A) for
- B) while
- C) do-while
**Correcta:** C
`

	classes, err := ParseMarkdownCourse(markdown)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(classes) != 2 {
		t.Fatalf("expected 2 classes, got %d", len(classes))
	}

	if classes[0]["summary"] != "Esta clase introduce el concepto de control de flujo y las estructuras condicionales de C." {
		t.Errorf("class 1 summary mismatch: got '%v'", classes[0]["summary"])
	}
	if classes[1]["summary"] != "Esta clase profundiza en las tres estructuras de iteración de C: for, while y do-while." {
		t.Errorf("class 2 summary mismatch: got '%v'", classes[1]["summary"])
	}
}

func TestParseExplicacionPreserved(t *testing.T) {
	markdown := `
## Clase 1: Test

### Ejercicio: Predicción
**Tipo:** output_prediction
**Minutos estimados:** 5
**Código:**
` + "```" + `
x = 5
` + "```" + `
**Salida correcta:** 5
**Explicación:** La variable x contiene 5.

### Ejercicio: Respuesta corta
**Tipo:** short_answer
**Minutos estimados:** 3
**Pregunta:** ¿Qué es C?
**Respuesta esperada:** Un lenguaje de programación.
**Explicación:** C fue creado por Dennis Ritchie.

### Ejercicio: Código
**Tipo:** code
**Minutos estimados:** 10
**Lenguaje:** python
**Enunciado:** Escribe un hola mundo.
**Explicación:** El programa más simple posible.
`

	classes, err := ParseMarkdownCourse(markdown)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	acts := classes[0]["activities"].([]map[string]interface{})

	if acts[0]["explicacion"] != "La variable x contiene 5." {
		t.Errorf("output_prediction explicacion: got '%v'", acts[0]["explicacion"])
	}

	if acts[1]["shortAnswer"] != "Un lenguaje de programación." {
		t.Errorf("short_answer shortAnswer: got '%v'", acts[1]["shortAnswer"])
	}
	if acts[1]["explicacion"] != "C fue creado por Dennis Ritchie." {
		t.Errorf("short_answer explicacion: got '%v'", acts[1]["explicacion"])
	}

	if acts[2]["explicacion"] != "El programa más simple posible." {
		t.Errorf("code explicacion: got '%v'", acts[2]["explicacion"])
	}
}

func TestParseMatchingActivity(t *testing.T) {
	markdown := `
## Clase 1: Matching Test

### Ejercicio: Emparejar bucles
**Tipo:** matching
**Minutos estimados:** 7
**Instrucciones:** Empareje cada escenario con su estructura.
**Pares:**
- Izquierda: Recorrer 10 elementos | Derecha: for
- Izquierda: Pedir contraseña | Derecha: do-while
- Izquierda: Leer hasta EOF | Derecha: while
`

	classes, err := ParseMarkdownCourse(markdown)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	acts := classes[0]["activities"].([]map[string]interface{})
	if len(acts) != 1 {
		t.Fatalf("expected 1 activity, got %d", len(acts))
	}
	if acts[0]["type"] != "matching" {
		t.Errorf("expected 'matching', got '%v'", acts[0]["type"])
	}
	pairs := acts[0]["matchingPairs"].([]map[string]interface{})
	if len(pairs) != 3 {
		t.Fatalf("expected 3 pairs, got %d", len(pairs))
	}
	if pairs[0]["left"] != "Recorrer 10 elementos" {
		t.Errorf("pair 0 left: got '%v'", pairs[0]["left"])
	}
	if pairs[0]["right"] != "for" {
		t.Errorf("pair 0 right: got '%v'", pairs[0]["right"])
	}
}

func TestParseFillBlankActivity(t *testing.T) {
	markdown := `
## Clase 1: Fill Blank Test

### Ejercicio: Completar huecos
**Tipo:** fill_blank
**Minutos estimados:** 5
**Texto con huecos:** Un bucle infinito se escribe como while (___), y se detiene con ___.
**Respuestas correctas:** 1, break
`

	classes, err := ParseMarkdownCourse(markdown)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	acts := classes[0]["activities"].([]map[string]interface{})
	if len(acts) != 1 {
		t.Fatalf("expected 1 activity, got %d", len(acts))
	}
	if acts[0]["type"] != "fill_blank" {
		t.Errorf("expected 'fill_blank', got '%v'", acts[0]["type"])
	}
	if acts[0]["blankAnswer"] != "1, break" {
		t.Errorf("blankAnswer: got '%v'", acts[0]["blankAnswer"])
	}
}

func TestParseTrueFalseActivity(t *testing.T) {
	markdown := `
## Clase 1: True/False Test

### Ejercicio: Verdadero o falso
**Tipo:** true_false
**Minutos estimados:** 4
**Afirmación:** El código if (x = 5) nunca imprime hola.
**Correcta:** Falso
**Explicación:** La asignación devuelve 5 que es verdadero.
`

	classes, err := ParseMarkdownCourse(markdown)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	acts := classes[0]["activities"].([]map[string]interface{})
	if len(acts) != 1 {
		t.Fatalf("expected 1 activity, got %d", len(acts))
	}
	if acts[0]["type"] != "true_false" {
		t.Errorf("expected 'true_false', got '%v'", acts[0]["type"])
	}
	if acts[0]["trueFalseAnswer"] != false {
		t.Errorf("trueFalseAnswer: got '%v', expected false ('Falso' means the statement is false)", acts[0]["trueFalseAnswer"])
	}
}

func TestParseOutputPredictionActivity(t *testing.T) {
	markdown := `
## Clase 1: Output Prediction Test

### Ejercicio: Predice la salida
**Tipo:** output_prediction
**Minutos estimados:** 8
**Código:**
` + "```c" + `
int main() { return 0; }
` + "```" + `
**Salida correcta:** (sin salida)
**Explicación:** El programa retorna 0.
`

	classes, err := ParseMarkdownCourse(markdown)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	acts := classes[0]["activities"].([]map[string]interface{})
	if len(acts) != 1 {
		t.Fatalf("expected 1 activity, got %d", len(acts))
	}
	if acts[0]["type"] != "output_prediction" {
		t.Errorf("expected 'output_prediction', got '%v'", acts[0]["type"])
	}
	code, _ := acts[0]["predictionCode"].(string)
	if code == "" {
		t.Error("predictionCode should not be empty")
	}
	output, _ := acts[0]["predictionOutput"].(string)
	if output != "(sin salida)" {
		t.Errorf("predictionOutput: got '%v'", output)
	}
}

func TestParseOutputPredictionActivityWithEnunciado(t *testing.T) {
	markdown := `
## Clase 1: Output Prediction con Enunciado

### Ejercicio: ¿Qué imprime este bucle?
**Tipo:** output_prediction
**Minutos estimados:** 5
**Enunciado:** Analiza el siguiente bucle y predice qué se imprime en pantalla.
**Código:**
` + "```c" + `
#include <stdio.h>
int main() {
    for (int i = 0; i < 3; i++) printf("%d\n", i);
    return 0;
}
` + "```" + `
**Salida correcta:** 0
1
2
**Explicación:** El bucle itera de 0 a 2 inclusive.
`

	classes, err := ParseMarkdownCourse(markdown)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	acts := classes[0]["activities"].([]map[string]interface{})
	if len(acts) != 1 {
		t.Fatalf("expected 1 activity, got %d", len(acts))
	}
	if acts[0]["type"] != "output_prediction" {
		t.Errorf("expected 'output_prediction', got '%v'", acts[0]["type"])
	}
	stmts, _ := acts[0]["statement"].([]string)
	if len(stmts) == 0 || stmts[0] != "Analiza el siguiente bucle y predice qué se imprime en pantalla." {
		t.Errorf("statement mismatch: got %v", stmts)
	}
	code, _ := acts[0]["predictionCode"].(string)
	if code == "" {
		t.Error("predictionCode should not be empty")
	}
}

func TestParseCodeActivity(t *testing.T) {
	markdown := `
## Clase 1: Code Test

### Ejercicio: Hola mundo
**Tipo:** code
**Minutos estimados:** 15
**Lenguaje:** c
**Enunciado:** Escribe un programa que imprima "Hola Mundo".
**Salida esperada:** Hola Mundo
**Código inicial (opcional):**
` + "```c" + `
#include <stdio.h>
int main() { return 0; }
` + "```" + `
`

	classes, err := ParseMarkdownCourse(markdown)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	acts := classes[0]["activities"].([]map[string]interface{})
	if len(acts) != 1 {
		t.Fatalf("expected 1 activity, got %d", len(acts))
	}
	if acts[0]["type"] != "code" {
		t.Errorf("expected 'code', got '%v'", acts[0]["type"])
	}
	if acts[0]["language"] != "c" {
		t.Errorf("language: got '%v'", acts[0]["language"])
	}
	starter, _ := acts[0]["starterCode"].(string)
	if starter == "" {
		t.Error("starterCode should not be empty")
	}
}
