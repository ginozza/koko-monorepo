import json
import uuid

def generate_id(prefix):
    return f"{prefix}-{uuid.uuid4().hex[:6]}"

course = {
  "id": "compilers-introduccion-a-compiladores-9lfe2",
  "title": "Introducción a Compiladores",
  "subtitle": "Descubre cómo un lenguaje de programación de alto nivel se transforma en instrucciones de código máquina a través de la magia del análisis léxico, sintáctico, semántico y la generación de código.",
  "domain": "compilers",
  "tier": "base",
  "status": "draft",
  "level": "intermediate",
  "whatYouWillLearn": [
    "Evolución histórica de la abstracción computacional",
    "Modelos de ejecución y traducción (Compilación vs Interpretación)",
    "Fases del compilador: Front-end y Back-end",
    "Análisis léxico, sintáctico y semántico",
    "Representación intermedia y optimización de código",
    "Implementación de componentes básicos de un compilador en C"
  ],
  "skills": ["compiladores", "c", "algoritmos", "arquitectura"],
  "classes": []
}

# CLASS 1
class1 = {
    "id": generate_id("class"),
    "title": "Fundamentos e Historia",
    "summary": "Establece los fundamentos teóricos y la evolución histórica de la traducción automática entre lenguajes abstractos y código máquina.",
    "activities": []
}

