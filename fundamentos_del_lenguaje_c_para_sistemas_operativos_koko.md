# Fundamentos del Lenguaje C para Sistemas Operativos

### Domine los mecanismos que transforman una secuencia de instrucciones en un programa capaz de decidir, repetir y reaccionar — la base de todo sistema operativo, compilador o aplicación real

## Objetivos

- Comprender el concepto de control de flujo y su rol en la ejecución no lineal de programas.
- Dominar la sintaxis y semántica de las estructuras condicionales (`if`, `else`, `else if`) en C.
- Dominar la sintaxis y semántica de las estructuras iterativas (`for`, `while`, `do-while`) en C.
- Analizar el comportamiento del control de flujo a nivel de memoria y ensamblador (saltos condicionales, stack de la función).
- Identificar, diagnosticar y corregir errores comunes como bucles infinitos y errores off-by-one.
- Aplicar patrones idiomáticos de control de flujo usados en sistemas operativos y software de infraestructura.

## Habilidades

- Escribir programas en C que tomen decisiones basadas en condiciones lógicas complejas.
- Construir bucles correctos y eficientes, eligiendo la estructura adecuada según el caso de uso.
- Predecir la salida de un programa en C analizando su flujo de control paso a paso.
- Depurar errores de lógica relacionados con condiciones y límites de iteración.
- Traducir mentalmente estructuras de control de alto nivel a su equivalente conceptual en ensamblador.
- Diseñar bucles de escucha ("event loops") como los usados en servicios y sistemas operativos.

---

## Clase 1: Decisiones en Código — Las Estructuras Condicionales

### Resumen: Esta clase introduce el concepto de control de flujo como la capacidad de un programa de alterar su orden de ejecución. Se enfoca en las estructuras condicionales de C (`if`, `else`, `else if`), su sintaxis, semántica de evaluación y los errores lógicos más frecuentes al usarlas.

### Lectura: Del Papel Cuadriculado a la Bifurcación de Instrucciones

**Tipo:** reading
**Minutos estimados:** 25

## ¿Por qué necesitamos control de flujo?

Cuando alguien aprende a programar por primera vez, suele imaginar un programa como una receta de cocina: un conjunto de pasos que se ejecutan uno tras otro, de arriba hacia abajo, sin desvíos. Esa idea es correcta durante los primeros minutos de aprendizaje, pero se derrumba rápidamente frente a la realidad del cómputo. Un sistema operativo no puede limitarse a "ejecutar en línea recta": debe **esperar** a que el usuario presione una tecla, **decidir** qué proceso recibe el siguiente turno de CPU, **repetir** la revisión de una cola de mensajes cientos de veces por segundo, y **reaccionar** de forma distinta ante un archivo que existe frente a uno que no existe.

Esta necesidad —alterar el orden secuencial "natural" de las instrucciones— es lo que en ciencias de la computación llamamos **control de flujo**. El término no es casual: así como el flujo de agua en una tubería puede ser desviado por una válvula, el flujo de ejecución de un programa puede ser desviado por una instrucción de salto condicional.

Históricamente, esta idea es tan antigua como la computación misma. Los primeros computadores electromecánicos de la década de 1940, como el ENIAC, ya requerían mecanismos de bifurcación para realizar cálculos balísticos que dependían de condiciones (por ejemplo, "si el proyectil ya alcanzó su objetivo, detener el cálculo"). Con la aparición de lenguajes de alto nivel en los años 50 y 60 (FORTRAN, ALGOL), estas bifurcaciones dejaron de expresarse como saltos crudos a direcciones de memoria (`GOTO etiqueta`) y comenzaron a expresarse mediante estructuras legibles como `if`. El lenguaje C, diseñado por Dennis Ritchie en los Laboratorios Bell entre 1969 y 1973 precisamente para escribir el sistema operativo Unix, heredó y refinó esta sintaxis, convirtiéndola en el estándar de facto que hoy encontramos —con variaciones cosméticas— en Java, JavaScript, Python, Go y prácticamente cualquier lenguaje moderno.

## La estructura condicional `if`

La forma más simple de control de flujo es la decisión binaria: hacer algo **si** se cumple una condición. En C, esto se expresa así:

```c
if (condicion) {
    // bloque ejecutado si condicion es verdadera
}
```

Es fundamental entender qué significa "verdadero" en C. A diferencia de lenguajes modernos que poseen un tipo booleano nativo estricto, C (hasta el estándar C99, que introdujo `_Bool` mediante `<stdbool.h>`) trata la verdad como una propiedad numérica: **cualquier valor distinto de cero se considera verdadero, y el valor cero se considera falso**. Esto tiene consecuencias prácticas importantes: la expresión `if (5)` siempre se ejecuta, mientras que `if (0)` nunca lo hace. Este detalle, aparentemente trivial, es fuente de errores sutiles cuando se combina con operadores de asignación:

```c
int bandera = 0;
if (bandera = 1) {  // ERROR: asignación, no comparación
    printf("Esto siempre se ejecuta\n");
}
```

Aquí el programador probablemente quería escribir `bandera == 1`, pero un único signo `=` realiza una asignación que además evalúa como verdadera (porque el resultado de asignar `1` es `1`). Este es uno de los errores más citados en la literatura de ingeniería de software defensiva, y es la razón por la cual algunos equipos adoptan la convención de escribir las comparaciones "al revés" (`if (1 == bandera)`), de modo que un error tipográfico produzca un error de compilación en lugar de un bug silencioso.

