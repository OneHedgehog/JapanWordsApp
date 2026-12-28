#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: scripts/poll-pr.sh <pr-number> [--repo owner/repo] [--interval seconds]" >&2
  exit 1
fi

PR_NUM="$1"
shift
REPO="OneHedgehog/JapanWordsApp"
INTERVAL=30

while [[ $# -gt 0 ]]; do
  case "$1" in
    --repo)     REPO="$2"; shift 2 ;;
    --interval) INTERVAL="$2"; shift 2 ;;
    *) echo "Unknown arg: $1" >&2; exit 1 ;;
  esac
done

GH_BIN="${HOME}/.gemini/config/plugins/github/skills/github/scripts/gh"
if [[ ! -x "${GH_BIN}" ]]; then
  GH_BIN="$(command -v gh || true)"
fi
if [[ -z "${GH_BIN}" ]]; then
  echo "Error: gh CLI not found." >&2
  exit 1
fi

# Exit codes:
#   0  = READY_TO_MERGE or ALREADY_MERGED
#   10 = CHECKS_FAILED or RULESET_BLOCKED (fail-fast as soon as any check fails)
#   11 = BEHIND_MAIN (strict ruleset requires rebasing onto updated origin/main)
#   12 = CONFLICTING_OR_CLOSED
BLOCKED_STREAK=0

while true; do
  PR_JSON="$("${GH_BIN}" pr view "${PR_NUM}" -R "${REPO}" --json state,mergeStateStatus,headRefOid,statusCheckRollup,url)"

  EVAL_OUT="$(
    PR_JSON="${PR_JSON}" BLOCKED_STREAK="${BLOCKED_STREAK}" /usr/bin/python3 - <<'PY'
import json, os, sys

data = json.loads(os.environ["PR_JSON"])
blocked_streak = int(os.environ.get("BLOCKED_STREAK", "0"))
state = data.get("state", "")
merge_state = data.get("mergeStateStatus", "")
rollup = data.get("statusCheckRollup") or []
url = data.get("url", "")

if state == "MERGED":
    print(f"RESULT=ALREADY_MERGED url={url}")
    sys.exit(0)
if state == "CLOSED":
    print(f"RESULT=PR_CLOSED url={url}")
    sys.exit(12)
if merge_state == "DIRTY":
    print(f"RESULT=CONFLICTING mergeStateStatus={merge_state} url={url}")
    sys.exit(12)
if merge_state == "BEHIND":
    print(f"RESULT=BEHIND_MAIN mergeStateStatus={merge_state} url={url}")
    sys.exit(11)

required_e2e = {"Android Emulator E2E", "iOS Simulator E2E"}
seen_names = set()
failed = []
pending = []

for item in rollup:
    t = item.get("__typename")
    if t == "CheckRun":
        name = item.get("name") or "unknown"
        seen_names.add(name)
        status = (item.get("status") or "").upper()
        conclusion = (item.get("conclusion") or "").upper()
        details = item.get("detailsUrl") or ""
        if status != "COMPLETED":
            pending.append(name)
        elif conclusion not in ("SUCCESS", "NEUTRAL", "SKIPPED"):
            if name != "Notify Telegram":
                failed.append(f"{name} ({conclusion}) {details}".strip())
    elif t == "StatusContext":
        name = item.get("context") or "unknown"
        seen_names.add(name)
        st = (item.get("state") or "").upper()
        target = item.get("targetUrl") or ""
        if st in ("FAILURE", "ERROR"):
            failed.append(f"{name} ({st}) {target}".strip())
        elif st != "SUCCESS":
            pending.append(name)

if failed:
    print("RESULT=CHECKS_FAILED")
    for f in failed:
        print(f"FAILED_CHECK={f}")
    sys.exit(10)

missing_required = sorted(required_e2e - seen_names)
if missing_required or pending:
    waiting = pending + [f"{m} (queuing)" for m in missing_required]
    print("WAITING=" + ", ".join(waiting))
    sys.exit(20)

if merge_state == "CLEAN":
    print(f"RESULT=READY_TO_MERGE sha={data.get('headRefOid', '')[:7]} url={url}")
    sys.exit(0)

if blocked_streak >= 10:
    print(f"RESULT=RULESET_BLOCKED mergeStateStatus={merge_state} url={url}")
    sys.exit(10)

print(f"WAITING=mergeStateStatus:{merge_state}")
sys.exit(21)
PY
  )" && RC=0 || RC=$?

  printf '[%s] PR #%s: %s\n' "$(date '+%H:%M:%S')" "${PR_NUM}" "${EVAL_OUT}"
  if [[ "${RC}" -eq 21 ]]; then
    BLOCKED_STREAK=$(( BLOCKED_STREAK + 1 ))
  elif [[ "${RC}" -eq 20 ]]; then
    BLOCKED_STREAK=0
  else
    exit "${RC}"
  fi
  sleep "${INTERVAL}"
done
