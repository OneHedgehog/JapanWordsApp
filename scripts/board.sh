#!/usr/bin/env bash
set -euo pipefail

SCRIPT_REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CONFIG_PATH="${SCRIPT_REPO_ROOT}/.github/epic-projects.json"

usage() {
  cat >&2 <<'EOF'
Usage:
  scripts/board.sh init-epic "<title>"
  scripts/board.sh add-issue <project-number> <issue-number> [--order <N>]
  scripts/board.sh check <issue-number> [--print-slug]
  scripts/board.sh next [--project <project-number>] [--json]
  scripts/board.sh claim <issue-number>
  scripts/board.sh release <issue-number>
  scripts/board.sh status <issue-number> <ready|in-progress|in-review|done>
EOF
  exit 1
}

read_config_field() {
  local field="$1"
  python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); print(d[sys.argv[2]])' "${CONFIG_PATH}" "${field}"
}

get_projects_pat() {
  local service acct token
  service="$(read_config_field keychainService)"
  acct="${USER:-$(whoami)}"
  token="$(/usr/bin/security find-generic-password -a "${acct}" -s "${service}" -w 2>/dev/null || /usr/bin/security find-generic-password -s "${service}" -w 2>/dev/null || true)"
  if [[ -z "${token}" ]]; then
    echo "Error: macOS Keychain item '${service}' not found." >&2
    echo "See docs/epic-planner/README.md for Project PAT setup instructions." >&2
    exit 1
  fi
  printf '%s' "${token}"
}

# Call GitHub GraphQL directly with the project-only PAT so Antigravity's gh shim cannot override it.
gql_project() {
  local payload="$1"
  local token
  token="$(get_projects_pat)"
  curl -sS --fail-with-body \
    -H "Authorization: bearer ${token}" \
    -H "Content-Type: application/json" \
    -X POST "https://api.github.com/graphql" \
    -d "${payload}"
}

ensure_workflow_labels() {
  local owner="$1"
  local repo="$2"
  gh label create "ready" --repo "${owner}/${repo}" --color "0e8a16" --description "Owner-approved slice ready for dispatch" --force >/dev/null 2>&1 || true
  gh label create "in-progress" --repo "${owner}/${repo}" --color "fbca04" --description "Slice claimed by an active worktree" --force >/dev/null 2>&1 || true
  gh label create "in-review" --repo "${owner}/${repo}" --color "1d76db" --description "Slice PR opened and awaiting review/CI" --force >/dev/null 2>&1 || true
}

