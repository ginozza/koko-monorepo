package runner

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"os/exec"
	"strings"
	"time"

	"github.com/google/uuid"
)

type DockerRunner struct {
	defaultTimeoutSeconds int
	maxOutputBytes        int
	memoryMB              int
	cpus                  float64
	pidsLimit             int
}

func NewDockerRunner(defaultTimeoutSeconds, maxOutputBytes, memoryMB int, cpus float64, pidsLimit int) *DockerRunner {
	if defaultTimeoutSeconds <= 0 {
		defaultTimeoutSeconds = 15
	}
	if maxOutputBytes <= 0 {
		maxOutputBytes = 64 * 1024
	}
	if memoryMB <= 0 {
		memoryMB = 512
	}
	if cpus <= 0 {
		cpus = 1.0
	}
	if pidsLimit <= 0 {
		pidsLimit = 100
	}

	return &DockerRunner{
		defaultTimeoutSeconds: defaultTimeoutSeconds,
		maxOutputBytes:        maxOutputBytes,
		memoryMB:              memoryMB,
		cpus:                  cpus,
		pidsLimit:             pidsLimit,
	}
}

func (r *DockerRunner) Run(parent context.Context, language, runtimeProfile string, libraries []string, code, stdin string, timeoutSeconds int, validationScript string) (string, string, int, error) {
	if timeoutSeconds <= 0 {
		timeoutSeconds = r.defaultTimeoutSeconds
	}

	image, script, err := buildExecutionPlan(strings.ToLower(language), runtimeProfile, libraries, code, validationScript)
	if err != nil {
		return "", "", -1, err
	}

	ctx, cancel := context.WithTimeout(parent, time.Duration(timeoutSeconds)*time.Second)
	defer cancel()

	containerID := strings.ReplaceAll(uuid.New().String(), "-", "")[:12]
	containerName := fmt.Sprintf("koko-run-%s", containerID)

	args := []string{
		"run", "--rm", "--network", "none",
		"--name", containerName,
		"--memory", fmt.Sprintf("%dm", r.memoryMB),
		"--cpus", fmt.Sprintf("%.2f", r.cpus),
		"--pids-limit", fmt.Sprintf("%d", r.pidsLimit),
		"--cap-drop", "ALL",
		"--security-opt", "no-new-privileges",
		"--read-only",
		"--tmpfs", "/tmp:rw,exec,nosuid,mode=1777,size=64m",
		"--ulimit", "nofile=128:128",
		"--ulimit", "nproc=128:128",
	}

	// strace needs SYS_PTRACE; only grant it when we have a validation script
	if validationScript != "" {
		args = append(args, "--cap-add", "SYS_PTRACE")
		args = append(args, "--user", "0:0") // strace needs root
	} else {
		args = append(args, "--user", "1000:1000")
	}

	args = append(args, "-i", image, "sh", "-lc", script)

	cmd := exec.CommandContext(ctx, "docker", args...)
	cmd.Stdin = strings.NewReader(stdin)

	outLimiter := &cappedBuffer{maxBytes: r.maxOutputBytes}
	errLimiter := &cappedBuffer{maxBytes: r.maxOutputBytes}
	cmd.Stdout = outLimiter
	cmd.Stderr = errLimiter

	err = cmd.Run()
	if ctx.Err() == context.DeadlineExceeded {
		// Asynchronously kill and remove orphan container from docker daemon so it doesn't stay running in an infinite loop
		go func(cName string) {
			cleanCtx, cancelClean := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancelClean()
			_ = exec.CommandContext(cleanCtx, "docker", "rm", "-f", cName).Run()
		}(containerName)

		return outLimiter.String(), "execution timed out", -1, errors.New("execution timed out")
	}

	if err != nil {
		exitCode := -1
		var exitErr *exec.ExitError
		if errors.As(err, &exitErr) {
			exitCode = exitErr.ExitCode()
		}

		errStr := errLimiter.String()
		switch exitCode {
		case 137:
			if strings.TrimSpace(errStr) == "" {
				errStr = "Error: El proceso fue terminado por el sistema (código 137: límite de memoria o tiempo excedido)."
			}
		case 139:
			if strings.TrimSpace(errStr) == "" {
				errStr = "Error de segmentación (código 139: violación de acceso a memoria / Segmentation fault)."
			}
		case 136:
			if strings.TrimSpace(errStr) == "" {
				errStr = "Error de punto flotante (código 136: división por cero o error aritmético / SIGFPE)."
			}
		}

		return outLimiter.String(), errStr, exitCode, err
	}

	return outLimiter.String(), errLimiter.String(), 0, nil
}

