package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"strconv"

	httpdelivery "bajonivel/executor/internal/http"
	"bajonivel/executor/internal/queue"
	"bajonivel/executor/internal/runner"
)

func main() {
	port := envOrDefault("PORT", "8081")
	redisAddr := envOrDefault("REDIS_ADDR", "localhost:6379")
	queueName := envOrDefault("REDIS_QUEUE_NAME", "executor:jobs")
	workers := envOrDefaultInt("WORKER_CONCURRENCY", 2)
	timeoutSeconds := envOrDefaultInt("EXECUTION_TIMEOUT_SECONDS", 8)

	jobQueue := queue.NewRedisQueue(redisAddr, queueName)
	if err := jobQueue.Ping(context.Background()); err != nil {
		log.Fatalf("cannot connect to redis: %v", err)
	}

	dockerRunner := runner.NewDockerRunner(timeoutSeconds)
	startWorkers(workers, jobQueue, dockerRunner)

	handler := httpdelivery.NewHandler(jobQueue)
	server := &http.Server{
		Addr:    ":" + port,
		Handler: handler.Router(),
	}

	log.Printf("BAJONIVEL executor listening on %s", server.Addr)
	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatalf("executor server error: %v", err)
	}
}

func startWorkers(count int, q *queue.RedisQueue, runner *runner.DockerRunner) {
	for i := 0; i < count; i++ {
		go func(workerID int) {
			for {
				job, err := q.Dequeue(context.Background())
				if err != nil {
					log.Printf("worker %d dequeue error: %v", workerID, err)
					continue
				}

				_ = q.SetResult(context.Background(), queue.JobResult{JobID: job.ID, Status: "running", ExitCode: -1})

				stdout, stderr, exitCode, runErr := runner.Run(context.Background(), job.Language, job.Code, job.Stdin, job.TimeoutSeconds)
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