cmd_init_epic() {
  [[ $# -eq 1 ]] || usage
  local title="$1"
  local owner repo
  owner="$(read_config_field owner)"
  repo="$(read_config_field repo)"

  local viewer_json owner_id
  viewer_json="$(gql_project '{"query":"query { viewer { id login } }"}')"
  owner_id="$(printf '%s' "${viewer_json}" | python3 -c '
import json, sys
d = json.load(sys.stdin)
assert "errors" not in d, d["errors"]
print(d["data"]["viewer"]["id"])
')"

  local create_payload create_json proj_id proj_num proj_url
  create_payload="$(python3 -c '
import json, sys
q = """mutation($ownerId: ID!, $title: String!) {
  createProjectV2(input: { ownerId: $ownerId, title: $title }) {
    projectV2 { id number title url }
  }
}"""
print(json.dumps({"query": q, "variables": {"ownerId": sys.argv[1], "title": sys.argv[2]}}))
' "${owner_id}" "${title}")"
  create_json="$(gql_project "${create_payload}")"

  read -r proj_id proj_num proj_url < <(printf '%s' "${create_json}" | python3 -c '
import json, sys
d = json.load(sys.stdin)
assert "errors" not in d, d["errors"]
p = d["data"]["createProjectV2"]["projectV2"]
print(p["id"], p["number"], p["url"])
')

  local field_payload
  field_payload="$(python3 -c '
import json, sys
q = """mutation($projectId: ID!) {
  createProjectV2Field(input: { projectId: $projectId, dataType: NUMBER, name: "Order" }) {
    projectV2Field { ... on ProjectV2Field { id name } }
  }
}"""
print(json.dumps({"query": q, "variables": {"projectId": sys.argv[1]}}))
' "${proj_id}")"
  gql_project "${field_payload}" >/dev/null

  ensure_workflow_labels "${owner}" "${repo}"

  python3 -c '
import json, sys
path, num = sys.argv[1], int(sys.argv[2])
d = json.load(open(path))
if num not in d["projects"]:
    d["projects"].append(num)
    d["projects"].sort()
with open(path, "w") as f:
    json.dump(d, f, indent=2)
    f.write("\n")
' "${CONFIG_PATH}" "${proj_num}"

  echo "Created epic Project #${proj_num}: ${proj_url}"
  echo "Added #${proj_num} to .github/epic-projects.json (commit to allowlist)."
}

get_project_meta() {
  local owner="$1"
  local proj_num="$2"
  local payload
  payload="$(python3 -c '
import json, sys
q = """query($owner: String!, $num: Int!) {
  user(login: $owner) {
    projectV2(number: $num) {
      id
      number
      title
      fields(first: 50) {
        nodes {
          ... on ProjectV2Field { id name dataType }
          ... on ProjectV2SingleSelectField { id name options { id name } }
        }
      }
    }
  }
}"""
print(json.dumps({"query": q, "variables": {"owner": sys.argv[1], "num": int(sys.argv[2])}}))
' "${owner}" "${proj_num}")"
  gql_project "${payload}"
}

cmd_add_issue() {
  [[ $# -ge 2 ]] || usage
  local proj_num="$1"
  local issue_num="$2"
  shift 2
  local order_val=""
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --order)
        [[ $# -ge 2 ]] || usage
        order_val="$2"
        shift 2
        ;;
      *) usage ;;
    esac
  done

  local owner repo
  owner="$(read_config_field owner)"
  repo="$(read_config_field repo)"

  local meta_json proj_id order_field_id
  meta_json="$(get_project_meta "${owner}" "${proj_num}")"
  read -r proj_id order_field_id < <(printf '%s' "${meta_json}" | python3 -c '
import json, sys
d = json.load(sys.stdin)
assert "errors" not in d, d["errors"]
p = d["data"]["user"]["projectV2"]
assert p is not None, "Project not found"
oid = ""
for f in p["fields"]["nodes"]:
    if f and f.get("name") == "Order":
        oid = f["id"]
print(p["id"], oid or "-")
')

  local issue_id
  issue_id="$(gh api graphql \
    -f query='query($o:String!,$r:String!,$n:Int!){repository(owner:$o,name:$r){issue(number:$n){id}}}' \
    -f o="${owner}" -f r="${repo}" -F n="${issue_num}" \
    --jq '.data.repository.issue.id')"

  local add_payload add_json item_id
  add_payload="$(python3 -c '
import json, sys
q = """mutation($projectId: ID!, $contentId: ID!) {
  addProjectV2ItemById(input: { projectId: $projectId, contentId: $contentId }) {
    item { id }
  }
}"""
print(json.dumps({"query": q, "variables": {"projectId": sys.argv[1], "contentId": sys.argv[2]}}))
' "${proj_id}" "${issue_id}")"
  add_json="$(gql_project "${add_payload}")"
  item_id="$(printf '%s' "${add_json}" | python3 -c '
import json, sys
d = json.load(sys.stdin)
assert "errors" not in d, d["errors"]
print(d["data"]["addProjectV2ItemById"]["item"]["id"])
')"

  if [[ -n "${order_val}" ]] && [[ "${order_field_id}" != "-" ]]; then
    local upd_payload
    upd_payload="$(python3 -c '
import json, sys
q = """mutation($projectId: ID!, $itemId: ID!, $fieldId: ID!, $num: Float!) {
  updateProjectV2ItemFieldValue(input: {
    projectId: $projectId,
    itemId: $itemId,
    fieldId: $fieldId,
    value: { number: $num }
  }) { projectV2Item { id } }
}"""
print(json.dumps({"query": q, "variables": {
  "projectId": sys.argv[1], "itemId": sys.argv[2], "fieldId": sys.argv[3], "num": float(sys.argv[4])
}}))
' "${proj_id}" "${item_id}" "${order_field_id}" "${order_val}")"
    gql_project "${upd_payload}" >/dev/null
  fi

  echo "Added issue #${issue_num} to Project #${proj_num}${order_val:+ (Order=${order_val})}."
}

# Fetch all items across allowlisted projects (returns JSON list of {projectNumber, projectId, itemId, issueNumber, order, statusFieldId, statusOptions}).
fetch_allowlisted_project_items() {
  local filter_proj="${1:-}"
  local owner projects_csv
  owner="$(read_config_field owner)"
  projects_csv="$(python3 -c '
import json, sys
d = json.load(open(sys.argv[1]))
ps = d.get("projects") or []
flt = sys.argv[2]
if flt:
    n = int(flt)
    if n not in ps:
        sys.stderr.write(f"Error: Project #{n} is not in .github/epic-projects.json allowlist.\n")
        sys.exit(1)
    ps = [n]
print(",".join(str(x) for x in ps))
' "${CONFIG_PATH}" "${filter_proj}")"

  if [[ -z "${projects_csv}" ]]; then
    echo "[]"
    return 0
  fi

  local tmp_file
  tmp_file="$(mktemp)"
  trap 'rm -f "${tmp_file}"' RETURN
  echo "[]" > "${tmp_file}"

  IFS=',' read -r -a proj_nums <<< "${projects_csv}"
  local pnum
  for pnum in "${proj_nums[@]}"; do
    local payload resp
    payload="$(python3 -c '
import json, sys
q = """query($owner: String!, $num: Int!) {
  user(login: $owner) {
    projectV2(number: $num) {
      id
      number
      title
      fields(first: 50) {
        nodes {
          ... on ProjectV2SingleSelectField { id name options { id name } }
        }
      }
      items(first: 100) {
        nodes {
          id
          fieldValueByName(name: "Order") {
            ... on ProjectV2ItemFieldNumberValue { number }
          }
          content {
            ... on Issue {
              number
              state
              repository { nameWithOwner }
            }
          }
        }
      }
    }
  }
}"""
print(json.dumps({"query": q, "variables": {"owner": sys.argv[1], "num": int(sys.argv[2])}}))
' "${owner}" "${pnum}")"
    resp="$(gql_project "${payload}")"

    python3 -c '
import json, sys
tmp_path, target_repo = sys.argv[1], sys.argv[2]
acc = json.load(open(tmp_path))
d = json.load(sys.stdin)
assert "errors" not in d, d["errors"]
p = (d.get("data") or {}).get("user", {}).get("projectV2")
if p:
    status_field_id = None
    status_options = {}
    for f in (p.get("fields") or {}).get("nodes") or []:
        if f and f.get("name") == "Status":
            status_field_id = f.get("id")
            for opt in f.get("options") or []:
                status_options[opt["name"].strip().lower()] = opt["id"]
    for item in (p.get("items") or {}).get("nodes") or []:
        content = item.get("content") or {}
        repo_nwo = (content.get("repository") or {}).get("nameWithOwner", "")
        if repo_nwo.lower() != target_repo.lower():
            continue
        fv = item.get("fieldValueByName") or {}
        acc.append({
            "projectNumber": p["number"],
            "projectTitle": p["title"],
            "projectId": p["id"],
            "itemId": item["id"],
            "issueNumber": content["number"],
            "issueState": content["state"],
            "order": fv.get("number"),
            "statusFieldId": status_field_id,
            "statusOptions": status_options,
        })
with open(tmp_path, "w") as f:
    json.dump(acc, f)
' "${tmp_file}" "${owner}/$(read_config_field repo)" <<< "${resp}"
  done

  cat "${tmp_file}"
}

# Validate a single issue against the full trust boundary and blocker gate.
# Prints JSON verdict on stdout; exits 0 if valid, 1 if rejected.
evaluate_issue_json() {
  local issue_num="$1"
  local items_json="$2"
  local owner repo
  owner="$(read_config_field owner)"
  repo="$(read_config_field repo)"

  local issue_json timeline_json
  issue_json="$(gh api graphql \
    -f query='query($o:String!,$r:String!,$n:Int!){
      repository(owner:$o,name:$r){
        issue(number:$n){
          number title state body authorAssociation
          author { login }
          labels(first:30){ nodes { name } }
          assignees(first:10){ nodes { login } }
          blockedBy(first:50){ nodes { number state title } }
        }
      }
    }' -f o="${owner}" -f r="${repo}" -F n="${issue_num}")"

  timeline_json="$(gh api "repos/${owner}/${repo}/issues/${issue_num}/timeline" --paginate 2>/dev/null || echo '[]')"

  python3 -c '
import json, re, sys

owner = sys.argv[1]
issue_data = json.loads(sys.argv[2])
timeline = json.loads(sys.argv[3])
proj_items = json.loads(sys.argv[4])

issue = ((issue_data.get("data") or {}).get("repository") or {}).get("issue")
if not issue:
    print(json.dumps({"ok": False, "reasons": ["Issue not found"]}))
    sys.exit(1)

num = issue["number"]
reasons = []

state = issue.get("state")
if state != "OPEN":
    reasons.append(f"Issue #{num} is {state}, not OPEN")

author_login = (issue.get("author") or {}).get("login", "")
assoc = issue.get("authorAssociation", "")
if author_login.lower() != owner.lower() and assoc not in ("OWNER", "COLLABORATOR"):
    reasons.append(f"Untrusted author @{author_login} ({assoc})")

matching_items = [it for it in proj_items if it["issueNumber"] == num]
if not matching_items:
    reasons.append("Issue is not in any allowlisted Project in .github/epic-projects.json")

labels = [l["name"] for l in (issue.get("labels") or {}).get("nodes") or []]
if "ready" not in labels:
    reasons.append("Missing required `ready` label")
else:
    ready_actor = None
    for ev in timeline:
        if ev.get("event") == "labeled" and (ev.get("label") or {}).get("name") == "ready":
            ready_actor = (ev.get("actor") or {}).get("login")
    actor_disp = ready_actor or "unknown"
    if not ready_actor or ready_actor.lower() != owner.lower():
        reasons.append(f"`ready` label was not applied by owner @{owner} (actor: {actor_disp})")

body = issue.get("body") or ""
def extract_section(heading):
    pat = re.compile(rf"^###\s+{re.escape(heading)}\s*$\n(.*?)(?=^###\s+|\Z)", re.MULTILINE | re.DOTALL | re.IGNORECASE)
    m = pat.search(body)
    return m.group(1).strip() if m else ""

slug = extract_section("Change slug").splitlines()[0].strip("` ") if extract_section("Change slug") else ""
if not slug or not re.match(r"^[a-zA-Z0-9._-]+$", slug):
    reasons.append("Missing or invalid `Change slug` section in issue body")

open_q = extract_section("Open questions")
if open_q and open_q.lower() not in ("none", "n/a", "_no response_", "-"):
    reasons.append("`Open questions` section is not empty")

blockers = (issue.get("blockedBy") or {}).get("nodes") or []
open_blockers = [b for b in blockers if b.get("state") != "CLOSED"]
if open_blockers:
    bl = ", ".join("#" + str(b["number"]) for b in open_blockers)
    reasons.append(f"Blocked by open issue(s): {bl}")

orders = [it["order"] for it in matching_items if it.get("order") is not None]
order_val = min(orders) if orders else None
assignees = [a["login"] for a in (issue.get("assignees") or {}).get("nodes") or []]

out = {
    "ok": len(reasons) == 0,
    "issueNumber": num,
    "title": issue.get("title", ""),
    "slug": slug,
    "order": order_val,
    "labels": labels,
    "assignees": assignees,
    "projects": [it["projectNumber"] for it in matching_items],
    "items": matching_items,
    "reasons": reasons,
}
print(json.dumps(out))
sys.exit(0 if out["ok"] else 1)
' "${owner}" "${issue_json}" "${timeline_json}" "${items_json}"
}

update_project_status_for_items() {
  local items_json="$1"
  local target_status="$2"
  python3 -c '
import json, sys
items = json.loads(sys.argv[1])
target = sys.argv[2].strip().lower()
for it in items:
    sf = it.get("statusFieldId")
    opt = (it.get("statusOptions") or {}).get(target)
    if sf and opt:
        q = """mutation($projectId: ID!, $itemId: ID!, $fieldId: ID!, $optId: String!) {
          updateProjectV2ItemFieldValue(input: {
            projectId: $projectId, itemId: $itemId, fieldId: $fieldId,
            value: { singleSelectOptionId: $optId }
          }) { projectV2Item { id } }
        }"""
        print(json.dumps({"query": q, "variables": {
            "projectId": it["projectId"], "itemId": it["itemId"], "fieldId": sf, "optId": opt
        }}))
' "${items_json}" "${target_status}" | while IFS= read -r payload; do
    [[ -n "${payload}" ]] && gql_project "${payload}" >/dev/null
  done
}

cmd_check() {
  [[ $# -ge 1 ]] || usage
  local issue_num="$1"
  shift
  local print_slug=0
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --print-slug) print_slug=1; shift ;;
      *) usage ;;
    esac
  done

  local items_json verdict
  items_json="$(fetch_allowlisted_project_items)"
  if verdict="$(evaluate_issue_json "${issue_num}" "${items_json}")"; then
    if [[ "${print_slug}" -eq 1 ]]; then
      printf '%s' "${verdict}" | python3 -c 'import json,sys; print(json.load(sys.stdin)["slug"])'
    else
      printf '%s' "${verdict}" | python3 -c '
import json, sys
v = json.load(sys.stdin)
print("OK: #%s (%s) — Order=%s Projects=%s" % (v["issueNumber"], v["slug"], v["order"], v["projects"]))
'
    fi
  else
    printf '%s' "${verdict}" | python3 -c '
import json, sys
v = json.load(sys.stdin)
sys.stderr.write(f"Rejected issue #{sys.argv[1]}:\n")
for r in v.get("reasons") or []:
    sys.stderr.write(f"  - {r}\n")
' "${issue_num}"
    exit 1
  fi
}

cmd_next() {
  local filter_proj=""
  local as_json=0
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --project)
        [[ $# -ge 2 ]] || usage
        filter_proj="$2"
        shift 2
        ;;
      --json)
        as_json=1
        shift
        ;;
      *) usage ;;
    esac
  done

  local items_json
  items_json="$(fetch_allowlisted_project_items "${filter_proj}")"

  local candidate_nums
  candidate_nums="$(printf '%s' "${items_json}" | python3 -c '
import json, sys
items = json.load(sys.stdin)
seen = []
for it in items:
    if it.get("issueState") == "OPEN" and it["issueNumber"] not in seen:
        seen.append(it["issueNumber"])
for n in seen:
    print(n)
')"

  local eligible_file
  eligible_file="$(mktemp)"
  trap 'rm -f "${eligible_file}"' RETURN
  echo "[]" > "${eligible_file}"

  local num verdict
  while IFS= read -r num; do
    [[ -n "${num}" ]] || continue
    if verdict="$(evaluate_issue_json "${num}" "${items_json}" 2>/dev/null)"; then
      python3 -c '
import json, sys
path = sys.argv[1]
v = json.loads(sys.argv[2])
labels = set(v.get("labels") or [])
if v.get("assignees") or "in-progress" in labels or "in-review" in labels:
    sys.exit(0)
arr = json.load(open(path))
arr.append(v)
with open(path, "w") as f:
    json.dump(arr, f)
' "${eligible_file}" "${verdict}"
    fi
  done <<< "${candidate_nums}"

  python3 -c '
import json, sys
arr = json.load(open(sys.argv[1]))
as_json = int(sys.argv[2])
arr.sort(key=lambda v: (v["order"] if v["order"] is not None else 999999, v["issueNumber"]))
if as_json:
    print(json.dumps(arr, indent=2))
    sys.exit(0)
if not arr:
    print("No ready, unblocked, unassigned slice issues found.")
    sys.exit(0)
top = arr[0]
print("Next slice: #%s — %s" % (top["issueNumber"], top["title"]))
print("  Slug:     %s" % top["slug"])
print("  Order:    %s" % top["order"])
print("  Projects: %s" % top["projects"])
' "${eligible_file}" "${as_json}"
}

cmd_claim() {
  [[ $# -eq 1 ]] || usage
  local issue_num="$1"
  local owner repo items_json verdict
  owner="$(read_config_field owner)"
  repo="$(read_config_field repo)"
  items_json="$(fetch_allowlisted_project_items)"

  if ! verdict="$(evaluate_issue_json "${issue_num}" "${items_json}")"; then
    printf '%s' "${verdict}" | python3 -c '
import json, sys
v = json.load(sys.stdin)
sys.stderr.write("Cannot claim issue:\n")
for r in v.get("reasons") or []:
    sys.stderr.write(f"  - {r}\n")
'
    exit 1
  fi

  printf '%s' "${verdict}" | python3 -c '
import json, sys
v = json.load(sys.stdin)
if v.get("assignees") or "in-progress" in (v.get("labels") or []):
    sys.stderr.write("Error: issue #%s is already claimed.\n" % v["issueNumber"])
    sys.exit(1)
'

  ensure_workflow_labels "${owner}" "${repo}"
  gh issue edit "${issue_num}" --repo "${owner}/${repo}" --add-label "in-progress" --add-assignee "${owner}" >/dev/null

  local issue_items slug
  issue_items="$(printf '%s' "${verdict}" | python3 -c 'import json,sys; print(json.dumps(json.load(sys.stdin)["items"]))')"
  slug="$(printf '%s' "${verdict}" | python3 -c 'import json,sys; print(json.load(sys.stdin)["slug"])')"
  update_project_status_for_items "${issue_items}" "In progress"

  echo "Claimed issue #${issue_num} (slug: ${slug})."
}

cmd_release() {
  [[ $# -eq 1 ]] || usage
  local issue_num="$1"
  local owner repo items_json issue_items
  owner="$(read_config_field owner)"
  repo="$(read_config_field repo)"

  gh issue edit "${issue_num}" --repo "${owner}/${repo}" --remove-label "in-progress" --remove-assignee "${owner}" >/dev/null 2>&1 || true
  items_json="$(fetch_allowlisted_project_items)"
  issue_items="$(printf '%s' "${items_json}" | python3 -c 'import json,sys; n=int(sys.argv[1]); print(json.dumps([i for i in json.load(sys.stdin) if i["issueNumber"]==n]))' "${issue_num}")"
  update_project_status_for_items "${issue_items}" "Ready"
  echo "Released issue #${issue_num}."
}

cmd_status() {
  [[ $# -eq 2 ]] || usage
  local issue_num="$1"
  local state="$2"
  local owner repo target_col
  owner="$(read_config_field owner)"
  repo="$(read_config_field repo)"
  ensure_workflow_labels "${owner}" "${repo}"

  case "${state}" in
    ready)
      gh issue edit "${issue_num}" --repo "${owner}/${repo}" --remove-label "in-progress" --remove-label "in-review" >/dev/null 2>&1 || true
      target_col="Ready"
      ;;
    in-progress)
      gh issue edit "${issue_num}" --repo "${owner}/${repo}" --add-label "in-progress" --remove-label "in-review" >/dev/null 2>&1 || true
      target_col="In progress"
      ;;
    in-review)
      gh issue edit "${issue_num}" --repo "${owner}/${repo}" --add-label "in-review" --remove-label "in-progress" >/dev/null 2>&1 || true
      target_col="In review"
      ;;
    done)
      gh issue edit "${issue_num}" --repo "${owner}/${repo}" --remove-label "in-progress" --remove-label "in-review" >/dev/null 2>&1 || true
      target_col="Done"
      ;;
    *) usage ;;
  esac

  local items_json issue_items
  items_json="$(fetch_allowlisted_project_items)"
  issue_items="$(printf '%s' "${items_json}" | python3 -c 'import json,sys; n=int(sys.argv[1]); print(json.dumps([i for i in json.load(sys.stdin) if i["issueNumber"]==n]))' "${issue_num}")"
  update_project_status_for_items "${issue_items}" "${target_col}"
  echo "Updated issue #${issue_num} status -> ${target_col}."
}

[[ $# -ge 1 ]] || usage
subcmd="$1"
shift

case "${subcmd}" in
  init-epic) cmd_init_epic "$@" ;;
  add-issue) cmd_add_issue "$@" ;;
  check)     cmd_check "$@" ;;
  next)      cmd_next "$@" ;;
  claim)     cmd_claim "$@" ;;
  release)   cmd_release "$@" ;;
  status)    cmd_status "$@" ;;
  *)         usage ;;
esac
