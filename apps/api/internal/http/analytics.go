package http

import (
	"encoding/json"
	"io"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
)

func proxyAnalytics(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "private, no-store")
	baseURL := strings.TrimRight(strings.TrimSpace(os.Getenv("PLAUSIBLE_URL")), "/")
	key := strings.TrimSpace(os.Getenv("PLAUSIBLE_API_KEY"))
	if baseURL == "" || key == "" {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "Analítica sin configurar: define PLAUSIBLE_URL y PLAUSIBLE_API_KEY en la API.", "code": "analytics_not_configured"})
		return
	}
	// Nginx strips /api before Chi sees the path. Use Chi's wildcard instead
	// of concatenating the frontend's /api/admin/analytics prefix upstream.
	endpoint := chi.URLParam(r, "*")
	switch endpoint {
	case "aggregate", "timeseries", "breakdown", "realtime/visitors":
	default:
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "Consulta de analítica no encontrada."})
		return
	}
	target := baseURL + "/api/v1/stats/" + endpoint
	if r.URL.RawQuery != "" {
		target += "?" + r.URL.RawQuery
	}
	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, target, nil)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "La URL de Plausible no es válida."})
		return
	}
	req.Header.Set("Authorization", "Bearer "+key)
	client := &http.Client{Timeout: 10 * time.Second, CheckRedirect: func(_ *http.Request, _ []*http.Request) error { return http.ErrUseLastResponse }}
	resp, err := client.Do(req)
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "No se puede conectar con Plausible. Revisa DNS, HTTPS y que su servicio esté iniciado.", "code": "analytics_unreachable"})
		return
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		message := "Plausible rechazó la consulta. Revisa la configuración del sitio y la compatibilidad de Stats API."
		if resp.StatusCode == 401 || resp.StatusCode == 403 {
			message = "Plausible rechazó la clave API. Revisa PLAUSIBLE_API_KEY y sus permisos sobre kokoacademy.xyz."
		}
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": message, "code": "analytics_upstream_error"})
		return
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, (1<<20)+1))
	if err != nil || len(body) > 1<<20 || !json.Valid(body) {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "Plausible devolvió una respuesta inválida."})
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Write(body)
}
