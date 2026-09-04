package nvidia

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"
)

const (
	DefaultBaseURL  = "https://integrate.api.nvidia.com/v1"
	DefaultModel    = "meta/llama-3.2-11b-vision-instruct"
	DefaultTimeout  = 15 * time.Second
	PerModelTimeout = 6 * time.Second
	CacheTTL        = 5 * time.Minute
	CooldownPeriod  = 3 * time.Second
)

// FallbackModels is an ordered list of verified candidate models on NVIDIA NIM
// in case the primary configured model returns 404, 410, 500, or times out.
var FallbackModels = []string{
	"meta/llama-3.2-11b-vision-instruct",
	"minimaxai/minimax-m3",
	"moonshotai/kimi-k3",
}

var (
	reThinkTag        = regexp.MustCompile(`(?s)<(?:think|thought)>.*?</(?:think|thought)>`)
	reLeadingPreamble = regexp.MustCompile(`^(?i)(?:(?:aquí\s+tienes\s+)?(?:una\s+|la\s+)?(?:pista(?:\s+conceptual)?|consejo|sugerencia|hint|nota)(?:\s+(?:es|sería))?|nota)\s*[:\-–]\s*`)
	rePoliteEnding    = regexp.MustCompile(`(?i)\s*(?:¡?espero\s+que\s+(?:te\s+sirva|te\s+ayude|esto\s+te\s+ayude)!?|¡?buena\s+suerte!?|¡?saludos!?)\.?\s*$`)
)

type CooldownError struct {
	Remaining time.Duration
}

func (e *CooldownError) Error() string {
	return fmt.Sprintf("espera %.1f segundos antes de pedir otra pista", e.Remaining.Seconds())
}

type HintRequest struct {
	ChallengeID     string
	ChallengeTitle  string
	ChallengeTopic  string
	ChallengePrompt string
	Code            string
	LastOutput      string
}

type cachedHintItem struct {
	hint      string
	expiresAt time.Time
}

type Client struct {
	apiKey       string
	baseURL      string
	model        string
	httpClient   *http.Client
	cacheMu      sync.RWMutex
	cache        map[string]cachedHintItem
	cooldownMu   sync.Mutex
	userCooldown map[string]time.Time
}

func NewClient(apiKey, model, baseURL string) *Client {
	if baseURL == "" {
		baseURL = DefaultBaseURL
	}
	baseURL = strings.TrimRight(baseURL, "/")
	if model == "" {
		model = DefaultModel
	}
	return &Client{
		apiKey:       strings.TrimSpace(apiKey),
		baseURL:      baseURL,
		model:        strings.TrimSpace(model),
		httpClient:   &http.Client{Timeout: DefaultTimeout},
		cache:        make(map[string]cachedHintItem),
		userCooldown: make(map[string]time.Time),
	}
}

func (c *Client) SetHTTPClient(client *http.Client) {
	c.httpClient = client
}

func (c *Client) CheckCooldown(userID string) error {
	if userID == "" {
		return nil
	}
	c.cooldownMu.Lock()
	defer c.cooldownMu.Unlock()

	last, exists := c.userCooldown[userID]
	now := time.Now()
	if exists && now.Sub(last) < CooldownPeriod {
		remaining := CooldownPeriod - now.Sub(last)
		return &CooldownError{Remaining: remaining}
	}
	c.userCooldown[userID] = now
	return nil
}

func (c *Client) computeCacheKey(req HintRequest) string {
	h := sha256.New()
	if req.ChallengeID != "" {
		h.Write([]byte(req.ChallengeID))
	} else {
		h.Write([]byte(req.ChallengeTitle))
	}
	h.Write([]byte("|"))
	h.Write([]byte(strings.TrimSpace(strings.ReplaceAll(req.Code, "\r\n", "\n"))))
	h.Write([]byte("|"))
	h.Write([]byte(strings.TrimSpace(strings.ReplaceAll(req.LastOutput, "\r\n", "\n"))))
	return hex.EncodeToString(h.Sum(nil))
}

func (c *Client) getCached(key string) (string, bool) {
	c.cacheMu.RLock()
	defer c.cacheMu.RUnlock()

	item, found := c.cache[key]
	if !found {
		return "", false
	}
	if time.Now().After(item.expiresAt) {
		return "", false
	}
	return item.hint, true
}