## Extendiendo la decisión: `else` y `else if`

Cuando la lógica requiere más de dos caminos, C ofrece `else` para el camino alternativo y `else if` para encadenar múltiples condiciones mutuamente excluyentes:

```c
if (prioridad == 0) {
    printf("Proceso en cola de tiempo real\n");
} else if (prioridad < 10) {
    printf("Proceso en cola de alta prioridad\n");
} else if (prioridad < 20) {
    printf("Proceso en cola normal\n");
} else {
    printf("Proceso en cola de baja prioridad\n");
}
```

Un aspecto conceptualmente relevante —y que conecta directamente con temas de sistemas operativos— es que esta estructura evalúa las condiciones **en orden y se detiene en la primera que sea verdadera**. Esto no es un detalle menor: los planificadores de procesos (schedulers) de sistemas operativos reales, como el planificador CFS (Completely Fair Scheduler) de Linux, aplican exactamente este tipo de lógica en cascada para decidir qué cola de ejecución le corresponde a un proceso según su prioridad o su tiempo de uso de CPU acumulado.

## Semántica de bloques y el problema del "dangling else"

En C, las llaves `{}` delimitan un bloque de instrucciones. Si el cuerpo del `if` contiene una sola instrucción, las llaves son técnicamente opcionales:

```c
if (n > 0)
    printf("Positivo\n");
```

Sin embargo, omitir las llaves es una práctica que la mayoría de las guías de estilo profesionales (incluyendo la guía de estilo del kernel de Linux) desaconsejan, porque introduce un riesgo real: si más adelante alguien agrega una segunda línea al bloque sin añadir las llaves, esa línea queda **fuera** del condicional sin que el compilador emita ningún error:

```c
if (n > 0)
    printf("Positivo\n");
    contador++;  // ¡Esto se ejecuta SIEMPRE, no solo si n > 0!
```

Este fue, de hecho, el origen del célebre bug de seguridad conocido como "goto fail" de Apple en 2014, donde una instrucción `goto` mal indentada quedaba fuera de un bloque condicional y provocaba que la verificación de certificados SSL se saltara por completo. Aunque ese caso específico usaba `goto` y no `if` sin llaves, el principio del error es idéntico: la indentación visual no tiene ningún efecto sobre la semántica del compilador en C. **Siempre usar llaves, incluso para bloques de una sola línea**, es la buena práctica que se recomienda desde esta cátedra.

## Conexión con el nivel de máquina

Cuando el compilador traduce un `if` a código ensamblador, genera una instrucción de comparación seguida de un **salto condicional** (`jump if not equal`, `jump if greater`, etc., dependiendo de la arquitectura). Por ejemplo, en ensamblador x86-64, un `if (n > 0)` podría compilarse aproximadamente a:

```asm
cmp eax, 0        ; compara el valor de n con 0
jle .else_branch  ; salta a la rama else si n <= 0
; ... código del bloque if ...
jmp .end_if
.else_branch:
; ... código del bloque else ...
.end_if:
```

Esta correspondencia entre estructuras de alto nivel y saltos de bajo nivel es la razón por la cual entender el control de flujo en C es una puerta de entrada natural hacia la comprensión de la arquitectura de computadores y, eventualmente, hacia el diseño de sistemas operativos, donde el manejo de interrupciones y excepciones se basa en estos mismos mecanismos de salto condicional, pero disparados por hardware en lugar de por software.

### Ejercicio: Evaluando la verdad en C

**Tipo:** mcq
**Minutos estimados:** 5
**Pregunta:** ¿Cuál de las siguientes expresiones en C se evalúa como **falsa** dentro de un `if`?
**Opciones:**
- A) `if (-1)`
- B) `if (0)`
- C) `if ('a')`
- D) `if (0.5)`
**Correcta:** B
**Explicación:** En C, cualquier valor numérico distinto de cero se considera verdadero, incluyendo negativos (-1), caracteres distintos de `'\0'` (que tienen valor ASCII distinto de 0) y decimales distintos de cero (0.5). Únicamente el valor `0` (o `0.0`, o el carácter nulo `'\0'`) se evalúa como falso.

### Ejercicio: El peligro de la asignación

**Tipo:** true_false
**Minutos estimados:** 4
**Afirmación:** El código `if (x = 5) { printf("hola"); }` nunca imprimirá "hola", sin importar el valor previo de `x`.
**Correcta:** Falso
**Explicación:** La expresión `x = 5` es una asignación que además devuelve el valor asignado (5). Como 5 es distinto de cero, la condición siempre se evalúa como verdadera, por lo que "hola" **siempre** se imprime. Este es precisamente el error clásico de confundir `=` (asignación) con `==` (comparación).

### Ejercicio: Cascada de condiciones

**Tipo:** output_prediction
**Minutos estimados:** 8
**Código:**
```c
#include <stdio.h>

int main() {
    int cpu_uso = 45;

    if (cpu_uso > 90) {
        printf("Critico\n");
    } else if (cpu_uso > 70) {
        printf("Alto\n");
    } else if (cpu_uso > 30) {
        printf("Moderado\n");
    } else {
        printf("Bajo\n");
    }

    return 0;
}
```
**Salida correcta:** `Moderado`
**Explicación:** El programa evalúa las condiciones en orden. `cpu_uso > 90` es falso (45 no es mayor a 90). `cpu_uso > 70` también es falso. `cpu_uso > 30` es verdadero (45 > 30), por lo que se ejecuta ese bloque y se imprime "Moderado". Las evaluaciones posteriores ni siquiera se realizan porque la cadena `else if` se detiene en la primera condición verdadera.

