package usecase

import (
	"bytes"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"

	"github.com/google/uuid"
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
        fnt = ImageFont.truetype("FreeSans.ttf", 20)
    except:
        fnt = ImageFont.load_default()
        
    text = "kokoacademy.xyz"
    width, height = img.size
    
    tw = len(text) * 12
    th = 20
    x = width - tw - 15
    y = height - th - 15
    
    d.text((x, y), text, font=fnt, fill=(128,128,128,180))
    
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

