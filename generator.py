import json
import uuid

def make_id(prefix):
    return f"{prefix}-{uuid.uuid4().hex[:8]}"

course = {
  "id": "operating-systems-arquitectura-de-computadores-par-xxcba",
  "tier": "base",
  "level": "Intermedio",
  "title": "Arquitectura de Computadores para Sistemas Operativos",
  "domain": "os",
  "status": "draft",
  "subtitle": "Descubre cómo el software del sistema controla al hardware. Un viaje desde los registros del procesador hasta la memoria virtual.",
  "whatYouWillLearn": [
    "Identificar componentes y limitaciones de Von Neumann",
    "Comprender el ciclo Fetch-Decode-Execute y el rol de las interrupciones",
    "Calcular tasa de acierto y tiempo medio de acceso a memoria (AMAT)",
    "Comparar arquitecturas RISC y CISC y comprender el pipelining"
  ],
  "skills": [
    "sistemas-operativos",
    "arquitectura-computadores",
    "c",
    "algoritmos"
  ],
  "classes": []
}

# CLASS 1
class1 = {
  "id": make_id("class"),
  "title": "La Arquitectura Von Neumann y el Procesador",
  "summary": "Conceptos fundamentales de la arquitectura base de los computadores, el cuello de botella, el ciclo de instrucción y el manejo de interrupciones.",
  "activities": []
}

