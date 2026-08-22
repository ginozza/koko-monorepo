import json
import re

def intelligent_split(text, parts=3):
    # Normalize
    text = text.replace('\r\n', '\n')
    
    # Split by level 2 headers or level 3 headers
    # We want to keep the header with its content
    sections = []
    current_section = []
    
    lines = text.split('\n')
    for line in lines:
        if line.startswith('## ') or line.startswith('### '):
            if current_section:
                sections.append('\n'.join(current_section))
                current_section = []
        current_section.append(line)
    if current_section:
        sections.append('\n'.join(current_section))
        
    # If we have fewer sections than parts, just fallback to paragraph split 
    # but ONLY if paragraphs are large enough, otherwise it's just a short text.
    if len(sections) < parts:
        paragraphs = text.split('\n\n')
        # Try to avoid splitting in the middle of a list
        # A list item starts with "- ", "* ", or "1. "
        safe_paragraphs = []
        curr = []
        for p in paragraphs:
            if p.strip().startswith('- ') or p.strip().startswith('* ') or re.match(r'^\d+\.', p.strip()):
                curr.append(p)
            else:
                if curr:
                    safe_paragraphs.append('\n\n'.join(curr))
                    curr = []
                safe_paragraphs.append(p)
        if curr:
            safe_paragraphs.append('\n\n'.join(curr))
        
        sections = safe_paragraphs

    # Now group sections into 'parts' buckets, trying to balance word count
    # Actually, the simplest way is to distribute them evenly by index
    chunks = [""] * parts
    if not sections: return chunks
    
    # Simple distribution: if 5 sections, 3 parts -> 2, 2, 1
    chunk_idx = 0
    words_per_part = sum(len(s.split()) for s in sections) / parts
    
    current_chunk = []
    current_words = 0
    
    for s in sections:
        current_chunk.append(s)
        current_words += len(s.split())
        # if we reached target size, and we still have parts to fill (don't overflow index)
        if current_words >= words_per_part and chunk_idx < parts - 1:
            chunks[chunk_idx] = '\n\n'.join(current_chunk)
            current_chunk = []
            current_words = 0
            chunk_idx += 1
            
    # put the rest in the last chunk
    if current_chunk:
        chunks[chunk_idx] = '\n\n'.join(current_chunk)
        
    return chunks

# Test it on the C course
with open('catalog.json', 'r', encoding='utf-8') as f:
    courses = json.load(f)
c_course = next(c for c in courses if c['id'] == 'ai-1784964896686-fifajl')
text = c_course['classes'][0]['activities'][0]['readingContent']

splits = intelligent_split(text, 3)
for i, s in enumerate(splits):
    print(f"--- SPLIT {i} ({len(s.split())} words) ---")
    print(s[:100] + "... " + s[-100:].replace('\n', ' '))