### Ejercicio: Corrigiendo el bloque

**Tipo:** short_answer
**Minutos estimados:** 8
**Pregunta:** Explique, usando el ejemplo del bug "goto fail" de Apple (2014) como referencia conceptual, por qué omitir las llaves `{}` en un `if` de una sola línea puede introducir vulnerabilidades de seguridad graves, incluso si el código "se ve" correctamente indentado.
**Respuesta esperada:** El estudiante debe mencionar que el compilador de C ignora por completo la indentación visual: solo las llaves `{}` (o, en su ausencia, el punto y coma que termina la primera instrucción) determinan qué código pertenece al bloque condicional. Si un desarrollador agrega una segunda línea a un `if` sin llaves, esa línea queda fuera del condicional aunque visualmente parezca estar dentro, ejecutándose siempre. En el caso del bug de Apple, esto provocó que una verificación crítica de seguridad (validación de certificados SSL) se saltara incondicionalmente, permitiendo ataques de intermediario (man-in-the-middle).

### Ejercicio: Clasificador de procesos

**Tipo:** code
**Minutos estimados:** 20
**Lenguaje:** c
**Enunciado:** Un planificador de sistema operativo simplificado necesita clasificar procesos según su tiempo de espera en cola (en milisegundos). Escriba un programa en C que lea un entero `espera_ms` desde la entrada estándar y, usando `if`/`else if`/`else`, imprima una única línea según las siguientes reglas:
- Si `espera_ms > 1000`: imprimir `Prioridad: URGENTE`
- Si `espera_ms > 500` (y `<= 1000`): imprimir `Prioridad: ALTA`
- Si `espera_ms > 100` (y `<= 500`): imprimir `Prioridad: NORMAL`
- En cualquier otro caso: imprimir `Prioridad: BAJA`

**Entrada de ejemplo:** `750`
**Salida esperada:** `Prioridad: ALTA`
**Casos de prueba adicionales:**
- Entrada: `1500` -> Salida: `Prioridad: URGENTE`
- Entrada: `50` -> Salida: `Prioridad: BAJA`
- Entrada: `100` -> Salida: `Prioridad: BAJA`
**Código inicial (opcional):**
```c
#include <stdio.h>

int main() {
    int espera_ms;
    scanf("%d", &espera_ms);

    // Pista 1: empiece por el caso más "extremo" (espera_ms > 1000) y use else if
    //          para encadenar los demás rangos en orden descendente.
    // Pista 2: si "espera_ms > 500" ya fue evaluado como falso en el if anterior,
    //          no necesita repetir la condición "&& espera_ms <= 1000".
    // Pista 3: no olvide el "else" final para cubrir el caso BAJA (sin condición).
    if (espera_ms > 1000) {
        // TODO: imprimir "Prioridad: URGENTE\n"
    } else if (/* TODO: condición para ALTA */) {
        // TODO: imprimir "Prioridad: ALTA\n"
    } else if (/* TODO: condición para NORMAL */) {
        // TODO: imprimir "Prioridad: NORMAL\n"
    } else {
        // TODO: imprimir "Prioridad: BAJA\n"
    }

    return 0;
}
```

---

## Clase 2: Repetición Controlada — Bucles `for`, `while` y `do-while`

### Resumen: Esta clase profundiza en las tres estructuras de iteración de C. Se analiza cuándo usar cada una, su equivalencia semántica, y los dos errores más comunes de la programación con bucles: el bucle infinito y el error off-by-one.

### Lectura: Tres Formas de Repetir, Un Solo Propósito

**Tipo:** reading
**Minutos estimados:** 28

## La repetición como necesidad computacional

Si las estructuras condicionales resuelven el problema de la decisión, los **bucles** (o *loops*) resuelven el problema de la repetición. Prácticamente ninguna tarea computacional interesante se realiza una sola vez: un sistema operativo revisa continuamente su cola de procesos, un servidor web escucha indefinidamente nuevas conexiones, un compilador recorre cada token del código fuente, y un algoritmo de ordenamiento compara elementos una y otra vez hasta que la lista queda ordenada. C ofrece tres estructuras para expresar esta repetición: `for`, `while` y `do-while`. Aunque las tres son, en un sentido matemático profundo, intercambiables (cualquier `for` puede reescribirse como `while` y viceversa), cada una comunica una **intención** distinta al lector del código, y elegir la correcta es una marca de madurez como programador.

## El bucle `for`: cuando se conoce el número de repeticiones

La estructura `for` es la elección natural cuando se conoce —o se puede calcular— de antemano cuántas veces debe repetirse un bloque, o cuando la repetición está gobernada por una variable de control clara:

```c
for (inicializacion; condicion; incremento) {
    // cuerpo del bucle
}
```

Estas tres cláusulas se ejecutan en un orden muy preciso que conviene memorizar como un ritual:

1. `inicializacion` se ejecuta **una sola vez**, antes de la primera iteración.
2. `condicion` se evalúa **antes de cada iteración** (incluida la primera). Si es falsa, el bucle termina inmediatamente sin ejecutar el cuerpo.
3. Si `condicion` es verdadera, se ejecuta el `cuerpo` del bucle.
4. Se ejecuta `incremento`.
5. Se vuelve al paso 2.

