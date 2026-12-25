#!/usr/bin/env bash
set -euo pipefail

export PATH="${HOME}/.maestro/bin:${PATH}"
export MAESTRO_CLI_NO_ANALYTICS=1
export MAESTRO_DRIVER_STARTUP_TIMEOUT=180000

mkdir -p e2e-videos/ios
STATUS=0

for FLOW in frontend/e2e/flows/*.yaml; do
  FLOW_NAME="$(basename "${FLOW}" .yaml)"
  echo "=== Running ${FLOW_NAME} (iOS) ==="

  xcrun simctl io booted recordVideo --codec=h264 --force "e2e-videos/ios/${FLOW_NAME}.mp4" &
  REC_PID=$!

  set +e
  maestro test "${FLOW}"
  FLOW_STATUS=$?
  set -e

  kill -INT "${REC_PID}" 2>/dev/null || true
  wait "${REC_PID}" 2>/dev/null || true

  if [[ "${FLOW_STATUS}" -ne 0 ]]; then
    STATUS="${FLOW_STATUS}"
    break
  fi
done

exit "${STATUS}"
