package queue

import (
	"context"
	"encoding/json"
	"time"

	"github.com/redis/go-redis/v9"
)

type Job struct {
	ID               string   `json:"id"`
	Language         string   `json:"language"`
	RuntimeProfile   string   `json:"runtimeProfile,omitempty"`
	Libraries        []string `json:"libraries,omitempty"`
	Code             string   `json:"code"`
	Stdin            string   `json:"stdin"`
	TimeoutSeconds   int      `json:"timeoutSeconds"`
	ValidationScript string   `json:"validationScript,omitempty"`
}

type JobResult struct {
	JobID        string `json:"jobId"`
	Status       string `json:"status"`
	Stdout       string `json:"stdout"`
	Stderr       string `json:"stderr"`
	ExitCode     int    `json:"exitCode"`
	ErrorMessage string `json:"errorMessage,omitempty"`
}

type RedisQueue struct {
	client    *redis.Client
	queueName string
}

func NewRedisQueue(addr, password, queueName string) *RedisQueue {
	client := redis.NewClient(&redis.Options{
		Addr:         addr,
		Password:     password,
		PoolSize:     5,
		MinIdleConns: 2,
		DialTimeout:  5 * time.Second,
		ReadTimeout:  3 * time.Second,
		WriteTimeout: 3 * time.Second,
	})
	return &RedisQueue{client: client, queueName: queueName}
}

func (q *RedisQueue) Ping(ctx context.Context) error {
	return q.client.Ping(ctx).Err()
}

func (q *RedisQueue) Enqueue(ctx context.Context, job Job) error {
	payload, err := json.Marshal(job)
	if err != nil {
		return err
	}

	if err := q.client.LPush(ctx, q.queueName, payload).Err(); err != nil {
		return err
	}

	queued := JobResult{JobID: job.ID, Status: "queued", ExitCode: -1}
	return q.SetResult(ctx, queued)
}

func (q *RedisQueue) Dequeue(ctx context.Context) (Job, string, error) {
	// BLMove moves a job from the main queue to a processing list atomically.
	// If the worker crashes, the job remains in the processing list for recovery.
	processingQueue := q.queueName + ":processing"
	payload, err := q.client.BLMove(ctx, q.queueName, processingQueue, "RIGHT", "LEFT", 0).Result()
	if err != nil {
		return Job{}, "", err
	}

	var job Job
	if err := json.Unmarshal([]byte(payload), &job); err != nil {
		return Job{}, payload, err
	}
	return job, payload, nil
}

func (q *RedisQueue) FinishJob(ctx context.Context, payload string) error {
	processingQueue := q.queueName + ":processing"
	return q.client.LRem(ctx, processingQueue, 1, payload).Err()
}

func (q *RedisQueue) SetResult(ctx context.Context, result JobResult) error {
	payload, err := json.Marshal(result)
	if err != nil {
		return err
	}
	return q.client.Set(ctx, q.resultKey(result.JobID), payload, 30*time.Minute).Err()
}

func (q *RedisQueue) GetResult(ctx context.Context, jobID string) (JobResult, bool, error) {
	raw, err := q.client.Get(ctx, q.resultKey(jobID)).Result()
	if err == redis.Nil {
		return JobResult{}, false, nil
	}
	if err != nil {
		return JobResult{}, false, err
	}

	var result JobResult
	if err := json.Unmarshal([]byte(raw), &result); err != nil {
		return JobResult{}, false, err
	}
	return result, true, nil
}

func (q *RedisQueue) QueueLength(ctx context.Context) (int64, error) {
	return q.client.LLen(ctx, q.queueName).Result()
}

// RecoverStaleJobs moves any jobs left in :processing back to the main queue
// on service startup in case the executor crashed or restarted mid-execution.
func (q *RedisQueue) RecoverStaleJobs(ctx context.Context) (int, error) {
	processingQueue := q.queueName + ":processing"
	count := 0
	for {
		payload, err := q.client.RPopLPush(ctx, processingQueue, q.queueName).Result()
		if err == redis.Nil {
			break
		}
		if err != nil {
			return count, err
		}
		count++
		_ = payload
	}
	return count, nil
}

func (q *RedisQueue) resultKey(jobID string) string {
	return "executor:result:" + jobID
}