func (c *Client) setCached(key, hint string) {
	c.cacheMu.Lock()
	defer c.cacheMu.Unlock()

	// Clean expired keys if cache grows large
	if len(c.cache) > 200 {
		now := time.Now()
		for k, v := range c.cache {
			if now.After(v.expiresAt) {
				delete(c.cache, k)
			}
		}
	}

	c.cache[key] = cachedHintItem{
		hint:      hint,
		expiresAt: time.Now().Add(CacheTTL),
	}
}

type openAIChatMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type openAIChatRequest struct {
	Model       string              `json:"model"`
	Messages    []openAIChatMessage `json:"messages"`
	MaxTokens   int                 `json:"max_tokens"`
	Temperature float64             `json:"temperature"`
	TopP        float64             `json:"top_p"`
}

type openAIChatResponse struct {
	Choices []struct {
		Message struct {
			Content          string `json:"content"`
			ReasoningContent string `json:"reasoning_content"`
		} `json:"message"`
		FinishReason string `json:"finish_reason"`
	} `json:"choices"`
	Error *struct {
		Message string `json:"message"`
		Code    int    `json:"code"`
	} `json:"error,omitempty"`
}

// CleanHint formats and strips unnecessary boilerplate, preambles, and filler from model output.
func CleanHint(raw string) string {
	// Strip <think>...</think> and <thought>...</thought> tags
	cleaned := reThinkTag.ReplaceAllString(raw, "")
	cleaned = strings.TrimSpace(cleaned)

	// Strip outer markdown quotes, backticks, asterisks
	cleaned = strings.Trim(cleaned, "\"'`*")
	cleaned = strings.TrimSpace(cleaned)

	// Strip leading preambles like "Pista:", "La pista conceptual es:", "**Pista:**", etc.
	cleaned = reLeadingPreamble.ReplaceAllString(cleaned, "")
	cleaned = strings.TrimSpace(cleaned)
	cleaned = strings.Trim(cleaned, "\"'`*")
	cleaned = strings.TrimSpace(cleaned)

	// Strip second level if nested (e.g. "**Pista:** Pista: ...")
	cleaned = reLeadingPreamble.ReplaceAllString(cleaned, "")
	cleaned = strings.TrimSpace(cleaned)
	cleaned = strings.Trim(cleaned, "\"'`*")
	cleaned = strings.TrimSpace(cleaned)

	// Strip trailing polite filler
	cleaned = rePoliteEnding.ReplaceAllString(cleaned, "")
	cleaned = strings.TrimSpace(cleaned)

	// Join multi-lines into clean single line
	lines := strings.Split(cleaned, "\n")
	var nonEmpties []string
	for _, l := range lines {
		trimmed := strings.TrimSpace(l)
		if trimmed != "" {
			nonEmpties = append(nonEmpties, trimmed)
		}
	}
	if len(nonEmpties) > 0 {
		cleaned = strings.Join(nonEmpties, " ")
	}

	// Clean up if abruptly cut off mid-sentence:
	// If the string does not end in punctuation (. ! ?), but contains a sentence break earlier,
	// trim at the last sentence end to avoid incomplete fragments.
	if len(cleaned) > 0 && !strings.ContainsAny(string(cleaned[len(cleaned)-1]), ".!?") {
		if lastPunct := strings.LastIndexAny(cleaned, ".!?"); lastPunct > len(cleaned)/2 {
			cleaned = strings.TrimSpace(cleaned[:lastPunct+1])
		}
	}

	return cleaned
}

