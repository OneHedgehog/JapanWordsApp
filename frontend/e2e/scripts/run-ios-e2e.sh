#!/usr/bin/env bash
set -euo pipefail

export PATH="${HOME}/.maestro/bin:${PATH}"
export MAESTRO_CLI_NO_ANALYTICS=1
export MAESTRO_DRIVER_STARTUP_TIMEOUT=360000

mkdir -p e2e-videos/ios

# Freeze iOS Simulator status bar clock and signal indicators so animated carrier dots
# do not stall XCTest isScreenStatic checks and minute rollovers do not mask tap retries.
xcrun simctl status_bar booted override \
  --time "09:41" \
  --dataNetwork wifi \
  --wifiMode active \
  --wifiBars 3 \
  --cellularMode active \
  --cellularBars 4 \
  --batteryState charged \
  --batteryLevel 100 || xcrun simctl status_bar booted override --time "09:41" || true

xcrun simctl io booted recordVideo --codec=h264 --force "e2e-videos/ios/ios-e2e.mp4" &
REC_PID=$!

set +e
maestro test frontend/e2e/
STATUS=$?
set -e

kill -INT "${REC_PID}" 2>/dev/null || true
wait "${REC_PID}" 2>/dev/null || true

exit "${STATUS}"
