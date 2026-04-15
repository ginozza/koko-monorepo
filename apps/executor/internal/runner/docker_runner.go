package runner

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"os/exec"
	"strings"
	"time"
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
		defaultTimeoutSeconds = 8
	}
	if maxOutputBytes <= 0 {
		maxOutputBytes = 64 * 1024
	}
	if memoryMB <= 0 {
		memoryMB = 256
	}
	if cpus <= 0 {
		cpus = 0.5
	}
	if pidsLimit <= 0 {
		pidsLimit = 64
	}

	return &DockerRunner{
		defaultTimeoutSeconds: defaultTimeoutSeconds,
		maxOutputBytes:        maxOutputBytes,
		memoryMB:              memoryMB,
		cpus:                  cpus,
		pidsLimit:             pidsLimit,
	}
}

func (r *DockerRunner) Run(parent context.Context, language, runtimeProfile, code, stdin string, timeoutSeconds int) (string, string, int, error) {
	if timeoutSeconds <= 0 {
		timeoutSeconds = r.defaultTimeoutSeconds
	}

	image, script, err := buildExecutionPlan(strings.ToLower(language), runtimeProfile, code)
	if err != nil {
		return "", "", -1, err
	}

	ctx, cancel := context.WithTimeout(parent, time.Duration(timeoutSeconds)*time.Second)
	defer cancel()

	args := []string{
		"run", "--rm", "--network", "none",
		"--memory", fmt.Sprintf("%dm", r.memoryMB),
		"--cpus", fmt.Sprintf("%.2f", r.cpus),
		"--pids-limit", fmt.Sprintf("%d", r.pidsLimit),
		"--cap-drop", "ALL",
		"--security-opt", "no-new-privileges",
		"--read-only",
		"--tmpfs", "/tmp:rw,noexec,nosuid,size=64m",
		"--ulimit", "nofile=128:128",
		"--ulimit", "nproc=128:128",
		"--user", "1000:1000",
		"-i",
		image,
		"sh", "-lc", script,
	}

	cmd := exec.CommandContext(ctx, "docker", args...)
	cmd.Stdin = strings.NewReader(stdin)

	var out bytes.Buffer
	var errOut bytes.Buffer
	outLimiter := &cappedBuffer{maxBytes: r.maxOutputBytes}
	errLimiter := &cappedBuffer{maxBytes: r.maxOutputBytes}
	cmd.Stdout = io.MultiWriter(&out, outLimiter)
	cmd.Stderr = io.MultiWriter(&errOut, errLimiter)

	err = cmd.Run()
	if ctx.Err() == context.DeadlineExceeded {
		return out.String(), "execution timed out", -1, errors.New("execution timed out")
	}

	if outLimiter.truncated {
		out.WriteString("\n[stdout truncated: limit reached]\n")
	}
	if errLimiter.truncated {
		errOut.WriteString("\n[stderr truncated: limit reached]\n")
	}

	if err != nil {
		exitCode := -1
		var exitErr *exec.ExitError
		if errors.As(err, &exitErr) {
			exitCode = exitErr.ExitCode()
		}
		return out.String(), errOut.String(), exitCode, err
	}

	return out.String(), errOut.String(), 0, nil
}

type cappedBuffer struct {
	maxBytes  int
	written   int
	truncated bool
}

func (b *cappedBuffer) Write(p []byte) (int, error) {
	if b.maxBytes <= 0 {
		return len(p), nil
	}
	remaining := b.maxBytes - b.written
	if remaining <= 0 {
		b.truncated = true
		return len(p), nil
	}
	if len(p) > remaining {
		b.written += remaining
		b.truncated = true
		return len(p), nil
	}
	b.written += len(p)
	return len(p), nil
}

func buildExecutionPlan(language, runtimeProfile, code string) (string, string, error) {
	encoded := base64.StdEncoding.EncodeToString([]byte(code))
	profile := strings.ToLower(strings.TrimSpace(runtimeProfile))
	if profile == "" {
		profile = "minimal"
	}
	needsFullRuntime := profile == "libs" || profile == "posix-libs"

	switch language {
	case "python":
		if needsFullRuntime {
			return "python:3.12-slim", fmt.Sprintf("printf '%%s' '%s' | base64 -d > /tmp/main.py && python /tmp/main.py", encoded), nil
		}
		return "python:3.12-alpine", fmt.Sprintf("printf '%%s' '%s' | base64 -d > /tmp/main.py && python /tmp/main.py", encoded), nil
	case "c":
		if needsFullRuntime {
			return "gcc:14", fmt.Sprintf("printf '%%s' '%s' | base64 -d > /tmp/main.c && gcc /tmp/main.c -O2 -std=c11 -o /tmp/main && /tmp/main", encoded), nil
		}
		return "gcc:14-alpine", fmt.Sprintf("printf '%%s' '%s' | base64 -d > /tmp/main.c && gcc /tmp/main.c -O2 -std=c11 -o /tmp/main && /tmp/main", encoded), nil
	case "cpp", "c++":
		if needsFullRuntime {
			return "gcc:14", fmt.Sprintf("printf '%%s' '%s' | base64 -d > /tmp/main.cpp && g++ /tmp/main.cpp -O2 -std=c++17 -o /tmp/main && /tmp/main", encoded), nil
		}
		return "gcc:14-alpine", fmt.Sprintf("printf '%%s' '%s' | base64 -d > /tmp/main.cpp && g++ /tmp/main.cpp -O2 -std=c++17 -o /tmp/main && /tmp/main", encoded), nil
	case "rust":
		if needsFullRuntime {
			return "rust:1.77", fmt.Sprintf("printf '%%s' '%s' | base64 -d > /tmp/main.rs && rustc /tmp/main.rs -O -o /tmp/main && /tmp/main", encoded), nil
		}
		return "rust:1.77-alpine3.19", fmt.Sprintf("printf '%%s' '%s' | base64 -d > /tmp/main.rs && rustc /tmp/main.rs -O -o /tmp/main && /tmp/main", encoded), nil
	default:
		return "", "", fmt.Errorf("unsupported language: %s", language)
	}
}
