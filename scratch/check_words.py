import json
import glob

files = glob.glob('courses/so/json-ready-courses/*.json')
for file in files:
    with open(file, 'r', encoding='utf-8') as f:
        data = json.load(f)
    print(f"=== {data.get('title')} ===")
    for c in data.get('classes', []):
        for a in c.get('activities', []):
            if a.get('type') == 'reading':
                content = a.get('readingContent', '')
                print(f"  Reading: {len(content.split())} words")
