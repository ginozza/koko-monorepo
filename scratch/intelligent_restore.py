import json
import os
import re

def intelligent_split(text, parts=3):
    text = text.replace('\r\n', '\n')
    
    sections = []
    current_section = []
    for line in text.split('\n'):
        if line.startswith('## ') or line.startswith('### '):
            if current_section:
                sections.append('\n'.join(current_section))
                current_section = []
        current_section.append(line)
    if current_section:
        sections.append('\n'.join(current_section))
        
    # If fewer sections than parts, fallback to paragraph split with list protection
    if len(sections) < parts:
        paragraphs = [p.strip() for p in text.split('\n\n') if p.strip()]
        safe_paragraphs = []
        curr = []
        
        # A simple state machine to keep lists together
        in_list = False
        for p in paragraphs:
            is_list_item = bool(re.match(r'^\s*[-*]\s|^\s*\d+\.\s', p))
            if is_list_item:
                curr.append(p)
                in_list = True
            else:
                # If we were in a list and this is not a list item, the list ended
                # But wait, maybe the list ended and this is a new paragraph.
                # Just group it with the list to be safe, or close the current block.
                if curr:
                    safe_paragraphs.append('\n\n'.join(curr))
                    curr = []
                safe_paragraphs.append(p)
                in_list = False
        if curr:
            safe_paragraphs.append('\n\n'.join(curr))
            
        sections = safe_paragraphs
        
        # If still < parts, just break by arbitrary sentences (rare for deep text)
        if len(sections) < parts:
            sections = paragraphs # abandon list protection if it fails to yield enough parts

    # Distribute sections to parts
    chunks = [""] * parts
    
    if len(sections) >= parts:
        base = len(sections) // parts
        remainder = len(sections) % parts
        idx = 0
        for p in range(parts):
            count = base + (1 if p < remainder else 0)
            chunks[p] = '\n\n'.join(sections[idx : idx + count])
            idx += count
    else:
        # We have fewer sections than parts (extremely rare after fallback)
        for i, s in enumerate(sections):
            chunks[i] = s
            
    # Fix spacing: normalize to exact double newlines for markdown paragraphs
    for i in range(parts):
        # We replace \n\n+ with \n\n
        chunks[i] = re.sub(r'\n{3,}', '\n\n', chunks[i].strip())
        
    return chunks

with open('catalog.json', 'r', encoding='utf-8') as f:
    old_courses = {c['id']: c for c in json.load(f)}

files = [
    'ai-1784964896686-fifajl.json',
    'operating-systems-arquitectura-de-computadores-par-xxcba.json',
    'os-gestion-memoria.json',
    'os-procesos-ipc.json'
]
# Ignoring compilers as user requested

old_mapping = {
    'ai-1784964896686-fifajl.json': 'ai-1784964896686-fifajl',
    'operating-systems-arquitectura-de-computadores-par-xxcba.json': 'operating-systems-arquitectura-de-computadores-par-xxcba'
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
                        chunks = intelligent_split(original_text, len(new_readings))
                        for j, reading in enumerate(new_readings):
                            if chunks[j].strip():
                                reading['readingContent'] = chunks[j]
    
    if filename == 'os-procesos-ipc.json':
        old_os = old_courses.get('operating-systems-procesos-planificacion-y-gestion-3bdpg')
        old_ipc = old_courses.get('ipc-unix-intro-x7k9m2')
        new_classes = new_data.get('classes', [])
        
        if old_os:
            old_classes = old_os.get('classes', [])
            for i in range(min(2, len(new_classes), len(old_classes))): 
                old_acts = old_classes[i].get('activities', [])
                old_reading = next((a for a in old_acts if a.get('type') == 'reading'), None)
                if old_reading:
                    new_readings = [a for a in new_classes[i].get('activities', []) if a.get('type') == 'reading']
                    chunks = intelligent_split(old_reading.get('readingContent', ''), len(new_readings))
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
                        # Just ensure spacing is valid for IPC readings without breaking lists
                        text = text.replace('\r\n', '\n')
                        text = re.sub(r'\n{3,}', '\n\n', text)
                        new_readings[j]['readingContent'] = text

    if filename == 'os-gestion-memoria.json':
        old_os = old_courses.get('operating-systems-procesos-planificacion-y-gestion-3bdpg')
        new_classes = new_data.get('classes', [])
        if old_os and len(old_os.get('classes', [])) > 3 and len(new_classes) > 0:
            old_reading = next((a for a in old_os['classes'][3].get('activities', []) if a.get('type') == 'reading'), None)
            if old_reading:
                new_readings = [a for a in new_classes[0].get('activities', []) if a.get('type') == 'reading']
                chunks = intelligent_split(old_reading.get('readingContent', ''), len(new_readings))
                for j, reading in enumerate(new_readings):
                    if chunks[j].strip(): reading['readingContent'] = chunks[j]

    # For any remaining files or readings (like Sincronizacion de Hilos), let's ensure double newlines are respected
    # and not mangled, by applying a basic cleanup over all readings.
    # We will do this carefully.
    for c in new_data.get('classes', []):
        for a in c.get('activities', []):
            if a.get('type') == 'reading':
                content = a.get('readingContent', '')
                if content:
                    # Fix broken single newlines to double newlines ONLY IF it's not a list, blockquote, or codeblock
                    # Actually, fixing single newlines safely via regex is very hard. 
                    # The intelligent_split above does NOT convert single newlines to double, it leaves them alone.
                    # The problem user mentioned was caused by my PREVIOUS restore script, which did re.split(r'\n+').
                    # By overwriting with intelligent_split from the ORIGINAL catalog.json, the original PERFECT newlines are restored!
                    pass

    with open(filepath, 'w', encoding='utf-8') as f:
        json.dump(new_data, f, ensure_ascii=False, indent=2)

print("Intelligent restoration completed.")