Un ejemplo típico, tomado casi textualmente del contexto de monitoreo de procesos:

```c
for (int i = 0; i < n; i++) {
    printf("Proceso %d ejecutándose\n", i);
}
```

Aquí `i` es la **variable de control** o **variable de iteración**. Un detalle sintáctico importante, introducido formalmente en el estándar C99, es que `int i` puede declararse directamente dentro de la cláusula de inicialización del `for`, limitando el **alcance** (scope) de `i` exclusivamente al cuerpo del bucle. Antes de C99, era necesario declarar `i` fuera del bucle, lo cual "contaminaba" el espacio de nombres de la función con variables que solo tenían sentido durante la iteración.

## El bucle `while`: cuando la condición de parada es lo relevante

El bucle `while` se usa cuando el número de iteraciones **no se conoce de antemano** y depende de una condición externa que puede cambiar de forma impredecible, como la llegada de datos, una señal del sistema, o el estado de una estructura de datos:

```c
while (condicion) {
    // cuerpo del bucle
}
```

Semánticamente, `while (condicion) { cuerpo }` es exactamente equivalente a `for (; condicion; ) { cuerpo }`: ambos evalúan la condición **antes** de cada iteración (son bucles de tipo *pre-test*). La diferencia es puramente de estilo y legibilidad: cuando la iteración se centra en "repetir mientras algo sea cierto" más que en "contar de X a Y", `while` comunica esa intención con mayor claridad.

## El bucle `do-while`: garantizando al menos una ejecución

La tercera variante, menos usada pero conceptualmente importante, invierte el orden de evaluación:

```c
do {
    // cuerpo del bucle
} while (condicion);
```

Aquí el cuerpo se ejecuta **primero**, y la condición se evalúa **después**. Esto garantiza que el bucle se ejecute **al menos una vez**, sin importar el valor inicial de la condición. Su caso de uso clásico son los menús interactivos o la validación de entrada del usuario, donde por definición se necesita ejecutar al menos una vez la acción (mostrar el menú, pedir el dato) antes de poder evaluar si se debe repetir:

```c
int opcion;
do {
    printf("1. Crear proceso\n2. Salir\n");
    scanf("%d", &opcion);
} while (opcion != 2);
```

## El bucle infinito como patrón de diseño legítimo

Es común que los estudiantes aprendan que un "bucle infinito" es, por definición, un error. En programación de sistemas, sin embargo, el bucle infinito intencional es un **patrón de diseño legítimo y extremadamente común**, conocido como *event loop* (bucle de eventos):

```c
while (1) {
    // Escuchar peticiones
    if (recibir_senal()) break;
}
```

Este patrón es el corazón conceptual de un servidor web, un sistema de ventanas gráfico, o incluso el planificador de procesos de un sistema operativo: procesos que, por diseño, deben ejecutarse "para siempre" (o hasta que el sistema se apague), reaccionando continuamente a eventos externos. La condición `1` es siempre verdadera por la regla de "verdad numérica" vista en la clase anterior, por lo que el bucle jamás terminaría por sí solo. La salida del bucle se delega a una instrucción `break` dentro del cuerpo, activada por una condición interna (en este caso, recibir una señal). Este patrón separa claramente dos responsabilidades: "repetir indefinidamente" (el `while(1)`) y "decidir cuándo detenerse" (el `if...break` interno), lo cual suele ser más flexible que intentar codificar toda la lógica de parada en la condición del `while`.

## El error off-by-one: el bug más famoso de la historia de la programación

Ningún tema de bucles estaría completo sin abordar el llamado **error off-by-one** (error de desplazamiento por uno), consistentemente citado como una de las categorías de bugs más frecuentes en la historia del software. Ocurre cuando el límite de un bucle está desplazado en una unidad respecto al límite deseado, típicamente por confundir `<` con `<=`:

```c
int arreglo[10];  // índices válidos: 0 a 9

for (int i = 0; i <= 10; i++) {   // ERROR: debería ser i < 10
    arreglo[i] = 0;               // en i=10, esto escribe fuera del arreglo
}
```

Este error es particularmente peligroso en C porque, a diferencia de lenguajes como Java o Python, **C no verifica los límites de los arreglos en tiempo de ejecución**. Escribir en `arreglo[10]` cuando el arreglo válido es de 0 a 9 no genera un error inmediato y visible: simplemente escribe en una posición de memoria adyacente, que puede pertenecer a otra variable, corrompiendo silenciosamente el estado del programa. Este tipo de error es precursor directo de vulnerabilidades de seguridad graves, como el clásico *buffer overflow*, que ha sido la causa raíz de incontables exploits desde el gusano Morris de 1988 hasta vulnerabilidades modernas en software crítico.

La regla mnemotécnica más confiable para evitarlo es: cuando se itera sobre un arreglo de tamaño `n` con índices basados en cero, la condición del bucle casi siempre debe ser `i < n`, nunca `i <= n`.

### Ejercicio: Identificando el tipo de bucle correcto

**Tipo:** matching
**Minutos estimados:** 7
**Instrucciones:** Empareje cada escenario de la columna A con la estructura de bucle más apropiada de la columna B.
**Pares:**
- Izquierda: Recorrer los 10 elementos de un arreglo, sabiendo de antemano cuántos son | Derecha: `for`
- Izquierda: Pedir una contraseña al usuario, mostrando el prompt al menos una vez antes de validar | Derecha: `do-while`
- Izquierda: Leer líneas de un archivo hasta encontrar el fin de archivo (EOF), sin saber cuántas líneas tiene | Derecha: `while`
- Izquierda: Implementar el bucle principal de un servidor que escucha conexiones indefinidamente | Derecha: `while (1)` con `break`

