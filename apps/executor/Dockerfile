FROM golang:1.22-alpine AS builder

WORKDIR /app
COPY go.mod ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -o /bin/executor ./cmd/executor

FROM alpine:3.20
RUN adduser -D -u 10002 appuser
USER appuser
WORKDIR /home/appuser
COPY --from=builder /bin/executor /usr/local/bin/executor
EXPOSE 8081
CMD ["/usr/local/bin/executor"]
