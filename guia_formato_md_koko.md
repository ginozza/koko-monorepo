# Guia de Formato Markdown para Cursos de Koko

Esta guia describe el formato exacto que debe seguir un archivo `.md` para crear un curso en Koko Academy. El archivo `.md` es parseado automaticamente por el sistema y convertido en clases, lecciones y actividades interactivas.

---

## Indice

1. [Estructura General](#estructura-general)
2. [Campos Globales del Curso](#campos-globales-del-curso)
3. [Estructura de una Clase](#estructura-de-una-clase)
4. [Catalogo de Tipos de Actividades](#catalogo-de-tipos-de-actividades)
   - [1. Lectura (`reading`)](#1-lectura-reading)
   - [2. Multiple Choice (`mcq`)](#2-multiple-choice-mcq)
   - [3. Verdadero / Falso (`true_false`)](#3-verdadero--falso-true_false)
   - [4. Prediccion de Salida (`output_prediction`)](#4-prediccion-de-salida-output_prediction)
   - [5. Emparejar (`matching`)](#5-emparejar-matching)
   - [6. Completar Huecos (`fill_blank`)](#6-completar-huecos-fill_blank)
   - [7. Respuesta Corta (`short_answer`)](#7-respuesta-corta-short_answer)
   - [8. Ejercicio de Codigo (`code`)](#8-ejercicio-de-codigo-code)
   - [9. Laboratorio (`lab`)](#9-laboratorio-lab)
   - [10. Examen (`exam`)](#10-examen-exam)
   - [11. Proyecto (`project`)](#11-proyecto-project)
   - [12. Participacion en Foro (`forum`)](#12-participacion-en-foro-forum)
5. [Formato de Texto y Markdown](#formato-de-texto-y-markdown)
6. [Formato LaTeX](#formato-latex)
7. [Insercion de Imagenes](#insercion-de-imagenes)
8. [Tablas en Lecturas](#tablas-en-lecturas)
9. [Codigo con Resaltado de Sintaxis](#codigo-con-resaltado-de-sintaxis)
10. [Como se Compila un Curso](#como-se-compila-un-curso)
11. [Ejercicios Medibles sin IA](#ejercicios-medibles-sin-ia)
12. [Orden de Actividades](#orden-de-actividades)
13. [Reglas Importantes](#reglas-importantes)

---

## Estructura General

```markdown
# Titulo del Curso

### Subtitulo o descripcion corta del curso (una linea)

## Objetivos

- Objetivo 1
- Objetivo 2
- ...

## Habilidades

- Habilidad 1
- Habilidad 2
- ...

---

## Clase 1: Titulo de la Clase

### Resumen: Breve resumen de lo que cubre esta clase (1-2 oraciones).

### Lectura: Titulo de la Lectura

**Tipo:** reading
**Minutos estimados:** 25

Contenido de la lectura en markdown...

### Ejercicio: Titulo del Ejercicio

**Tipo:** mcq
**Minutos estimados:** 5
**Pregunta:** Texto de la pregunta
**Opciones:**
- A) Opcion A
- B) Opcion B
- C) Opcion C
- D) Opcion D
**Correcta:** B
**Explicacion:** Por que B es la respuesta correcta.

---

## Clase 2: Titulo de la Clase 2

...
```

---

## Campos Globales del Curso

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `# Titulo` | Si | Titulo del curso. Solo un `#` (h1). |
| `### Subtitulo` | No | Descripcion corta, una linea. |
| `## Objetivos` | No | Lista de objetivos de aprendizaje. |
| `## Habilidades` | No | Lista de habilidades a desarrollar. |
| `---` | Si | Separador entre metadata y clases. Usar tres guiones. |

---

## Estructura de una Clase

Cada clase comienza con `## Clase N: Titulo` donde `N` es el numero de clase.

```markdown
## Clase 1: Decisiones en Codigo

### Resumen: Esta clase introduce el concepto de control de flujo...
```

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `## Clase N: Titulo` | Si | Inicio de una clase. `N` es opcional. |
| `### Resumen:` | No | Resumen de 1-2 oraciones de la clase. |

---

## Catalogo de Tipos de Actividades

Cada actividad dentro de una clase comienza con un encabezado de nivel 3 (`###`) seguido del tipo y titulo:

```
### <Tipo>: <Titulo de la actividad>
```

Los tipos de encabezado reconocidos son:

| Encabezado | Tipo por defecto |
|-----------|-----------------|
| `### Lectura:` | `reading` |
| `### Ejercicio:` | `code` (segun metadato `**Tipo:**`) |
| `### Examen:` | `exam` |
| `### Proyecto:` | `project` |
| `### Laboratorio:` | `lab` |
| `### Foro:` o `### Participacion:` | `forum` |

Si una actividad tiene el campo `**Tipo:**`, ese valor tiene prioridad sobre el encabezado.

---

### 1. Lectura (`reading`)

Muestra contenido teorico en markdown. El estudiante lee y marca como completado.

```markdown
### Lectura: Titulo de la Lectura

**Tipo:** reading
**Minutos estimados:** 25

Contenido en markdown. Soporta parrafos, codigo, tablas, imagenes, LaTeX, etc.
```

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `**Tipo:**` | Si | `reading` |
| `**Minutos estimados:**` | Si | Duracion estimada en minutos (solo el numero). |

**Nota:** El contenido de la lectura va directamente despues de los metadatos. El parser toma todo el texto libre como contenido de lectura.

---

### 2. Multiple Choice (`mcq`)

El estudiante selecciona una opcion entre varias. Solo una es correcta.

```markdown
### Ejercicio: Titulo de la Pregunta

**Tipo:** mcq
**Minutos estimados:** 5
**Pregunta:** ¿Cual es la complejidad de busqueda en un arbol binario balanceado?
**Opciones:**
- A) O(1)
- B) O(log n)
- C) O(n)
- D) O(n²)
**Correcta:** B
**Explicacion:** En un arbol balanceado, cada comparacion descarta la mitad de elementos.
```

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `**Pregunta:**` | Si | Enunciado de la pregunta. |
| `**Opciones:**` | Si | Lista con formato `- A)`, `- B)`, etc. Minimo 2. |
| `**Correcta:**` | Si | Letra de la opcion correcta (A, B, C, D). |
| `**Explicacion:**` | No | Retroalimentacion mostrada al responder. |

**Medible sin IA:** Si. La respuesta es una letra. El sistema compara automaticamente.

---

### 3. Verdadero / Falso (`true_false`)

El estudiante evalua si una afirmacion es verdadera o falsa.

```markdown
### Ejercicio: Titulo del Verdadero/Falso

**Tipo:** true_false
**Minutos estimados:** 4
**Afirmacion:** En C, la expresion `if (x = 5)` asigna 5 a `x` y evalua a verdadero.
**Correcta:** Verdadero
**Explicacion:** La asignacion `x = 5` devuelve 5, que es distinto de cero (verdadero en C).
```

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `**Afirmacion:**` | Si | La afirmacion a evaluar. |
| `**Correcta:**` | Si | `Verdadero` o `Falso` (o `True`/`False`, `V`/`F`). |
| `**Explicacion:**` | No | Por que es verdadero o falso. |

**Medible sin IA:** Si. Solo hay dos opciones. El sistema compara automaticamente.

---

### 4. Prediccion de Salida (`output_prediction`)

El estudiante predice la salida de un fragmento de codigo. Comparacion exacta (ignorando espacios al final de cada linea).

```markdown
### Ejercicio: Predice la Salida

**Tipo:** output_prediction
**Minutos estimados:** 8
**Codigo:**
```c
#include <stdio.h>
int main() {
    int x = 5;
    printf("%d\n", x * 2);
    return 0;
}
```
**Salida correcta:** 10
**Explicacion:** `x * 2` evalua a 10.
```

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `**Codigo:**` | Si | Bloque de codigo con lenguaje (\`\`\`c, \`\`\`python, etc). |
| `**Salida correcta:**` | Si | La salida exacta del programa (normalizada: lineas sin espacios al final). |
| `**Explicacion:**` | No | Explicacion de la salida. |
| `**Enunciado:**` | No | Texto adicional antes del codigo. |

**Medible sin IA:** Si. La salida se compara exactamente (normalizada).

---

### 5. Emparejar (`matching`)

El estudiante conecta elementos de dos columnas. El orden de la columna derecha se aleatoriza.

```markdown
### Ejercicio: Emparejar Conceptos

**Tipo:** matching
**Minutos estimados:** 7
**Instrucciones:** Empareje cada estructura de control con su descripcion.
**Pares:**
- Izquierda: Se ejecuta al menos una vez | Derecha: do-while
- Izquierda: Controlado por contador | Derecha: for
- Izquierda: Condicion de entrada | Derecha: while
```

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `**Instrucciones:**` | Si | Instrucciones para el estudiante. |
| `**Pares:**` | Si | Lista con formato `Izquierda: texto \| Derecha: texto`. |

**Medible sin IA:** Si. El sistema compara las conexiones. Todas deben ser correctas.

---

### 6. Completar Huecos (`fill_blank`)

El estudiante escribe palabras en espacios en blanco. Hay dos formas de definir los huecos:

**Forma A: Con respuestas inline (recomendado para mejor UX)**

```markdown
### Ejercicio: Completar el Codigo

**Tipo:** fill_blank
**Minutos estimados:** 5
**Texto con huecos:** Un bucle infinito se escribe como while (___1), y se detiene con ___break.
```

La palabra despues de `___` es la respuesta. El input se ajusta al ancho de la palabra.

**Forma B: Con respuestas explicitas**

```markdown
### Ejercicio: Completar el Codigo

**Tipo:** fill_blank
**Minutos estimados:** 5
**Texto con huecos:** Un bucle infinito se escribe como while (___), y se detiene con la instruccion ___.
**Respuestas correctas:** 1, break
```

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `**Texto con huecos:**` | Si | Texto con `___` (3+ guiones bajos) donde van los huecos. |
| `**Respuestas correctas:**` | No* | Respuestas separadas por coma. *Obligatorio si no usas Forma A. |

**Medible sin IA:** Si. Cada palabra se compara exactamente (case-insensitive).

---

### 7. Respuesta Corta (`short_answer`)

**IMPORTANTE:** Solo usar para respuestas CONCRETAS de una o pocas palabras. NO usar para opiniones, ensayos o "explica con tus palabras".

```markdown
### Ejercicio: Define un Termino

**Tipo:** short_answer
**Minutos estimados:** 5
**Pregunta:** ¿Como se llama la estructura de datos LIFO?
**Respuesta esperada:** pila
**Explicacion:** LIFO = Last In First Out. En ingles se conoce como "stack".
```

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `**Pregunta:**` | Si | La pregunta a responder. |
| `**Respuesta esperada:**` | Si | La respuesta correcta (se muestra al completar). |
| `**Explicacion:**` | No | Explicacion adicional. |

**Medible sin IA:** Parcial. El sistema muestra la respuesta esperada pero NO compara automaticamente. El estudiante autoevalua. Solo usar cuando la respuesta es una palabra concreta o valor numerico.

**Ejemplos validos de `short_answer`:**
- "¿Cual es la complejidad de quicksort en promedio?" → `O(n log n)`
- "¿Que keyword se usa para heredar en Java?" → `extends`
- "¿Cuantos bits tiene un byte?" → `8`

**Ejemplos NO validos:**
- "Explica con tus palabras que es la programacion orientada a objetos" → Usar `forum`
- "Da tu opinion sobre React vs Vue" → Usar `forum`
- "Escribe un ensayo sobre..." → Usar `project` o `forum`

---

### 8. Ejercicio de Codigo (`code`)

El estudiante escribe codigo que se compila y ejecuta contra casos de prueba.

```markdown
### Ejercicio: Hola Mundo en C

**Tipo:** code
**Minutos estimados:** 20
**Lenguaje:** c
**Enunciado:** Escribe un programa en C que imprima "Hola Mundo" seguido de un salto de linea.
**Salida esperada:**
Hola Mundo
**Codigo inicial (opcional):**
```c
#include <stdio.h>

int main() {
    // Escribe tu solucion aqui

    return 0;
}
```
**Explicacion:** El programa mas simple posible en C.
```

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `**Lenguaje:**` | Si | `c` o `python`. |
| `**Enunciado:**` | Si | Descripcion del problema a resolver. |
| `**Salida esperada:**` | No | Salida esperada. Puede ser multilinea. |
| `**Codigo inicial (opcional):**` | No | Plantilla de codigo en bloque \`\`\`. |
| `**Explicacion:**` | No | Explicacion de la solucion. |
| `**Casos de prueba adicionales:**` | No | Formato: `- Entrada: X -> Salida: Y` |
| `**Perfil de ejecucion:**` | No | `minimal`, `posix`, `libs`, o `posix-libs`. Default: `minimal`. |
| `**Librerias:**` | No | Librerias adicionales separadas por coma. |

**Medible sin IA:** Si. El sistema compila, ejecuta y compara la salida contra los casos de prueba.

---

### 9. Laboratorio (`lab`)

Igual estructura que `code` pero con `**Tipo:** lab`. El sistema aplica cuota de ejecucion.

```markdown
### Laboratorio: Procesador de Archivos

**Tipo:** lab
**Minutos estimados:** 45
**Lenguaje:** python
**Enunciado:** Escribe un script que lea un archivo CSV y calcule estadisticas...
**Salida esperada:**
Mean: 42.5
Median: 40.0
**Casos de prueba adicionales:**
- Entrada: 10,20,30 -> Salida: Mean: 20.0\nMedian: 20.0
```

**Medible sin IA:** Si. Igual que `code`, validado por el sandbox.

---

### 10. Examen (`exam`)

Agrupa preguntas de opcion multiple en una evaluacion. Soporta modalidad `mcq` y `code`.

**Modalidad MCQ:**

```markdown
### Examen: Evaluacion Final del Modulo

**Tipo:** exam
**Modalidad:** mcq
**Minutos estimados:** 25

Texto introductorio del examen...

**Preguntas:**

1. ¿Cual es el valor de verdad de `if (-5)` en C?
  - A) Falso, porque es negativo
  - B) Verdadero, porque es distinto de cero
  - C) Error de compilacion
  - D) Depende del compilador
**Correcta:** B

2. ¿Que estructura garantiza al menos una ejecucion?
  - A) for
  - B) while
  - C) do-while
  - D) while(1)
**Correcta:** C
```

**Modalidad Code:**

```markdown
### Examen: Evaluacion Practica

**Tipo:** exam
**Modalidad:** code
**Minutos estimados:** 60
**Lenguaje:** python

Resuelve los siguientes problemas...

**Preguntas:**

1. Escribe una funcion que invierta una lista.
**Correcta:** (no aplica — se valida por casos de prueba)
```

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `**Modalidad:**` | Si | `mcq` o `code`. |
| `**Preguntas:**` | Si | Lista numerada de preguntas. |
| Texto introductorio | No | Va antes de `**Preguntas:**`. |

Cada pregunta tiene:
- Numero y enunciado
- Opciones con `- A)`, `- B)`, etc. (solo `mcq`)
- `**Correcta:**` con la letra (solo `mcq`)

**Medible sin IA:** Si. MCQ se compara automaticamente. Code se ejecuta contra casos de prueba.

---

### 11. Proyecto (`project`)

Actividad practica extensa. El estudiante trabaja en un notebook interactivo.

```markdown
### Proyecto: Simulador de Cola de Procesos

**Tipo:** project
**Minutos estimados:** 90

Descripcion del proyecto, objetivos, requerimientos funcionales,
restricciones tecnicas, entregables esperados y criterios de evaluacion.
```

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `**Tipo:**` | Si | `project` |
| `**Minutos estimados:**` | Si | Duracion estimada en minutos. |

**Medible sin IA:** Parcial. El estudiante autoevalua su progreso. Los monitores pueden revisar manualmente.

---

### 12. Participacion en Foro (`forum`)

**NUEVO:** El estudiante debe participar en el foro de la comunidad sobre un tema especifico.

```markdown
### Foro: Debate sobre Buenas Practicas

**Tipo:** forum
**Minutos estimados:** 20
**Tema:** ¿Cuales son las mejores practicas para nombrar variables en programacion? Comparte tu opinion y responde a al menos un companero.
**Instrucciones:** Ve al foro de la comunidad y crea un nuevo post o responde a uno existente sobre este tema. Comparte ejemplos concretos de buenos y malos nombres de variables.
```

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `**Tipo:**` | Si | `forum` |
| `**Tema:**` | Si | El tema o pregunta a discutir en el foro. |
| `**Instrucciones:**` | No | Instrucciones adicionales para el estudiante. |
| `**Minutos estimados:**` | Si | Tiempo estimado de participacion. |

**Medible sin IA:** Parcial. El estudiante marca manualmente como completado despues de participar. Los monitores pueden verificar la participacion real en el foro.

---

## Formato de Texto y Markdown

Dentro de lecturas, enunciados y preguntas se soporta:

| Formato | Sintaxis | Resultado |
|---------|----------|-----------|
| Negrita | `**texto**` | **texto** |
| Cursiva | `*texto*` | *texto* |
| Codigo inline | `` `codigo` `` | `codigo` |
| Citas | `> texto de cita` | Bloque citado |
| Listas | `- elemento` o `* elemento` | Lista con viñetas |
| Listas numeradas | `1. elemento` | Lista numerada |
| Separador | `---` | Linea horizontal |
| Titulos | `#`, `##`, `###`, `####` | Titulos anidados |
| Imagenes | `![alt](url)` | Imagen embebida |
| Enlaces | `[texto](url)` | Hipervinculo |
| Tablas | `\| celda \| celda \|` | Tabla |
| LaTeX inline | `$$$formula$$$` | Formula en linea |
| LaTeX bloque | `$$$\nformula\n$$$` | Formula centrada |

---

## Formato LaTeX

Koko soporta formulas matematicas usando **KaTeX** (subconjunto rapido de LaTeX). Los delimitadores son `$$$...$$$`.

### LaTeX Inline

```markdown
La complejidad es $$$O(n \log n)$$$ en el caso promedio.
```

Se renderiza como: La complejidad es *O(n log n)* en el caso promedio.

### LaTeX en Bloque (Display Mode)

```markdown
$$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$$
```

Se renderiza centrado como formula display.

### Símbolos Soportados por KaTeX

KaTeX soporta la mayoria de simbolos LaTeX comunes:

| Categoria | Ejemplos |
|-----------|----------|
| Operadores | `\sum`, `\prod`, `\int`, `\lim` |
| Letras griegas | `\alpha`, `\beta`, `\gamma`, `\pi`, `\Sigma`, `\Omega` |
| Relaciones | `\leq`, `\geq`, `\neq`, `\approx`, `\equiv` |
| Flechas | `\rightarrow`, `\leftarrow`, `\Rightarrow`, `\iff` |
| Conjuntos | `\in`, `\subset`, `\cup`, `\cap`, `\emptyset` |
| Fuentes | `\mathbb{R}`, `\mathcal{O}`, `\mathbf{x}` |
| Acentos | `\hat{x}`, `\bar{x}`, `\dot{x}`, `\vec{v}` |
| Delimitadores | `\left(`, `\right)`, `\left[`, `\right]` |
| Espaciado | `\quad`, `\qquad`, `\,`, `\;` |
| Texto | `\text{hola}`, `\text{si } x > 0` |

### Lo que NO soporta KaTeX

KaTeX **no** soporta entornos complejos de LaTeX como:
- `\begin{enumerate}` / `\begin{itemize}` (usa markdown en su lugar)
- `\begin{table}` / `\begin{figure}` (usa markdown/imagenes)
- `\include` / `\input`
- Paquetes personalizados (`\usepackage`)
- `\newcommand` / `\renewcommand` (en la mayoria de casos)

### Como se Compila LaTeX

1. El parser del frontend detecta `$$$...$$$` en el markdown
2. Si hay `\n` dentro de los delimitadores, se renderiza en modo `displayMode: true`
3. KaTeX convierte la expresion a HTML con clases CSS
4. El CSS de KaTeX (incluido en la app) estiliza la formula
5. Si hay error de sintaxis, KaTeX muestra la formula sin renderizar (con `throwOnError: false`)

---

## Insercion de Imagenes

Las imagenes se insertan con sintaxis markdown estandar:

```markdown
![Descripcion de la imagen](https://ejemplo.com/imagen.png)
```

O con rutas relativas (alojadas en el mismo servidor):

```markdown
![Diagrama de flujo](/images/diagrama-flujo.png)
```

### Buenas practicas para imagenes

1. **Usa URLs absolutas** para imagenes externas (CDN, almacenamiento propio)
2. **Incluye texto alternativo** descriptivo (`![descripcion]`)
3. **Formatos soportados:** PNG, JPEG, GIF, SVG, WebP
4. **Tamaño recomendado:** Maximo 1200px de ancho
5. **Para diagramas tecnicos:** Exporta como SVG o PNG de alta resolucion

### Imagenes en lecturas

```markdown
### Lectura: Estructuras de Datos

**Tipo:** reading
**Minutos estimados:** 20

Un arbol binario se estructura de la siguiente manera:

![Diagrama de arbol binario](https://cdn.koko.academy/diagrams/binary-tree.png)

Cada nodo tiene como maximo dos hijos: izquierdo y derecho.
```

### Imagenes en preguntas de examen

```markdown
### Examen: Identificacion de Estructuras

**Tipo:** exam
**Modalidad:** mcq
**Minutos estimados:** 10

Observa el siguiente diagrama y responde:

![Diagrama](https://cdn.koko.academy/diagrams/graph.png)

**Preguntas:**

1. ¿Que tipo de estructura de datos se muestra?
  - A) Arbol binario
  - B) Grafo dirigido
  - C) Lista enlazada
  - D) Pila
**Correcta:** B
```

---

## Tablas en Lecturas

Las tablas markdown se renderizan automaticamente:

```markdown
| Encabezado 1 | Encabezado 2 | Encabezado 3 |
|-------------|-------------|-------------|
| Celda 1     | Celda 2     | Celda 3     |
| Celda 4     | Celda 5     | Celda 6     |
```

La fila separadora (`|---|---|`) es obligatoria entre el encabezado y el cuerpo.

---

## Codigo con Resaltado de Sintaxis

Siempre especifica el lenguaje para coloreado de sintaxis:

````markdown
```c
int main() {
    return 0;
}
```

```python
def hola():
    print("Hola Mundo")
```
````

Lenguajes soportados: `c`, `python`, `javascript`, `typescript`, `java`, `go`, `rust`, `bash`, `sql`, `html`, `css`, `json`, `yaml`, y muchos mas (via highlight.js).

---

## Como se Compila un Curso

El proceso de compilacion de un archivo `.md` a un curso interactivo en Koko sigue estos pasos:

### Paso 1: Parseo del Markdown

El archivo `.md` es leido por `ParseMarkdownCourse()` en `apps/api/internal/ai/mdparser.go`.

1. **Deteccion de clases:** Busca `## Clase` (o `## Clase N:`) para dividir el contenido en clases.
2. **Deteccion de actividades:** Dentro de cada clase, busca `### <Tipo>:` para identificar actividades.
3. **Extraccion de metadatos:** Parsea lineas `**Clave:** valor` dentro de cada actividad.
4. **Parseo especifico:** Segun `**Tipo:**`, extrae campos adicionales (opciones, codigo, casos de prueba, etc.).
5. **Contenido libre:** El texto que no es metadata se convierte en enunciado o contenido de lectura.

### Paso 2: Conversion a Estructura de Datos

El parser produce un array de clases, cada una con:
```json
{
  "id": "slug-de-la-clase",
  "title": "Titulo de la Clase",
  "summary": "Resumen...",
  "activities": [
    {
      "type": "mcq",
      "title": "Titulo",
      "statement": ["Enunciado..."],
      "options": ["A", "B", "C", "D"],
      "correctIndexes": [1],
      "estimatedMinutes": 5
    }
  ]
}
```

### Paso 3: Insercion en el Catalogo

El resultado del parser se inserta en el catalogo de contenido (`content_catalog` en PostgreSQL) a traves del admin panel o propuesta de monitor.

### Paso 4: Publicacion

Un admin publica la version del catalogo. Los cursos publicados se sincronizan como:
- `LearningPath` → Ruta de aprendizaje
- `GuidedCourse` → Curso guiado
- `Module` → Modulo (por cada clase)
- `Lesson` → Leccion
- `ContentItem` → Cada actividad individual

### Paso 5: Renderizado en el Frontend

El frontend (`ActivityRenderer.tsx`) recibe cada `ContentItem` y:
1. Convierte el `statement` y `readingContent` de markdown a HTML
2. Renderiza LaTeX con KaTeX
3. Resalta codigo con highlight.js
4. Renderiza imagenes, tablas, listas, etc.
5. Muestra la UI interactiva segun el tipo de actividad

---

## Ejercicios Medibles sin IA

Para que los ejercicios sean **autoevaluables** (sin necesidad de IA ni revision humana), deben cumplir:

### Totalmente Autoevaluables

| Tipo | Por que |
|------|---------|
| `mcq` | Respuesta de opcion unica. Comparacion exacta. |
| `true_false` | Solo dos opciones. Comparacion exacta. |
| `matching` | Conexiones predefinidas. El sistema verifica todas. |
| `fill_blank` | Palabras exactas. Comparacion case-insensitive. |
| `output_prediction` | Salida exacta. Comparacion normalizada. |
| `code` | Ejecucion en sandbox contra casos de prueba. |
| `lab` | Igual que code, con cuota de ejecucion. |
| `exam` (mcq) | Multiples preguntas de opcion multiple. |

### Parcialmente Autoevaluables

| Tipo | Limitacion |
|------|-----------|
| `short_answer` | El sistema muestra la respuesta esperada. El estudiante **autoevalua**. Solo usar para respuestas de UNA palabra o valor numerico. |
| `forum` | El estudiante marca como completado. Los monitores pueden verificar participacion real. |
| `project` | El estudiante autoevalua su progreso. Los monitores revisan entregables. |

### No Autoevaluables (EVITAR)

| Situacion | Alternativa |
|-----------|------------|
| "Explica con tus palabras..." | Usa `forum` para discusion o `reading` para contenido |
| "Escribe un ensayo sobre..." | Usa `project` con revision de monitor |
| "Cual es tu opinion sobre..." | Usa `forum` |
| "Justifica tu respuesta..." (en short_answer) | Convierte a `mcq` con opciones de justificacion |
| Respuestas abiertas o personales | No hay forma de verificarlas automaticamente |

### Regla de Oro

> Si no puedes escribir un test automatizado que determine si la respuesta es correcta, ese ejercicio NO deberia ser `short_answer`. Usa `mcq`, `fill_blank`, o `forum`.

---

## Orden de Actividades

Dentro de una clase, las actividades se procesan en el orden en que aparecen. La estructura tipica recomendada:

1. `### Lectura:` — Contenido teorico (conceptos nuevos)
2. `### Ejercicio:` (mcq) — Verificacion rapida de comprension
3. `### Ejercicio:` (fill_blank / matching / true_false) — Practica adicional
4. `### Ejercicio:` (output_prediction) — Prediccion de codigo
5. `### Ejercicio:` (code) — Practica de programacion
6. `### Foro:` — Discusion y participacion
7. `### Proyecto:` — Integracion de conocimientos
8. `### Examen:` — Evaluacion sumativa

---

## Reglas Importantes

1. **Separador `---`**: Debe haber un `---` entre la seccion de Objetivos/Habilidades y la primera clase.
2. **Clases**: Cada `## Clase N:` inicia una nueva clase. Todo pertenece a esa clase hasta la siguiente `## Clase`.
3. **Metadatos**: Los campos `**Clave:**` deben estar al inicio de cada actividad, ANTES del contenido libre.
4. **Tipo inferido**: Si no hay `**Tipo:**`, se infiere del encabezado (`Lectura` → reading, `Ejercicio` → code, `Foro` → forum).
5. **Respuestas concretas**: NO usar `short_answer` para respuestas abiertas o de opinion.
6. **`___palabra` en fill_blank**: La palabra despues de `___` define la respuesta y el ancho del campo.
7. **Imagenes**: Usar `![alt](url)`. URLs absolutas recomendadas.
8. **LaTeX**: Delimitadores `$$$...$$$`. KaTeX no soporta paquetes personalizados.
9. **Casos de prueba**: Formato `- Entrada: X -> Salida: Y` en una sola linea.
10. **Idioma**: Los metadatos (`**Tipo:**`, `**Pregunta:**`, etc.) deben usar los nombres exactos en español como se muestran en esta guia.