### Ejercicio: Completando el patrón de escucha

**Tipo:** fill_blank
**Minutos estimados:** 5
**Texto con huecos:** Un bucle diseñado para ejecutarse indefinidamente hasta que una condición interna lo detenga se escribe típicamente como `while (___)`, y la instrucción usada dentro del cuerpo para terminar la ejecución de forma anticipada es `___`.
**Respuestas correctas:** 1, break
**Explicación:** `while (1)` crea un bucle cuya condición siempre es verdadera (recordando que en C cualquier valor distinto de cero es verdadero), por lo que nunca terminaría de forma natural. La instrucción `break` interrumpe inmediatamente la ejecución del bucle más cercano que la contiene, sin importar el estado de la condición del `while`.

### Ejercicio: Detectando el off-by-one

**Tipo:** mcq
**Minutos estimados:** 6
**Pregunta:** Dado el siguiente código, ¿qué problema presenta?

```c
int arreglo[5] = {10, 20, 30, 40, 50};
for (int i = 0; i <= 5; i++) {
    printf("%d\n", arreglo[i]);
}
```

**Opciones:**
- A) El bucle nunca se ejecuta porque la condición inicial es falsa
- B) El bucle es infinito porque `i` nunca cambia
- C) El bucle accede a `arreglo[5]`, una posición fuera de los límites válidos del arreglo (0 a 4)
- D) El código no compila porque `arreglo` no está inicializado correctamente
**Correcta:** C
**Explicación:** El arreglo tiene 5 elementos válidos, con índices de 0 a 4. La condición `i <= 5` permite que `i` llegue hasta 5 inclusive, por lo que en la última iteración se accede a `arreglo[5]`, que está fuera de los límites del arreglo. Este es el clásico error off-by-one. La condición correcta debería ser `i < 5`.

### Ejercicio: Simulando un contador de procesos

**Tipo:** output_prediction
**Minutos estimados:** 8
**Código:**
```c
#include <stdio.h>

int main() {
    int i = 0;
    int contador = 0;

    do {
        contador += i;
        i++;
    } while (i < 4);

    printf("%d\n", contador);
    return 0;
}
```
**Salida correcta:** `6`
**Explicación:** El bucle `do-while` ejecuta el cuerpo antes de evaluar la condición. Iteraciones: (i=0, contador=0+0=0, luego i=1), (i=1, contador=0+1=1, luego i=2), (i=2, contador=1+2=3, luego i=3), (i=3, contador=3+3=6, luego i=4). Al evaluar `i < 4` con i=4, la condición es falsa y el bucle termina. Se imprime 6.

### Ejercicio: Números pares hasta N

**Tipo:** code
**Minutos estimados:** 15
**Lenguaje:** c
**Enunciado:** Escriba un programa en C que lea un entero positivo `n` desde la entrada estándar e imprima, usando un bucle `for`, todos los números pares desde 1 hasta `n` (inclusive), uno por línea. Si `n` es menor a 2, el programa no debe imprimir nada.
**Entrada de ejemplo:** `10`
**Salida esperada:**
```
2
4
6
8
10
```
**Casos de prueba adicionales:**
- Entrada: `1` -> Salida: (sin líneas impresas)
- Entrada: `7` -> Salida:
```
2
4
6
```
**Código inicial (opcional):**
```c
#include <stdio.h>

int main() {
    int n;
    scanf("%d", &n);

    // Pista 1: el primer número par mayor o igual a 1 es 2, así que puede
    //          inicializar su variable de control directamente en 2.
    // Pista 2: si cada iteración suma 2 al contador, se salta automáticamente
    //          los números impares sin necesidad de un if adicional.
    // Pista 3: la condición del for debe permitir que n también se imprima
    //          cuando n es par (piense en < vs <=).
    for (int i = 2; /* TODO: condición usando n */; /* TODO: incremento */) {
        // TODO: imprimir i seguido de salto de línea
    }

    return 0;
}
```

### Proyecto: Simulador de Cola de Procesos con Bucle de Eventos

**Tipo:** project
**Minutos estimados:** 90
**Descripción:** Implemente en C un simulador simplificado de una cola de procesos que utilice un bucle de eventos (`while(1)` con `break`) combinado con estructuras condicionales y bucles `for`.

**Objetivos del proyecto:**
- Practicar la integración de condicionales y bucles en un programa cohesivo.
- Simular un patrón real de sistemas operativos: el ciclo de atención de procesos.

**Requerimientos funcionales:**
1. El programa debe declarar un arreglo de enteros de tamaño 10 que representa "tiempos de ráfaga" (burst times) de 10 procesos, con valores fijos definidos en el código (por ejemplo: `{5, 3, 8, 1, 9, 2, 7, 4, 6, 10}`).
2. Usando un bucle `for`, el programa debe recorrer el arreglo e imprimir, para cada proceso, su índice y su tiempo de ráfaga, clasificándolo con la lógica de la Clase 1 (por ejemplo, adaptando los umbrales a la escala de tiempos de ráfaga: mayor a 8 = "URGENTE", mayor a 5 = "ALTA", mayor a 2 = "NORMAL", el resto = "BAJA").
3. El programa debe calcular, usando un bucle, la suma total de los tiempos de ráfaga y el promedio.
4. El programa debe implementar un bucle de eventos (`while(1)`) que simule 5 "ciclos de reloj" del sistema, imprimiendo en cada ciclo un mensaje como `Ciclo N: sistema activo`, y terminar el bucle con `break` al llegar al ciclo 5 (sin usar una condición distinta de `1` en el `while`).

