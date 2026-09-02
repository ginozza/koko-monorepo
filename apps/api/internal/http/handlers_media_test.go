package http

import "testing"

func TestMediaExtensionAllowsOnlySupportedRasterImages(t *testing.T) {
	tests := []struct {
		contentType string
		wantExt     string
		wantOK      bool
	}{
		{"image/png", ".png", true},
		{"image/jpeg", ".jpg", true},
		{"image/gif", ".gif", true},
		{"image/webp", ".webp", true},
		{"image/svg+xml", "", false},
		{"text/plain", "", false},
	}

	for _, tt := range tests {
		t.Run(tt.contentType, func(t *testing.T) {
			gotExt, gotOK := mediaExtension(tt.contentType)
			if gotExt != tt.wantExt || gotOK != tt.wantOK {
				t.Fatalf("mediaExtension(%q) = (%q, %v), want (%q, %v)", tt.contentType, gotExt, gotOK, tt.wantExt, tt.wantOK)
			}
		})
	}
}
