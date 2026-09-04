package nvidia

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestCleanHint(t *testing.T) {
	tests := []struct {
		name     string
		input    string
		expected string
	}{
		{
			name:     "Removes think tag",
			input:    "<think>Let me think about this student's loop...</think>Cambia la condición a i < len/2.",
			expected: "Cambia la condición a i < len/2.",
		},
		{
			name:     "Removes thought tag",
			input:    "<thought>Analyzing memory layout...</thought>Usa calloc para inicializar el búfer.",
			expected: "Usa calloc para inicializar el búfer.",
		},
		{
			name:     "Removes leading Pista prefix and quotes",
			input:    `"Pista: Revisa el puntero nulo antes de desreferenciar."`,
			expected: "Revisa el puntero nulo antes de desreferenciar.",
		},
		{
			name:     "Removes bold Pista prefix with markdown asterisks",
			input:    `**Pista:** Verifica que el índice no sea negativo.`,
			expected: "Verifica que el índice no sea negativo.",
		},
		{
			name:     "Removes La pista conceptual es prefix",
			input:    `La pista conceptual es: Revisa el orden de asignaciones.`,
			expected: "Revisa el orden de asignaciones.",
		},
		{
			name:     "Removes Aqui tienes una pista prefix",
			input:    `Aquí tienes una pista: Usa un mutex para evitar condiciones de carrera.`,
			expected: "Usa un mutex para evitar condiciones de carrera.",
		},
		{
			name:     "Removes Consejo prefix",
			input:    `Consejo - Usa un búfer temporal de tamaño adecuado.`,
			expected: "Usa un búfer temporal de tamaño adecuado.",
		},
		{
			name:     "Strips trailing polite filler",
			input:    "Verifica los límites del ciclo. ¡Espero que te ayude!",
			expected: "Verifica los límites del ciclo.",
		},
		{
			name:     "Trims multi-lines into clean single line",
			input:    "Verifica los límites del bucle.\n\nAsegúrate de no salirte del array.",
			expected: "Verifica los límites del bucle. Asegúrate de no salirte del array.",
		},
		{
			name:     "Cleans up abrupt sentence cut-off",
			input:    "Verifica el límite del ciclo. Recorre solo hasta la",
			expected: "Verifica el límite del ciclo.",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result := CleanHint(tt.input)
			if result != tt.expected {
				t.Errorf("expected %q, got %q", tt.expected, result)
			}
		})
	}
}

func TestGenerateHint_Success(t *testing.T) {
	var callCount int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		atomic.AddInt32(&callCount, 1)
		if r.Header.Get("Authorization") != "Bearer test-key" {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}

		resp := openAIChatResponse{
			Choices: []struct {
				Message struct {
					Content          string `json:"content"`
					ReasoningContent string `json:"reasoning_content"`
				} `json:"message"`
				FinishReason string `json:"finish_reason"`
			}{
				{
					Message: struct {
						Content          string `json:"content"`
						ReasoningContent string `json:"reasoning_content"`
					}{
						Content: "Pista: Cambia el operador de < a <= en el ciclo for.",
					},
					FinishReason: "stop",
				},
			},
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(resp)
	}))
	defer server.Close()

	client := NewClient("test-key", "test-model", server.URL)
	hint, err := client.GenerateHint(context.Background(), HintRequest{
		ChallengeID:    "ch-1",
		ChallengeTitle: "Invertir Cadena",
		Code:           "for(int i=0; i<len; i++)",
		LastOutput:     "Error de longitud",
	})

	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if hint != "Cambia el operador de < a <= en el ciclo for." {
		t.Errorf("unexpected hint: %q", hint)
	}
	if atomic.LoadInt32(&callCount) != 1 {
		t.Errorf("expected 1 call, got %d", callCount)
	}

	// Test caching: subsequent call with identical request should NOT call server again
	hint2, err := client.GenerateHint(context.Background(), HintRequest{
		ChallengeID:    "ch-1",
		ChallengeTitle: "Invertir Cadena",
		Code:           "for(int i=0; i<len; i++)",
		LastOutput:     "Error de longitud",
	})
	if err != nil {
		t.Fatalf("unexpected error on second call: %v", err)
	}
	if hint2 != hint {
		t.Errorf("expected %q, got %q", hint, hint2)
	}
	if atomic.LoadInt32(&callCount) != 1 {
		t.Errorf("expected cache hit (still 1 call), got %d", callCount)
	}

	// Different challenge ID with same title and code should NOT hit cache
	_, _ = client.GenerateHint(context.Background(), HintRequest{
		ChallengeID:    "ch-2",
		ChallengeTitle: "Invertir Cadena",
		Code:           "for(int i=0; i<len; i++)",
		LastOutput:     "Error de longitud",
	})
	if atomic.LoadInt32(&callCount) != 2 {
		t.Errorf("expected cache miss for different challenge ID (2 calls), got %d", callCount)
	}
}

