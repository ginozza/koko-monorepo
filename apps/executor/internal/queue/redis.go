package queue

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/redis/go-redis/v9"
)

type Job struct {
	ID             string `json:"id"`
	Language       string `json:"language"`
	RuntimeProfile string `json:"runtimeProfile,omitempty"`
	Code           string `json:"code"`
	Stdin          string `json:"stdin"`
	TimeoutSeconds int    `json:"timeoutSeconds"`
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

func NewRedisQueue(addr, queueName string) *RedisQueue {
	client := redis.NewClient(&redis.Options{Addr: addr})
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

func (q *RedisQueue) Dequeue(ctx context.Context) (Job, error) {
	result, err := q.client.BRPop(ctx, 0*time.Second, q.queueName).Result()
	if err != nil {
		return Job{}, err
	}
	if len(result) != 2 {
		return Job{}, fmt.Errorf("unexpected queue payload")
	}

	var job Job
	if err := json.Unmarshal([]byte(result[1]), &job); err != nil {
		return Job{}, err
	}
	return job, nil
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

func (q *RedisQueue) resultKey(jobID string) string {
	return "executor:result:" + jobID
}
