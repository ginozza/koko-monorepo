import json
import time

def generate_id(prefix):
    return f"{prefix}-{int(time.time() * 1000)}"

with open('catalog.json', 'r', encoding='utf-8') as f:
    orig_catalog = json.load(f)
orig_c = next(c for c in orig_catalog if c['id'] == 'ai-1784964896686-fifajl')

def get_orig_sections(class_idx):
    if class_idx >= len(orig_c['classes']): return []
    readings = [a for a in orig_c['classes'][class_idx]['activities'] if a['type'] == 'reading']
    if not readings: return []
    text = readings[0]['readingContent'].replace('\r\n', '\n')
    sections = []
    current = []
    for line in text.split('\n'):
        if line.startswith('## '):
            if current:
                sections.append('\n'.join(current))
                current = []
        current.append(line)
    if current:
        sections.append('\n'.join(current))
    return sections

orig_r0 = get_orig_sections(0) # 4 sections
orig_r1 = get_orig_sections(1) # 5 sections
orig_r2 = get_orig_sections(2) # 5 sections
orig_r3 = get_orig_sections(3) # 5 sections
orig_r4 = get_orig_sections(4) # 5 sections

classes_plan = [
    {
        "title": "Primeros Pasos en C y Compilación",
        "readings": [
            orig_r0[0],
            orig_r0[2], # Anatomia
            orig_r0[3]  # Compilando
        ],
        "code": {
            "title": "Ejercicio 4: Primer Hola Mundo en C",
            "prompt": "Modifica el programa para que imprima exactamente la frase: \"Iniciando el sistema...\" seguida de un salto de línea (\\n).",
            "starterCode": "#include <stdio.h>\n\nint main() {\n    // Reemplaza esto con tu printf\n    printf(\"Mensaje incorrecto\\n\");\n    return 0;\n}\n",
            "testCases": [{"id": "tc1", "input": "", "expectedOutput": "Iniciando el sistema...\n", "hidden": False}]
        }
    },
    {
        "title": "Variables, Tipos y Entrada/Salida",
        "readings": [
            orig_r1[0], # Que es una variable
            orig_r1[1] + "\n\n" + orig_r1[2], # Tipos, Declarar
            orig_r1[4] # printf/scanf
        ],
        "code": {
            "title": "Ejercicio 4: Calculadora de Páginas Base",
            "prompt": "Escribe un programa que declare una variable entera `paginas` con valor 5. Sabiendo que cada página tiene 4096 bytes, calcula y muestra el tamaño total usando un printf, exactamente con este formato: \"Tamaño total: 20480 bytes\\n\". No uses scanf, solo inicializa la variable.",
            "starterCode": "#include <stdio.h>\n\nint main() {\n    // Declara 'paginas' y calcula los bytes\n    \n    return 0;\n}\n",
            "testCases": [{"id": "tc1", "input": "", "expectedOutput": "Tamaño total: 20480 bytes\n", "hidden": False}]
        }
    },
    {
        "title": "Control de Flujo",
        "readings": [
            "## Condicionales: Tomando decisiones\n\nEn C, la instrucción `if` evalúa una condición booleana. Si es verdadera, ejecuta un bloque de código; de lo contrario, puede ejecutar un bloque `else`. C no tiene un tipo `bool` nativo en sus orígenes, pero se incluyó posteriormente con `<stdbool.h>`. En C, **cualquier valor distinto de 0 es verdadero**, y **0 es falso**.\n\n```c\nint status = 1;\nif (status) {\n    printf(\"Sistema operativo corriendo\\n\");\n} else {\n    printf(\"Sistema detenido\\n\");\n}\n```",
            "## Bucles: Repitiendo tareas con while\n\nEl bucle `while` repite un bloque de código mientras una condición siga siendo evaluada como verdadera. Es fundamental para tareas que no tienen un límite fijo, como el *event loop* de una interfaz o la escucha activa de procesos del sistema.\n\n```c\nint procesos_activos = 3;\nwhile (procesos_activos > 0) {\n    printf(\"Atendiendo proceso...\\n\");\n    procesos_activos--;\n}\n```",
            "## El bucle for: Iteración estructurada\n\nEl bucle `for` agrupa la inicialización, la condición y el incremento en una sola línea. Es el bucle más utilizado para recorrer estructuras de datos como arreglos.\n\n```c\n// Imprime del 0 al 4\nfor (int i = 0; i < 5; i++) {\n    printf(\"Tick %d\\n\", i);\n}\n```\n\nEs importante notar que si declaras la variable de inicialización dentro del `for` (`int i = 0`), esta solo existirá dentro del bloque del bucle, manteniendo la memoria ordenada y evitando errores (solo en C99 o superior)."
        ],
        "code": {
            "title": "Ejercicio 4: Contador de Ticks",
            "prompt": "Escribe un programa usando un bucle `for` que imprima los números del 1 al 3, cada uno en una nueva línea con el formato \"Tick 1\", \"Tick 2\", etc. Al finalizar el bucle, imprime \"Sistema listo\" en una nueva línea.",
            "starterCode": "#include <stdio.h>\n\nint main() {\n    // Escribe tu bucle for aqui\n    \n    return 0;\n}\n",
            "testCases": [{"id": "tc1", "input": "", "expectedOutput": "Tick 1\nTick 2\nTick 3\nSistema listo\n", "hidden": False}]
        }
    },
    {
        "title": "Punteros y Memoria Base",
        "readings": [
            orig_r2[0], # La memoria como calle
            orig_r2[1] + "\n\n" + orig_r2[2], # El operador & y Puntero
            orig_r2[3] # desreferenciando
        ],
        "code": {
            "title": "Ejercicio 4: Modificando Valores Mágicos",
            "prompt": "Declara un entero `x` con el valor 10. Luego, declara un puntero a entero `ptr` que guarde la dirección de `x`. Usa el puntero para cambiar el valor de `x` a 99. Finalmente, imprime el nuevo valor de `x` usando printf, con el formato \"Valor actualizado: 99\\n\".",
            "starterCode": "#include <stdio.h>\n\nint main() {\n    int x = 10;\n    // Tu codigo aqui\n    \n    return 0;\n}\n",
            "testCases": [{"id": "tc1", "input": "", "expectedOutput": "Valor actualizado: 99\n", "hidden": False}]
        }
    },
    {
        "title": "Arreglos y Aritmética de Punteros",
        "readings": [
            orig_r3[0], # Memoria contigua con nombre
            orig_r3[1], # Aritmetica
            orig_r3[2]  # Peligro de limites
        ],
        "code": {
            "title": "Ejercicio 4: Listando PIDs",
            "prompt": "Se te proporciona un arreglo de 3 PIDs (Process IDs). Usa un bucle for para iterar el arreglo e imprimirlos uno por línea, por ejemplo \"PID: 101\", \"PID: 102\", etc.",
            "starterCode": "#include <stdio.h>\n\nint main() {\n    int pids[] = {1024, 2048, 4096};\n    // Escribe tu bucle for aqui\n    \n    return 0;\n}\n",
            "testCases": [{"id": "tc1", "input": "", "expectedOutput": "PID: 1024\nPID: 2048\nPID: 4096\n", "hidden": False}]
        }
    },
    {
        "title": "Funciones y Structs",
        "readings": [
            orig_r4[0], # Structs
            orig_r4[1], # Paso por valor
            "## Retornando punteros (Ojo con las variables locales)\n\nLas funciones nos permiten organizar código, pero cuando combinamos funciones con punteros, debemos ser cuidadosos. C siempre pasa los argumentos **por valor**. Si queremos que una función modifique una variable, debemos pasar su dirección de memoria (un puntero).\n\n```c\nvoid duplicar(int *val) {\n    *val = *val * 2;\n}\n```\n\nAdicionalmente, nunca debes retornar la dirección de una variable local definida en una función. Esa memoria se destruye cuando la función termina, lo que provocará fallos en el sistema si se intenta usar luego."
        ],
        "code": {
            "title": "Ejercicio 4: Estructura de Proceso",
            "prompt": "Define un `struct Proceso` fuera del main que contenga un entero `pid` y un entero `estado`. En el main, declara una variable de este tipo, asígnale `pid = 1` y `estado = 0`. Imprímelos con formato \"Proceso 1, Estado: 0\\n\".",
            "starterCode": "#include <stdio.h>\n\n// Define tu struct aqui\n\nint main() {\n    // Tu codigo aqui\n    \n    return 0;\n}\n",
            "testCases": [{"id": "tc1", "input": "", "expectedOutput": "Proceso 1, Estado: 0\n", "hidden": False}]
        }
    },
    {
        "title": "Asignación Dinámica y Zonas de Memoria",
        "readings": [
            orig_r4[2], # Mapa de memoria
            orig_r4[3], # malloc vs calloc
            "## Memory Leaks y Free\n\nCuando solicitas memoria al Heap mediante `malloc` o `calloc`, esa memoria te pertenece hasta que explícitamente le digas al sistema operativo que ya no la necesitas usando `free()`. Si tu programa pierde el puntero que apuntaba a esa memoria sin haberla liberado, se produce una **fuga de memoria** (memory leak).\n\n```c\nint *arr = malloc(5 * sizeof(int));\n// ... usar arr ...\nfree(arr); // Devolviendo la memoria\narr = NULL; // Buena practica\n```\n\nEn programas de larga duración, como los demonios de sistemas operativos, olvidar hacer `free` puede consumir toda la RAM del equipo."
        ],
        "code": {
            "title": "Ejercicio 4: Reservando un Arreglo Dinámico",
            "prompt": "Usa `malloc` para reservar un arreglo de 2 enteros. Asigna el valor 10 al índice 0, y 20 al índice 1. Imprime sus valores sumados (debería dar 30). Finalmente, libera la memoria con `free`. No olvides incluir stdlib.h.",
            "starterCode": "#include <stdio.h>\n#include <stdlib.h>\n\nint main() {\n    // Tu codigo aqui\n    \n    return 0;\n}\n",
            "testCases": [{"id": "tc1", "input": "", "expectedOutput": "30\n", "hidden": False}]
        }
    },
    {
        "title": "Evaluación Final: Fundamentos de C",
        "readings": [],
        "code": {
            "title": "Laboratorio: Intercambiador Clásico (Swap)",
            "prompt": "¡Hora de la evaluación práctica! Crea un programa en C con una función `void swap(int *a, int *b)` que reciba dos punteros a enteros e intercambie sus valores. En el main, declara dos enteros, x=5 y y=9, llámale a la función swap con ellos, e imprime el resultado final de ambos en el formato \"x: 9, y: 5\\n\".",
            "starterCode": "#include <stdio.h>\n\n// Define la funcion swap aqui\n\nint main() {\n    int x = 5;\n    int y = 9;\n    // Llama a swap y luego imprime\n    \n    return 0;\n}\n",
            "testCases": [{"id": "tc1", "input": "", "expectedOutput": "x: 9, y: 5\n", "hidden": False}]
        }
    }
]

