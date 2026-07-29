# Guia de Formato Markdown para Cursos de Koko

Esta guia describe el formato exacto que debe seguir un archivo `.md` para crear un curso en Koko Academy. Usa esta guia como referencia para generar cursos compatibles con el parser automatico.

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

Contenido de la lectura en markdown. Soporta parrafos, codigo, tablas, etc.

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

## Tipos de Actividades

Cada actividad dentro de una clase comienza con `### Ejercicio:` o `### Lectura:` o `### Examen:` o `### Proyecto:` seguido del titulo.

### 1. Lectura (`reading`)

```markdown
### Lectura: Titulo de la Lectura

**Tipo:** reading
**Minutos estimados:** 25

Contenido en markdown. Soporta:
- Parrafos con **negritas**, *cursivas*, `codigo inline`
- Bloques de codigo con sintaxis:

```c
int main() {
    printf("Hola Mundo\n");
    return 0;
}
```

- Tablas:

| Columna A | Columna B |
|-----------|-----------|
| Dato 1    | Dato 2    |

- Citas:

> Esto es una cita textual

- Listas con `-` o `*`
- Separadores `---`
```

**Importante:** El contenido de la lectura va directamente despues de los metadatos, sin etiquetas `**Clave:**` adicionales. El parser toma todo lo que esta debajo de `**Minutos estimados:**` como contenido de lectura.

---

### 2. Multiple Choice (`mcq`)

```markdown
### Ejercicio: Titulo de la Pregunta

**Tipo:** mcq
**Minutos estimados:** 5
**Pregunta:** Texto completo de la pregunta. Puede incluir **negritas** y `codigo inline`.
**Opciones:**
- A) Texto de la opcion A
- B) Texto de la opcion B
- C) Texto de la opcion C
- D) Texto de la opcion D
**Correcta:** B
**Explicacion:** Explicacion de por que la respuesta correcta es B.
```

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `**Pregunta:**` | Si | El enunciado de la pregunta. |
| `**Opciones:**` | Si | Lista con formato `- A)`, `- B)`, etc. Minimo 2 opciones. |
| `**Correcta:**` | Si | Letra de la opcion correcta (A, B, C, D). |
| `**Explicacion:**` | No | Explicacion de la respuesta. |

---

### 3. Verdadero / Falso (`true_false`)

```markdown
### Ejercicio: Titulo del Verdadero/Falso

**Tipo:** true_false
**Minutos estimados:** 4
**Afirmacion:** El codigo `if (x = 5) { printf("hola"); }` nunca imprimira "hola".
**Correcta:** Falso
**Explicacion:** La asignacion `x = 5` devuelve 5, que es verdadero en C, por lo que siempre se imprime "hola".
```

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `**Afirmacion:**` | Si | La afirmacion a evaluar. |
| `**Correcta:**` | Si | `Verdadero` o `Falso` (o `True`/`False`). |
| `**Explicacion:**` | No | Por que es verdadero o falso. |

---

### 4. Prediccion de Salida (`output_prediction`)

El estudiante debe predecir la salida de un fragmento de codigo.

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
| `**Codigo:**` | Si | Bloque de codigo con lenguaje (```c, ```python, etc). |
| `**Salida correcta:**` | Si | La salida exacta del programa. |
| `**Explicacion:**` | No | Explicacion de la salida. |

**Importante:** El codigo debe estar en un bloque de codigo con lenguaje especificado para que se coloree correctamente.

---

### 5. Emparejar (`matching`)

```markdown
### Ejercicio: Emparejar Conceptos

**Tipo:** matching
**Minutos estimados:** 7
**Instrucciones:** Empareje cada elemento de la izquierda con su correspondiente de la derecha.
**Pares:**
- Izquierda: Bucle que se ejecuta al menos una vez | Derecha: do-while
- Izquierda: Bucle controlado por contador | Derecha: for
- Izquierda: Bucle con condicion de entrada | Derecha: while
```

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `**Instrucciones:**` | Si | Instrucciones para el estudiante. |
| `**Pares:**` | Si | Lista de pares con formato `Izquierda: texto | Derecha: texto`. |

**Nota:** El orden de las opciones derechas se aleatoriza para el estudiante.

---

### 6. Completar Huecos (`fill_blank`)

Hay dos formas de definir los huecos:

**Forma A: Con respuestas explicitas (recomendado para compatibilidad)**

```markdown
### Ejercicio: Completar el Codigo

**Tipo:** fill_blank
**Minutos estimados:** 5
**Texto con huecos:** Un bucle infinito se escribe como while (___), y se detiene con la instruccion ___.
**Respuestas correctas:** 1, break
```

**Forma B: Con respuestas inline (recomendado para mejor UX)**