class1["activities"].extend([
    {
        "id": generate_id("act-c1-reading"),
        "title": "El problema de la comunicación con el hardware",
        "type": "reading",
        "readingContent": """## La brecha semántica entre humanos y máquinas

Para comprender la función fundamental de un **compilador**, es necesario definir primero los dos extremos del espectro de la programación: el **lenguaje máquina** y el **lenguaje de alto nivel**. Estos dos mundos representan formas completamente distintas de modelar y resolver problemas computacionales.

El **lenguaje máquina** es el único formato que un microprocesador físico puede entender, decodificar y ejecutar directamente. Consiste en secuencias interminables de dígitos binarios (0 y 1) que representan instrucciones específicas para los circuitos electrónicos del hardware. Desde la perspectiva humana, escribir programas complejos en lenguaje máquina es un proceso extremadamente tedioso, propenso a errores y profundamente dependiente de la arquitectura específica de cada procesador.

Por otro lado, un **lenguaje de alto nivel** es un sistema de notación estructurado y abstracto. Utiliza términos y conceptos cercanos a la lógica humana, las matemáticas y el lenguaje natural (como `if`, `while`, `function`) para describir un algoritmo. Los lenguajes de alto nivel permiten a los ingenieros enfocarse en la resolución del problema y el diseño del sistema, ignorando los detalles minúsculos de cómo se gestiona la memoria o cómo se mueven los bits dentro de los registros del procesador.

Como los procesadores son entidades puramente eléctricas e incapaces de interpretar directamente conceptos abstractos como una "variable" o un "bucle", surge la necesidad imperativa de un traductor. Aquí es donde entra en juego el compilador: un puente que convierte las instrucciones abstractas y legibles por humanos en el código máquina ejecutable que la computadora requiere. 

### El nacimiento de la traducción automática

En los albores de la informática, los pioneros escribían sus programas conectando cables físicos o perforando tarjetas. Posteriormente, pasaron a escribir directamente en lenguaje máquina o ensamblador. 
Fue en **1952** cuando la matemática y contralmirante **Grace Hopper** desarrolló el sistema **A-0**, introduciendo por primera vez el concepto de traducción automática de especificaciones matemáticas hacia código ejecutable. Su visión era revolucionaria: los programas debían escribirse en un lenguaje que los humanos pudieran entender fácilmente.

Más tarde, en **1957**, el equipo liderado por **John Backus** en **IBM** presentó el primer compilador comercial completo para el lenguaje **Fortran** (Formula Translation). Este compilador no solo traducía el código, sino que demostró un hito fundamental: el código generado por la máquina podía ser tan eficiente y rápido como el escrito a mano por los mejores expertos en lenguaje ensamblador. Esto demostró la viabilidad técnica y comercial de los lenguajes de alto nivel, cambiando el curso del desarrollo de software para siempre."""
    },
    {
        "id": generate_id("act-c1-mcq"),
        "title": "Ejercicio 1",
        "type": "mcq",
        "prompt": "¿Cuál fue el hito técnico principal demostrado por el compilador de Fortran en 1957?",
        "options": [
            "La invención de los primeros circuitos integrados basados en silicio.",
            "La viabilidad de generar código máquina optimizado de forma automática que rivalizaba con el código escrito a mano.",
            "El reemplazo definitivo de las operaciones aritméticas por lógica puramente booleana.",
            "La automatización del almacenamiento de datos en memorias magnéticas."
        ],
        "correctIndexes": [1],
        "optionExplanations": [
            "Los circuitos integrados no fueron inventados por el compilador Fortran.",
            "Correcto. El compilador de Fortran demostró que la traducción automática podía producir código muy eficiente, lo que impulsó la adopción de lenguajes de alto nivel.",
            "Falso. Fortran estaba altamente enfocado en operaciones aritméticas (Formula Translation).",
            "Falso. Esto no está relacionado con el hito del compilador."
        ]
    },
    {
        "id": generate_id("act-c1-reading"),
        "title": "Tipos de traductores: Compiladores e Intérpretes",
        "type": "reading",
        "readingContent": """## Modelos de ejecución de lenguajes

En la informática, un **traductor** es cualquier herramienta de software que toma un texto escrito en un *lenguaje origen* (source language) y lo convierte en un texto equivalente o acciones en un *lenguaje destino* (target language). Dentro de esta categoría general, existen dos enfoques predominantes para ejecutar lenguajes de alto nivel: la **compilación** y la **interpretación**.

### El Compilador
Un **compilador** es un traductor que procesa un programa fuente de alto nivel en su totalidad y de forma *estática* antes de que el programa comience a ejecutarse. 
El flujo de un compilador clásico es:
1. Lee todo el código fuente.
2. Analiza la sintaxis y la semántica.
3. Genera un archivo binario ejecutable (código máquina) específico para el sistema operativo y la arquitectura de hardware destino.

La ventaja principal de la compilación es el **rendimiento**. Como todo el análisis se realiza una única vez por parte del desarrollador, el programa resultante se ejecuta directamente sobre el hardware sin ninguna sobrecarga de traducción. Lenguajes como C, C++ y Go utilizan este modelo, siendo ideales para sistemas operativos, motores gráficos y aplicaciones de alto rendimiento.

### El Intérprete
Por el contrario, un **intérprete** es un entorno que lee, analiza y ejecuta el código fuente instrucción por instrucción en *tiempo real*. No se genera ningún archivo binario ejecutable independiente.
El flujo de un intérprete es:
1. Lee una línea o bloque de código.
2. La analiza.
3. La ejecuta inmediatamente.
4. Repite el proceso.

La ventaja clave de la interpretación es la **portabilidad y flexibilidad**. Un script de Python o JavaScript puede ejecutarse en Windows, macOS o Linux sin modificaciones, siempre que la máquina anfitriona tenga el intérprete instalado. Además, facilita el desarrollo interactivo (como los entornos REPL). La desventaja es que el proceso de traducción en tiempo de ejecución consume ciclos de CPU, lo que hace que los programas interpretados suelan ser más lentos.

### Modelos Híbridos y Máquinas Virtuales
Hoy en día, la distinción pura rara vez se mantiene. Tecnologías como Java o C# utilizan un modelo híbrido. El código fuente primero se *compila* a una representación intermedia llamada **bytecode**. Luego, una **Máquina Virtual** (como la JVM) *interpreta* o *compila Just-In-Time (JIT)* ese bytecode en la máquina destino. Esto ofrece un balance excepcional entre portabilidad y rendimiento nativo."""
    },
    {
        "id": generate_id("act-c1-tf"),
        "title": "Ejercicio 2",
        "type": "true_false",
        "prompt": "Un compilador puro traduce y ejecuta el programa instrucción por instrucción en tiempo real.",
        "trueFalseAnswer": False,
        "explicitExplanation": "Falso. Es el intérprete quien traduce y ejecuta instrucción por instrucción en tiempo real. Un compilador puro traduce todo el programa de manera estática antes de la ejecución y genera un archivo ejecutable."
    },
    {
        "id": generate_id("act-c1-reading"),
        "title": "La arquitectura Pipeline",
        "type": "reading",
        "readingContent": """## El diseño modular de un compilador moderno

A medida que los lenguajes de programación se volvieron más complejos y las arquitecturas de hardware más diversas, escribir un compilador monolítico (donde el código fuente se traduce directamente a código máquina en un solo paso acoplado) se volvió insostenible. Para resolver esto, la ingeniería de software introdujo la arquitectura de **tubería (pipeline)**.

La arquitectura de pipeline divide el proceso de compilación en una serie de fases secuenciales, especializadas e independientes. Cada fase toma la salida de la fase anterior, la procesa y la pasa a la siguiente. 

Conceptualmente, este pipeline se divide en dos mitades fundamentales: el **Front-end** y el **Back-end**.

### Front-end (Análisis)
El Front-end interactúa directamente con el lenguaje fuente (C, Python, Java). Su responsabilidad es entender el programa, verificar que sea válido y extraer su significado lógico.
El Front-end es **dependiente del lenguaje fuente** pero completamente **independiente del hardware destino**. Si el programador comete un error de sintaxis (olvida un punto y coma) o un error de semántica (suma un número y un texto), es el Front-end quien debe detectarlo y mostrar un mensaje de error claro.
El resultado del Front-end es una **Representación Intermedia (IR)**, que es una versión estandarizada del código que ya no depende de la sintaxis específica del lenguaje original.

### Back-end (Síntesis)
El Back-end toma la Representación Intermedia generada por el Front-end y se encarga de transformarla en el código de bajo nivel o código máquina final.
El Back-end es **independiente del lenguaje fuente** pero **dependiente de la arquitectura de hardware destino** (x86, ARM, RISC-V). Su trabajo incluye optimizar el código para que consuma menos memoria o se ejecute más rápido, asignar el uso de registros del procesador y finalmente emitir los binarios ejecutables.

### La ventaja del diseño desacoplado
Esta separación (Front-end -> IR -> Back-end) es el secreto del éxito de infraestructuras como **LLVM**. Si quieres crear un nuevo lenguaje, solo necesitas programar el Front-end que traduzca tu sintaxis a la IR de LLVM. Inmediatamente, heredas todo el poder del Back-end de LLVM, que ya sabe cómo optimizar esa IR y compilarla para docenas de procesadores distintos, ahorrando años de trabajo de ingeniería."""
    },
    {
        "id": generate_id("act-c1-code"),
        "title": "Ejercicio 3: Identificador de plataforma",
        "type": "code",
        "language": "c",
        "prompt": "En C, podemos usar macros del preprocesador (el paso previo a la compilación) para adaptar el código a diferentes plataformas. Implementa un programa que reciba por entrada estándar una cadena que simula un flag de compilación ('WIN', 'LINUX' o 'MAC') e imprima en consola 'Compilando para Windows', 'Compilando para Linux' o 'Compilando para MacOS' según corresponda. Si recibe algo distinto, imprime 'Plataforma desconocida'.",
        "starterCode": "#include <stdio.h>\n#include <string.h>\n\nint main() {\n    char os[20];\n    // Leer la entrada\n    scanf(\"%19s\", os);\n    \n    // Tu codigo aqui\n    \n    return 0;\n}",
        "testCases": [
            {
                "id": "tc1",
                "input": "WIN",
                "expectedOutput": "Compilando para Windows"
            },
            {
                "id": "tc2",
                "input": "LINUX",
                "expectedOutput": "Compilando para Linux",
                "hidden": True
            },
            {
                "id": "tc3",
                "input": "MAC",
                "expectedOutput": "Compilando para MacOS",
                "hidden": True
            },
            {
                "id": "tc4",
                "input": "ANDROID",
                "expectedOutput": "Plataforma desconocida"
            }
        ]
    }
])
course["classes"].append(class1)

