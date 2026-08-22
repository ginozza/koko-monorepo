import json
import re

with open('courses/so/json-ready-courses/ai-1784964896686-fifajl.json', 'r', encoding='utf-8') as f:
    course = json.load(f)

for c_idx, cl in enumerate(course['classes']):
    is_exam = (c_idx == len(course['classes']) - 1)
    
    if is_exam:
        # En la clase de examen, todo se llama Ejercicio + número
        for a_idx, a in enumerate(cl['activities']):
            a['title'] = f"Ejercicio {a_idx + 1}"
    else:
        # En clases normales, dar títulos descriptivos
        last_reading_title = ""
        for a in cl['activities']:
            if a['type'] == 'reading':
                # Extraer título del primer header
                lines = a.get('readingContent', '').strip().split('\n')
                title = "Lectura"
                for line in lines:
                    if line.startswith('## '):
                        title = line.replace('## ', '').strip()
                        # Limpiar markdown bold etc si hay
                        title = title.replace('**', '').replace('*', '')
                        break
                a['title'] = title
                last_reading_title = title
            elif a['type'] == 'mcq':
                # Si es un MCQ, que se llame Quiz: [Titulo de la lectura]
                if last_reading_title:
                    a['title'] = f"Quiz: {last_reading_title}"
                else:
                    a['title'] = "Quiz de comprensión"
            elif a['type'] == 'code':
                # Quitar "Ejercicio X: " del título del código
                old_title = a.get('title', '')
                new_title = re.sub(r'^Ejercicio\s+\d+:\s+', '', old_title)
                a['title'] = new_title

with open('courses/so/json-ready-courses/ai-1784964896686-fifajl.json', 'w', encoding='utf-8') as f:
    json.dump(course, f, ensure_ascii=False, indent=2)

print("Titles updated successfully.")