```markdown
### Ejercicio: Completar el Codigo

**Tipo:** fill_blank
**Minutos estimados:** 5
**Texto con huecos:** Un bucle infinito se escribe como while (___1), y se detiene con la instruccion ___break.
```

En la forma B, la palabra despues de `___` es la respuesta esperada. El input se ajusta al ancho de la palabra. Si usas la forma B, no necesitas `**Respuestas correctas:**`.

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `**Texto con huecos:**` | Si | Texto con `___` (3+ guiones bajos) donde van los huecos. |
| `**Respuestas correctas:**` | No* | Respuestas separadas por coma. *Obligatorio si no usas la forma B. |

---

### 7. Respuesta Corta (`short_answer`)

**IMPORTANTE:** Este tipo de ejercicio NO puede verificar respuestas abiertas o de opinion. Solo debe usarse para preguntas con respuestas concretas y verificables. Ejemplos validos: definiciones, nombres de funciones, valores numericos especificos. NO usar para: "explica con tus propias palabras", ensayos, opiniones.

```markdown
### Ejercicio: Define un Concepto

**Tipo:** short_answer
**Minutos estimados:** 8
**Pregunta:** ¿Que es un compiler en programacion?
**Respuesta esperada:** Un compilador es un programa que traduce codigo fuente escrito en un lenguaje de alto nivel a codigo maquina o bytecode que puede ser ejecutado por una computadora.
**Explicacion:** Definicion estandar de compilador.
```

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `**Pregunta:**` | Si | La pregunta a responder. |
| `**Respuesta esperada:**` | Si | La respuesta correcta (se muestra al completar). |
| `**Explicacion:**` | No | Explicacion adicional. |

---

### 8. Ejercicio de Codigo (`code`)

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
**Casos de prueba adicionales:**
- Entrada: (sin entrada) -> Salida: Hola Mundo
```

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `**Lenguaje:**` | Si | `c` o `python`. |
| `**Enunciado:**` | Si | Descripcion del problema a resolver. |
| `**Salida esperada:**` | No | Salida esperada del programa. Puede ser multilinea. |
| `**Codigo inicial (opcional):**` | No | Codigo de punto de partida (bloque de codigo con lenguaje). |
| `**Explicacion:**` | No | Explicacion de la solucion. |
| `**Casos de prueba adicionales:**` | No | Casos extra. Formato: `- Entrada: X -> Salida: Y` |
| `**Perfil de ejecucion:**` | No | `minimal`, `posix`, `libs`, o `posix-libs`. Default: `minimal`. |
| `**Librerias:**` | No | Librerias adicionales separadas por coma. |

---

#### Detalle: Salida Esperada y Casos de Prueba

El sistema de validacion de codigo evalua el programa de los estudiantes de dos maneras, definidas por los campos `**Salida esperada:**` y `**Casos de prueba adicionales:**`.

1. **Salida esperada:**
   Define la ejecucion principal del programa (por ejemplo, cuando no recibe ningun input del usuario o tiene variables quemadas).
   - El sistema recompila el codigo y verifica si la salida del programa (stdout) coincide **exactamente** con este bloque, ignorando espacios en blanco al inicio o final de las lineas.
   - Si no declaras `**Casos de prueba adicionales:**`, la `**Salida esperada:**` se usa como el unico "Caso 1" de validacion.
   - Ideal para ejercicios introductorios (ej. "Hola Mundo") donde el alumno solo imprime un texto.

2. **Casos de prueba adicionales:**
   Permite definir multiples validaciones dinamicas alimentando la entrada estandar (stdin) del programa.
   - Formato estricto por linea: `- Entrada: <INPUT> -> Salida: <OUTPUT_ESPERADO>`
   - El parser usa la expresion regular `(?i)Entrada:\s*(.*?)\s*(?:->|→)\s*Salida:\s*(.*)`.
   - Puedes usar retrocomillas \` para envolver la entrada o salida si tienen caracteres especiales, el parser las removera automaticamente.
   - Si el codigo requiere inputs secuenciales, puedes separarlos por espacios en el campo `<INPUT>`.
   - **Limitacion del parser en .md:** Dado que el parser de markdown actual solo lee casos de prueba en una sola linea, las salidas multilinea complejas deben ser cargadas manualmente desde el editor de Koko, o bien estructurar el ejercicio para que la salida sea en una sola linea.

**Ejemplo completo:**
```markdown
### Ejercicio: Suma de dos numeros

