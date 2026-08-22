import json
import glob
import os

courses = glob.glob('courses/json-ready-courses/*.json')

for c_file in courses:
    with open(c_file, 'r', encoding='utf-8') as f:
        data = json.load(f)
    print(f'Validating {os.path.basename(c_file)}: {data.get("title")}')
    
    classes = data.get('classes', [])
    print(f'  - Classes count: {len(classes)} (Expected 4-8)')
    
    if len(classes) > 0:
        for i, c in enumerate(classes):
            acts = c.get('activities', [])
            readings = [a for a in acts if a.get('type') == 'reading']
            exercises = [a for a in acts if a.get('type') not in ['reading', 'video']]
            
            is_last = (i == len(classes) - 1)
            
            if is_last:
                print(f'  - Final Class: {len(readings)} readings (Expected 0), {len(exercises)} exercises')
            else:
                code_acts = [a for a in acts if a.get('type') in ['code', 'lab']]
                ends_with_code = len(code_acts) > 0 and acts[-1].get('type') in ['code', 'lab']
                print(f'  - Class {i+1}: {len(readings)} readings (Expected >=3), {len(exercises)} exercises (Expected >=3), ends with code: {ends_with_code}')
