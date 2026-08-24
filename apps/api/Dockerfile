FROM golang:alpine AS builder

WORKDIR /app
COPY go.mod ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags="-s -w" -o /bin/api ./cmd/api

FROM alpine:3.20
RUN apk add --no-cache python3 py3-pip py3-pillow py3-matplotlib py3-graphviz graphviz ttf-freefont
RUN adduser -D -u 10001 koko
USER koko
WORKDIR /home/koko
COPY --from=builder /bin/api /usr/local/bin/api
COPY --from=builder /app/migrations /migrations
EXPOSE 8080
CMD ["/usr/local/bin/api"]
 
