package http

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"path"

	"github.com/google/uuid"
)

const (
	maxMediaUploadBytes  = 10 << 20                        // 10 MiB per file
	maxMediaRequestBytes = maxMediaUploadBytes + (1 << 20) // multipart envelope
)

type GenerateMediaRequest struct {
	Code string `json:"code"`
}

func (h *Handler) AdminUploadMedia(w http.ResponseWriter, r *http.Request) {
	if _, ok := currentUser(r); !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	// ParseMultipartForm's argument is only its in-memory threshold; it does not
	// cap the request. Enforce a hard request limit before parsing it.
	r.Body = http.MaxBytesReader(w, r.Body, maxMediaRequestBytes)
	if err := r.ParseMultipartForm(1 << 20); err != nil {
		var maxBytesErr *http.MaxBytesError
		if errors.As(err, &maxBytesErr) {
			writeJSON(w, http.StatusRequestEntityTooLarge, map[string]string{"error": "el archivo supera el límite de 10 MB"})
			return
		}
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "formulario de carga inválido"})
		return
	}
	file, _, err := r.FormFile("file")
	if err != nil {
		var maxBytesErr *http.MaxBytesError
		if errors.As(err, &maxBytesErr) {
			writeJSON(w, http.StatusRequestEntityTooLarge, map[string]string{"error": "el archivo supera el límite de 10 MB"})
			return
		}
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "missing file"})
		return
	}
	defer file.Close()

	fileBytes, err := io.ReadAll(file)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to read file"})
		return
	}
	if len(fileBytes) > maxMediaUploadBytes {
		writeJSON(w, http.StatusRequestEntityTooLarge, map[string]string{"error": "el archivo supera el límite de 10 MB"})
		return
	}

	contentType := http.DetectContentType(fileBytes)
	extension, ok := mediaExtension(contentType)
	if !ok {
		writeJSON(w, http.StatusUnsupportedMediaType, map[string]string{"error": "solo se permiten imágenes PNG, JPEG, GIF o WebP"})
		return
	}

	filename := uuid.New().String() + extension
	url, err := h.service.Storage().UploadImage(path.Base(filename), fileBytes, contentType)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"url": url})
}

func mediaExtension(contentType string) (string, bool) {
	switch contentType {
	case "image/png":
		return ".png", true
	case "image/jpeg":
		return ".jpg", true
	case "image/gif":
		return ".gif", true
	case "image/webp":
		return ".webp", true
	default:
		return "", false
	}
}

func (h *Handler) AdminGenerateMedia(w http.ResponseWriter, r *http.Request) {
	if _, ok := currentUser(r); !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var req GenerateMediaRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request"})
		return
	}

	imgData, err := h.service.Graphics().GenerateImage(req.Code)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	filename := uuid.New().String() + ".png"
	url, err := h.service.Storage().UploadImage(filename, imgData, "image/png")
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"url": url})
}