# CLASS 2
class2 = {
    "id": generate_id("class"),
    "title": "Fases del Front-end: Análisis Lexico y Sintáctico",
    "summary": "Estudio de cómo el compilador descompone el texto fuente en tokens y valida su estructura gramatical mediante árboles de sintaxis abstracta.",
    "activities": []
}

class2["activities"].extend([
    {
        "id": generate_id("act-c2-reading"),
        "title": "El Analizador Léxico (Lexer)",
        "type": "reading",
        "readingContent": """## El primer paso: Análisis Léxico

Cuando le pasas un archivo `.c` o `.py` al compilador, este no ve palabras clave, funciones ni variables; ve únicamente una larga y continua secuencia de caracteres de texto (incluyendo espacios, tabulaciones y saltos de línea). El primer paso del Front-end es dar sentido a este flujo de caracteres crudos.

Esta fase se denomina **Análisis Léxico** y es llevada a cabo por un componente llamado **Scanner** o **Lexer**.

La tarea del Lexer es leer los caracteres del archivo de entrada uno por uno y agruparlos en unidades con significado lógico conocidas como **tokens**. Un token es la unidad atómica de información para el compilador, comparable a una palabra en el lenguaje humano.

### Componentes de un Token
Cuando el Lexer identifica un patrón válido, emite un token que generalmente contiene dos partes:
1. **Tipo de token:** Una categoría (ej. `KEYWORD`, `IDENTIFIER`, `NUMBER`, `OPERATOR`).
2. **Valor (Lexema):** La cadena exacta de caracteres que formó el token en el código fuente.

Por ejemplo, dada la línea de código `int suma = 42;`, el Lexer ignorará los espacios en blanco y producirá la siguiente secuencia de tokens:
- `<KEYWORD, "int">`
- `<IDENTIFIER, "suma">`
- `<OPERATOR, "=">`
- `<NUMBER, "42">`
- `<SYMBOL, ";">`

### Expresiones Regulares
Para identificar estos patrones de manera eficiente, los analizadores léxicos se basan matemáticamente en las **Expresiones Regulares** y los **Autómatas Finitos Deterministas (DFA)**. Se definen reglas precisas para cada tipo de token. Por ejemplo, la regla para un identificador (nombre de variable) suele ser "una letra o guion bajo, seguido de cero o más letras, números o guiones bajos".

Además de generar tokens, el Lexer tiene la responsabilidad secundaria de limpiar el código, descartando silenciosamente los espacios en blanco redundantes y los comentarios, ya que estos elementos están destinados únicamente a los humanos y no tienen impacto en la ejecución del programa."""
    },
    {
        "id": generate_id("act-c2-fb"),
        "title": "Ejercicio 1",
        "type": "fill_blank",
        "prompt": "El analizador léxico agrupa la secuencia de caracteres del código fuente en unidades mínimas con significado llamadas ___.",
        "blankAnswer": "tokens",
        "explicitExplanation": "Los tokens son las unidades atómicas producidas por el Lexer, como palabras clave, identificadores, números o símbolos."
    },
    {
        "id": generate_id("act-c2-reading"),
        "title": "El Analizador Sintáctico (Parser)",
        "type": "reading",
        "readingContent": """## Análisis Sintáctico y Gramáticas

Una vez que el Lexer ha convertido el código fuente en una secuencia limpia de tokens, es el turno del **Analizador Sintáctico** (también conocido como **Parser**). 

Tener palabras válidas (tokens) no garantiza que la oración tenga sentido estructural. Por ejemplo, en español, "El perro corre rápido" es sintácticamente correcto, pero "rápido perro El corre" rompe las reglas gramaticales, a pesar de que todas las palabras son válidas. De la misma manera, la secuencia de tokens `<IDENTIFIER> <NUMBER> <KEYWORD>` rara vez será un código válido.

El objetivo del Parser es validar que la secuencia de tokens siga estrictamente las reglas gramaticales del lenguaje de programación. Para lograrlo, los lenguajes de programación se definen utilizando **Gramáticas Libres de Contexto** (CFG, por sus siglas en inglés), usualmente expresadas en la forma de Backus-Naur (BNF).

### El Árbol de Sintaxis Abstracta (AST)

A medida que el Parser verifica la estructura gramatical del programa, construye una representación en memoria de esta estructura. Esta representación es una estructura de datos de árbol llamada **Árbol de Sintaxis Abstracta (AST)**.

El AST es un hito crucial en la compilación. Representa la lógica jerárquica de las operaciones eliminando todos los elementos de puntuación y sintaxis redundante (como paréntesis, llaves y puntos y comas) que solo existían para guiar al Parser.

Por ejemplo, para la expresión `x = (2 + 3) * y;`, el AST tendría:
- Un nodo raíz que representa la **Asignación** (`=`).
- El hijo izquierdo sería el identificador `x`.
- El hijo derecho sería un nodo de **Multiplicación** (`*`).
  - El hijo izquierdo de la multiplicación sería un nodo de **Suma** (`+`) con hijos `2` y `3`.
  - El hijo derecho de la multiplicación sería el identificador `y`.

El AST refleja de manera prístina el orden de precedencia de los operadores. La suma está encapsulada dentro de la multiplicación, asegurando que se evalúe primero, exactamente como lo indican los paréntesis en el código original."""
    },
    {
        "id": generate_id("act-c2-mcq"),
        "title": "Ejercicio 2",
        "type": "mcq",
        "prompt": "¿Cuál es la principal diferencia entre el código fuente original y el Árbol de Sintaxis Abstracta (AST)?",
        "options": [
            "El AST es un archivo binario ejecutable mientras que el código fuente es texto plano.",
            "El AST elimina elementos de puntuación redundantes y representa la estructura lógica jerárquica de las operaciones.",
            "El AST contiene el código traducido al lenguaje ensamblador del hardware destino.",
            "No hay diferencia; el AST es simplemente el código fuente guardado en un array bidimensional."
        ],
        "correctIndexes": [1],
        "optionExplanations": [
            "Falso. El AST es una estructura de datos en memoria, no un archivo binario ejecutable.",
            "Correcto. El AST refleja la jerarquía de las operaciones y descarta los detalles puramente sintácticos como paréntesis o puntos y comas.",
            "Falso. El AST sigue siendo una representación abstracta del Front-end, el ensamblador lo genera el Back-end.",
            "Falso."
        ]
    },
    {
        "id": generate_id("act-c2-reading"),
        "title": "Manejo de Errores en el Front-end",
        "type": "reading",
        "readingContent": """## Resiliencia y Manejo de Errores

Una de las características más importantes de un compilador moderno comercial, como GCC, Clang o el compilador de Rust, no es solo cómo manejan el código correcto, sino cómo reaccionan ante el código incorrecto.

Cuando un programador está trabajando, la mayor parte del tiempo el código fuente contiene errores. El proceso de desarrollo es iterativo. Si el compilador simplemente se detuviera (panic) al encontrar el primer error, el programador tendría que compilar decenas de veces para solucionar los problemas uno por uno.

### Estrategias de Recuperación
Para ofrecer una mejor experiencia de desarrollo, el Front-end implementa **estrategias de recuperación de errores**, especialmente durante el análisis sintáctico.

1. **Modo pánico (Panic-mode recovery):** Cuando el Parser encuentra un token inesperado, descarta tokens silenciosamente hasta encontrar un token seguro de sincronización (como un punto y coma o una llave de cierre). Esto permite al compilador "resincronizarse" y continuar analizando el resto del archivo para encontrar más errores.
2. **Producciones de error:** Los diseñadores del compilador anticipan errores comunes (como usar `=` en lugar de `==` en un condicional) e incluyen reglas gramaticales específicas para estos errores. Así, en lugar de un mensaje críptico, el compilador puede decir: "Parece que usaste asignación en lugar de comparación, ¿quisiste decir `==`?".
3. **Inserción/Borrado:** El Parser puede intentar insertar o borrar un token hipotético (como un punto y coma faltante) para ver si eso arregla temporalmente el árbol sintáctico y le permite continuar.

Un AST bien diseñado también incluye metadatos de posicionamiento espacial. Cada nodo del árbol guarda la línea y la columna exactas del archivo fuente de donde provino. De esta manera, cuando ocurre un error en fases posteriores, el compilador puede trazar flechas precisas en la terminal indicando exactamente dónde se equivocó el desarrollador."""
    },
    {
        "id": generate_id("act-c2-code"),
        "title": "Ejercicio 3: Mini Tokenizer",
        "type": "code",
        "language": "c",
        "prompt": "Implementa un programa en C que simule un analizador léxico muy simple. El programa recibirá una expresión aritmética simple sin espacios (por ejemplo, '12+45*3'). Debe recorrer la cadena e imprimir cada token detectado en una nueva línea. Los números deben imprimirse precedidos por 'NUM: ' y los operadores por 'OP: '. Asume que solo hay números de múltiples dígitos y los operadores '+', '-', '*', '/'.",
        "starterCode": "#include <stdio.h>\n#include <ctype.h>\n#include <string.h>\n\nint main() {\n    char input[100];\n    scanf(\"%99s\", input);\n    int i = 0;\n    while(input[i] != '\\0') {\n        // Tu codigo aqui\n    }\n    return 0;\n}",
        "testCases": [
            {
                "id": "tc1",
                "input": "12+45*3",
                "expectedOutput": "NUM: 12\nOP: +\nNUM: 45\nOP: *\nNUM: 3"
            },
            {
                "id": "tc2",
                "input": "8/2-1",
                "expectedOutput": "NUM: 8\nOP: /\nNUM: 2\nOP: -\nNUM: 1",
                "hidden": True
            },
            {
                "id": "tc3",
                "input": "999",
                "expectedOutput": "NUM: 999",
                "hidden": True
            }
        ]
    }
])
course["classes"].append(class2)