class1["activities"].extend([
  {
    "id": make_id("act-c1-reading"),
    "title": "El modelo Von Neumann y su cuello de botella",
    "type": "reading",
    "readingContent": "## El Modelo Clásico\n\nEn 1945, John von Neumann describió una arquitectura que sigue siendo la base de los procesadores actuales. Se compone de cuatro elementos principales:\n\n1. **Unidad de memoria:** Almacena tanto los datos como las instrucciones del programa en el mismo espacio.\n2. **Unidad Aritmético-Lógica (ALU):** Ejecuta las operaciones aritméticas (sumas, restas) y lógicas (AND, OR).\n3. **Unidad de Control (CU):** Coordina la obtención y ejecución de instrucciones.\n4. **Unidad de Entrada/Salida:** Gestiona la comunicación con el exterior (teclados, discos, red).\n\nEl hecho de que **datos e instrucciones compartan el mismo bus y memoria** es la característica definitoria, pero también su mayor debilidad. A esto se le conoce como el **cuello de botella de Von Neumann**.\n\n### El Cuello de Botella\n\nDado que el procesador (CPU) opera mucho más rápido que la memoria principal (RAM), y ambos comparten un único canal (bus), la CPU a menudo debe esperar (idle) a que lleguen las instrucciones o los datos. Esta diferencia de velocidad ha ido aumentando con los años. Para mitigar este problema, los sistemas modernos emplean memorias caché y paralelismo, temas que profundizaremos más adelante.\n\nComprender esta limitación es fundamental para un sistema operativo, ya que este debe programar tareas y manejar la memoria (paginación, swapping) de manera que se minimicen las esperas del procesador. Cuando el procesador está esperando, el sistema operativo puede decidir ejecutar otro proceso temporalmente."
  },
  {
    "id": make_id("act-c1-mcq"),
    "title": "Ejercicio 1",
    "type": "mcq",
    "prompt": "¿Cuál de las siguientes opciones describe correctamente el cuello de botella de Von Neumann?",
    "options": [
      "La limitación en la velocidad de la ALU para realizar cálculos matemáticos complejos.",
      "La limitación de ancho de banda al compartir el bus de comunicación entre CPU y memoria para datos e instrucciones.",
      "La incapacidad del sistema para procesar interrupciones de hardware rápidamente.",
      "La falta de espacio en el disco duro para almacenar programas grandes."
    ],
    "correctIndexes": [1],
    "optionExplanations": [
      "Incorrecto. La ALU suele ser muy rápida y no es la causa del cuello de botella estructural.",
      "Correcto. Al compartir el mismo bus para instrucciones y datos, la memoria no puede seguir el ritmo de la CPU, forzándola a esperar.",
      "Incorrecto. Esto se relaciona con el controlador de interrupciones, no con el modelo de Von Neumann.",
      "Incorrecto. El espacio de disco no es parte del modelo del cuello de botella entre CPU y RAM."
    ]
  },
  {
    "id": make_id("act-c1-reading"),
    "title": "El ciclo Fetch-Decode-Execute y los registros",
    "type": "reading",
    "readingContent": "## ¿Cómo ejecuta el procesador las instrucciones?\n\nLa CPU funciona mediante un ciclo infinito, conocido como el ciclo **Fetch-Decode-Execute** (Buscar-Decodificar-Ejecutar). Este ciclo es el latido del sistema, impulsado por el reloj del procesador.\n\n### 1. Fetch (Búsqueda)\nLa Unidad de Control busca la siguiente instrucción en la memoria principal y la lleva al procesador.\n\n### 2. Decode (Decodificación)\nEl procesador interpreta qué operación significa esa instrucción (por ejemplo, sumar dos números o cargar un dato de memoria) y prepara los datos necesarios.\n\n### 3. Execute (Ejecución)\nLa ALU realiza la operación matemática, o se ejecuta la transferencia de datos solicitada, y se almacena el resultado.\n\n## Registros Especiales de la CPU\nPara realizar este ciclo, el procesador utiliza pequeñas celdas de memoria ultrarrápidas llamadas **registros**:\n\n- **PC (Program Counter):** Almacena la dirección de memoria de la *siguiente* instrucción a ejecutar. Se incrementa automáticamente después de cada Fetch.\n- **MAR (Memory Address Register):** Contiene la dirección de memoria exacta que la CPU quiere leer o escribir.\n- **MDR (Memory Data Register):** Almacena los datos o instrucciones recién leídos de la memoria, o los datos listos para ser escritos.\n- **IR / CIR (Instruction Register):** Guarda la instrucción actual que se está decodificando y ejecutando.\n\nEl flujo de búsqueda típico es: El valor del **PC** se copia al **MAR**. La memoria devuelve el contenido de esa dirección al **MDR**. Luego, ese contenido (la instrucción) se copia al **IR** para decodificarse."
  },
  {
    "id": make_id("act-c1-fill"),
    "title": "Ejercicio 2",
    "type": "fill_blank",
    "prompt": "El registro ___ almacena la dirección de memoria de la próxima instrucción que la CPU debe ejecutar.",
    "blankAnswer": "PC",
    "explicitExplanation": "El PC (Program Counter) mantiene la pista de por dónde va la ejecución del programa almacenando la dirección de la siguiente instrucción."
  },
  {
    "id": make_id("act-c1-reading"),
    "title": "Interrupciones y Llamadas al Sistema (Syscalls)",
    "type": "reading",
    "readingContent": "## El flujo de control y las interrupciones\n\nSi la CPU solo siguiera el PC linealmente, no podría responder a eventos externos, como un clic del ratón o la finalización de una lectura de disco. Para esto existen las **interrupciones**.\n\nUna interrupción es una señal enviada a la CPU que le indica que debe detener temporalmente lo que está haciendo y atender un evento urgente.\n\nExisten varios tipos:\n- **Interrupciones de hardware (Asíncronas):** Generadas por dispositivos de E/S (teclado, disco, reloj). Pueden ocurrir en cualquier momento.\n- **Excepciones o Traps (Síncronas):** Generadas por el propio programa al hacer algo ilegal, como dividir por cero o acceder a memoria no permitida.\n- **Interrupciones por software (Syscalls):** Usadas por los programas de usuario para solicitar servicios al Sistema Operativo de forma controlada.\n\n## Modo Usuario vs. Modo Núcleo\nPara proteger el sistema, los procesadores modernos ofrecen (al menos) dos niveles de privilegio:\n1. **Modo Usuario (User Mode):** El código se ejecuta con permisos restringidos. No puede interactuar directamente con el hardware.\n2. **Modo Núcleo (Kernel Mode):** Acceso total al hardware y a todas las instrucciones de la CPU.\n\nCuando un programa normal (en Modo Usuario) necesita leer un archivo, debe ejecutar una instrucción especial (un *trap* o *syscall*). Esto desencadena una interrupción controlada: el procesador guarda su estado, **cambia a Modo Núcleo**, y salta a un manejador seguro dentro del Sistema Operativo. Una vez que el SO termina la tarea, devuelve el control al programa y vuelve a Modo Usuario. Este es el mecanismo fundamental de seguridad de todo sistema operativo moderno."
  },
  {
    "id": make_id("act-c1-tf"),
    "title": "Ejercicio 3",
    "type": "true_false",
    "prompt": "Una división por cero generada por un programa en ejecución produce una interrupción asíncrona de hardware.",
    "trueFalseAnswer": False,
    "explicitExplanation": "Falso. Una división por cero genera una excepción (trap) síncrona, ya que ocurre exactamente en respuesta a la instrucción que se está ejecutando, no por un evento de hardware externo asíncrono."
  },
  {
    "id": make_id("act-c1-code"),
    "title": "Ejercicio 4",
    "type": "code",
    "language": "c",
    "prompt": "Implementa un pequeño simulador del ciclo Fetch-Execute. Recibirás un arreglo de enteros `memory` que simula la RAM, y la variable `pc` con la dirección inicial. Las instrucciones son simples: \n- `1`: Carga el siguiente valor de memoria en el acumulador.\n- `2`: Suma el siguiente valor de memoria al acumulador.\n- `99`: HALT (detener ejecución).\n\nDevuelve el valor final del acumulador. Asume que los datos están almacenados directamente después del código de operación.",
    "starterCode": "#include <stdio.h>\n\nint run_cpu(int* memory, int pc) {\n  int acc = 0;\n  // Implementa el ciclo Fetch-Execute\n  return acc;\n}",
    "testCases": [
      {
        "id": "tc1",
        "input": "1 10 2 5 99\n0",
        "expectedOutput": "15"
      },
      {
        "id": "tc2",
        "input": "1 100 2 20 2 5 99\n0",
        "expectedOutput": "125",
        "hidden": True
      }
    ]
  }
])
course["classes"].append(class1)