**Restricciones técnicas:**
- Debe usarse al menos una estructura `for`, una estructura `if/else if/else`, y el patrón `while(1)` con `break`.
- No se permite el uso de `goto`.
- El código debe compilar sin advertencias usando `gcc -Wall`.

**Entregables esperados:**
- Un archivo `.c` con el código fuente completo y comentado.
- Salida de consola de una ejecución de ejemplo (puede incluirse como comentario al final del archivo).

**Criterios de evaluación:**
- Corrección de la lógica condicional y de los cálculos (40%).
- Uso correcto y con intención de cada tipo de bucle (30%).
- Legibilidad, indentación y uso de llaves en todos los bloques condicionales (20%).
- Ausencia de errores off-by-one o bucles infinitos no intencionales (10%).

---

## Clase 3: Del Código al Ensamblador — Memoria, Errores y Buenas Prácticas

### Resumen: Esta clase conecta las estructuras de control de flujo con su representación real en memoria y en instrucciones de ensamblador, consolida los errores comunes vistos hasta ahora, y presenta un conjunto de buenas prácticas profesionales para escribir código de control de flujo robusto y mantenible.

### Lectura: Lo Que el Compilador No Le Muestra

**Tipo:** reading
**Minutos estimados:** 22

## El control de flujo no es magia: es memoria y saltos

Hasta ahora se ha tratado el control de flujo como una abstracción de alto nivel: escribimos `if`, escribimos `for`, y el programa "simplemente" se comporta como esperamos. Pero un programador de sistemas —y en particular, alguien que estudia sistemas operativos— debe poder levantar el capó y entender qué ocurre realmente cuando el programa se ejecuta sobre hardware físico.

Cuando el compilador (por ejemplo, `gcc`) traduce un programa en C a código máquina, cada función se ejecuta usando una región de memoria llamada **stack** (pila de llamadas). Las variables locales de una función —incluyendo las variables de control de los bucles, como `i` en `for (int i = 0; i < n; i++)`— se almacenan típicamente en esta región. El stack crece y decrece de forma disciplinada siguiendo una política LIFO (Last In, First Out): cada vez que se llama a una función se reserva un nuevo **marco de pila** (*stack frame*), y ese marco se libera cuando la función termina.

Las estructuras de control de flujo no crean marcos de pila nuevos por sí mismas —a diferencia de las llamadas a función—, pero sí determinan qué instrucciones dentro del marco actual se ejecutan y en qué orden, mediante instrucciones de **salto** (*jump*) en el código ensamblador generado.

## Anatomía de un salto condicional

Consideremos nuevamente el ejemplo de la guía original:

```c
int n = 3;
if (n > 0) {
    for (int i = 0; i < n; i++) {
        printf("Proceso %d ejecutándose\n", i);
    }
}
```

Un compilador como GCC, incluso sin optimizaciones (`-O0`), genera aproximadamente la siguiente secuencia conceptual en ensamblador x86-64 (simplificada para fines didácticos):

```asm
mov  DWORD PTR [rbp-4], 3      ; n = 3 (almacenado en el stack, offset -4)
cmp  DWORD PTR [rbp-4], 0      ; comparar n con 0
jle  .L_fin_if                 ; si n <= 0, saltar al final del if

mov  DWORD PTR [rbp-8], 0      ; i = 0 (almacenado en el stack, offset -8)
jmp  .L_condicion_for

.L_cuerpo_for:
    ; ... llamada a printf ...
    add  DWORD PTR [rbp-8], 1  ; i++

.L_condicion_for:
    mov  eax, DWORD PTR [rbp-8]
    cmp  eax, DWORD PTR [rbp-4]
    jl   .L_cuerpo_for          ; si i < n, volver al cuerpo del bucle

.L_fin_if:
    ; continúa la ejecución normal
```

Observe tres cosas fundamentales: primero, tanto `n` como `i` residen en direcciones de memoria dentro del stack (referenciadas relativas al registro `rbp`, el *base pointer* del marco de pila actual). Segundo, el `if` se traduce en una sola comparación y un salto condicional (`jle`, *jump if less or equal*) que decide si se "salta" todo el bloque. Tercero —y esto sorprende a muchos estudiantes— el bucle `for` en realidad coloca la **verificación de la condición al final** del bloque de instrucciones generado, con un salto incondicional inicial (`jmp .L_condicion_for`) hacia esa verificación. Esto es una optimización estándar de los compiladores: convierte el bucle en una estructura equivalente a un `do-while` protegido por un salto inicial, lo cual reduce el número de saltos condicionales ejecutados en el caso común, mejorando el rendimiento en procesadores con unidades de predicción de saltos.

Esta correspondencia directa entre control de flujo de alto nivel y saltos de bajo nivel es la razón conceptual por la cual, más adelante en un curso de sistemas operativos, comprender **interrupciones** y **manejo de excepciones** resulta natural: una interrupción de hardware es, en esencia, un salto forzado por el procesador hacia una rutina específica (el *interrupt handler*), disparado no por una condición evaluada en software sino por una señal eléctrica externa.

## Consolidando los errores comunes

