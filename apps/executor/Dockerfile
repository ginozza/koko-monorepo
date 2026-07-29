FROM golang:1.22-alpine AS builder

WORKDIR /app
COPY go.mod ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags="-s -w" -o /bin/executor ./cmd/executor

FROM alpine:3.20
RUN apk add --no-cache docker-cli
RUN addgroup -S docker && adduser -D -u 10001 koko && addgroup koko docker
USER koko
WORKDIR /home/koko
COPY --from=builder /bin/executor /usr/local/bin/executor
COPY prepull.sh /home/koko/prepull.sh
EXPOSE 8081
CMD ["sh", "-c", "/home/koko/prepull.sh & exec /usr/local/bin/executor"]
