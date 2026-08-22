import json
import os

filepath = r'c:\Users\Juan Simancas\Documents\Projects\koko\courses\so\json-ready-courses\os-sincronizacion-hilos.json'

with open(filepath, 'r', encoding='utf-8') as f:
    data = json.load(f)

for c in data['classes']:
    # extract only the readings
    readings = [act for act in c['activities'] if act['type'] == 'reading']
    
    if c['id'] == 'class-1':
        c['activities'] = [
            readings[0],
            {
                "id": "act-c1-tf-1",
                "title": "Ejercicio 1: Memoria Compartida",
                "type": "true_false",
                "prompt": "Al crear múltiples hilos en un mismo proceso (como vimos en la teoría), estos comparten la misma pila (stack) de memoria, lo que facilita el intercambio rápido de variables locales.",
                "trueFalseAnswer": False,
                "explicitExplanation": "Falso. Los hilos comparten la memoria global y el heap, pero cada hilo mantiene su propia pila (stack) para sus variables locales y el rastro de funciones llamadas."
            },
            readings[1],
            {
                "id": "act-c1-mcq-1",
                "title": "Ejercicio 2: Condiciones de Carrera",
                "type": "mcq",
                "prompt": "¿Por qué las operaciones que parecen atómicas a nivel de código (como `x++`) causan condiciones de carrera cuando son ejecutadas por múltiples hilos?",
                "options": [
                    "Porque el compilador introduce retardos aleatorios para hilos.",
                    "Porque a nivel de ensamblador se dividen en lectura, modificación y escritura, pudiendo ser interrumpidas.",
                    "Porque la memoria RAM no soporta accesos simultáneos desde diferentes núcleos.",
                    "Porque el sistema operativo reinicia la variable a cero en cada cambio de contexto."
                ],
                "correctIndexes": [1],
                "optionExplanations": [
                    "Falso.",
                    "Correcto. Una operación `x++` implica cargar `x` a un registro, sumar 1, y guardar en memoria. Si un hilo es interrumpido en medio, otro hilo puede leer un estado desactualizado.",
                    "Falso. El hardware maneja la coherencia de caché.",
                    "Falso."
                ]
            },
            readings[2],
            {
                "id": "act-c1-code-1",
                "title": "Ejercicio 3: Carrera Simulada en Vectores",
                "type": "code",
                "language": "c",
                "prompt": "En este ejercicio, simularemos el efecto de una condición de carrera sobre un conteo sin mutex (inspirado en la creación inicial de hilos sin sincronización).\nEscribe un programa que reciba un número N (iteraciones) y dos valores de entrada A y B simulando lecturas simultáneas a una variable compartida que comienza en 0. Si ambos hilos leen el mismo valor simultáneamente, el incremento real solo será 1 en vez de 2. Simula y retorna el valor final de la variable compartida asumiendo que SIEMPRE se da esta superposición.",
                "starterCode": "#include <stdio.h>\n\nint simular_carrera(int iteraciones) {\n    // Si siempre hay superposición, cada iteración de 'dos hilos' solo suma 1 en total\n    // Retorna el valor total.\n    int valor_compartido = 0;\n    for(int i = 0; i < iteraciones; i++) {\n        // TODO: Simula el incremento superpuesto\n        \n    }\n    return valor_compartido;\n}\n\nint main() {\n    int n;\n    if (scanf(\"%d\", &n) == 1) {\n        printf(\"%d\\n\", simular_carrera(n));\n    }\n    return 0;\n}",
                "testCases": [
                    { "id": "tc1", "input": "10", "expectedOutput": "10" },
                    { "id": "tc2", "input": "50", "expectedOutput": "50", "hidden": True }
                ]
            }
        ]
        
    elif c['id'] == 'class-2':
        c['activities'] = [
            readings[0],
            {
                "id": "act-c2-mcq-1",
                "title": "Ejercicio 1: Bloqueo de Mutex",
                "type": "mcq",
                "prompt": "Si un hilo A llama a `pthread_mutex_lock()` y el mutex ya está bloqueado por el hilo B, ¿qué ocurre con el hilo A?",
                "options": [
                    "El hilo A aborta la ejecución con un error.",
                    "El hilo A se suspende pasivamente por el sistema operativo hasta que B llame a `pthread_mutex_unlock()`.",
                    "El hilo A se mantiene ejecutando un bucle infinito consumiendo CPU hasta que se libere.",
                    "El hilo A ignora el mutex y entra a la sección crítica."
                ],
                "correctIndexes": [1],
                "optionExplanations": [
                    "Falso.",
                    "Correcto. El hilo es puesto a dormir por el scheduler (bloqueo pasivo), evitando desperdiciar ciclos de CPU, como se muestra en las prácticas de búsqueda paralela.",
                    "Falso. Eso sería un spinlock, pero `pthread_mutex_lock` tradicional bloquea pasivamente.",
                    "Falso."
                ]
            },
            readings[1],
            {
                "id": "act-c2-tf-1",
                "title": "Ejercicio 2: Alcance Crítico",
                "type": "true_false",
                "prompt": "En programas como un buscador concurrente en arreglos, es una buena práctica encerrar todo el bucle `for` de búsqueda dentro de un bloque `pthread_mutex_lock`/`unlock` para asegurar que nada falle.",
                "trueFalseAnswer": False,
                "explicitExplanation": "Falso. La sección crítica debe ser lo más pequeña posible (por ejemplo, solo al actualizar la variable que guarda el resultado). Encerrar todo el bucle serializa el programa, perdiendo todo el paralelismo."
            },
            readings[2],
            {
                "id": "act-c2-code-1",
                "title": "Ejercicio 3: Búsqueda Concurrente (Simulada)",
                "type": "code",
                "language": "c",
                "prompt": "Inspirado en la búsqueda paralela (`search.c`). Tienes un arreglo de datos y varios 'hilos' simulados buscando un objetivo. Completa la función de guardado `registrar_hallazgo` que simula el uso de un mutex protegiendo un arreglo de resultados `results` y un contador `global_count`.",
                "starterCode": "#include <stdio.h>\n\nint global_count = 0;\nint results[100];\n\nvoid registrar_hallazgo(int pos, int thread_id) {\n    // Imagina que aquí inicia un pthread_mutex_lock\n    // TODO: Guarda la 'pos' en results[global_count] e incrementa global_count\n    \n    // Imagina que aquí termina un pthread_mutex_unlock\n}\n\nint main() {\n    int n, pos, tid;\n    if (scanf(\"%d\", &n) != 1) return 1;\n    for(int i=0; i<n; i++) {\n        scanf(\"%d %d\", &pos, &tid);\n        registrar_hallazgo(pos, tid);\n    }\n    printf(\"Total encontrados: %d\\n\", global_count);\n    return 0;\n}",
                "testCases": [
                    { "id": "tc1", "input": "3\n5 0\n12 1\n45 2", "expectedOutput": "Total encontrados: 3" },
                    { "id": "tc2", "input": "5\n1 0\n2 0\n3 0\n4 0\n5 0", "expectedOutput": "Total encontrados: 5", "hidden": True }
                ]
            }
        ]
        
    elif c['id'] == 'class-3':
        c['activities'] = [
            readings[0],
            {
                "id": "act-c3-mcq-1",
                "title": "Ejercicio 1: Despertares Espurios",
                "type": "mcq",
                "prompt": "¿Por qué es crucial verificar la variable de condición dentro de un bucle `while` (ej. `while(!listo) pthread_cond_wait(...)`) en lugar de un `if`?",
                "options": [
                    "Para evitar que el compilador optimice la variable de condición.",
                    "Porque un hilo podría sufrir un despertar espurio, o la condición podría volver a cambiar antes de que el hilo retome verdaderamente la ejecución.",
                    "Porque la sintaxis de POSIX exige que la función de espera esté dentro de una estructura repetitiva.",
                    "Para forzar un retardo (espera activa) que ayuda a sincronizar las memorias caché."
                ],
                "correctIndexes": [1],
                "optionExplanations": [
                    "Falso.",
                    "Correcto. Los despertares sin señal y las condiciones de carrera post-señal (interceptación por otro hilo) obligan a reevaluar la condición al despertar.",
                    "Falso.",
                    "Falso."
                ]
            },
            readings[1],
            {
                "id": "act-c3-tf-1",
                "title": "Ejercicio 2: Sincronización Iterativa",
                "type": "true_false",
                "prompt": "Al utilizar variables de condición para coordinar que un grupo de hilos termine una iteración (como en métodos iterativos tipo Jacobi), se debe usar `pthread_cond_broadcast` en lugar de `pthread_cond_signal` si deseamos despertar a todos los hilos esperando para avanzar a la siguiente fase.",
                "trueFalseAnswer": True,
                "explicitExplanation": "Verdadero. `pthread_cond_signal` despierta solo a un hilo. Si varios hilos están esperando (por ejemplo, a que termine la iteración actual), necesitamos `pthread_cond_broadcast` para que todos avancen al mismo tiempo."
            },
            readings[2],
            {
                "id": "act-c3-code-1",
                "title": "Ejercicio 3: Sincronización en Fases (Simulada)",
                "type": "code",
                "language": "c",
                "prompt": "Inspirado en el cálculo iterativo matricial. Simula la lógica donde N hilos deben completar su trabajo antes de que se haga un 'swap' de matrices y se despierte a los demás. Completa la función `hilo_termina_fase` que incrementa `listos` y, si es el último hilo en terminar, llama a `swap_matrices` e inicializa de nuevo `listos` a 0.",
                "starterCode": "#include <stdio.h>\n\nint n_threads = 4;\nint listos = 0;\nint swap_llamado = 0;\n\nvoid swap_matrices() {\n    swap_llamado++;\n}\n\nvoid hilo_termina_fase() {\n    // TODO: Incrementa listos. \n    // Si listos llega a n_threads, llama a swap_matrices() y resetea listos a 0.\n    // (Ignora el código real del mutex/cond, implementa la lógica contable)\n    \n}\n\nint main() {\n    int iteraciones;\n    if (scanf(\"%d\", &iteraciones) != 1) return 1;\n    for(int i=0; i<iteraciones; i++) {\n        for(int j=0; j<n_threads; j++) {\n            hilo_termina_fase();\n        }\n    }\n    printf(\"Swaps realizados: %d\\n\", swap_llamado);\n    return 0;\n}",
                "testCases": [
                    { "id": "tc1", "input": "3", "expectedOutput": "Swaps realizados: 3" },
                    { "id": "tc2", "input": "10", "expectedOutput": "Swaps realizados: 10", "hidden": True }
                ]
            }
        ]

    elif c['id'] == 'class-4':
        c['activities'] = [
            readings[0],
            {
                "id": "act-c4-mcq-1",
                "title": "Ejercicio 1: Semáforos vs Barreras",
                "type": "mcq",
                "prompt": "Aunque el material introduce Semáforos, en ocasiones necesitamos esperar a que N hilos lleguen a un punto (Barrera de sincronización). Un semáforo puede simular esto, pero la API POSIX provee `pthread_barrier_t`. ¿Cuál es la principal ventaja lógica de una barrera frente a un semáforo contador simple para procesar lotes?",
                "options": [
                    "Las barreras no sufren de condiciones de carrera internamente.",
                    "Las barreras se inicializan con el número esperado de hilos, y se resetean automáticamente cuando todos llegan, facilitando el trabajo en múltiples fases.",
                    "Las barreras son solo para uso entre procesos, no hilos.",
                    "No hay diferencia; `pthread_barrier_t` es solo un alias (typedef) de `sem_t`."
                ],
                "correctIndexes": [1],
                "optionExplanations": [
                    "Falso.",
                    "Correcto. Una barrera es ideal para algoritmos cíclicos (ej: procesamiento por lotes o iterativo en matrices). Al llegar el hilo N, todos se liberan y la barrera se prepara para el siguiente lote.",
                    "Falso. Son ideales para hilos.",
                    "Falso. Son estructuras de sincronización distintas."
                ]
            },
            readings[1],
            {
                "id": "act-c4-tf-1",
                "title": "Ejercicio 2: Semáforos Contadores",
                "type": "true_false",
                "prompt": "Si inicializas un semáforo contador con valor 5 (`sem_init(&sem, 0, 5)`), significa que hasta 5 hilos pueden ejecutar `sem_wait` sin bloquearse.",
                "trueFalseAnswer": True,
                "explicitExplanation": "Verdadero. El valor representa los 'recursos disponibles'. Cada llamada a `sem_wait` lo decrementa hasta llegar a 0."
            },
            readings[2],
            {
                "id": "act-c4-code-1",
                "title": "Ejercicio 3: Procesamiento por Lotes (Simulación)",
                "type": "code",
                "language": "c",
                "prompt": "Inspirado en el conteo embebido (`embebidos.c`) que procesa un archivo bloque por bloque coordinado por una barrera. Implementaremos un bucle secuencial que simula cómo un hilo principal lee bloques de un archivo, y no avanza de lote hasta no sumar correctamente. Simula el conteo total acumulando lotes.",
                "starterCode": "#include <stdio.h>\n\nint total_keywords = 0;\n\nvoid procesar_lote(int keywords_en_lote) {\n    // TODO: Suma las keywords leídas en este lote al total global\n    \n}\n\nint main() {\n    int lotes, palabras;\n    if (scanf(\"%d\", &lotes) != 1) return 1;\n    for(int i=0; i<lotes; i++) {\n        scanf(\"%d\", &palabras);\n        procesar_lote(palabras);\n        // Aquí habría un barrier_wait en un sistema real\n    }\n    printf(\"Total: %d\\n\", total_keywords);\n    return 0;\n}",
                "testCases": [
                    { "id": "tc1", "input": "4\n10 15 5 20", "expectedOutput": "Total: 50" },
                    { "id": "tc2", "input": "2\n100 200", "expectedOutput": "Total: 300", "hidden": True }
                ]
            }
        ]
        
    elif c['id'] == 'class-5':
        # Purely evaluative. Just keep exactly 3 questions or so? Wait, the final class has no readings. 
        # The prompt says: "y una clase final puramente evaluativa."
        pass

with open(filepath, 'w', encoding='utf-8') as f:
    json.dump(data, f, indent=2, ensure_ascii=False)
print("done")
