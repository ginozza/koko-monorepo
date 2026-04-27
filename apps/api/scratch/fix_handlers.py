import os

# Relative to apps/api
path = 'internal/http/handlers.go'
with open(path, 'rb') as f:
    data = f.read()

# Try common encodings
for enc in ['utf-8', 'latin-1', 'cp1252']:
    try:
        text = data.decode(enc)
        break
    except:
        continue
else:
    print("Failed to decode")
    exit(1)

# Fix the broken lines
text = text.replace('chi.URLParam(r, " id\\)', 'chi.URLParam(r, "id")')
text = text.replace('map[string]string{\\error\\:', 'map[string]string{"error":')
text = text.replace('map[string]string{\\message\\:', 'map[string]string{"message":')
text = text.replace('\\Sesin agendada con xito\\}', '"Sesion agendada con exito"}')

with open(path, 'w', encoding='utf-8') as f:
    f.write(text)
print("Fixed")
