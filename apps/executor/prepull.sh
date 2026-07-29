#!/bin/sh
# Pre-pull sandbox images so first execution doesn't timeout
echo "[executor] Pre-pulling sandbox images..."
docker pull gcc:14 2>/dev/null &
docker pull python:3.12-alpine 2>/dev/null &
docker pull rust:1.77-slim-bookworm 2>/dev/null &
wait
echo "[executor] Sandbox images ready."
