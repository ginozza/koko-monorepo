path = 'internal/http/handlers.go'
with open(path, 'r', encoding='utf-8', errors='ignore') as f:
    lines = f.readlines()

for i, line in enumerate(lines):
    if 'ScheduleMentoring' in line and i + 10 < len(lines):
        for j in range(i, i + 15):
            if 'writeJSON' in lines[j] and 'Sesi' in lines[j]:
                lines[j] = '		writeJSON(w, http.StatusOK, map[string]string{"message": "Sesion agendada con exito"})\n'
                print(f"Fixed line {j+1}")
            if 'sessionID :=' in lines[j]:
                lines[j] = '	sessionID := chi.URLParam(r, "id")\n'
                print(f"Fixed sessionID at {j+1}")
            if 'writeJSON' in lines[j] and 'error' in lines[j]:
                lines[j] = '		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})\n'
                print(f"Fixed error line {j+1}")

with open(path, 'w', encoding='utf-8') as f:
    f.writelines(lines)
