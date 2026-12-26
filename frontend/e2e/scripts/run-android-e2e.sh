#!/usr/bin/env bash
set -euo pipefail

export PATH="${HOME}/.maestro/bin:${PATH}"
export MAESTRO_CLI_NO_ANALYTICS=1

adb wait-for-device
adb shell settings put secure anr_show_background 0 || true
adb install -r frontend/android/app/build/outputs/apk/release/app-release.apk

mkdir -p e2e-videos/android
STATUS=0

for FLOW in frontend/e2e/flows/*.yaml; do
  FLOW_NAME="$(basename "${FLOW}" .yaml)"
  echo "=== Running ${FLOW_NAME} (Android) ==="

  adb shell screenrecord --time-limit 180 "/sdcard/${FLOW_NAME}.mp4" &
  REC_PID=$!

  set +e
  maestro test "${FLOW}"
  FLOW_STATUS=$?
  set -e

  adb shell pkill -2 screenrecord || true
  wait "${REC_PID}" 2>/dev/null || true
  sleep 1
  adb pull "/sdcard/${FLOW_NAME}.mp4" "e2e-videos/android/${FLOW_NAME}.mp4" || true
  adb shell rm -f "/sdcard/${FLOW_NAME}.mp4" || true

  if [[ "${FLOW_STATUS}" -ne 0 ]]; then
    STATUS="${FLOW_STATUS}"
    break
  fi
done

exit "${STATUS}"
