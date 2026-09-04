package runner

import (
	"strings"
	"testing"
)

func TestCappedBuffer_Normal(t *testing.T) {
	cb := &cappedBuffer{maxBytes: 100}
	n, err := cb.Write([]byte("hello world"))
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if n != 11 {
		t.Errorf("expected 11 bytes written, got %d", n)
	}
	if cb.truncated {
		t.Errorf("expected not truncated")
	}
	if cb.String() != "hello world" {
		t.Errorf("expected 'hello world', got '%s'", cb.String())
	}
}

func TestCappedBuffer_Truncation(t *testing.T) {
	cb := &cappedBuffer{maxBytes: 10}
	data := []byte("0123456789extra_bytes")
	n, err := cb.Write(data)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if n != len(data) {
		t.Errorf("expected %d bytes accepted, got %d", len(data), n)
	}
	if !cb.truncated {
		t.Errorf("expected truncated to be true")
	}
	out := cb.String()
	if !strings.HasPrefix(out, "0123456789") {
		t.Errorf("expected prefix '0123456789', got '%s'", out)
	}
	if !strings.Contains(out, "salida truncada") {
		t.Errorf("expected truncation notice in '%s'", out)
	}
}

func TestBuildExecutionPlan_C(t *testing.T) {
	img, script, err := buildExecutionPlan("c", "posix", nil, "int main(){return 0;}", "")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if img != "koko-sandbox-c:latest" {
		t.Errorf("expected image koko-sandbox-c:latest, got %s", img)
	}
	if !strings.Contains(script, "gcc /tmp/main.c -O0 -std=c11 -pthread -lm -o /tmp/main") {
		t.Errorf("expected -O0 fast compile flags, got %s", script)
	}
}

func TestBuildExecutionPlan_C_ValidationScript(t *testing.T) {
	img, script, err := buildExecutionPlan("c", "posix", nil, "int main(){return 0;}", "timeout 5s /tmp/main")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if img != "koko-sandbox-c:latest" {
		t.Errorf("expected image koko-sandbox-c:latest, got %s", img)
	}
	if strings.Contains(script, "apt-get") {
		t.Errorf("validation script must NEVER attempt apt-get under --network none: %s", script)
	}
	if !strings.Contains(script, "/tmp/test.sh") {
		t.Errorf("expected /tmp/test.sh execution, got %s", script)
	}
}

func TestBuildExecutionPlan_PythonUnbuffered(t *testing.T) {
	img, script, err := buildExecutionPlan("python", "minimal", nil, "print(1)", "")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if img != "python:3.12-alpine" {
		t.Errorf("expected python:3.12-alpine, got %s", img)
	}
	if !strings.Contains(script, "python -u /tmp/main.py") {
		t.Errorf("expected unbuffered python flag (-u), got %s", script)
	}
}

func TestBuildExecutionPlan_Python_ValidationScript(t *testing.T) {
	img, script, err := buildExecutionPlan("python", "minimal", nil, "print(1)", "python /tmp/test.py")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if img != "python:3.12-alpine" {
		t.Errorf("expected python:3.12-alpine, got %s", img)
	}
	if !strings.Contains(script, "/tmp/test.sh") {
		t.Errorf("expected test.sh execution in script: %s", script)
	}
}

func TestBuildExecutionPlan_Cpp_ValidationScript(t *testing.T) {
	img, script, err := buildExecutionPlan("cpp", "minimal", nil, "int main(){}", "g++ /tmp/main.cpp")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if img != "koko-sandbox-c:latest" {
		t.Errorf("expected koko-sandbox-c:latest, got %s", img)
	}
	if !strings.Contains(script, "/tmp/test.sh") {
		t.Errorf("expected test.sh execution in script: %s", script)
	}
}

func TestBuildExecutionPlan_Unsupported(t *testing.T) {
	_, _, err := buildExecutionPlan("brainfuck", "minimal", nil, "++", "")
	if err == nil {
		t.Errorf("expected error for unsupported language")
	}
}

