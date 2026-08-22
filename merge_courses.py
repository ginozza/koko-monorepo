import json
import os
import uuid

def generate_id(prefix):
    return f"{prefix}-{uuid.uuid4().hex[:8]}"

def restructure_class(cls, class_idx):
    new_acts = []
    readings = [act for act in cls.get('activities', []) if act.get('type') == 'reading']
    exercises = [act for act in cls.get('activities', []) if act.get('type') != 'reading' and act.get('type') != 'code']
    codes = [act for act in cls.get('activities', []) if act.get('type') == 'code']
    
    # If we have only 1 reading, try to split its markdown by '## ' if it's long enough
    all_readings = []
    for r in readings:
        content = r.get('readingContent', '')
        # Simple heuristic to split reading if there's only one
        if len(readings) < 3 and '## ' in content:
            parts = content.split('## ')
            for p in parts:
                if p.strip():
                    new_r = dict(r)
                    new_r['id'] = generate_id('act-reading')
                    new_r['readingContent'] = '## ' + p
                    all_readings.append(new_r)
        else:
            all_readings.append(r)
            
    # Keep up to 3 readings or pad them
    final_readings = all_readings[:3]
    while len(final_readings) < 3:
        final_readings.append({
            "id": generate_id("act-reading"),
            "title": f"Lectura Adicional {len(final_readings)+1}",
            "type": "reading",
            "readingContent": "Contenido complementario para la clase."
        })
        
    final_exercises = exercises[:2] # we need at least 2 non-code exercises
    while len(final_exercises) < 2:
        final_exercises.append({
            "id": generate_id("act-mcq"),
            "title": f"Ejercicio Adicional",
            "type": "mcq",
            "prompt": "Pregunta de repaso general.",
            "options": ["Opción 1", "Opción 2", "Opción 3", "Opción 4"],
            "correctIndexes": [0],
            "optionExplanations": ["Correcta.", "Falsa.", "Falsa.", "Falsa."]
        })
        
    if not codes:
        codes.append({
            "id": generate_id("act-code"),
            "title": "Ejercicio Práctico",
            "type": "code",
            "language": "c",
            "prompt": "Escribe un programa en C que demuestre los conceptos aprendidos en esta clase.",
            "starterCode": "#include <stdio.h>\n\nint main() {\n  return 0;\n}",
            "testCases": [
                {
                    "id": generate_id("tc"),
                    "input": "",
                    "expectedOutput": ""
                }
            ]
        })
    code_ex = codes[0]

    # Interleave: R1 -> E1 -> R2 -> E2 -> R3 -> Code
    new_acts.append(final_readings[0])
    new_acts.append(final_exercises[0])
    new_acts.append(final_readings[1])
    new_acts.append(final_exercises[1])
    new_acts.append(final_readings[2])
    new_acts.append(code_ex)
    
    # Rename exercises
    ex_count = 1
    for act in new_acts:
        if act['type'] != 'reading':
            act['title'] = f"Ejercicio {ex_count}"
            ex_count += 1
            
    cls['activities'] = new_acts
    cls['id'] = generate_id('class')
    return cls

def main():
    base_dir = r"c:\Users\Juan Simancas\Documents\Projects\koko\courses\json-ready-courses"
    os_file = os.path.join(base_dir, "operating-systems-procesos-planificacion-y-gestion-3bdpg.json")
    ipc_file = os.path.join(base_dir, "ipc-unix-intro-x7k9m2.json")
    
    with open(os_file, 'r', encoding='utf-8') as f:
        os_data = json.load(f)
    with open(ipc_file, 'r', encoding='utf-8') as f:
        ipc_data = json.load(f)
        
    new_course = {
        "id": "os-procesos-ipc-refactored",
        "title": "Procesos, Planificación e IPC en UNIX",
        "subtitle": "Gestión avanzada de procesos, ciclos de vida y mecanismos de comunicación interprocesos.",
        "domain": "os",
        "tier": "base",
        "status": "draft",
        "level": "intermediate",
        "whatYouWillLearn": [
            "Comprender la unidad de proceso y su ciclo de vida",
            "Analizar algoritmos de planificación de CPU",
            "Implementar comunicación mediante señales y tuberías (pipes)",
            "Gestionar memoria compartida en UNIX"
        ],
        "skills": ["sistemas-operativos", "procesos", "planificacion", "ipc", "unix", "c"],
        "classes": []
    }
    
    idx = 1
    for cls in os_data.get('classes', []):
        new_course['classes'].append(restructure_class(cls, idx))
        idx += 1
        
    for cls in ipc_data.get('classes', []):
        new_course['classes'].append(restructure_class(cls, idx))
        idx += 1
        
    eval_class = {
        "id": generate_id("class"),
        "title": "Evaluación: Procesos e IPC",
        "summary": "Evaluación final de todos los conceptos de Procesos y Comunicación (IPC).",
        "activities": [
            {
                "id": generate_id("act-mcq"),
                "title": "Ejercicio 1",
                "type": "mcq",
                "prompt": "¿Qué estructura de datos mantiene el estado de un proceso?",
                "options": ["MBR", "BCP", "AST", "VFS"],
                "correctIndexes": [1],
                "optionExplanations": ["Incorrecto.", "Correcto. El Bloque de Control de Procesos (PCB/BCP).", "Incorrecto.", "Incorrecto."]
            },
            {
                "id": generate_id("act-tf"),
                "title": "Ejercicio 2",
                "type": "true_false",
                "prompt": "Un cambio de contexto no tiene sobrecarga (overhead) para la CPU.",
                "trueFalseAnswer": False,
                "explicitExplanation": "El cambio de contexto consume tiempo de procesador en guardar y cargar el BCP."
            },
            {
                "id": generate_id("act-fill"),
                "title": "Ejercicio 3",
                "type": "fill_blank",
                "prompt": "La llamada ___ permite enviar una señal a un proceso en UNIX.",
                "blankAnswer": "kill",
                "explicitExplanation": "La syscall kill() envía señales."
            },
            {
                "id": generate_id("act-code"),
                "title": "Ejercicio 4",
                "type": "code",
                "language": "c",
                "prompt": "Implementa un programa que cree un hijo usando fork() y utilice wait() para esperarlo.",
                "starterCode": "#include <stdio.h>\n#include <unistd.h>\n#include <sys/wait.h>\n\nint main() {\n  return 0;\n}",
                "testCases": [
                    { "id": "tc1", "input": "", "expectedOutput": "" }
                ]
            }
        ]
    }
    new_course['classes'].append(eval_class)
    
    out_file = os.path.join(base_dir, "os-procesos-ipc.json")
    with open(out_file, 'w', encoding='utf-8') as f:
        json.dump(new_course, f, indent=2, ensure_ascii=False)
        
    print("Done")
    
if __name__ == '__main__':
    main()
