#!/usr/bin/env bash
set -euo pipefail

export PATH="${HOME}/.maestro/bin:${PATH}"
export MAESTRO_CLI_NO_ANALYTICS=1
export MAESTRO_DRIVER_STARTUP_TIMEOUT=360000

mkdir -p e2e-videos/ios

# Freeze iOS Simulator status bar clock and signal indicators so animated carrier dots
# do not stall XCTest isScreenStatic checks.
xcrun simctl status_bar booted override \
  --time "09:41" \
  --dataNetwork wifi \
  --wifiMode active \
  --wifiBars 3 \
  --cellularMode active \
  --cellularBars 4 \
  --batteryState charged \
  --batteryLevel 100 || xcrun simctl status_bar booted override --time "09:41" || true

ORDERED_FLOWS=(
  "01-happy-path-and-persistence"
  "02-word-stages-and-downgrading"
  "03-stage2-kana-input"
  "04-stage3-pronunciation"
  "05-current-lesson-tracking"
  "06-reminder-editor-keyboard"
)

LOG_FILE="$(mktemp)"
xcrun simctl io booted recordVideo --codec=h264 --force "e2e-videos/ios/ios-e2e.mp4" &
REC_PID=$!

set +e
maestro test frontend/e2e/ 2>&1 | tee "${LOG_FILE}"
STATUS=${PIPESTATUS[0]}
set -e

kill -INT "${REC_PID}" 2>/dev/null || true
wait "${REC_PID}" 2>/dev/null || true

if [[ "${STATUS}" -eq 0 ]]; then
  rm -f "${LOG_FILE}" "e2e-videos/ios/ios-e2e.mp4"
  exit 0
fi

# Each flow is self-contained (seeds its own preset at startup). If a single transient
# macOS VM / XCTest hiccup caused one flow to fail, retry once from the failed flow onward.
FAILED_FLOW="$(sed -n 's/.*\[Failed\] \([0-9][0-9]-[a-z0-9-]*\).*/\1/p' "${LOG_FILE}" | head -n 1 || true)"
rm -f "${LOG_FILE}"

if [[ -z "${FAILED_FLOW}" ]]; then
  exit "${STATUS}"
fi

echo "=== Transient failure detected in ${FAILED_FLOW}; retrying once from ${FAILED_FLOW} onward ==="
RUN_FROM=0
REMAINING_FLOWS=()
REMAINING_FILES=()

for FLOW_NAME in "${ORDERED_FLOWS[@]}"; do
  if [[ "${FLOW_NAME}" == "${FAILED_FLOW}" ]]; then
    RUN_FROM=1
  fi
  if [[ "${RUN_FROM}" -eq 1 ]]; then
    REMAINING_FLOWS+=("${FLOW_NAME}")
    REMAINING_FILES+=("frontend/e2e/flows/${FLOW_NAME}.yaml")
  fi
done

if [[ "${#REMAINING_FILES[@]}" -eq 0 ]]; then
  exit "${STATUS}"
fi

RETRY_CONFIG="${TMPDIR:-/tmp}/maestro-retry-config-$$.yaml"
{
  echo "platform:"
  echo "  ios:"
  echo "    disableAnimations: true"
  echo "  android:"
  echo "    disableAnimations: true"
  echo "executionOrder:"
  echo "  continueOnFailure: false"
  echo "  flowsOrder:"
  for FLOW_NAME in "${REMAINING_FLOWS[@]}"; do
    echo "    - ${FLOW_NAME}"
  done
} > "${RETRY_CONFIG}"

xcrun simctl io booted recordVideo --codec=h264 --force "e2e-videos/ios/ios-e2e-retry.mp4" &
RETRY_REC_PID=$!

set +e
maestro test --no-reinstall-driver --config "${RETRY_CONFIG}" "${REMAINING_FILES[@]}"
RETRY_STATUS=$?
set -e

rm -f "${RETRY_CONFIG}"
kill -INT "${RETRY_REC_PID}" 2>/dev/null || true
wait "${RETRY_REC_PID}" 2>/dev/null || true

if [[ "${RETRY_STATUS}" -eq 0 ]]; then
  rm -f "e2e-videos/ios/ios-e2e.mp4" "e2e-videos/ios/ios-e2e-retry.mp4"
fi

exit "${RETRY_STATUS}"