# CLASS 2
class2 = {
  "id": make_id("class"),
  "title": "Jerarquía de Memoria y Caché",
  "summary": "Exploración de la jerarquía de memoria, localidad espacial y temporal, y cálculo del rendimiento de la caché (AMAT).",
  "activities": []
}

class2["activities"].extend([
  {
    "id": make_id("act-c2-reading"),
    "title": "La Jerarquía de Memoria y el Principio de Localidad",
    "type": "reading",
    "readingContent": "## ¿Por qué existe una jerarquía?\n\nSi la CPU necesita datos rápidos, ¿por qué no hacemos toda la memoria con tecnología rápida? La respuesta es el costo económico y físico. La memoria SRAM (usada en cachés y registros) es extremadamente rápida, pero muy cara, voluminosa y consume más energía por byte. La DRAM (memoria principal) es más lenta pero densa y barata. Los discos (HDD/SSD) son aún más lentos, densos y baratos.\n\nPara obtener un equilibrio, los arquitectos diseñaron una **jerarquía de memoria**:\n\n1. Registros de CPU (más rápido, menor capacidad)\n2. Caché L1, L2, L3\n3. Memoria Principal (RAM)\n4. Almacenamiento secundario (Discos)\n\nEl sistema intenta mantener los datos que más se necesitan en los niveles superiores (rápidos).\n\n## El Principio de Localidad\nEste sistema funciona gracias a que los programas no acceden a la memoria de manera aleatoria. Exhiben dos propiedades matemáticas importantes conocidas como **localidad de referencia**:\n\n1. **Localidad Temporal:** Si un programa accede a una dirección de memoria, es muy probable que vuelva a acceder a la misma dirección pronto. Ejemplo: Las variables iteradoras en un bucle (`for(int i=0; i<N; i++)`), donde `i` se lee y actualiza constantemente.\n\n2. **Localidad Espacial:** Si un programa accede a una dirección de memoria, es muy probable que pronto acceda a direcciones cercanas. Ejemplo: Recorrer un arreglo secuencialmente. Como los datos en un arreglo están contiguos en memoria, acceder al elemento `0` predice el acceso al elemento `1`.\n\nGracias a la localidad espacial, la memoria caché transfiere datos desde la RAM en **bloques** o **líneas** (por ejemplo, de 64 bytes). Si pides un entero de 4 bytes, la caché trae ese entero y los siguientes 60 bytes, asumiendo que los necesitarás pronto."
  },
  {
    "id": make_id("act-c2-match"),
    "title": "Ejercicio 1",
    "type": "matching",
    "prompt": "Relaciona cada concepto con su definición correcta:",
    "matchingPairs": [
      {
        "id": "p1",
        "left": "Localidad Temporal",
        "right": "Acceder repetidamente a la misma variable en un corto periodo"
      },
      {
        "id": "p2",
        "left": "Localidad Espacial",
        "right": "Acceder secuencialmente a los elementos de un arreglo"
      },
      {
        "id": "p3",
        "left": "Línea de Caché (Bloque)",
        "right": "La unidad mínima de transferencia entre la caché y la RAM"
      }
    ]
  },
  {
    "id": make_id("act-c2-reading"),
    "title": "Rendimiento de Caché: Tasa de Acierto y AMAT",
    "type": "reading",
    "readingContent": "## Hit Rate (Tasa de Acierto) y Miss Rate (Tasa de Fallo)\n\nCuando la CPU busca un dato, primero revisa la caché. Si lo encuentra, es un **Acierto (Hit)**. Si no, es un **Fallo (Miss)** y debe buscarlo en la memoria más lenta.\n\n- **Hit Rate (HR):** Porcentaje de accesos que se encuentran en la caché. \n- **Miss Rate (MR):** Porcentaje de accesos que NO se encuentran en la caché. (MR = 1 - HR).\n\nPor ejemplo, si de 100 accesos, 95 se encuentran en la caché, la Tasa de Acierto es del 95% (0.95) y la de fallo es 5% (0.05).\n\n## AMAT (Average Memory Access Time)\n\nPara evaluar qué tan bien está funcionando el sistema de memoria en promedio, usamos la fórmula del AMAT (Tiempo Medio de Acceso a Memoria):\n\n**AMAT = Hit_Time + (Miss_Rate × Miss_Penalty)**\n\nDonde:\n- **Hit_Time:** El tiempo que toma acceder a la caché (siempre se paga este tiempo para verificar si está).\n- **Miss_Rate:** La fracción de fallos.\n- **Miss_Penalty:** El tiempo adicional que toma acceder a la memoria principal si hay un fallo.\n\n### Ejemplo Práctico:\nSupongamos un procesador con:\n- Hit Time = 1 ciclo de reloj.\n- Miss Penalty = 100 ciclos de reloj.\n- Miss Rate = 2% (0.02).\n\nEl cálculo sería:\nAMAT = 1 + (0.02 × 100) = 1 + 2 = 3 ciclos.\n\nIncluso con una caché lentísima de fondo (100 ciclos), una buena tasa de aciertos logra que el acceso *promedio* se perciba como si tardara solo 3 ciclos. El sistema operativo juega un papel crucial aquí: un mal planificador de hilos puede estar moviendo procesos entre núcleos y destrozando la localidad de la caché, provocando altos Miss Rates."
  },
  {
    "id": make_id("act-c2-pred"),
    "title": "Ejercicio 2",
    "type": "output_prediction",
    "prompt": "Calcula el AMAT e imprime el valor resultante. Tienes una caché donde acceder toma 2 ns. Ir a la memoria principal toma 50 ns adicionales. Tu programa tuvo 1000 accesos a memoria, de los cuales fallaron 40.",
    "predictionCode": "Hit Time = 2\nMiss Penalty = 50\nAccesos Totales = 1000\nFallos = 40\n\nMiss Rate = Fallos / Accesos Totales\nAMAT = Hit Time + (Miss Rate * Miss Penalty)\n\nImprimir AMAT",
    "predictionOutput": "4",
    "explicitExplanation": "Miss Rate = 40 / 1000 = 0.04 (4%). AMAT = 2 + (0.04 * 50) = 2 + 2 = 4 ns."
  },
  {
    "id": make_id("act-c2-reading"),
    "title": "Escritura en Caché y Políticas de Reemplazo",
    "type": "reading",
    "readingContent": "## Políticas de Escritura (Write Policies)\n\nCuando la CPU modifica un dato en la caché (por ejemplo, `x = 5`), ese dato ahora es diferente al que está almacenado en la memoria principal RAM. Existen dos estrategias principales para manejar esto:\n\n1. **Write-Through (Escritura Inmediata):** Cada vez que se modifica un dato en la caché, se escribe también en la RAM al mismo tiempo. \n   - *Ventaja:* La RAM siempre está actualizada (consistente).\n   - *Desventaja:* Genera mucho tráfico de bus, haciendo el sistema más lento en escrituras intensivas.\n\n2. **Write-Back (Escritura Diferida):** La modificación se hace *solo* en la caché. Se marca ese bloque con un bit llamado **Dirty Bit** (bit de suciedad). El bloque modificado solo se copia a la RAM cuando es necesario sacarlo de la caché para hacer espacio.\n   - *Ventaja:* Mucho más rápido, ya que las múltiples escrituras a la misma variable solo requieren un viaje final a la RAM.\n   - *Desventaja:* Mayor complejidad de hardware y riesgo de inconsistencia si múltiples núcleos comparten memoria sin un protocolo de coherencia estricto.\n\n## Políticas de Reemplazo (Replacement Policies)\n\nLas cachés son pequeñas. Pronto se llenan. Cuando llega un nuevo bloque de datos desde la RAM y la caché está llena, hay que desalojar un bloque existente. ¿A cuál sacamos? \n\nLas políticas de reemplazo más comunes son:\n- **LRU (Least Recently Used - Menos Recientemente Usado):** Desaloja el bloque que lleva más tiempo sin ser accedido. Es excelente aprovechando la localidad temporal, pero requiere hardware extra para llevar registro del tiempo.\n- **FIFO (First-In, First-Out):** Saca el bloque que entró primero a la caché, sin importar si se sigue usando.\n- **Aleatorio (Random):** Elige uno al azar. Sorprendentemente, en cachés grandes o con patrones impredecibles, rinde casi igual de bien que esquemas más complejos."
  },
  {
    "id": make_id("act-c2-mcq"),
    "title": "Ejercicio 3",
    "type": "mcq",
    "prompt": "¿Cuál es la función del 'Dirty Bit' (bit de suciedad) en una política de Write-Back?",
    "options": [
      "Indicar que el bloque de caché contiene un error y debe ser borrado.",
      "Señalar que el bloque en caché ha sido modificado y es diferente a la copia en la memoria principal.",
      "Obligar al sistema a escribir el dato a la memoria principal inmediatamente.",
      "Marcar que el bloque es el menos recientemente usado y debe ser desalojado."
    ],
    "correctIndexes": [1],
    "optionExplanations": [
      "Incorrecto. No señala errores de datos.",
      "Correcto. Indica que el dato es más reciente que el de la memoria RAM, y debe guardarse en la RAM antes de ser reemplazado.",
      "Incorrecto. Esa es la definición de Write-Through, que no usa Dirty Bits.",
      "Incorrecto. Eso está relacionado con algoritmos de reemplazo como LRU, no con la política de escritura."
    ]
  },
  {
    "id": make_id("act-c2-code"),
    "title": "Ejercicio 4",
    "type": "code",
    "language": "c",
    "prompt": "Escribe una función en C que calcule el AMAT general. Recibirás como parámetros `hit_time`, `miss_penalty`, `total_accesses`, y `misses`. La función debe devolver un número de punto flotante (float) que represente el AMAT.",
    "starterCode": "#include <stdio.h>\n\nfloat calculate_amat(float hit_time, float miss_penalty, int total_accesses, int misses) {\n  // Tu código aquí\n  return 0.0;\n}",
    "testCases": [
      {
        "id": "tc1",
        "input": "2.0 50.0 1000 40",
        "expectedOutput": "4.00"
      },
      {
        "id": "tc2",
        "input": "1.0 100.0 2000 100",
        "expectedOutput": "6.00",
        "hidden": True
      }
    ]
  }
])
course["classes"].append(class2)