Con la perspectiva de memoria y ensamblador ya establecida, es momento de consolidar el catálogo de errores más frecuentes en control de flujo, entendiendo su causa raíz:

**Bucle infinito no intencional.** Ocurre cuando la condición de salida nunca se vuelve falsa, típicamente porque la variable de control no se modifica dentro del cuerpo del bucle, o se modifica de forma que nunca alcanza el valor de corte:

```c
int i = 0;
while (i < 10) {
    printf("%d\n", i);
    // Falta i++ ; el bucle nunca termina
}
```

En términos de ensamblador, esto significa que el salto condicional de vuelta al cuerpo del bucle (`jl .L_cuerpo`) siempre se toma, porque la comparación que lo precede siempre produce el mismo resultado.

**Error off-by-one.** Como se vio en la Clase 2, desplaza el límite del bucle en una unidad, causando accesos fuera de rango en estructuras como arreglos. A nivel de memoria, esto se traduce en una lectura o escritura en una dirección adyacente a la reservada, lo cual explica por qué estos errores pueden corromper silenciosamente otras variables sin que el programa "se caiga" inmediatamente.

**Condición mal negada o mal compuesta.** Frecuente al combinar múltiples condiciones con `&&` (Y lógico) y `||` (O lógico), especialmente al negar expresiones compuestas sin aplicar correctamente las leyes de De Morgan. Por ejemplo, negar `(a > 0 && b > 0)` correctamente da `(a <= 0 || b <= 0)`, no `(a <= 0 && b <= 0)`.

## Buenas prácticas profesionales

La experiencia acumulada de la industria del software —codificada en guías de estilo como la del kernel de Linux, MISRA C (usada en sistemas críticos como automoción y aviación), y las recomendaciones de CERT C— converge en un conjunto de prácticas para escribir control de flujo robusto:

1. **Usar siempre llaves `{}`**, incluso para bloques de una sola instrucción, evitando el problema del "dangling else" y errores de mantenimiento futuro.
2. **Indentar consistentemente** para reflejar visualmente la jerarquía de bloques, aunque el compilador la ignore; la indentación es para los humanos que leerán el código después.
3. **Evitar `goto`** salvo en casos muy específicos de manejo de errores en C de bajo nivel (un patrón aceptado incluso en el kernel de Linux para liberar recursos de forma centralizada ante un error, evitando duplicar código de limpieza).
4. **Preferir `i < n` sobre `i <= n`** al iterar sobre estructuras indexadas desde cero, salvo que exista una razón explícita y documentada para lo contrario.
5. **Declarar variables de control en el alcance más reducido posible** (por ejemplo, `for (int i = ...)` en lugar de declarar `i` antes del bucle), limitando su visibilidad y reduciendo el riesgo de reutilización accidental.
6. **Documentar bucles infinitos intencionales** con un comentario que explique la condición de salida y dónde se encuentra el `break` correspondiente, ya que un `while(1)` sin contexto es indistinguible, a simple vista, de un bug.

### Ejercicio: Rastreando el salto condicional

**Tipo:** mcq
**Minutos estimados:** 7
**Pregunta:** En la traducción a ensamblador de un `if (n > 0) { ... }`, ¿qué instrucción es la responsable directa de "saltarse" el bloque del `if` cuando la condición es falsa?
**Opciones:**
- A) Una instrucción `mov` que copia el valor de `n`
- B) Una instrucción de comparación (`cmp`) seguida de un salto condicional (por ejemplo, `jle`)
- C) La creación de un nuevo marco de pila (stack frame)
- D) Una llamada a `printf`
**Correcta:** B
**Explicación:** El patrón estándar que genera un compilador para un condicional es comparar los valores relevantes (`cmp`) y luego usar una instrucción de salto condicional (como `jle`, *jump if less or equal*, o `jne`, *jump if not equal*) que decide si el flujo de ejecución continúa en la siguiente instrucción o "salta" a otra etiqueta del código, saltándose así el bloque. Los `mov` solo mueven datos, y las llamadas a función como `printf` no participan en la decisión de bifurcación.

### Ejercicio: Dónde vive `i`

**Tipo:** true_false
**Minutos estimados:** 4
**Afirmación:** La variable de control `i` declarada dentro de un `for (int i = 0; ...)` típicamente se almacena en el heap de la aplicación.
**Correcta:** Falso
**Explicación:** Las variables locales de una función, incluidas las variables de control de bucles como `i`, se almacenan típicamente en el **stack** (pila de llamadas) del marco de la función en la que se declaran, no en el heap. El heap se usa para memoria reservada dinámicamente (por ejemplo, mediante `malloc`), no para variables locales automáticas.

### Ejercicio: El bucle que nunca termina

**Tipo:** code
**Minutos estimados:** 15
**Lenguaje:** c
**Enunciado:** El siguiente fragmento de código contiene un bucle infinito no intencional. Reescriba el programa completo corrigiendo el error, de modo que imprima los números del 1 al 5, uno por línea, y termine correctamente.

Código con el error:
```c
#include <stdio.h>

int main() {
    int i = 1;
    while (i <= 5) {
        printf("%d\n", i);
    }
    return 0;
}
```

