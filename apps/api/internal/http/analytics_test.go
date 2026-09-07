package http

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"
)

func TestAnalyticsProxyUsesRoutedEndpoint(t *testing.T) {
	for _, endpoint := range []string{"aggregate", "timeseries", "breakdown", "realtime/visitors"} {
		t.Run(endpoint, func(t *testing.T) {
			upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if r.URL.Path != "/api/v1/stats/"+endpoint {
					t.Errorf("wrong upstream path: %s", r.URL.Path)
				}
				if r.URL.Query().Get("site_id") != "kokoacademy.xyz" {
					t.Error("missing site query")
				}
				if r.Header.Get("Authorization") != "Bearer test-key" {
					t.Error("missing API key")
				}
				w.Write([]byte(`7`))
			}))
			defer upstream.Close()
			t.Setenv("PLAUSIBLE_URL", upstream.URL)
			t.Setenv("PLAUSIBLE_API_KEY", "test-key")
			router := chi.NewRouter()
			router.Route("/admin", func(r chi.Router) { r.Get("/analytics/*", proxyAnalytics) })
			w := httptest.NewRecorder()
			router.ServeHTTP(w, httptest.NewRequest("GET", "/admin/analytics/"+endpoint+"?site_id=kokoacademy.xyz", nil))
			if w.Code != 200 || w.Body.String() != "7" {
				t.Fatalf("got %d %s", w.Code, w.Body.String())
			}
			if w.Header().Get("Cache-Control") != "private, no-store" {
				t.Error("analytics must not be cached publicly")
			}
		})
	}
}

func TestAnalyticsProxyReportsFailures(t *testing.T) {
	for _, tc := range []struct {
		name           string
		key            string
		upstreamStatus int
		body           string
		want           int
		code           string
	}{
		{"missing key", "", 200, `{}`, 503, "analytics_not_configured"},
		{"bad key", "key", 401, `private-upstream-detail`, 502, "analytics_upstream_error"},
		{"invalid JSON", "key", 200, `<html>private-upstream-detail</html>`, 502, "respuesta inválida"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				w.WriteHeader(tc.upstreamStatus)
				w.Write([]byte(tc.body))
			}))
			defer upstream.Close()
			t.Setenv("PLAUSIBLE_URL", upstream.URL)
			t.Setenv("PLAUSIBLE_API_KEY", tc.key)
			router := chi.NewRouter()
			router.Get("/admin/analytics/*", proxyAnalytics)
			w := httptest.NewRecorder()
			router.ServeHTTP(w, httptest.NewRequest("GET", "/admin/analytics/aggregate", nil))
			if w.Code != tc.want || !strings.Contains(w.Body.String(), tc.code) {
				t.Fatalf("got %d %s", w.Code, w.Body.String())
			}
			if strings.Contains(w.Body.String(), "private-upstream-detail") {
				t.Error("leaked upstream body")
			}
		})
	}
}
