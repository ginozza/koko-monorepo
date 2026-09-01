package usecase

import (
	"context"
	"bytes"
	"fmt"
	"os"

	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"
)

type StorageService struct {
	client *minio.Client
	bucket string
}

func NewStorageService() *StorageService {
	endpoint := os.Getenv("MINIO_ENDPOINT")
	accessKey := os.Getenv("MINIO_ACCESS_KEY")
	secretKey := os.Getenv("MINIO_SECRET_KEY")
	bucket := os.Getenv("MINIO_BUCKET")
	
	if endpoint == "" {
		return nil // MinIO not configured
	}

	minioClient, err := minio.New(endpoint, &minio.Options{
		Creds:  credentials.NewStaticV4(accessKey, secretKey, ""),
		Secure: false,
	})
	if err != nil {
		fmt.Printf("Failed to initialize MinIO client: %v\n", err)
		return nil
	}

	return &StorageService{
		client: minioClient,
		bucket: bucket,
	}
}

func (s *StorageService) UploadImage(filename string, data []byte, contentType string) (string, error) {
	if s.client == nil {
		return "", fmt.Errorf("storage service not initialized")
	}

	reader := bytes.NewReader(data)
	_, err := s.client.PutObject(context.Background(), s.bucket, filename, reader, int64(len(data)), minio.PutObjectOptions{
		ContentType: contentType,
	})
	if err != nil {
		return "", fmt.Errorf("failed to upload image: %w", err)
	}

	// Media is served by the public web reverse proxy. Never return a container
	// or loopback address: those URLs only work from the API host itself.
	return fmt.Sprintf("/media/%s/%s", s.bucket, filename), nil
}

