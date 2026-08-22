import json
import glob

metadata_map = {
    "Fundamentos del Lenguaje C para Sistemas Operativos": {
        "description": "Un crash course intensivo sobre el lenguaje C. Diseñado como la primera piedra antes de adentrarte en el desarrollo de sistemas operativos. Aprenderás desde la compilación básica hasta la manipulación directa de memoria.",
        "skills": ["Programación en C", "Gestión de Memoria", "Punteros", "Compilación con GCC", "Depuración Básica"],
        "whatYouWillLearn": [
            "Escribir, compilar y ejecutar programas en C usando GCC.",
            "Dominar el uso de punteros y aritmética de punteros.",
            "Gestionar memoria dinámica manualmente con malloc y free.",
            "Agrupar datos complejos utilizando structs y pasarlos por referencia."
        ]
    },
    "Arquitectura de Computadores para Sistemas Operativos": {
        "description": "Comprende cómo el hardware interactúa con el software. Este curso explora la CPU, los registros, la jerarquía de memoria y cómo un Sistema Operativo actúa como director de orquesta sobre estos componentes de silicio.",
        "skills": ["Arquitectura de CPU", "Jerarquía de Memoria", "Interrupciones", "Ciclo de Instrucción", "Sistemas Binarios"],
        "whatYouWillLearn": [
            "Entender el ciclo Fetch-Decode-Execute de una CPU.",
            "Comprender el rol de los registros y la caché en el rendimiento.",
            "Explicar cómo las interrupciones permiten la multitarea real.",
            "Identificar cómo el SO abstrae el hardware subyacente para las aplicaciones."
        ]
    },
    "Gestión de Memoria en Sistemas Operativos": {
        "description": "Sumérgete en la ilusión de la Memoria Virtual. Aprende cómo los sistemas operativos modernos utilizan la paginación y la traducción de direcciones para proteger los procesos y gestionar la RAM eficientemente.",
        "skills": ["Memoria Virtual", "Paginación", "TLB", "Traducción de Direcciones", "Swapping"],
        "whatYouWillLearn": [
            "Diferenciar entre direcciones lógicas y físicas.",
            "Explicar el mecanismo de paginación y las tablas de páginas.",
            "Comprender el papel del TLB en la aceleración de traducción de memoria.",
            "Identificar cómo el SO maneja los page faults y el swapping."
        ]
    },
    "Procesos, Planificación e IPC en UNIX": {
        "description": "Aprende qué es un proceso, cómo nacen (fork) y mueren (exit). Descubre cómo el scheduler del Sistema Operativo decide quién se ejecuta y cómo se comunican procesos aislados a través de Pipes y Señales.",
        "skills": ["Gestión de Procesos", "Llamadas al Sistema", "Planificación de CPU", "IPC (Inter-Process Communication)", "UNIX Internals"],
        "whatYouWillLearn": [
            "Crear procesos usando la llamada al sistema fork() y manejar su terminación.",
            "Entender los algoritmos de planificación de CPU (Round Robin, FIFO, etc.).",
            "Comunicar múltiples procesos en C utilizando Pipes y Señales.",
            "Reconocer los estados de un proceso y el funcionamiento del Context Switch."
        ]
    },
    "Sincronización de Hilos": {
        "description": "La concurrencia es el corazón del rendimiento moderno, pero trae consigo caos. Domina el arte de coordinar múltiples hilos (threads) utilizando Mutexes, Semáforos y Variables de Condición en Pthreads.",
        "skills": ["Programación Concurrente", "POSIX Threads (Pthreads)", "Mutex", "Semáforos", "Prevención de Deadlocks"],
        "whatYouWillLearn": [
            "Crear y gestionar hilos ligeros dentro de un mismo proceso usando Pthreads.",
            "Prevenir condiciones de carrera (Race Conditions) protegiendo secciones críticas.",
            "Sincronizar hilos productores y consumidores mediante Semáforos.",
            "Identificar y evitar bloqueos mutuos (Deadlocks) en arquitecturas concurrentes."
        ]
    },
    "Introducción a Compiladores": {
        "description": "Descubre la magia detrás de la traducción de lenguajes. Este curso te introduce a la arquitectura de un compilador, desde el análisis léxico y sintáctico hasta la generación de código objeto.",
        "skills": ["Teoría de Autómatas", "Análisis Léxico", "Gramáticas Libres de Contexto", "Árboles de Sintaxis (AST)"],
        "whatYouWillLearn": [
            "Diferenciar las fases front-end y back-end de un compilador.",
            "Comprender cómo un lexer convierte texto crudo en tokens.",
            "Entender el papel del parser en la construcción del Árbol de Sintaxis Abstracta.",
            "Reconocer las diferencias fundamentales entre compilación e interpretación."
        ]
    }
}

files = glob.glob('courses/so/json-ready-courses/*.json')
for f in files:
    with open(f, 'r', encoding='utf-8') as file:
        course = json.load(file)
    
    # Use ASCII cleaning for matching
    c_title = course['title'].replace('ó', 'o').replace('á', 'a').replace('í', 'i')
    
    # Try to find a match in the map
    matched = False
    for k, v in metadata_map.items():
        if k.replace('ó', 'o').replace('á', 'a').replace('í', 'i') == c_title:
            course['description'] = v['description']
            course['skills'] = v['skills']
            course['whatYouWillLearn'] = v['whatYouWillLearn']
            matched = True
            break
            
    if matched:
        with open(f, 'w', encoding='utf-8') as file:
            json.dump(course, file, ensure_ascii=False, indent=2)

print("Metadata added to all courses.")
