import json

with open('courses/so/json-ready-courses/ai-1784964896686-fifajl.json', 'r', encoding='utf-8') as f:
    course = json.load(f)

c = course['classes'][0]
a = next((act for act in c['activities'] if act['type'] == 'code'), None)
if a:
    a['title'] = 'Ejercicio 4: Primer Hola Mundo en C'
    a['prompt'] = 'Modifica el programa para que imprima exactamente la frase: "Iniciando el sistema..." seguida de un salto de línea (\\n).'
    a['starterCode'] = '#include <stdio.h>\n\nint main() {\n    // Reemplaza esto con tu printf\n    printf("Mensaje incorrecto\\n");\n    return 0;\n}\n'
    a['testCases'] = [{'id': 'tc1', 'input': '', 'expectedOutput': 'Iniciando el sistema...\n', 'hidden': False}]

with open('courses/so/json-ready-courses/ai-1784964896686-fifajl.json', 'w', encoding='utf-8') as f:
    json.dump(course, f, ensure_ascii=False, indent=2)

print("Course modified successfully.")