# CLASS 3
class3 = {
  "id": make_id("class"),
  "title": "RISC, CISC y Pipelining",
  "summary": "Arquitecturas de conjunto de instrucciones (ISA), el concepto de Pipelining (segmentación) y predicción de saltos.",
  "activities": []
}

class3["activities"].extend([
  {
    "id": make_id("act-c3-reading"),
    "title": "CISC vs RISC: Las dos filosofías de diseño",
    "type": "reading",
    "readingContent": "## Instruction Set Architecture (ISA)\nEl Conjunto de Instrucciones es el vocabulario que entiende un procesador. Define qué operaciones puede hacer (sumar, mover datos, saltar). Históricamente, han existido dos enfoques radicalmente distintos para diseñarlos:\n\n### CISC (Complex Instruction Set Computer)\nEn los primeros días, la memoria era minúscula y carísima. Los diseñadores querían que los programas ocuparan la menor cantidad de bytes posible. Para lograrlo, crearon procesadores CISC, con instrucciones complejas que hacían mucho trabajo de una vez. \n\nPor ejemplo, en CISC puedes tener una instrucción que diga: \"Multiplica el valor en la dirección de memoria A por el valor en la memoria B, y guarda el resultado en la memoria A\". Una sola instrucción hace tres lecturas, cálculo y una escritura. **x86** (Intel, AMD) es la arquitectura CISC por excelencia.\n\n### RISC (Reduced Instruction Set Computer)\nAños más tarde, los investigadores notaron que las instrucciones complejas hacían al hardware interno demasiado complicado y lento. Surgió RISC. La idea de RISC es tener instrucciones muy simples. Cada instrucción hace una sola cosa, y todas las instrucciones tienen el mismo tamaño en bytes y se ejecutan (idealmente) en 1 ciclo de reloj.\n\nEn RISC, no puedes multiplicar datos directamente en la memoria. Tienes que cargar A en un registro (1 instruccion), cargar B en otro registro (2da instr.), multiplicarlos en los registros (3ra instr.) y guardar el resultado en memoria (4ta instr.). Los programas ocupan más espacio en disco/memoria, pero el hardware de la CPU es muy simple y puede correr a frecuencias de reloj altísimas consumiendo muy poca energía. **ARM** (Móviles, Apple Silicon) es la arquitectura RISC por excelencia."
  },
  {
    "id": make_id("act-c3-sa"),
    "title": "Ejercicio 1",
    "type": "short_answer",
    "prompt": "¿Qué familia de procesadores dominantes en el mercado móvil y procesadores Apple Silicon utiliza una filosofía RISC?",
    "shortAnswer": "ARM",
    "explicitExplanation": "ARM es el diseño RISC de facto en el mundo móvil y ahora también en laptops eficientes (Apple Silicon), debido a su alta eficiencia energética originada por su simplicidad."
  },
  {
    "id": make_id("act-c3-reading"),
    "title": "Pipelining (Segmentación de Cauce)",
    "type": "reading",
    "readingContent": "## La línea de ensamblaje del procesador\n\nSi recuerdas el ciclo Fetch-Decode-Execute, parece secuencial: hasta que no termina una instrucción, no empieza la otra. Esto es ineficiente, como si en una fábrica de autos armaras todo el auto antes de meter las piezas del siguiente.\n\nEl **Pipelining** divide la ejecución de una instrucción en varias etapas independientes. Una segmentación clásica de 5 etapas en RISC (MIPS) es:\n1. **IF (Instruction Fetch):** Búsqueda de instrucción.\n2. **ID (Instruction Decode):** Decodificación y lectura de registros.\n3. **EX (Execute):** Ejecución de ALU.\n4. **MEM (Memory):** Acceso a memoria de datos (si aplica).\n5. **WB (Write Back):** Escribir resultado en el registro.\n\nCon Pipelining, mientras la Instrucción 1 está en EX, la Instrucción 2 ya está en ID, y la Instrucción 3 está en IF. El rendimiento del procesador (Throughput) se multiplica drásticamente. Lo ideal es completar **1 instrucción por cada ciclo de reloj** (IPC = 1).\n\n## Peligros del Cauce (Hazards)\nDesafortunadamente, el pipeline no siempre puede fluir sin trabas. Se enfrenta a riesgos (hazards) que obligan a detener la línea, insertando ciclos vacíos (stall o burbujas):\n\n- **Riesgos Estructurales:** Dos instrucciones intentan usar el mismo recurso de hardware (como la memoria) en el mismo ciclo.\n- **Riesgos de Datos (Data Hazards):** Una instrucción necesita un dato que la instrucción anterior todavía no ha terminado de calcular y guardar.\n- **Riesgos de Control:** Ocasionados por las instrucciones de salto (como los condicionales `if`). Si el procesador salta a otra parte del código, las instrucciones que ya había metido especulativamente al pipeline (las que seguían linealmente) resultan ser incorrectas y deben descartarse (flush), perdiendo ciclos valiosos."
  },
  {
    "id": make_id("act-c3-tf"),
    "title": "Ejercicio 2",
    "type": "true_false",
    "prompt": "El Pipelining reduce el tiempo que tarda una única instrucción individual en ejecutarse de principio a fin (latencia).",
    "trueFalseAnswer": False,
    "explicitExplanation": "Falso. El pipelining NO acelera una instrucción individual (incluso puede tardar un poco más por el overhead entre etapas). Lo que aumenta drásticamente es el THROUGHPUT (rendimiento general), es decir, cuántas instrucciones se completan por segundo."
  },
  {
    "id": make_id("act-c3-reading"),
    "title": "Predicción de Saltos (Branch Prediction)",
    "type": "reading",
    "readingContent": "## El problema de las sentencias IF\n\nComo mencionamos en los riesgos de control, los saltos (branches) son el enemigo natural del pipelining. \n\nImagina un código:\n```c\nif (x == 0) {\n    ejecutar_A();\n} else {\n    ejecutar_B();\n}\n```\nCuando el procesador trae (Fetch) la instrucción `if (x == 0)`, tardará varias etapas en procesarla y evaluarla (Execute). Durante esos ciclos, el pipeline está ocioso esperando saber si el flujo sigue hacia A o hacia B. ¡Si esperamos, desperdiciamos mucho tiempo!\n\n## Predicción de Saltos\nPara solucionar esto, los procesadores modernos incluyen hardware de **Predicción de Saltos** (*Branch Prediction*).\n\nEn lugar de esperar, el procesador adivina qué camino tomará el condicional basándose en el historial reciente. Si en las últimas 10 veces que pasamos por ese `for` el bucle continuó, el procesador \"predice\" que volverá a continuar y empieza a introducir (fetch) las siguientes instrucciones en el pipeline de forma **especulativa**.\n\n- **Si la predicción es correcta:** El procesador no perdió ni un solo ciclo de reloj. ¡Éxito!\n- **Si la predicción falla (Mispredict):** El procesador se da cuenta en la etapa EX de que tomó el camino equivocado. Debe vaciar el pipeline (flush) descartando el trabajo erróneo, y comenzar a buscar la ruta correcta, lo cual tiene una penalización de rendimiento (branch penalty). \n\nEste mecanismo es tan efectivo que los predictores modernos tienen tasas de acierto superiores al 95%. "
  },
  {
    "id": make_id("act-c3-mcq"),
    "title": "Ejercicio 3",
    "type": "mcq",
    "prompt": "¿Qué ocurre si la CPU realiza una predicción de salto incorrecta (mispredict) en su pipeline?",
    "options": [
      "El programa falla (crash) y lanza una excepción síncrona.",
      "Debe descartar (flush) las instrucciones cargadas incorrectamente en el pipeline y sufrir una penalización de ciclos.",
      "El procesador reescribe el código para evitar ese salto en el futuro.",
      "La CPU pasa a ejecutar el código en el disco duro."
    ],
    "correctIndexes": [1],
    "optionExplanations": [
      "Incorrecto. No hay un error a nivel de programa, es solo una penalización de rendimiento.",
      "Correcto. Todo el trabajo especulativo posterior a la predicción se desecha, vaciando el pipeline e iniciando con las instrucciones correctas.",
      "Incorrecto. El procesador no puede alterar el binario; solo guarda un registro en su tabla de historial para futuras decisiones.",
      "Incorrecto."
    ]
  },
  {
    "id": make_id("act-c3-code"),
    "title": "Ejercicio 4",
    "type": "code",
    "language": "c",
    "prompt": "Escribe una función en C que simule el tiempo total en ciclos de un bucle ejecutado en un pipeline. La función recibe el número total de saltos (`num_branches`), la cantidad de veces que se predijo mal (`mispredicts`), y la penalización de ciclos por cada error (`penalty`). Asume que un bucle base sin fallos tomaría 1 ciclo por cada salto. Retorna el número total de ciclos.",
    "starterCode": "#include <stdio.h>\n\nint calculate_cycles(int num_branches, int mispredicts, int penalty) {\n  // Tu código aquí\n  return 0;\n}",
    "testCases": [
      {
        "id": "tc1",
        "input": "100 5 10",
        "expectedOutput": "150"
      },
      {
        "id": "tc2",
        "input": "500 50 15",
        "expectedOutput": "1250",
        "hidden": True
      }
    ]
  }
])
course["classes"].append(class3)

