import json
import os
import math
import re

def split_text(text, parts=3):
    paragraphs = re.split(r'\n+', text)
    if len(paragraphs) < parts:
        # fallback to sentence split
        paragraphs = re.split(r'(?<=\.)\s+', text)
    if len(paragraphs) < parts:
        # fallback to arbitrary words
        words = text.split()
        paragraphs = [' '.join(words[i:i+len(words)//parts]) for i in range(0, len(words), len(words)//parts)]
        if not paragraphs: return [""] * parts

    chunks = []
    chunk_size = math.ceil(len(paragraphs) / parts)
    
    for i in range(parts):
        start = i * chunk_size
        end = start + chunk_size
        chunks.append('\n\n'.join(paragraphs[start:end]))
    
    return chunks

with open('catalog.json', 'r', encoding='utf-8') as f:
    old_courses = {c['id']: c for c in json.load(f)}

mapping = {
    'ai-1784964896686-fifajl.json': 'ai-1784964896686-fifajl',
    'operating-systems-arquitectura-de-computadores-par-xxcba.json': 'operating-systems-arquitectura-de-computadores-par-xxcba',
}

for filename, old_id in mapping.items():
    filepath = f'courses/so/json-ready-courses/{filename}'
    if not os.path.exists(filepath): continue
    
    with open(filepath, 'r', encoding='utf-8') as f:
        new_data = json.load(f)
        
    old_data = old_courses.get(old_id)
    if not old_data: continue
    
    old_classes = [c for c in old_data.get('classes', [])]
    new_classes = [c for c in new_data.get('classes', [])]
    
    for i in range(min(len(old_classes), len(new_classes))):
        old_acts = old_classes[i].get('activities', [])
        old_reading = next((a for a in old_acts if a.get('type') == 'reading'), None)
        
        if old_reading:
            original_text = old_reading.get('readingContent', '')
            new_readings = [a for a in new_classes[i].get('activities', []) if a.get('type') == 'reading']
            if new_readings:
                chunks = split_text(original_text, len(new_readings))
                for j, reading in enumerate(new_readings):
                    # Only replace if chunk isn't empty, otherwise keep agent's text
                    if chunks[j].strip():
                        reading['readingContent'] = chunks[j]
                    
    with open(filepath, 'w', encoding='utf-8') as f:
        json.dump(new_data, f, ensure_ascii=False, indent=2)

old_os_id = 'operating-systems-procesos-planificacion-y-gestion-3bdpg'
old_os = old_courses.get(old_os_id)
if old_os:
    proc_file = 'courses/so/json-ready-courses/os-procesos-ipc.json'
    if os.path.exists(proc_file):
        with open(proc_file, 'r', encoding='utf-8') as f:
            proc_data = json.load(f)
        old_classes = old_os.get('classes', [])
        new_classes = proc_data.get('classes', [])
        for i in range(min(3, len(new_classes), len(old_classes))):
            old_acts = old_classes[i].get('activities', [])
            old_reading = next((a for a in old_acts if a.get('type') == 'reading'), None)
            if old_reading:
                original_text = old_reading.get('readingContent', '')
                new_readings = [a for a in new_classes[i].get('activities', []) if a.get('type') == 'reading']
                chunks = split_text(original_text, len(new_readings))
                for j, reading in enumerate(new_readings):
                    if chunks[j].strip():
                        reading['readingContent'] = chunks[j]
        with open(proc_file, 'w', encoding='utf-8') as f:
            json.dump(proc_data, f, ensure_ascii=False, indent=2)

    mem_file = 'courses/so/json-ready-courses/os-gestion-memoria.json'
    if os.path.exists(mem_file):
        with open(mem_file, 'r', encoding='utf-8') as f:
            mem_data = json.load(f)
        old_classes = old_os.get('classes', [])
        new_classes = mem_data.get('classes', [])
        if len(old_classes) > 3 and len(new_classes) > 0:
            old_acts = old_classes[3].get('activities', [])
            old_reading = next((a for a in old_acts if a.get('type') == 'reading'), None)
            if old_reading:
                original_text = old_reading.get('readingContent', '')
                new_readings = [a for a in new_classes[0].get('activities', []) if a.get('type') == 'reading']
                chunks = split_text(original_text, len(new_readings))
                for j, reading in enumerate(new_readings):
                    if chunks[j].strip():
                        reading['readingContent'] = chunks[j]
        with open(mem_file, 'w', encoding='utf-8') as f:
            json.dump(mem_data, f, ensure_ascii=False, indent=2)

# Now handle IPC
old_ipc_id = 'ipc-unix-intro-x7k9m2'
old_ipc = old_courses.get(old_ipc_id)
if old_ipc:
    proc_file = 'courses/so/json-ready-courses/os-procesos-ipc.json'
    if os.path.exists(proc_file):
        with open(proc_file, 'r', encoding='utf-8') as f:
            proc_data = json.load(f)
        old_classes = old_ipc.get('classes', [])
        new_classes = proc_data.get('classes', [])
        # Let's say we map IPC to the last classes of the new course
        ipc_start_idx = 2
        for i in range(min(len(old_classes), len(new_classes) - ipc_start_idx)):
            old_acts = old_classes[i].get('activities', [])
            # In old IPC, there were 3 readings per class
            old_readings = [a for a in old_acts if a.get('type') == 'reading']
            new_readings = [a for a in new_classes[i + ipc_start_idx].get('activities', []) if a.get('type') == 'reading']
            for j in range(min(len(old_readings), len(new_readings))):
                text = old_readings[j].get('readingContent', '')
                if text.strip():
                    new_readings[j]['readingContent'] = text
        with open(proc_file, 'w', encoding='utf-8') as f:
            json.dump(proc_data, f, ensure_ascii=False, indent=2)