**Tipo:** code
**Minutos estimados:** 15
**Lenguaje:** c
**Enunciado:** Escribe un programa que lea dos enteros y printee su suma en el formato "Suma: X".
**Codigo inicial (opcional):**
```c
#include <stdio.h>

int main() {
    int a, b;
    // Pide la entrada y suma
    return 0;
}
```
**Casos de prueba adicionales:**
- Entrada: 5 10 -> Salida: Suma: 15
- Entrada: -2 8 -> Salida: Suma: 6
- Entrada: 0 0 -> Salida: Suma: 0
```
*(Nota: Al tener casos de prueba configurados, el sistema inyectara automaticamente las Entradas a la ejecucion del programa y validara sus Salidas).*

---

### 9. Laboratorio (`lab`)

Igual que `code` pero con `**Tipo:** lab`. Generalmente mas complejo y con mas casos de prueba.

---

### 10. Examen (`exam`)

```markdown
### Examen: Evaluacion Final del Modulo

**Tipo:** exam
**Modalidad:** mcq
**Minutos estimados:** 25
**Preguntas:**

1. ¿Cual es el valor de verdad de la expresion `if (-5)` en C?
  - A) Falso, porque es negativo
  - B) Verdadero, porque es distinto de cero
  - C) Genera un error de compilacion
  - D) Depende del compilador
**Correcta:** B

2. ¿Que estructura garantiza al menos una ejecucion?
  - A) for
  - B) while
  - C) do-while
  - D) while(1)
**Correcta:** C
```

| Campo | Obligatorio | Descripcion |
|-------|-------------|-------------|
| `**Modalidad:**` | Si | `mcq` o `code`. |
| `**Preguntas:**` | Si | Lista numerada de preguntas. |

Cada pregunta tiene:
- Numero y enunciado
- Opciones con `- A)`, `- B)`, etc.
- `**Correcta:**` con la letra

---

### 11. Proyecto (`project`)

```markdown
### Proyecto: Simulador de Cola de Procesos

**Tipo:** project
**Minutos estimados:** 90

Descripcion del proyecto, objetivos, requerimientos funcionales, restricciones tecnicas, entregables esperados y criterios de evaluacion.
```

---

## Tablas en Lecturas

Las tablas markdown se renderizan automaticamente. Usa el formato estandar:

```markdown
| Encabezado 1 | Encabezado 2 | Encabezado 3 |
|-------------|-------------|-------------|
| Celda 1     | Celda 2     | Celda 3     |
| Celda 4     | Celda 5     | Celda 6     |
```

La fila separadora (`|---|---|`) es obligatoria entre el encabezado y el cuerpo.

---

## Codigo con Resaltado de Sintaxis

Siempre especifica el lenguaje en los bloques de codigo para obtener coloreado de sintaxis:

```markdown
```c
int main() {
    return 0;
}
```

```python
def hola():
    print("Hola Mundo")
```
```

Lenguajes soportados: `c`, `python`, `javascript`, `typescript`, `java`, `go`, `rust`, `bash`, `sql`, `html`, `css`, `json`, `yaml`, y muchos mas.

Si no se especifica lenguaje, el resaltado se detecta automaticamente.

---

## Formato de Texto

Dentro de lecturas, enunciados y preguntas:

| Formato | Sintaxis |
|---------|----------|
| Negrita | `**texto**` |
| Cursiva | `*texto*` |
| Codigo inline | `` `codigo` `` |
| Citas | `> texto de cita` |
| Listas | `- elemento` o `* elemento` |
| Separador | `---` |
| Titulos | `#`, `##`, `###` |

---

## Orden de Actividades

Dentro de una clase, las actividades se procesan en el orden en que aparecen. La estructura tipica es:

1. `### Lectura:` - Contenido teorico
2. `### Ejercicio:` - Practica (mcq, true_false, matching, fill_blank, short_answer, output_prediction)
3. `### Ejercicio:` - Mas practica
4. `### Ejercicio:` - Codigo (code o lab)
5. `### Proyecto:` - Proyecto integrador (opcional)
6. `### Examen:` - Evaluacion (opcional)

---

## Reglas Importantes

1. **Separador `---`**: Debe haber un `---` entre la seccion de Objetivos/Habilidades y la primera clase.
2. **Clases**: Cada `## Clase N:` inicia una nueva clase. Todo lo que sigue pertenece a esa clase hasta la siguiente `## Clase`.
3. **Metadatos**: Los campos como `**Tipo:**`, `**Minutos estimados:**`, `**Pregunta:**`, etc. deben estar al inicio de cada actividad, ANTES del contenido libre.
4. **Actividades sin `**Tipo:**`**: Si una actividad no tiene `**Tipo:**`, se infiere del tipo de encabezado (`Lectura` -> reading, `Ejercicio` con `**Pregunta:**` -> mcq, etc.).
5. **Respuestas abiertas**: NO usar `short_answer` para preguntas abiertas o de opinion. No hay forma de verificarlas automaticamente.
6. **`___palabra` en fill_blank**: La palabra despues de `___` define la respuesta esperada y el ancho del campo de entrada.