# CLASS 4 (Evaluacion)
class4 = {
  "id": make_id("class"),
  "title": "Evaluación: Arquitectura de Computadores",
  "summary": "Evaluación final de todos los conceptos de Von Neumann, Memorias, Caché, RISC/CISC y Pipeline.",
  "activities": []
}

class4["activities"].extend([
  {
    "id": make_id("act-c4-mcq"),
    "title": "Ejercicio 1",
    "type": "mcq",
    "prompt": "¿Cuál es la principal característica estructural que define la arquitectura de Von Neumann?",
    "options": [
      "Procesadores multi-núcleo integrados en la misma pastilla de silicio.",
      "El almacenamiento de datos e instrucciones en el mismo espacio de memoria, compartiendo el mismo bus.",
      "Uso exclusivo de registros para todas las operaciones, sin acceder a la memoria externa.",
      "Separación estricta de cachés para instrucciones (L1i) y datos (L1d)."
    ],
    "correctIndexes": [1],
    "optionExplanations": [
      "Incorrecto. Esto es un diseño moderno, no de Von Neumann de 1945.",
      "Correcto. Es la base de este modelo, lo que facilita la programación pero genera el cuello de botella.",
      "Incorrecto. Eso haría inútil la máquina.",
      "Incorrecto. Eso se acerca más a una arquitectura Harvard."
    ]
  },
  {
    "id": make_id("act-c4-tf"),
    "title": "Ejercicio 2",
    "type": "true_false",
    "prompt": "Cuando un programa en modo usuario ejecuta una llamada al sistema (syscall) para abrir un archivo, la CPU transiciona temporalmente a Modo Núcleo mediante una interrupción síncrona (trap).",
    "trueFalseAnswer": True,
    "explicitExplanation": "Verdadero. Las syscalls utilizan instrucciones especiales (traps) que causan una transición controlada al Modo Núcleo, permitiendo que el sistema operativo realice tareas privilegiadas en nombre del proceso de usuario."
  },
  {
    "id": make_id("act-c4-match"),
    "title": "Ejercicio 3",
    "type": "matching",
    "prompt": "Empareja cada registro de la CPU con su función en el ciclo Fetch-Decode-Execute:",
    "matchingPairs": [
      {
        "id": "p1",
        "left": "PC (Program Counter)",
        "right": "Mantiene la dirección de la siguiente instrucción."
      },
      {
        "id": "p2",
        "left": "MAR (Memory Address Register)",
        "right": "Almacena la dirección exacta a la que la CPU va a acceder en memoria."
      },
      {
        "id": "p3",
        "left": "IR (Instruction Register)",
        "right": "Guarda la instrucción que está siendo decodificada."
      }
    ]
  },
  {
    "id": make_id("act-c4-fill"),
    "title": "Ejercicio 4",
    "type": "fill_blank",
    "prompt": "El principio de localidad ___ predice que si accedes a la posición de memoria X, probablemente accederás a X+1 muy pronto.",
    "blankAnswer": "espacial",
    "explicitExplanation": "La localidad espacial tiene que ver con direcciones adyacentes o cercanas en el espacio de memoria."
  },
  {
    "id": make_id("act-c4-sa"),
    "title": "Ejercicio 5",
    "type": "short_answer",
    "prompt": "¿Qué arquitectura se caracteriza por tener instrucciones simples, de longitud fija, diseñadas para ejecutarse en 1 ciclo de reloj (por ejemplo, ARM)?",
    "shortAnswer": "RISC",
    "explicitExplanation": "RISC (Reduced Instruction Set Computer) aboga por instrucciones sencillas que facilitan el pipelining y la eficiencia."
  },
  {
    "id": make_id("act-c4-pred"),
    "title": "Ejercicio 6",
    "type": "output_prediction",
    "prompt": "Un bucle de código intenta acceder a la memoria 100 veces. La política es Write-Back con un algoritmo LRU. Tienes 90 aciertos y 10 fallos. El tiempo en caché es 1 ns y la penalización es 20 ns. ¿Cuál es el AMAT exacto que el sistema debe reportar?",
    "predictionCode": "Aciertos = 90, Fallos = 10, Total = 100\nHit Time = 1\nMiss Penalty = 20\n\nCalcula y muestra el AMAT.",
    "predictionOutput": "3",
    "explicitExplanation": "Miss Rate = 10 / 100 = 0.10. AMAT = 1 + (0.10 * 20) = 1 + 2 = 3 ns."
  },
  {
    "id": make_id("act-c4-code"),
    "title": "Ejercicio 7",
    "type": "code",
    "language": "c",
    "prompt": "Implementa una calculadora de AMAT para un sistema de memoria caché Multinivel (L1, L2, Memoria Principal). El cálculo para dos niveles es:\nAMAT = Hit_Time_L1 + Miss_Rate_L1 * (Hit_Time_L2 + Miss_Rate_L2 * Miss_Penalty_L2).\nRecibirás 5 valores: Hit Time de L1, Miss Rate de L1 (en decimal), Hit Time de L2, Miss Rate de L2 (en decimal), y Penalización a RAM.\nDevuelve el AMAT final (float).",
    "starterCode": "#include <stdio.h>\n\nfloat calc_multilevel_amat(float ht_l1, float mr_l1, float ht_l2, float mr_l2, float pen_ram) {\n  // Implementa la fórmula\n  return 0.0;\n}",
    "testCases": [
      {
        "id": "tc1",
        "input": "1.0 0.1 5.0 0.2 100.0",
        "expectedOutput": "3.50"
      },
      {
        "id": "tc2",
        "input": "2.0 0.05 10.0 0.1 200.0",
        "expectedOutput": "3.50",
        "hidden": True
      }
    ]
  }
])
course["classes"].append(class4)

with open('courses/json-ready-courses/operating-systems-arquitectura-de-computadores-par-xxcba.json', 'w', encoding='utf-8') as f:
    json.dump(course, f, indent=2, ensure_ascii=False)
