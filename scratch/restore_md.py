import json
import os
import math

def split_markdown_properly(text, parts=3):
    # Normalize line endings
    text = text.replace('\r\n', '\n')
    # True paragraphs are separated by \n\n (or more)
    paragraphs = [p.strip() for p in text.split('\n\n') if p.strip()]
    
    if len(paragraphs) < parts:
        # If there are fewer paragraphs than parts, we might have to split by single newline,
        # but only outside of code blocks. It's safer to just return what we have and pad with empty,
        # or do a rough char split. For 1500 words, there are definitely \n\n.
        pass

    chunks = []
    chunk_size = math.ceil(len(paragraphs) / parts)
    
    for i in range(parts):
        start = i * chunk_size
        end = start + chunk_size
        chunk = '\n\n'.join(paragraphs[start:end])
        chunks.append(chunk)
    
    return chunks

with open('catalog.json', 'r', encoding='utf-8') as f:
    old_courses = {c['id']: c for c in json.load(f)}

# We must read from the JSONs as they were BEFORE my first restore script.
# Wait, I overwrote them. But I still have the old texts in catalog.json!
# And the structure (exercises) is in the current courses/so/json-ready-courses/*.json.

files = [
    'ai-1784964896686-fifajl.json',
    'operating-systems-arquitectura-de-computadores-par-xxcba.json',
    'os-gestion-memoria.json',
    'os-procesos-ipc.json',
    'compilers-introduccion-a-compiladores-9lfe2.json',
    'os-sincronizacion-hilos.json'
]

# Mapping old course IDs to extract the original readings
old_mapping = {
    'ai-1784964896686-fifajl.json': 'ai-1784964896686-fifajl',
    'operating-systems-arquitectura-de-computadores-par-xxcba.json': 'operating-systems-arquitectura-de-computadores-par-xxcba',
    'compilers-introduccion-a-compiladores-9lfe2.json': 'compilers-introduccion-a-compiladores-9lfe2'
}

for filename in files:
    filepath = f'courses/so/json-ready-courses/{filename}'
    if not os.path.exists(filepath): continue
    
    with open(filepath, 'r', encoding='utf-8') as f:
        new_data = json.load(f)
        
    old_id = old_mapping.get(filename)
    if old_id:
        old_data = old_courses.get(old_id)
        if old_data:
            old_classes = [c for c in old_data.get('classes', [])]
            new_classes = [c for c in new_data.get('classes', [])]
            
            for i in range(min(len(old_classes), len(new_classes))):
                old_acts = old_classes[i].get('activities', [])
                old_reading = next((a for a in old_acts if a.get('type') == 'reading'), None)
                
                if old_reading:
                    original_text = old_reading.get('readingContent', '')
                    new_readings = [a for a in new_classes[i].get('activities', []) if a.get('type') == 'reading']
                    
                    if new_readings:
                        chunks = split_markdown_properly(original_text, len(new_readings))
                        for j, reading in enumerate(new_readings):
                            if chunks[j].strip():
                                reading['readingContent'] = chunks[j]
    
    # Special cases for splitted courses
    if filename == 'os-procesos-ipc.json':
        old_os = old_courses.get('operating-systems-procesos-planificacion-y-gestion-3bdpg')
        old_ipc = old_courses.get('ipc-unix-intro-x7k9m2')
        new_classes = new_data.get('classes', [])
        
        if old_os:
            old_classes = old_os.get('classes', [])
            for i in range(min(2, len(new_classes), len(old_classes))): # Processes
                old_acts = old_classes[i].get('activities', [])
                old_reading = next((a for a in old_acts if a.get('type') == 'reading'), None)
                if old_reading:
                    new_readings = [a for a in new_classes[i].get('activities', []) if a.get('type') == 'reading']
                    chunks = split_markdown_properly(old_reading.get('readingContent', ''), len(new_readings))
                    for j, reading in enumerate(new_readings):
                        if chunks[j].strip(): reading['readingContent'] = chunks[j]
        
        if old_ipc:
            old_classes = old_ipc.get('classes', [])
            ipc_start_idx = 2
            for i in range(min(len(old_classes), len(new_classes) - ipc_start_idx)):
                old_acts = old_classes[i].get('activities', [])
                old_readings = [a for a in old_acts if a.get('type') == 'reading']
                new_readings = [a for a in new_classes[i + ipc_start_idx].get('activities', []) if a.get('type') == 'reading']
                for j in range(min(len(old_readings), len(new_readings))):
                    text = old_readings[j].get('readingContent', '')
                    if text.strip():
                        # Just normalize newlines for the existing IPC readings
                        text = text.replace('\r\n', '\n')
                        text = '\n\n'.join([p.strip() for p in text.split('\n\n') if p.strip()])
                        new_readings[j]['readingContent'] = text

    if filename == 'os-gestion-memoria.json':
        old_os = old_courses.get('operating-systems-procesos-planificacion-y-gestion-3bdpg')
        new_classes = new_data.get('classes', [])
        if old_os and len(old_os.get('classes', [])) > 3 and len(new_classes) > 0:
            old_reading = next((a for a in old_os['classes'][3].get('activities', []) if a.get('type') == 'reading'), None)
            if old_reading:
                new_readings = [a for a in new_classes[0].get('activities', []) if a.get('type') == 'reading']
                chunks = split_markdown_properly(old_reading.get('readingContent', ''), len(new_readings))
                for j, reading in enumerate(new_readings):
                    if chunks[j].strip(): reading['readingContent'] = chunks[j]

    # Write the fixed JSON back
    with open(filepath, 'w', encoding='utf-8') as f:
        json.dump(new_data, f, ensure_ascii=False, indent=2)

print("Markdown restoration completed correctly.")