# CLASS 3
class3 = {
    "id": generate_id("class"),
    "title": "Análisis Semántico y Simbolos",
    "summary": "Explora cómo el compilador valida el significado y la coherencia del programa mediante reglas de tipado y la gestión de la tabla de símbolos.",
    "activities": []
}

class3["activities"].extend([
    {
        "id": generate_id("act-c3-reading"),
        "title": "El Análisis Semántico",
        "type": "reading",
        "readingContent": """## Validando el significado del programa

Superar el análisis sintáctico y obtener un Árbol de Sintaxis Abstracta (AST) no significa que el programa tenga sentido. La fase de **Análisis Semántico** es el último paso del Front-end y se encarga de verificar que las reglas lógicas y de contexto del lenguaje de programación se respeten rigurosamente.

Mientras que la sintaxis responde a la pregunta "¿está la oración bien escrita?", la semántica responde a "¿tiene sentido esta oración?". 

Por ejemplo, considera el siguiente código:
```c
int a = 10;
a = a + "hola";
```
Sintácticamente, este código es perfecto. Es una asignación válida donde el lado derecho es una operación de suma entre un identificador y una cadena. El AST se construirá sin problemas. Sin embargo, **semánticamente** es un error flagrante en lenguajes fuertemente tipados como C: no puedes sumar un entero y una cadena de texto.

El analizador semántico recorre el AST realizando validaciones cruciales:
- **Verificación de tipos (Type Checking):** Asegura que los operadores reciban operandos compatibles y que los retornos de las funciones coincidan con sus firmas.
- **Chequeo de flujo de control:** Verifica que directivas como `break` o `continue` existan únicamente dentro de un bucle, o que una función declarada para retornar un valor siempre alcance una sentencia `return`.
- **Verificación de declaraciones:** Asegura que variables y funciones hayan sido declaradas antes de ser usadas.

Si el analizador semántico completa su recorrido sobre el AST sin arrojar errores, el compilador tiene la certeza absoluta de que el programa es lógicamente sólido de acuerdo a las reglas estáticas del lenguaje."""
    },
    {
        "id": generate_id("act-c3-sa"),
        "title": "Ejercicio 1",
        "type": "short_answer",
        "prompt": "¿Qué proceso del análisis semántico se asegura de que las operaciones matemáticas se realicen entre tipos de datos compatibles (ej. no sumar enteros con strings)?",
        "shortAnswer": "verificacion de tipos",
        "explicitExplanation": "La verificación de tipos (type checking) es el proceso principal del analizador semántico que valida la coherencia en el uso de los tipos de datos."
    },
    {
        "id": generate_id("act-c3-reading"),
        "title": "La Tabla de Símbolos",
        "type": "reading",
        "readingContent": """## El cerebro del contexto: La Tabla de Símbolos

Para que el analizador semántico pueda realizar su trabajo, necesita recordar mucha información sobre las entidades que el programa define. Por ejemplo, cuando ve el identificador `a` en la línea 500, necesita saber si `a` es un entero, un arreglo, una función o una clase, y en qué parte de la memoria estará ubicado. 

Toda esta información vital se almacena en la **Tabla de Símbolos**, la estructura de datos más importante durante la compilación.

La Tabla de Símbolos actúa como una base de datos interna para el compilador. Cada vez que el analizador detecta una declaración (por ejemplo, `float temperatura;`), inserta una nueva entrada en la tabla. 

### Información almacenada
Por cada símbolo (identificador), la tabla típicamente guarda:
- **Nombre:** El identificador léxico (ej. `temperatura`).
- **Tipo de dato:** Si es entero, flotante, puntero, etc.
- **Categoría:** Si es una variable local, una variable global, un parámetro de función, un nombre de función o una constante.
- **Ámbito (Scope):** El bloque de código donde la variable tiene validez.
- **Dirección de memoria / Offset:** Información crucial para la fase de síntesis (Back-end) para saber dónde alojar y buscar el valor en tiempo de ejecución.

### Implementación y Ámbitos
Dado que el compilador consultará la Tabla de Símbolos miles de veces por segundo, su implementación suele basarse en **Tablas Hash** para garantizar tiempos de búsqueda promedio de O(1). 

Además, los lenguajes modernos tienen reglas de visibilidad (scopes). Una variable declarada dentro de una función no existe fuera de ella. Para manejar esto, la Tabla de Símbolos suele estar estructurada como una pila de tablas hash o un árbol, reflejando el anidamiento de los bloques de código. Cuando se sale de un bloque (ej. al llegar a la llave de cierre `}`), la tabla de símbolos descarta los símbolos locales, liberando memoria y asegurando que las reglas de alcance se respeten."""
    },
    {
        "id": generate_id("act-c3-mcq"),
        "title": "Ejercicio 2",
        "type": "mcq",
        "prompt": "¿Por qué la Tabla de Símbolos debe tener soporte para manejar jerarquías o pilas de scopes (ámbitos)?",
        "options": [
            "Porque permite que diferentes variables en distintas funciones puedan usar el mismo nombre sin interferir entre sí (reglas de visibilidad).",
            "Porque la memoria RAM física de las computadoras modernas está organizada en forma de pila estructurada.",
            "Para poder almacenar matrices multidimensionales y punteros dobles en un solo registro hash.",
            "Para garantizar que todas las variables globales se guarden en el caché L1 del procesador."
        ],
        "correctIndexes": [0],
        "optionExplanations": [
            "Correcto. El manejo jerárquico permite resolver conflictos de nombres respetando los scopes locales de cada bloque.",
            "Falso. Esto no tiene que ver con la estructura física de la RAM.",
            "Falso.",
            "Falso."
        ]
    },
    {
        "id": generate_id("act-c3-reading"),
        "title": "Manejo de Coerciones (Casting)",
        "type": "reading",
        "readingContent": """## Adaptación automática: Coerción de Tipos

Uno de los problemas más fascinantes que resuelve el Análisis Semántico es la interacción entre tipos de datos numéricos distintos. 

Observa esta operación común en C o Java:
```c
float resultado = 5 + 3.14;
```
Aquí tenemos un número entero (`5`) sumándose con un número de punto flotante (`3.14`). A nivel de hardware de CPU, los enteros y los flotantes se almacenan en la memoria utilizando estándares binarios completamente diferentes (Complemento a 2 vs. IEEE 754) y se procesan en unidades aritméticas distintas dentro del chip. Por lo tanto, el hardware no puede sumarlos directamente.

### Promoción implícita (Coerción)
Cuando el analizador semántico evalúa el AST y encuentra esta operación mixta, aplica una técnica llamada **coerción de tipos** o conversión implícita.

El compilador decide automáticamente transformar el dato menos preciso al formato del dato más preciso para no perder información. En este caso, modifica sutilmente el AST insertando un nodo de conversión artificial, de modo que el `5` entero se transforme en el `5.0` flotante antes de ejecutar la suma. 

El AST transformado indicaría: "Convierte el entero 5 a float, luego suma ese float con 3.14, y asigna el float resultante a la variable resultado".

### Tipado Fuerte vs. Tipado Débil
Las reglas de coerción definen gran parte de la "personalidad" de un lenguaje.
Lenguajes fuertemente tipados (como Rust o Go) prohíben la mayoría de las conversiones implícitas, obligando al programador a escribir explícitamente `float(5) + 3.14`. Esto previene errores sutiles.
En cambio, lenguajes de tipado dinámico y débil (como JavaScript) aplican coerciones extremadamente agresivas e inusuales (como `5 + "3" = "53"` o `[] + {} = "[object Object]"`). 

El analizador semántico es el juez que aplica este conjunto de reglas, garantizando que cuando el AST pase al Back-end, todas las operaciones tengan operandos compatibles listos para generar instrucciones máquina precisas."""
    },
    {
        "id": generate_id("act-c3-code"),
        "title": "Ejercicio 3: Validador de Tipos Simple",
        "type": "code",
        "language": "c",
        "prompt": "Simula un pequeño analizador de tipos. El programa recibe por entrada dos cadenas que representan los tipos de dos operandos ('INT', 'FLOAT' o 'STRING') y un operador ('+', '-', '*'). Si la operación es válida, imprime el tipo resultante ('INT', 'FLOAT', o 'STRING'). Si es inválida, imprime 'ERROR SEMANTICO'.\nReglas:\n- INT +,-,* INT = INT\n- FLOAT +,-,* FLOAT = FLOAT\n- INT y FLOAT mixtos en +,-,* = FLOAT\n- STRING + STRING = STRING\n- Cualquier otra combinación con STRING (o restas/multiplicaciones de strings) genera 'ERROR SEMANTICO'.",
        "starterCode": "#include <stdio.h>\n#include <string.h>\n\nint main() {\n    char tipo1[10], op[2], tipo2[10];\n    scanf(\"%s %s %s\", tipo1, op, tipo2);\n    \n    // Tu codigo aqui\n    \n    return 0;\n}",
        "testCases": [
            {
                "id": "tc1",
                "input": "INT + FLOAT",
                "expectedOutput": "FLOAT"
            },
            {
                "id": "tc2",
                "input": "STRING * INT",
                "expectedOutput": "ERROR SEMANTICO",
                "hidden": True
            },
            {
                "id": "tc3",
                "input": "STRING + STRING",
                "expectedOutput": "STRING",
                "hidden": True
            },
            {
                "id": "tc4",
                "input": "INT * INT",
                "expectedOutput": "INT"
            }
        ]
    }
])
course["classes"].append(class3)

