import json

with open('catalog.json', 'r', encoding='utf-8') as f:
    courses = json.load(f)

for c in courses:
    if c['id'] == 'ai-1784964896686-fifajl':
        for i, cls in enumerate(c.get('classes', [])):
            print(f"\n--- Class {i}: {cls.get('title')} ---")
            for a in cls.get('activities', []):
                if a.get('type') == 'reading':
                    text = a.get('readingContent', '')
                    lines = text.split('\n')
                    for line in lines:
                        if line.startswith('#'):
                            print(line.strip())
        break
