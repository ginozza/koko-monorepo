import json

file_path = r'c:\Users\Juan Simancas\Documents\Projects\koko\courses\so\json-ready-courses\ai-1784964896686-fifajl.json'

with open(file_path, 'r', encoding='utf-8') as f:
    data = json.load(f)

for c in data['classes']:
    if c['id'] == 'class-1':
        for act in c['activities']:
            if act['id'] == 'act-c1-code-1':
                act['title'] = 'Ejercicio 4: Calculadora de Tamaños de Memoria'
                act['prompt'] = 'Basado en los fundamentos de memoria, escribe un programa en C que calcule el tamaño en Kilobytes (KB) a partir de una variable entera `bytes` (sabiendo que 1 KB = 1024 bytes), y lo imprima con 2 decimales.'
                act['starterCode'] = '#include <stdio.h>\n\nint main() {\n    int bytes = 5000;\n    // Tu codigo aqui\n    \n    return 0;\n}'
                act['testCases'] = [{'id': 'tc1', 'input': '', 'expectedOutput': '4.88'}]
                act['expectedOutput'] = "El programa imprime '4.88'."

    elif c['id'] == 'class-2':
        for act in c['activities']:
            if act['id'] == 'act-c2-code-1':
                act['title'] = 'Ejercicio 4: Múltiplos en Bucle'
                act['prompt'] = 'Inspirado en el taller de control de flujo (donde imprimían pares del 1 al 100), escribe un programa que imprima los múltiplos de 5 entre el 1 y el 50 (inclusive) usando un bucle for, cada uno en una nueva línea.'
                act['starterCode'] = '#include <stdio.h>\n\nint main() {\n    // Tu codigo aqui usando un bucle for\n    \n    return 0;\n}'
                act['testCases'] = [{'id': 'tc1', 'input': '', 'expectedOutput': '5\n10\n15\n20\n25\n30\n35\n40\n45\n50'}]
                act['expectedOutput'] = "Deberá imprimir los múltiplos de 5 saltando de línea."
            elif act['id'] == 'act-c2-pred-1':
                act['prompt'] = "¿Qué sucede en este código inspirado en el monitor de servicios del taller de control de flujo?"
                act['predictionCode'] = "int n = 0;\nwhile (1) {\n    if (n == 3) break;\n    n++;\n}\nprintf(\"%d\", n);"
                act['predictionOutput'] = "3"
                act['explicitExplanation'] = "El bucle infinito (while(1)) se rompe cuando n llega a 3 gracias a la sentencia break, típica para salir al recibir una señal."

    elif c['id'] == 'class-3':
        for act in c['activities']:
            if act['id'] == 'act-c3-code-1':
                act['title'] = 'Ejercicio 4: Intercambio de Prioridades'
                act['prompt'] = 'Basado en el ejercicio de intercambio del taller de punteros, implementa la función `swap_priorities` que recibe dos punteros a enteros (representando prioridades de procesos en lugar de valores genéricos) e intercambia sus valores.'
                act['starterCode'] = '#include <stdio.h>\n\nvoid swap_priorities(int *p1, int *p2) {\n    // Tu codigo aqui\n}\n\nint main() {\n    int prio_a = 1, prio_b = 99;\n    swap_priorities(&prio_a, &prio_b);\n    printf(\"%d %d\\n\", prio_a, prio_b);\n    return 0;\n}'
                act['testCases'] = [{'id': 'tc1', 'input': '', 'expectedOutput': '99 1'}]
                act['expectedOutput'] = "Deberá imprimir '99 1'."

    elif c['id'] == 'class-4':
        for act in c['activities']:
            if act['id'] == 'act-c4-code-1':
                act['title'] = 'Ejercicio 4: Búsqueda de Códigos de Error'
                act['prompt'] = 'Tomando la lógica del problema final del taller (búsqueda de un valor numérico objetivo), escribe un programa que cuente cuántas veces aparece el código `404` en un arreglo de enteros `registros`. Imprime el total de ocurrencias.'
                act['starterCode'] = '#include <stdio.h>\n\nint main() {\n    int registros[] = {200, 404, 500, 404, 403, 404};\n    int n = 6;\n    int target = 404;\n    int count = 0;\n    // Tu codigo aqui iterando sobre registros\n    \n    printf(\"%d\\n\", count);\n    return 0;\n}'
                act['testCases'] = [{'id': 'tc1', 'input': '', 'expectedOutput': '3'}]
                act['expectedOutput'] = "Deberá imprimir '3'."

    elif c['id'] == 'class-5':
        for act in c['activities']:
            if act['id'] == 'act-c5-code-1':
                act['title'] = 'Ejercicio 7: Cifrado Simple de Buffer (Evaluación)'
                act['prompt'] = 'Basado en el Problema 3 de los ejercicios propuestos del taller (Cifrado Dinámico), dado un arreglo de caracteres `buffer`, modifícalo sumando 1 al valor ASCII de cada carácter usando punteros, antes de llegar al carácter nulo. Imprime la cadena resultante.'
                act['starterCode'] = '#include <stdio.h>\n\nint main() {\n    char buffer[] = "HAL";\n    char *ptr = buffer;\n    \n    // Tu codigo aqui usando ptr para sumar 1 a cada letra (ej. H -> I)\n    \n    printf(\"%s\\n\", buffer);\n    return 0;\n}'
                act['testCases'] = [{'id': 'tc1', 'input': '', 'expectedOutput': 'IBM'}]
                act['expectedOutput'] = "Imprime 'IBM'."

with open(file_path, 'w', encoding='utf-8') as f:
    json.dump(data, f, indent=2, ensure_ascii=False)

print("JSON updated successfully.")
