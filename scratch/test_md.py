import re

raw = '## Header\n\nParagraph 1\n\nParagraph 2\n\nParagraph 3'

lines = raw.replace('\r', '').split('\n')
html = []
i = 0
while i < len(lines):
    line = lines[i]
    trimmed = line.strip()
    if not trimmed: 
        i += 1
        continue
    if re.match(r'^#{1,4}\s+', trimmed):
        level = len(re.match(r'^(#{1,4})', trimmed).group(1))
        text = re.sub(r'^#{1,4}\s+', '', trimmed)
        tag = f'h{level + 1}'
        html.append(f'<{tag} class="font-semibold mt-4 mb-2">{text}</{tag}>')
        i += 1
        continue
    
    paraLines = [trimmed]
    i += 1
    while i < len(lines) and lines[i].strip() and not re.match(r'^(#{1,3}\s|>|```|\s*[-*]\s|---|\|)', lines[i].strip()):
        paraLines.append(lines[i].strip())
        i += 1
    html.append(f'<p class="my-4">{" ".join(paraLines)}</p>')

print('\n'.join(html))