func TestGenerateHint_ModelFallback(t *testing.T) {
	var requestedModels []string
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var req openAIChatRequest
		json.NewDecoder(r.Body).Decode(&req)
		requestedModels = append(requestedModels, req.Model)

		if req.Model == "deprecated-model" {
			w.WriteHeader(http.StatusGone)
			w.Write([]byte(`{"detail": "Model is gone"}`))
			return
		}

		resp := openAIChatResponse{
			Choices: []struct {
				Message struct {
					Content          string `json:"content"`
					ReasoningContent string `json:"reasoning_content"`
				} `json:"message"`
				FinishReason string `json:"finish_reason"`
			}{
				{
					Message: struct {
						Content          string `json:"content"`
						ReasoningContent string `json:"reasoning_content"`
					}{
						Content: "Usa calloc en lugar de malloc para inicializar en cero.",
					},
					FinishReason: "stop",
				},
			},
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(resp)
	}))
	defer server.Close()

	client := NewClient("test-key", "deprecated-model", server.URL)
	hint, err := client.GenerateHint(context.Background(), HintRequest{
		ChallengeID:    "ch-1",
		ChallengeTitle: "Memoria Dinámica",
		Code:           "int* arr = malloc(n * sizeof(int));",
	})

	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if hint != "Usa calloc en lugar de malloc para inicializar en cero." {
		t.Errorf("unexpected hint: %q", hint)
	}
	if len(requestedModels) < 2 {
		t.Fatalf("expected at least 2 model requests (fallback), got %v", requestedModels)
	}
	if requestedModels[0] != "deprecated-model" {
		t.Errorf("expected first requested model to be deprecated-model, got %s", requestedModels[0])
	}
}

func TestGenerateHint_MissingKey(t *testing.T) {
	client := NewClient("", "test-model", "http://localhost")
	_, err := client.GenerateHint(context.Background(), HintRequest{
		ChallengeTitle: "Test",
	})
	if err == nil {
		t.Fatal("expected error with missing API key")
	}
}

func TestCheckCooldown(t *testing.T) {
	client := NewClient("key", "model", "http://localhost")

	if err := client.CheckCooldown("user-1"); err != nil {
		t.Fatalf("first check should succeed: %v", err)
	}

	err := client.CheckCooldown("user-1")
	if err == nil {
		t.Fatal("second immediate check should fail cooldown")
	}

	var cooldownErr *CooldownError
	if !errors.As(err, &cooldownErr) {
		t.Fatalf("expected CooldownError type, got %T: %v", err, err)
	}
	if cooldownErr.Remaining <= 0 {
		t.Errorf("expected positive remaining cooldown, got %v", cooldownErr.Remaining)
	}

	// Different user should succeed
	if err := client.CheckCooldown("user-2"); err != nil {
		t.Fatalf("different user should succeed: %v", err)
	}

	// Fast forward time simulation by setting cooldown past
	client.userCooldown["user-1"] = time.Now().Add(-CooldownPeriod - time.Second)
	if err := client.CheckCooldown("user-1"); err != nil {
		t.Fatalf("check after cooldown expiry should succeed: %v", err)
	}
}

func TestGenerateHint_LiveAPI(t *testing.T) {
	apiKey := os.Getenv("NVIDIA_API_KEY")
	if apiKey == "" {
		// Attempt to read from .env in apps/api
		if content, err := os.ReadFile("../../.env"); err == nil {
			for _, line := range strings.Split(string(content), "\n") {
				if strings.HasPrefix(line, "NVIDIA_API_KEY=") {
					apiKey = strings.TrimSpace(strings.TrimPrefix(line, "NVIDIA_API_KEY="))
					break
				}
			}
		}
	}
	if apiKey == "" {
		t.Skip("skipping live test: NVIDIA_API_KEY not configured")
	}

	client := NewClient(apiKey, "meta/llama-3.2-11b-vision-instruct", "")
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	hint, err := client.GenerateHint(ctx, HintRequest{
		ChallengeID:     "ch-test-live",
		ChallengeTitle:  "Invertir Cadena",
		ChallengeTopic:  "c_fundamentals",
		ChallengePrompt: "Invierte una cadena de caracteres in-place en C.",
		Code:            "for(int i = 0; i < len; i++) arr[i] = arr[len - 1 - i];",
		LastOutput:      "Fallo: la cadena no se invirtio",
	})
	if err != nil {
		t.Fatalf("live API call failed: %v", err)
	}
	if hint == "" {
		t.Fatal("expected non-empty hint from live API")
	}
	t.Logf("Live hint received: %q", hint)
}