# CLASS 4
class4 = {
    "id": generate_id("class"),
    "title": "Síntesis y Optimización de Código",
    "summary": "Estudio del Back-end: la abstracción de la Representación Intermedia, las transformaciones de optimización algorítmica y la generación del ensamblador final.",
    "activities": []
}

class4["activities"].extend([
    {
        "id": generate_id("act-c4-reading"),
        "title": "La Representación Intermedia (IR)",
        "type": "reading",
        "readingContent": """## El puente estandarizado: IR

Con el Árbol de Sintaxis Abstracta (AST) validado y anotado semánticamente, el compilador está listo para la fase de síntesis (Back-end). Sin embargo, traducir un AST complejo directamente a la arquitectura de instrucciones de un procesador moderno (ISA) es extremadamente difícil.

En su lugar, el compilador "aplana" el AST transformándolo en una **Representación Intermedia (IR)**. 
La IR es un lenguaje interno, formal y matemático. Es de más bajo nivel que el código fuente C o Python, pero de mayor nivel que el código ensamblador de la máquina real.

### Código de Tres Direcciones
Un formato muy popular para la IR es el **Código de Tres Direcciones (TAC - Three-Address Code)**. 
En TAC, cada instrucción es atómica y contiene como máximo tres operandos: dos fuentes y un destino. Esto simula cómo funcionan realmente los registros de la CPU, forzando a que las expresiones complejas se dividan en pasos simples utilizando variables temporales infinitas que el propio compilador crea.

Por ejemplo, la expresión del AST `a = (b + c) * d;` se aplanaría en la IR como:
```text
t1 = b + c
t2 = t1 * d
a = t2
```
Aquí, `t1` y `t2` son variables temporales virtuales.

### Ventajas del diseño basado en IR
Al llevar todos los programas a este formato estandarizado TAC, el Back-end puede razonar lógicamente sobre el flujo de los datos y la vida útil de las variables sin preocuparse de si el código original era un bucle `for` de C o una list comprehension de Python.
Además, permite aplicar **optimizaciones universales**. Si el optimizador de IR descubre una manera de acortar el código de Tres Direcciones, todos los lenguajes que compartan este Back-end (como todos los lenguajes que usan LLVM) se beneficiarán instantáneamente de esa mejora de rendimiento."""
    },
    {
        "id": generate_id("act-c4-op"),
        "title": "Ejercicio 1",
        "type": "output_prediction",
        "prompt": "Dado el siguiente programa, predice cómo se vería la línea final del Código de Tres Direcciones (TAC) que asigna a `x`. (Las variables temporales son t1, t2...)\n\nExpresión: x = y * 2 + z * 3",
        "predictionCode": "t1 = y * 2\nt2 = z * 3\n__ = __ + __",
        "predictionOutput": "x = t1 + t2",
        "explicitExplanation": "La expresión completa se desglosa creando temporales para cada multiplicación. Al final, se suman los dos temporales (t1 y t2) y el resultado se asigna a x, logrando el límite de tres direcciones por instrucción."
    },
    {
        "id": generate_id("act-c4-reading"),
        "title": "Optimizaciones independientes de la máquina",
        "type": "reading",
        "readingContent": """## El arte de la optimización automática

Una vez que el programa está en formato IR, el optimizador (Middle-end) comienza su trabajo. Su objetivo es transformar la IR en otra IR equivalente pero más eficiente: que ocupe menos espacio en memoria o se ejecute más rápido.

La regla de oro de la optimización es: **Jamás se debe alterar el comportamiento observable del programa**.

El código que escriben los humanos suele priorizar la legibilidad y el mantenimiento, lo que a menudo introduce redundancias para la CPU. El optimizador las detecta mediante algoritmos de análisis de flujo de control (CFA) y flujo de datos (DFA).

### Técnicas clásicas de optimización

1. **Propagación de Constantes y Plegado (Constant Folding):**
   Si el compilador detecta una expresión cuyos operandos son conocidos en tiempo de compilación (ej. `x = 60 * 60 * 24`), resuelve la operación él mismo y reemplaza la línea por `x = 86400`. El procesador del usuario jamás tendrá que hacer esa multiplicación.

2. **Eliminación de Código Muerto (Dead Code Elimination):**
   Instrucciones o variables calculadas cuyo resultado nunca es usado, o bloques de código condicional que jamás podrán cumplirse (ej. `if (false)`), son completamente eliminados de la IR, reduciendo el tamaño del binario.

3. **Inlining de funciones:**
   Llamar a una función en ensamblador tiene un costo (guardar registros, hacer el salto de pila). Para funciones muy pequeñas (como los *getters* en C++), el optimizador copia el cuerpo de la función directamente en el lugar donde fue invocada, ahorrando el tiempo del salto a cambio de un binario ligeramente más grande.

4. **Desenrollado de bucles (Loop Unrolling):**
   Un bucle que se ejecuta 4 veces comprobando la condición cada iteración puede ser reemplazado por la repetición del código 4 veces secuencialmente. Esto elimina el salto condicional (branch), un evento muy costoso para la predicción de saltos de las CPU modernas."""
    },
    {
        "id": generate_id("act-c4-tf"),
        "title": "Ejercicio 2",
        "type": "true_false",
        "prompt": "El plegado de constantes (Constant Folding) permite que cálculos matemáticos fijos se resuelvan durante la compilación, ahorrando ciclos de CPU al usuario final.",
        "trueFalseAnswer": True,
        "explicitExplanation": "Verdadero. El compilador calcula la expresión (por ejemplo 2 + 3) y reemplaza el código con el valor resultante (5), evitando que la CPU tenga que hacer la suma en tiempo de ejecución."
    },
    {
        "id": generate_id("act-c4-reading"),
        "title": "Generación de Código y Asignación de Registros",
        "type": "reading",
        "readingContent": """## La fase final: Generación de Ensamblador

La última frontera del pipeline de compilación es la **Generación de Código**. Aquí, el compilador toma la IR optimizada y la mapea a las instrucciones específicas de la arquitectura de la CPU objetivo (por ejemplo, x86-64, ARM o RISC-V).

Esta fase está íntimamente ligada al hardware. El generador de código debe conocer cuántos registros físicos tiene el procesador, cómo funciona su memoria caché y cuáles son los modos de direccionamiento de memoria soportados.

### Asignación de Registros (Register Allocation)
El problema más complejo e importante de esta fase es la asignación de registros.
En la Representación Intermedia (IR), asumimos que teníamos una cantidad infinita de variables temporales (`t1`, `t2`, `t1000`). Pero en la realidad física, los procesadores tienen un número muy limitado de registros ultrarrápidos (por ejemplo, 16 registros generales en x86-64).

El compilador debe decidir inteligentemente qué variables temporales tendrán el privilegio de vivir dentro del procesador (en los registros) y cuáles serán desterradas a la memoria RAM (en el Stack), un proceso conocido como **Spilling**. Mover datos de la RAM a la CPU es cientos de veces más lento que leer un registro, por lo que una mala asignación degrada el rendimiento drásticamente.

Este problema es matemáticamente equivalente al **Problema de Coloreo de Grafos** de la teoría computacional, y los compiladores usan heurísticas avanzadas para minimizar el spilling.

### Ensamblador y Binario Final
Una vez asignados los registros y seleccionadas las instrucciones, el compilador emite código **Ensamblador**. Finalmente, una herramienta separada llamada *Ensamblador (Assembler)* traduce estas mnemotécnicas textuales (`MOV`, `ADD`, `JMP`) a ceros y unos binarios (Código Objeto). Un *Linker* une estos fragmentos binarios con las bibliotecas del sistema, entregando por fin el anhelado archivo `.exe` o archivo binario ejecutable que el sistema operativo puede cargar y procesar."""
    },
    {
        "id": generate_id("act-c4-code"),
        "title": "Ejercicio 3: Optimizador de plegado de constantes",
        "type": "code",
        "language": "c",
        "prompt": "Implementa un programa que simule el plegado de constantes. Recibe una línea de código C de asignación, como 'x = 10 + 20;'. Tu programa debe identificar que hay una suma de dos enteros y emitir el código optimizado: 'x = 30;'. Asume que el formato siempre es 'var = num1 + num2;'.",
        "starterCode": "#include <stdio.h>\n\nint main() {\n    char var[20];\n    int num1, num2;\n    // Leer la estructura exacta usando scanf\n    scanf(\"%s = %d + %d;\", var, &num1, &num2);\n    \n    // Tu codigo aqui\n    \n    return 0;\n}",
        "testCases": [
            {
                "id": "tc1",
                "input": "x = 10 + 20;",
                "expectedOutput": "x = 30;"
            },
            {
                "id": "tc2",
                "input": "contador = 100 + 5;",
                "expectedOutput": "contador = 105;",
                "hidden": True
            },
            {
                "id": "tc3",
                "input": "resultado = 0 + 0;",
                "expectedOutput": "resultado = 0;",
                "hidden": True
            }
        ]
    }
])
course["classes"].append(class4)

