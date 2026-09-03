#!/bin/sh
# Pre-pull sandbox images so first execution doesn't timeout
echo "[executor] Pre-pulling sandbox images..."
docker pull gcc:14 2>/dev/null &
docker pull python:3.12-alpine 2>/dev/null &
docker pull rust:1.77-slim-bookworm 2>/dev/null &
wait

# Ensure fallback tag if koko-sandbox-c:latest was not built by compose
if ! docker image inspect koko-sandbox-c:latest >/dev/null 2>&1; then
    docker tag gcc:14 koko-sandbox-c:latest 2>/dev/null || true
fi

echo "[executor] Sandbox images ready."
