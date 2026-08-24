package usecase

import (
	"bytes"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
)

type GraphicsService struct{}

func NewGraphicsService() *GraphicsService {
	return &GraphicsService{}
}

// GenerateImage runs the given python code, expecting it to generate an "output.png" in the working directory.
// It also takes an optional watermark script to apply.
func (s *GraphicsService) GenerateImage(code string) ([]byte, error) {
	tmpDir, err := os.MkdirTemp("", "koko-graphics-*")
	if err != nil {
		return nil, fmt.Errorf("failed to create temp dir: %w", err)
	}
	defer os.RemoveAll(tmpDir)

	// We append a small python snippet to automatically add a watermark if they use Matplotlib or just save.
	// But it's safer to just run the user code (which must save "output.png") and then we watermark it via another python script or native Go.
	
	scriptPath := filepath.Join(tmpDir, "script.py")
	if err := os.WriteFile(scriptPath, []byte(code), 0644); err != nil {
		return nil, fmt.Errorf("failed to write script: %w", err)
	}

	cmd := exec.Command("python3", "script.py")
	cmd.Dir = tmpDir
	
	var stderr bytes.Buffer
	cmd.Stderr = &stderr

	if err := cmd.Run(); err != nil {
		return nil, fmt.Errorf("python execution failed: %s", stderr.String())
	}

	// Expect output.png
	outputPath := filepath.Join(tmpDir, "output.png")
	// Add watermark using Pillow
	watermarkScript := `
from PIL import Image, ImageDraw, ImageFont
import sys

try:
    img = Image.open("output.png").convert("RGBA")
    txt = Image.new("RGBA", img.size, (255,255,255,0))
    d = ImageDraw.Draw(txt)
    
    try:
        fnt = ImageFont.truetype("/usr/share/fonts/freefont/FreeSans.otf", 30)
    except:
        fnt = ImageFont.load_default()
        
    text = "kokoacademy.xyz"
    width, height = img.size
    
    try:
        left, top, right, bottom = d.textbbox((0, 0), text, font=fnt)
        tw = right - left
        th = bottom - top
    except:
        tw = len(text) * 20
        th = 36
        
    x = width - tw - 20
    y = height - th - 20
    
    # Draw text
    d.text((x, y), text, font=fnt, fill=(128,128,128,180))
    
    # Draw logo above text
    try:
        import base64
        import io
        b64_logo = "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"
        logo = Image.open(io.BytesIO(base64.b64decode(b64_logo))).convert("RGBA")
        lw, lh = logo.size
        logo_x = x + (tw // 2) - (lw // 2)
        logo_y = y - lh - 10
        txt.paste(logo, (logo_x, logo_y), logo)
    except Exception as le:
        print("Logo error:", le)

    
    out = Image.alpha_composite(img, txt)
    out.save("output.png")
except Exception as e:
    print("Watermark error:", e)
    sys.exit(1)
`
	if err := os.WriteFile(filepath.Join(tmpDir, "watermark.py"), []byte(watermarkScript), 0644); err == nil {
		wmCmd := exec.Command("python3", "watermark.py")
		wmCmd.Dir = tmpDir
		wmCmd.Run()
	}

	imgData, err := os.ReadFile(outputPath)
	if err != nil {
		return nil, fmt.Errorf("script did not produce output.png: %w", err)
	}

	// Optionally add watermark here. For now, just return the image data.
	return imgData, nil
}

