package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"strconv"

	httpdelivery "koko/executor/internal/http"
	"koko/executor/internal/queue"
	"koko/executor/internal/runner"
)

func main() {
	port := envOrDefault("PORT", "8081")
	redisAddr := envOrDefault("REDIS_ADDR", "localhost:6379")
	redisPassword := os.Getenv("REDIS_PASSWORD")
	queueName := envOrDefault("REDIS_QUEUE_NAME", "executor:jobs")
	workers := envOrDefaultInt("WORKER_CONCURRENCY", 2)
	timeoutSeconds := envOrDefaultInt("EXECUTION_TIMEOUT_SECONDS", 15)
	maxTimeoutSeconds := envOrDefaultInt("MAX_TIMEOUT_SECONDS", 25)
	maxCodeBytes := envOrDefaultInt("MAX_CODE_BYTES", 200000)
	maxStdinBytes := envOrDefaultInt("MAX_STDIN_BYTES", 64000)
	maxQueueDepth := int64(envOrDefaultInt("MAX_QUEUE_DEPTH", 200))
	maxOutputBytes := envOrDefaultInt("MAX_OUTPUT_BYTES", 65536)
	memoryMB := envOrDefaultInt("SANDBOX_MEMORY_MB", 512)
	cpus := envOrDefaultFloat("SANDBOX_CPU_CORES", 1.0)
	pidsLimit := envOrDefaultInt("SANDBOX_PIDS_LIMIT", 64)

	jobQueue := queue.NewRedisQueue(redisAddr, redisPassword, queueName)
	if err := jobQueue.Ping(context.Background()); err != nil {
		log.Fatalf("cannot connect to redis: %v", err)
	}

	if recovered, err := jobQueue.RecoverStaleJobs(context.Background()); err == nil && recovered > 0 {
		log.Printf("recovered %d unhandled jobs from previous executor run", recovered)
	}

	dockerRunner := runner.NewDockerRunner(timeoutSeconds, maxOutputBytes, memoryMB, cpus, pidsLimit)
	startWorkers(workers, jobQueue, dockerRunner)

	handler := httpdelivery.NewHandler(jobQueue, maxTimeoutSeconds, maxCodeBytes, maxStdinBytes, maxQueueDepth)
	server := &http.Server{
		Addr:    ":" + port,
		Handler: handler.Router(),
	}

	log.Printf("koko executor listening on %s", server.Addr)
	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatalf("executor server error: %v", err)
	}
}

func startWorkers(count int, q *queue.RedisQueue, runner *runner.DockerRunner) {
	for i := 0; i < count; i++ {
		go func(workerID int) {
			for {
				job, payload, err := q.Dequeue(context.Background())
				if err != nil {
					log.Printf("worker %d dequeue error: %v", workerID, err)
					continue
				}

				_ = q.SetResult(context.Background(), queue.JobResult{JobID: job.ID, Status: "running", ExitCode: -1})

				stdout, stderr, exitCode, runErr := runner.Run(context.Background(), job.Language, job.RuntimeProfile, job.Libraries, job.Code, job.Stdin, job.TimeoutSeconds, job.ValidationScript)
				result := queue.JobResult{
					JobID:    job.ID,
					Stdout:   stdout,
					Stderr:   stderr,
					ExitCode: exitCode,
				}
				if runErr != nil {
					result.Status = "failed"
					result.ErrorMessage = runErr.Error()
				} else {
					result.Status = "completed"
				}

				if err := q.SetResult(context.Background(), result); err != nil {
					log.Printf("worker %d set result error: %v", workerID, err)
				}

				// Remove from processing queue
				if err := q.FinishJob(context.Background(), payload); err != nil {
					log.Printf("worker %d finish job error: %v", workerID, err)
				}
			}
		}(i + 1)
	}
}

func envOrDefault(key, fallback string) string {
	value := os.Getenv(key)
	if value == "" {
		return fallback
	}
	return value
}

func envOrDefaultInt(key string, fallback int) int {
	value := os.Getenv(key)
	if value == "" {
		return fallback
	}
	parsed, err := strconv.Atoi(value)
	if err != nil {
		return fallback
	}
	return parsed
}

func envOrDefaultFloat(key string, fallback float64) float64 {
	value := os.Getenv(key)
	if value == "" {
		return fallback
	}
	parsed, err := strconv.ParseFloat(value, 64)
	if err != nil {
		return fallback
	}
	return parsed
}
