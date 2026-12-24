#!/bin/sh
set -e

echo "[entrypoint] Applying database migrations"
(cd /migrate && ./node_modules/.bin/prisma migrate deploy)

exec "$@"