Su programa corregido debe leer, compilar y ejecutarse sin bucles infinitos, produciendo exactamente la salida esperada.
**Entrada de ejemplo:** (sin entrada)
**Salida esperada:**
```
1
2
3
4
5
```
**Casos de prueba adicionales:**
- Entrada: (sin entrada) -> Salida: (las 5 líneas mostradas arriba, sin variación, ya que el programa no depende de entrada externa)
**Código inicial (opcional):**
```c
#include <stdio.h>

int main() {
    int i = 1;
    while (i <= 5) {
        printf("%d\n", i);
        // Pista 1: pregúntese qué variable controla la condición del while.
        // Pista 2: ¿en algún punto del cuerpo del bucle esa variable cambia
        //          de valor? Si no cambia, la condición "i <= 5" nunca
        //          se vuelve falsa.
        // Pista 3: agregue aquí la instrucción que falta para que i avance
        //          en cada iteración (piense en el patrón visto en la
        //          Clase 2 con el for: i++).
    }
    return 0;
}
```

### Ejercicio: Verdadero número primo

**Tipo:** code
**Minutos estimados:** 25
**Lenguaje:** c
**Enunciado:** Retomando el segundo ejercicio propuesto en la guía original de esta materia, implemente un programa en C que lea un número entero positivo `n` desde la entrada estándar y determine si es primo, imprimiendo `"Es primo"` o `"No es primo"`. Considere que 0 y 1 no son primos. Use un bucle `for` para verificar divisibilidad desde 2 hasta la raíz cuadrada de `n` (inclusive), y una variable bandera (`int` usado como booleano) junto con un `if` para reportar el resultado.
**Entrada de ejemplo:** `17`
**Salida esperada:** `Es primo`
**Casos de prueba adicionales:**
- Entrada: `1` -> Salida: `No es primo`
- Entrada: `4` -> Salida: `No es primo`
- Entrada: `2` -> Salida: `Es primo`
- Entrada: `97` -> Salida: `Es primo`
**Código inicial (opcional):**
```c
#include <stdio.h>
#include <math.h>

int main() {
    int n;
    scanf("%d", &n);

    // Pista 1: descarte primero los casos especiales n <= 1 (nunca son primos).
    // Pista 2: use una variable "es_primo" (int, 1 = verdadero) inicializada
    //          en 1 antes del bucle; si encuentra un divisor, cámbiela a 0.
    // Pista 3: solo necesita probar divisores desde 2 hasta sqrt(n) inclusive;
    //          no hace falta revisar hasta n.
    // Pista 4: dentro del for, use un if para verificar "n % i == 0" y, de
    //          ser así, actualizar la bandera (puede usar break para no
    //          seguir revisando divisores innecesariamente).

    int es_primo = 1;

    if (n <= 1) {
        // TODO: n no es primo, ajuste es_primo
    } else {
        for (int i = 2; i <= /* TODO: límite usando sqrt(n) */; i++) {
            if (/* TODO: condición de divisibilidad */) {
                // TODO: actualizar bandera y salir del bucle
            }
        }
    }

    // TODO: usar es_primo para imprimir "Es primo" o "No es primo"

    return 0;
}
```

### Examen: Control de Flujo en C — Evaluación Integradora

**Tipo:** exam
**Modalidad:** mcq
**Minutos estimados:** 25
**Preguntas:**

1. ¿Cuál es el valor de verdad de la expresión `if (-5)` en C?
  - A) Falso, porque es negativo B) Verdadero, porque es distinto de cero C) Genera un error de compilación D) Depende del compilador
**Correcta:** B

2. ¿Qué estructura de bucle garantiza que el cuerpo se ejecute al menos una vez, sin importar el valor inicial de la condición?
  - A) `for` B) `while` C) `do-while` D) `while(1)`
**Correcta:** C

3. ¿Cuál es la causa más común de un error "off-by-one" al iterar sobre un arreglo de tamaño `n` indexado desde 0?
  - A) Usar `i <= n` en lugar de `i < n` como condición del bucle B) Declarar `i` como `float` en lugar de `int` C) No inicializar `i` en 0 D) Usar `for` en lugar de `while`
**Correcta:** A

4. En la traducción a ensamblador de una estructura condicional, ¿qué par de elementos son los responsables directos de implementar la bifurcación?
  - A) Una instrucción `mov` y un registro de propósito general B) Una instrucción de comparación (`cmp`) y un salto condicional (por ejemplo, `jle` o `jne`) C) Una llamada a función y su valor de retorno D) La creación de un nuevo stack frame
**Correcta:** B

5. ¿Cuál de las siguientes afirmaciones sobre el patrón `while(1) { ...; if (condicion) break; }` es correcta?
  - A) Es siempre un error de programación que debe evitarse B) Es un patrón de diseño legítimo usado en servicios y sistemas que deben ejecutarse indefinidamente hasta recibir una señal de parada C) Solo es válido en lenguajes de scripting, no en C D) Provoca un error de compilación en GCC
**Correcta:** B

6. ¿Dónde se almacenan típicamente, en memoria, las variables de control de un bucle `for` declaradas como `for (int i = 0; ...)` dentro de una función?
  - A) En el heap B) En el segmento de código (text segment) C) En el stack, dentro del marco de la función D) En registros de solo lectura del procesador, de forma permanente
**Correcta:** C

7. ¿Cuál es el problema principal de omitir las llaves `{}` en un `if` de una sola instrucción, como en el caso del bug "goto fail" de Apple?
  - A) El código no compila B) El programa se ejecuta más lentamente C) Solo la primera instrucción después del `if` queda dentro del bloque condicional, aunque la indentación sugiera visualmente lo contrario D) C no permite omitir llaves, por lo que este escenario es imposible
**Correcta:** C
