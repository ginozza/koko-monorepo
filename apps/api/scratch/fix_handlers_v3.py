import os

path = 'internal/http/handlers.go'
with open(path, 'rb') as f:
    data = f.read()

# We look for the specific byte pattern of the broken line
# writeJSON(w, http.StatusOK, map[string]string{"message": \Sesi
# The broken part starts with \ and ends with \}
# We can just replace the whole broken map[string]string{...} part

broken = b'map[string]string{"message": \\Sesi\xef\xbf\xbdn agendada con \xc7\xb8xito\\}'
fixed = b'map[string]string{"message": "Sesion agendada con exito"}'

if broken in data:
    data = data.replace(broken, fixed)
    print("Fixed with pattern 1")
else:
    # Try another pattern if the above didn't match exactly
    import re
    # Match map[string]string{"message": \...\}\}
    data = re.sub(b'map\[string\]string{"message": \\.*\\}', fixed, data)
    print("Fixed with regex")

with open(path, 'wb') as f:
    f.write(data)
