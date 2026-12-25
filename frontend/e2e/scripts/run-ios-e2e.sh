#!/usr/bin/env bash
set -euo pipefail

export PATH="${HOME}/.maestro/bin:${PATH}"
export MAESTRO_CLI_NO_ANALYTICS=1
export MAESTRO_DRIVER_STARTUP_TIMEOUT=360000

mkdir -p e2e-videos/ios

xcrun simctl io booted recordVideo --codec=h264 --force "e2e-videos/ios/ios-e2e.mp4" &
REC_PID=$!

set +e
maestro test frontend/e2e/
STATUS=$?
set -e

kill -INT "${REC_PID}" 2>/dev/null || true
wait "${REC_PID}" 2>/dev/null || true

exit "${STATUS}"
