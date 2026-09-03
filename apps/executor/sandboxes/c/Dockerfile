FROM gcc:14-bookworm

# Pre-install strace and common utilities for OS and systems programming labs
RUN apt-get update -qq \
    && apt-get install -y -qq --no-install-recommends strace \
    && rm -rf /var/lib/apt/lists/* \
    && (id -u 1000 >/dev/null 2>&1 || useradd -m -u 1000 student)
