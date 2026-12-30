#!/usr/bin/env bash
set -euo pipefail

SCRIPT_REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CONFIG_PATH="${SCRIPT_REPO_ROOT}/.github/epic-projects.json"

usage() {
  cat >&2 <<'EOF'
Usage:
  evals/verify-github-project.sh [--repo <owner/repo>] <project-number> <issue-number> [<issue-number> ...]

Verifies via GitHub GraphQL (using the macOS Keychain PAT from .github/epic-projects.json) that:
  1. Project v2 #<project-number> exists for the repository owner.
  2. Project v2 #<project-number> is linked to <owner>/<repo>.
  3. Every specified <issue-number> is present as an item in Project v2 #<project-number>.
EOF
  exit 1
}

read_config_field() {
  local field="$1"
  local fallback="$2"
  if [[ -f "${CONFIG_PATH}" ]]; then
    python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); print(d.get(sys.argv[2], sys.argv[3]))' \
      "${CONFIG_PATH}" "${field}" "${fallback}"
  else
    printf '%s\n' "${fallback}"
  fi
}

OWNER="$(read_config_field owner OneHedgehog)"
REPO="$(read_config_field repo JapanWordsApp)"
KEYCHAIN_SERVICE="${AGY_KEYCHAIN_SERVICE:-$(read_config_field keychainService agy-github-projects-pat)}"

if [[ $# -ge 2 ]] && [[ "$1" == "--repo" ]]; then
  if [[ "$2" != */* ]]; then
    echo "Error: --repo must be in <owner/repo> format, got '$2'." >&2
    exit 1
  fi
  OWNER="${2%%/*}"
  REPO="${2#*/}"
  shift 2
fi

if [[ $# -lt 2 ]]; then
  usage
fi

PROJECT_NUMBER="$1"
shift
if [[ ! "${PROJECT_NUMBER}" =~ ^[0-9]+$ ]]; then
  echo "Error: <project-number> must be numeric, got '${PROJECT_NUMBER}'." >&2
  exit 1
fi

ISSUE_NUMBERS=()
for arg in "$@"; do
  if [[ ! "${arg}" =~ ^[0-9]+$ ]]; then
    echo "Error: <issue-number> must be numeric, got '${arg}'." >&2
    exit 1
  fi
  ISSUE_NUMBERS+=("${arg}")
done

ACCT="${USER:-$(whoami)}"
TOKEN="$(/usr/bin/security find-generic-password -a "${ACCT}" -s "${KEYCHAIN_SERVICE}" -w 2>/dev/null \
  || /usr/bin/security find-generic-password -s "${KEYCHAIN_SERVICE}" -w 2>/dev/null \
  || true)"
if [[ -z "${TOKEN}" ]]; then
  echo "FAIL: macOS Keychain item '${KEYCHAIN_SERVICE}' not found." >&2
  echo "See docs/epic-planner/README.md for Project PAT setup (requires 'project' + 'repo' or 'public_repo' scopes)." >&2
  exit 1
fi

PAYLOAD="$(python3 -c '
import json, sys
query = """query($owner: String!, $repo: String!, $projectNumber: Int!) {
  user(login: $owner) {
    projectV2(number: $projectNumber) {
      id
      number
      title
      url
      items(first: 100) {
        nodes {
          content {
            ... on Issue {
              number
              repository { nameWithOwner }
            }
          }
        }
      }
    }
  }
  repository(owner: $owner, name: $repo) {
    nameWithOwner
    projectsV2(first: 50) {
      nodes {
        number
        title
      }
    }
  }
}"""
print(json.dumps({
  "query": query,
  "variables": {
    "owner": sys.argv[1],
    "repo": sys.argv[2],
    "projectNumber": int(sys.argv[3]),
  },
}))
' "${OWNER}" "${REPO}" "${PROJECT_NUMBER}")"

RESPONSE="$(curl -sS --fail-with-body \
  -H "Authorization: bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -X POST "https://api.github.com/graphql" \
  -d "${PAYLOAD}")"

printf '%s' "${RESPONSE}" | python3 -c '
import json, sys

owner = sys.argv[1]
repo = sys.argv[2]
project_number = int(sys.argv[3])
expected_issues = [int(x) for x in sys.argv[4:]]
target_repo = f"{owner}/{repo}"

data = json.load(sys.stdin)
if "errors" in data and data["errors"]:
    print("FAIL: GitHub GraphQL returned errors:", file=sys.stderr)
    for err in data["errors"]:
        msg = err.get("message", err) if isinstance(err, dict) else err
        print(f"  - {msg}", file=sys.stderr)
    sys.exit(1)

failed = False
project = (data.get("data", {}).get("user") or {}).get("projectV2")
if not project:
    print(f"[FAIL] Project #{project_number} does not exist for owner {owner}.")
    sys.exit(1)

proj_num = project["number"]
proj_title = project["title"]
proj_url = project["url"]
print(f"[PASS] Project #{proj_num} exists: \"{proj_title}\" ({proj_url})")

repo_data = data.get("data", {}).get("repository") or {}
linked_numbers = {
    p["number"]
    for p in (repo_data.get("projectsV2") or {}).get("nodes") or []
    if p and "number" in p
}
if project_number in linked_numbers:
    print(f"[PASS] Project #{project_number} is linked to {target_repo}")
else:
    print(f"[FAIL] Project #{project_number} is NOT linked to {target_repo} (missing linkProjectV2ToRepository)")
    failed = True

present_issues = set()
for item in (project.get("items") or {}).get("nodes") or []:
    content = (item or {}).get("content") or {}
    issue_num = content.get("number")
    issue_repo = (content.get("repository") or {}).get("nameWithOwner")
    if issue_num is not None and issue_repo == target_repo:
        present_issues.add(int(issue_num))

missing_issues = [n for n in expected_issues if n not in present_issues]
if not missing_issues:
    joined = ", ".join(f"#{n}" for n in expected_issues)
    print(f"[PASS] All {len(expected_issues)} expected issues present in Project #{project_number}: {joined}")
else:
    joined = ", ".join(f"#{n}" for n in missing_issues)
    print(f"[FAIL] Missing issues in Project #{project_number}: {joined}")
    failed = True

sys.exit(1 if failed else 0)
' "${OWNER}" "${REPO}" "${PROJECT_NUMBER}" "${ISSUE_NUMBERS[@]}"