// GenerateHint calls NVIDIA NIM to create an ultra-short, single-sentence conceptual hint.
func (c *Client) GenerateHint(ctx context.Context, req HintRequest) (string, error) {
	if c.apiKey == "" {
		return "", errors.New("NVIDIA_API_KEY no configurado en el servidor")
	}

	cacheKey := c.computeCacheKey(req)
	if cached, ok := c.getCached(cacheKey); ok {
		return cached, nil
	}

	// Truncate inputs to optimize token processing speed and minimize compute
	promptSnippet := strings.TrimSpace(req.ChallengePrompt)
	if len([]rune(promptSnippet)) > 500 {
		promptSnippet = string([]rune(promptSnippet)[:500]) + "..."
	}

	codeSnippet := strings.TrimSpace(req.Code)
	if len([]rune(codeSnippet)) > 1000 {
		codeSnippet = string([]rune(codeSnippet)[:1000]) + "\n// ... [truncado]"
	}

	outputSnippet := strings.TrimSpace(req.LastOutput)
	if len([]rune(outputSnippet)) > 250 {
		outputSnippet = string([]rune(outputSnippet)[:250]) + "..."
	}

	systemPrompt := `Eres el tutor de laboratorio de Koko para estudiantes de computación. Tu única tarea es dar UNA SOLA PISTA CONCEPTUAL ultracorta (máximo 1 o 2 oraciones, menos de 25 palabras) para desbloquear al estudiante.
REGLAS ESTRICTAS:
1. NO pienses en voz alta ni razones paso a paso. Ve directo al grano sin preámbulos.
2. NUNCA saludes ni uses introducciones (prohibido decir "Hola", "Pista:", "Aquí tienes una pista:", "La pista es:").
3. NUNCA des la solución completa ni bloques de código resuelto.
4. Señala directamente la condición, operador o concepto que debe revisar.
5. Responde únicamente en español directo y conciso.`

	var userBuilder strings.Builder
	userBuilder.WriteString("Parcial: ")
	userBuilder.WriteString(req.ChallengeTitle)
	if req.ChallengeTopic != "" {
		userBuilder.WriteString(" (")
		userBuilder.WriteString(req.ChallengeTopic)
		userBuilder.WriteString(")")
	}
	userBuilder.WriteString("\nEnunciado: ")
	userBuilder.WriteString(promptSnippet)
	userBuilder.WriteString("\n\nCódigo del estudiante:\n```c\n")
	userBuilder.WriteString(codeSnippet)
	userBuilder.WriteString("\n```")

	if outputSnippet != "" {
		userBuilder.WriteString("\nSalida o error reciente:\n")
		userBuilder.WriteString(outputSnippet)
	}

	modelsToTry := []string{c.model}
	for _, fallback := range FallbackModels {
		if fallback != c.model {
			modelsToTry = append(modelsToTry, fallback)
		}
	}

	var lastErr error
	for _, modelName := range modelsToTry {
		if ctx.Err() != nil {
			return "", ctx.Err()
		}

		chatReq := openAIChatRequest{
			Model: modelName,
			Messages: []openAIChatMessage{
				{Role: "system", Content: systemPrompt},
				{Role: "user", Content: userBuilder.String()},
			},
			MaxTokens:   55,
			Temperature: 0.1,
			TopP:        0.7,
		}

		bodyBytes, err := json.Marshal(chatReq)
		if err != nil {
			return "", err
		}

		// Execute with per-model timeout to avoid blocking on unresponsive models
		hint, err := func() (string, error) {
			attemptCtx, cancel := context.WithTimeout(ctx, PerModelTimeout)
			defer cancel()

			httpReq, err := http.NewRequestWithContext(attemptCtx, http.MethodPost, c.baseURL+"/chat/completions", bytes.NewReader(bodyBytes))
			if err != nil {
				return "", err
			}
			httpReq.Header.Set("Content-Type", "application/json")
			httpReq.Header.Set("Authorization", "Bearer "+c.apiKey)

			resp, err := c.httpClient.Do(httpReq)
			if err != nil {
				return "", err
			}
			defer resp.Body.Close()

			respBytes, err := io.ReadAll(resp.Body)
			if err != nil {
				return "", err
			}

			if resp.StatusCode != http.StatusOK {
				return "", fmt.Errorf("nvidia api model %s returned status %d: %s", modelName, resp.StatusCode, string(respBytes))
			}

			var chatResp openAIChatResponse
			if err := json.Unmarshal(respBytes, &chatResp); err != nil {
				return "", err
			}

			if len(chatResp.Choices) == 0 {
				return "", errors.New("nvidia api devolvió 0 opciones de respuesta")
			}

			rawHint := chatResp.Choices[0].Message.Content
			if rawHint == "" && chatResp.Choices[0].Message.ReasoningContent != "" {
				rawHint = chatResp.Choices[0].Message.ReasoningContent
			}

			h := CleanHint(rawHint)
			if h == "" {
				return "", errors.New("pista vacia tras limpieza")
			}
			return h, nil
		}()

		if err != nil {
			lastErr = err
			continue
		}

		c.setCached(cacheKey, hint)
		return hint, nil
	}

	if lastErr != nil {
		return "", lastErr
	}
	return "", errors.New("no fue posible generar una pista")
}