type cappedBuffer struct {
	buf       bytes.Buffer
	maxBytes  int
	truncated bool
}

func (b *cappedBuffer) Write(p []byte) (int, error) {
	if b.maxBytes <= 0 {
		return b.buf.Write(p)
	}
	remaining := b.maxBytes - b.buf.Len()
	if remaining <= 0 {
		b.truncated = true
		return len(p), nil
	}
	if len(p) > remaining {
		_, err := b.buf.Write(p[:remaining])
		b.truncated = true
		return len(p), err
	}
	return b.buf.Write(p)
}

func (b *cappedBuffer) String() string {
	str := b.buf.String()
	if b.truncated {
		return str + "\n[salida truncada: límite excedido]\n"
	}
	return str
}

func buildExecutionPlan(language, runtimeProfile string, libraries []string, code, validationScript string) (string, string, error) {
	code = strings.ReplaceAll(strings.ReplaceAll(code, "\r\n", "\n"), "\r", "\n")
	validationScript = strings.ReplaceAll(strings.ReplaceAll(validationScript, "\r\n", "\n"), "\r", "\n")
	encoded := base64.StdEncoding.EncodeToString([]byte(code))
	profile := strings.ToLower(strings.TrimSpace(runtimeProfile))
	if profile == "" {
		profile = "minimal"
	}
	needsFullRuntime := profile == "libs" || profile == "posix-libs"

	installPrefix := buildInstallPrefix(language, needsFullRuntime, libraries)

	switch language {
	case "python":
		img := "python:3.12-alpine"
		if needsFullRuntime {
			img = "python:3.12-slim"
		}
		if validationScript != "" {
			valEncoded := base64.StdEncoding.EncodeToString([]byte(validationScript))
			return img, fmt.Sprintf("%sprintf '%%s' '%s' | base64 -d > /tmp/main.py && printf '%%s' '%s' | base64 -d > /tmp/test.sh && chmod +x /tmp/test.sh && sh /tmp/test.sh", installPrefix, encoded, valEncoded), nil
		}
		return img, fmt.Sprintf("%sprintf '%%s' '%s' | base64 -d > /tmp/main.py && python -u /tmp/main.py", installPrefix, encoded), nil
	case "c":
		img := "koko-sandbox-c:latest"
		if validationScript != "" {
			valEncoded := base64.StdEncoding.EncodeToString([]byte(validationScript))
			return img, fmt.Sprintf("%sprintf '%%s' '%s' | base64 -d > /tmp/main.c && printf '%%s' '%s' | base64 -d > /tmp/test.sh && chmod +x /tmp/test.sh && bash /tmp/test.sh", installPrefix, encoded, valEncoded), nil
		}
		return img, fmt.Sprintf("%sprintf '%%s' '%s' | base64 -d > /tmp/main.c && gcc /tmp/main.c -O0 -std=c11 -pthread -lm -o /tmp/main && /tmp/main", installPrefix, encoded), nil
	case "cpp", "c++":
		img := "koko-sandbox-c:latest"
		if validationScript != "" {
			valEncoded := base64.StdEncoding.EncodeToString([]byte(validationScript))
			return img, fmt.Sprintf("%sprintf '%%s' '%s' | base64 -d > /tmp/main.cpp && printf '%%s' '%s' | base64 -d > /tmp/test.sh && chmod +x /tmp/test.sh && bash /tmp/test.sh", installPrefix, encoded, valEncoded), nil
		}
		return img, fmt.Sprintf("%sprintf '%%s' '%s' | base64 -d > /tmp/main.cpp && g++ /tmp/main.cpp -O0 -std=c++17 -pthread -o /tmp/main && /tmp/main", installPrefix, encoded), nil
	case "rust":
		img := "rust:1.77-slim-bookworm"
		if needsFullRuntime {
			img = "rust:1.77"
		}
		return img, fmt.Sprintf("%sprintf '%%s' '%s' | base64 -d > /tmp/main.rs && rustc /tmp/main.rs -o /tmp/main && /tmp/main", installPrefix, encoded), nil
	default:
		return "", "", fmt.Errorf("unsupported language: %s", language)
	}
}

func buildInstallPrefix(language string, fullRuntime bool, libraries []string) string {
	// Sandboxes execute with --network none for security isolation.
	// Standard C/C++ libraries (pthread, math, rt) are pre-linked by compiler flags.
	return ""
}