new_classes = []
for c_idx, cl in enumerate(classes_plan):
    activities = []
    # Readings + MCQ
    for i, r_text in enumerate(cl['readings']):
        activities.append({
            "id": generate_id(f"reading-{c_idx}-{i}"),
            "type": "reading",
            "title": f"Lectura {i+1}",
            "readingContent": r_text
        })
        # Basic MCQ (To be populated later)
        activities.append({
            "id": generate_id(f"mcq-{c_idx}-{i}"),
            "type": "mcq",
            "title": f"Ejercicio {i+1}",
            "statement": "Pregunta de control (Autogenerar).",
            "options": ["A", "B", "C"],
            "correctIndexes": [0],
            "optionExplanations": ["", "", ""]
        })
    # Code
    code_act = cl['code']
    activities.append({
        "id": generate_id(f"code-{c_idx}"),
        "type": "code",
        "title": code_act['title'],
        "prompt": code_act['prompt'],
        "starterCode": code_act['starterCode'],
        "testCases": code_act['testCases']
    })
    
    new_classes.append({
        "id": generate_id(f"class-{c_idx}"),
        "title": cl['title'],
        "activities": activities
    })

course = {
    "id": "c-os-fundamentals-2026",
    "title": "Fundamentos del Lenguaje C para Sistemas Operativos",
    "description": "Aprende los fundamentos de C paso a paso. Control de flujo, punteros, memoria estática y dinámica. Un verdadero crash course diseñado para ser tu primer contacto con el lenguaje.",
    "level": "Intermedio",
    "classes": new_classes
}

with open('courses/so/json-ready-courses/ai-1784964896686-fifajl.json', 'w', encoding='utf-8') as f:
    json.dump(course, f, ensure_ascii=False, indent=2)

print("C Course successfully generated.")
