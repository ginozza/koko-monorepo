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
)

type DockerRunner struct {
	defaultTimeoutSeconds int
}

func NewDockerRunner(defaultTimeoutSeconds int) *DockerRunner {
	if defaultTimeoutSeconds <= 0 {
		defaultTimeoutSeconds = 8
	}
	return &DockerRunner{defaultTimeoutSeconds: defaultTimeoutSeconds}
}

func (r *DockerRunner) Run(parent context.Context, language, code, stdin string, timeoutSeconds int) (string, string, int, error) {
	if timeoutSeconds <= 0 {
		timeoutSeconds = r.defaultTimeoutSeconds
	}

	image, script, err := buildExecutionPlan(strings.ToLower(language), code)
	if err != nil {
		return "", "", -1, err
	}

	ctx, cancel := context.WithTimeout(parent, time.Duration(timeoutSeconds)*time.Second)
	defer cancel()

	args := []string{
		"run", "--rm", "--network", "none",
		"--memory", "256m",
		"--cpus", "0.50",
		"-i",
		image,
		"sh", "-lc", script,
	}

	cmd := exec.CommandContext(ctx, "docker", args...)
	cmd.Stdin = strings.NewReader(stdin)

	var out bytes.Buffer
	var errOut bytes.Buffer
	cmd.Stdout = &out
	cmd.Stderr = &errOut

	err = cmd.Run()
	if ctx.Err() == context.DeadlineExceeded {
		return out.String(), "execution timed out", -1, errors.New("execution timed out")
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

func buildExecutionPlan(language, code string) (string, string, error) {
	encoded := base64.StdEncoding.EncodeToString([]byte(code))

	switch language {
	case "python":
		return "python:3.12-alpine", fmt.Sprintf("printf '%%s' '%s' | base64 -d > /tmp/main.py && python /tmp/main.py", encoded), nil
	case "c":
		return "gcc:14", fmt.Sprintf("printf '%%s' '%s' | base64 -d > /tmp/main.c && gcc /tmp/main.c -O2 -std=c11 -o /tmp/main && /tmp/main", encoded), nil
	case "cpp", "c++":
		return "gcc:14", fmt.Sprintf("printf '%%s' '%s' | base64 -d > /tmp/main.cpp && g++ /tmp/main.cpp -O2 -std=c++17 -o /tmp/main && /tmp/main", encoded), nil
	case "rust":
		return "rust:1.77-alpine3.19", fmt.Sprintf("printf '%%s' '%s' | base64 -d > /tmp/main.rs && rustc /tmp/main.rs -O -o /tmp/main && /tmp/main", encoded), nil
	default:
		return "", "", fmt.Errorf("unsupported language: %s", language)
	}
}
