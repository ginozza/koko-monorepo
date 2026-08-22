import json
import sys

with open('catalog.json', 'r', encoding='utf-8') as f:
    courses = json.load(f)

for data in courses:
    print(f"=== {data.get('title')} ===")
    for c in data.get('classes', []):
        for a in c.get('activities', []):
            if a.get('type') == 'reading':
                content = a.get('readingContent', '')
                print(f"  Reading: {len(content.split())} words")
