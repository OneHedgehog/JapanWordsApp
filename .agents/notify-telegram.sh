#!/usr/bin/env bash
set -uo pipefail

export PATH="/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin:${PATH:-}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Always return a valid protojson Stop result on stdout, even if notification fails.
finish() {
  printf '{"decision":"stop"}\n'
}
trap finish EXIT

HOOK_INPUT="$(cat || true)"
if [[ -z "${HOOK_INPUT}" ]]; then
  exit 0
fi

ACCT="${USER:-$(/usr/bin/id -un 2>/dev/null || echo "")}"

get_keychain_secret() {
  local service="$1"
  local val=""
  if [[ -n "${ACCT}" ]]; then
    val="$(/usr/bin/security find-generic-password -a "${ACCT}" -s "${service}" -w 2>/dev/null || true)"
  fi
  if [[ -z "${val}" ]]; then
    val="$(/usr/bin/security find-generic-password -s "${service}" -w 2>/dev/null || true)"
  fi
  printf '%s' "${val}"
}

BOT_TOKEN="$(get_keychain_secret "agy-telegram-bot-token")"
if [[ -z "${BOT_TOKEN}" ]]; then
  exit 0
fi

CHAT_ID="$(get_keychain_secret "agy-telegram-chat-id")"

# Fallback: if chat_id wasn't saved yet, look up the most recent chat from getUpdates and cache it in Keychain.
if [[ -z "${CHAT_ID}" ]]; then
  UPDATES_JSON="$(
    /usr/bin/curl -sS --max-time 5 -K - 2>/dev/null <<EOF || true
url = "https://api.telegram.org/bot${BOT_TOKEN}/getUpdates"
EOF
  )"
  if [[ -n "${UPDATES_JSON}" ]]; then
    CHAT_ID="$(
      UPDATES_JSON="${UPDATES_JSON}" /usr/bin/python3 - <<'PY' 2>/dev/null || true
import json, os
data = json.loads(os.environ.get("UPDATES_JSON", "{}"))
for item in reversed(data.get("result") or []):
    for key in ("message", "edited_message", "my_chat_member", "channel_post"):
        chat = (item.get(key) or {}).get("chat") or {}
        cid = chat.get("id")
        if cid is not None:
            print(cid)
            raise SystemExit(0)
PY
    )"
    if [[ -n "${CHAT_ID}" && -n "${ACCT}" ]]; then
      /usr/bin/security add-generic-password -U -a "${ACCT}" -s "agy-telegram-chat-id" -w "${CHAT_ID}" >/dev/null 2>&1 || true
    fi
  fi
fi

if [[ -z "${CHAT_ID}" ]]; then
  exit 0
fi

REMOTE_URL="$(get_keychain_secret "agy-remote-url")"
if [[ -z "${REMOTE_URL}" ]]; then
  REMOTE_URL="${ANTIGRAVITY_REMOTE_URL:-}"
fi

TELEGRAM_PAYLOADS="$(
  HOOK_INPUT="${HOOK_INPUT}" \
  CHAT_ID="${CHAT_ID}" \
  REMOTE_URL="${REMOTE_URL}" \
  ROOT_CONV_ID="${ANTIGRAVITY_ROOT_CONVERSATION_ID:-}" \
  /usr/bin/python3 "${SCRIPT_DIR}/telegram_formatter.py" 2>/dev/null || true
)"

if [[ -z "${TELEGRAM_PAYLOADS}" ]]; then
  exit 0
fi

while IFS= read -r msg_payload; do
  [[ -z "${msg_payload}" ]] && continue
  /usr/bin/curl -sS --max-time 8 -K - \
    -X POST \
    -H "Content-Type: application/json" \
    -d "${msg_payload}" >/dev/null 2>&1 <<EOF || true
url = "https://api.telegram.org/bot${BOT_TOKEN}/sendMessage"
EOF
done <<< "${TELEGRAM_PAYLOADS}"