# CLASS 5 - EVALUATION
class5 = {
    "id": generate_id("class"),
    "title": "Evaluación: Introducción a Compiladores",
    "summary": "Evaluación final integradora del curso. Pon a prueba tus conocimientos sobre la arquitectura, las fases lógicas y la optimización de los compiladores.",
    "activities": []
}

class5["activities"].extend([
    {
        "id": generate_id("act-c5-mcq"),
        "title": "Ejercicio 1",
        "type": "mcq",
        "prompt": "¿Qué estructura de datos es construida por el analizador sintáctico para representar jerárquicamente la lógica del código fuente eliminando la sintaxis redundante?",
        "options": [
            "La Tabla de Símbolos",
            "El Código de Tres Direcciones (TAC)",
            "El Árbol de Sintaxis Abstracta (AST)",
            "El Grafo de Flujo de Control"
        ],
        "correctIndexes": [2],
        "optionExplanations": [
            "Falso. La Tabla de Símbolos guarda información semántica y de contexto.",
            "Falso. El TAC es una representación intermedia plana generada posteriormente.",
            "Correcto. El AST (Abstract Syntax Tree) representa la jerarquía lógica del programa limpia de puntuación.",
            "Falso. Esto se usa en optimización."
        ]
    },
    {
        "id": generate_id("act-c5-tf"),
        "title": "Ejercicio 2",
        "type": "true_false",
        "prompt": "En un compilador moderno con diseño en pipeline, el Front-end es dependiente de la arquitectura de hardware del sistema donde se ejecutará el binario.",
        "trueFalseAnswer": False,
        "explicitExplanation": "El Front-end es independiente del hardware y solo depende del lenguaje de programación fuente. Es el Back-end el que depende estrictamente de la arquitectura del hardware."
    },
    {
        "id": generate_id("act-c5-match"),
        "title": "Ejercicio 3",
        "type": "matching",
        "prompt": "Relaciona cada fase o concepto del compilador con su función principal:",
        "matchingPairs": [
            {
                "id": "p1",
                "left": "Análisis Léxico",
                "right": "Agrupa caracteres crudos en Tokens"
            },
            {
                "id": "p2",
                "left": "Análisis Sintáctico",
                "right": "Verifica reglas gramaticales y construye el AST"
            },
            {
                "id": "p3",
                "left": "Análisis Semántico",
                "right": "Verifica tipos y reglas de coherencia lógica"
            },
            {
                "id": "p4",
                "left": "Asignación de Registros",
                "right": "Mapea variables temporales al hardware físico"
            }
        ]
    },
    {
        "id": generate_id("act-c5-fb"),
        "title": "Ejercicio 4",
        "type": "fill_blank",
        "prompt": "El proceso del compilador mediante el cual un dato (ej. INT) es convertido automáticamente a otro tipo más preciso (ej. FLOAT) sin que el programador lo solicite explícitamente se conoce como ___ de tipos.",
        "blankAnswer": "coercion",
        "explicitExplanation": "La coerción o conversión implícita es inyectada en el AST por el analizador semántico."
    },
    {
        "id": generate_id("act-c5-sa"),
        "title": "Ejercicio 5",
        "type": "short_answer",
        "prompt": "¿Qué herramienta/técnica formal es utilizada por el Lexer para identificar de forma eficiente los patrones de texto válidos (tokens)?",
        "shortAnswer": "expresiones regulares",
        "explicitExplanation": "Las expresiones regulares, junto con los autómatas finitos, son la base matemática detrás de la identificación léxica en casi todos los compiladores."
    },
    {
        "id": generate_id("act-c5-op"),
        "title": "Ejercicio 6",
        "type": "output_prediction",
        "prompt": "Predice el resultado de este proceso de optimización (Constant Folding y Dead Code Elimination) para este fragmento de Código C:\n\nint x = 20 * 5;\nif (0) { \n    printf(\"hola\"); \n}\n\n¿Cuál es el único código IR/Ensamblador equivalente que generará el compilador?",
        "predictionCode": "El compilador analiza las constantes lógicas.",
        "predictionOutput": "x = 100;",
        "explicitExplanation": "El compilador pliega la constante (20*5 = 100) y elimina completamente el bloque if(0) porque es código muerto garantizado."
    },
    {
        "id": generate_id("act-c5-code"),
        "title": "Ejercicio 7",
        "type": "code",
        "language": "c",
        "prompt": "Implementa un mini evaluador completo. Tu programa recibirá por consola una cadena con una operación postfija simple (ej. '5 3 +'). Debes hacer el proceso análogo a un intérprete: Tokenizar la cadena, y luego ejecutar la semántica (calcular el resultado). Imprime el resultado entero. Soporta suma '+' y resta '-'. (Pista: usa scanf para leer enteros y el caracter, o lee la línea entera).",
        "starterCode": "#include <stdio.h>\n\nint main() {\n    int a, b;\n    char op;\n    scanf(\"%d %d %c\", &a, &b, &op);\n    \n    // Tu codigo aqui para evaluar y mostrar el resultado\n    \n    return 0;\n}",
        "testCases": [
            {
                "id": "tc1",
                "input": "5 3 +",
                "expectedOutput": "8"
            },
            {
                "id": "tc2",
                "input": "10 4 -",
                "expectedOutput": "6",
                "hidden": True
            },
            {
                "id": "tc3",
                "input": "100 50 +",
                "expectedOutput": "150",
                "hidden": True
            }
        ]
    }
])
course["classes"].append(class5)

with open("courses/json-ready-courses/compilers-introduccion-a-compiladores-9lfe2.json", "w", encoding="utf-8") as f:
    json.dump(course, f, indent=2, ensure_ascii=False)

print("Course refactored and saved successfully.")
