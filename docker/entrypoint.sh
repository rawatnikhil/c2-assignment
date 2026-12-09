#!/bin/sh
set -e
export MONGO_CONNECT_ATTEMPTS="${MONGO_CONNECT_ATTEMPTS:-40}"
npx tsx scripts/bootstrap.ts
exec npx next start -H 0.0.0.0 -p 3000
