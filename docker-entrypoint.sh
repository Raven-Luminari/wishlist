#!/bin/sh
set -e

DATA_DIR="${DATA_DIR:-/app/data}"
PUID="${PUID:-99}"
PGID="${PGID:-100}"

mkdir -p "$DATA_DIR"

if [ "$(id -u)" = "0" ]; then
  chown -R "${PUID}:${PGID}" "$DATA_DIR"
  exec su-exec "${PUID}:${PGID}" "$@"
fi

exec "$@"
