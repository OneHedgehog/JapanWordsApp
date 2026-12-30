#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat >&2 <<'EOF'
Usage:
  scripts/worktree.sh create <slug>
  scripts/worktree.sh create --issue <number>
  scripts/worktree.sh verify [--change <slug>] [--e2e] [--allow-dirty]
  scripts/worktree.sh sync-and-push [--spec-only]
  scripts/worktree.sh drop-archive
  scripts/worktree.sh finalize [slug]
  scripts/worktree.sh list
  scripts/worktree.sh remove <slug> [--force]
EOF
  exit 1
}

ensure_node_path() {
  export PATH="/opt/homebrew/bin:/usr/local/bin:${PATH:-}"
  if command -v npm >/dev/null 2>&1 && command -v openspec >/dev/null 2>&1; then
    return 0
  fi
  if [[ -d "${HOME}/.nvm/versions/node" ]]; then
    local latest_v24
    latest_v24="$(ls -1d "${HOME}"/.nvm/versions/node/v24.*/bin 2>/dev/null | sort | tail -n 1 || true)"
    if [[ -n "${latest_v24}" ]]; then
      export PATH="${latest_v24}:${PATH}"
    fi
  fi
}

resolve_main_repo() {
  git worktree list --porcelain | awk '/^worktree / { sub(/^worktree /, ""); print; exit }'
}

normalize_slug() {
  local raw="${1#feat/}"
  if [[ ! "${raw}" =~ ^[a-zA-Z0-9._-]+$ ]]; then
    echo "Error: invalid worktree slug '${raw}' (use letters, digits, '.', '_', '-')." >&2
    exit 1
  fi
  printf '%s' "${raw}"
}

worktrees_root_for() {
  local main_repo="$1"
  printf '%s/%s-worktrees' "$(cd "$(dirname "${main_repo}")" && pwd)" "$(basename "${main_repo}")"
}

suggest_metro_port() {
  local slug="$1"
  local csum
  csum="$(printf '%s' "${slug}" | cksum | awk '{print $1}')"
  printf '%d' "$(( 8082 + (csum % 18) ))"
}

copy_env_if_safe() {
  local src="$1"
  local dst="$2"
  if [[ -f "${src}" ]] && ! grep -Eq '^EXPO_PUBLIC_E2E=1$' "${src}" 2>/dev/null; then
    mkdir -p "$(dirname "${dst}")"
    cp -c "${src}" "${dst}" 2>/dev/null || cp "${src}" "${dst}"
  fi
}

bootstrap_worktree() {
  local main_repo="$1"
  local wt_path="$2"

  ensure_node_path
  if [[ -d "${main_repo}/frontend/node_modules" ]]; then
    local main_hash wt_hash
    main_hash="$(shasum -a 256 "${main_repo}/frontend/package-lock.json" | awk '{print $1}')"
    wt_hash="$(shasum -a 256 "${wt_path}/frontend/package-lock.json" | awk '{print $1}')"
    if [[ "${main_hash}" == "${wt_hash}" ]] && [[ ! -d "${wt_path}/frontend/node_modules" ]]; then
      echo "Cloning frontend/node_modules via APFS Copy-on-Write..."
      if ! cp -cR "${main_repo}/frontend/node_modules" "${wt_path}/frontend/node_modules" 2>/dev/null; then
        echo "APFS clone unavailable; running npm ci..."
        (cd "${wt_path}/frontend" && npm ci)
      fi
    elif [[ ! -d "${wt_path}/frontend/node_modules" ]]; then
      echo "package-lock.json differs from main workspace; running npm ci..."
      (cd "${wt_path}/frontend" && npm ci)
    fi
  else
    echo "Installing frontend dependencies via npm ci..."
    (cd "${wt_path}/frontend" && npm ci)
  fi

  copy_env_if_safe "${main_repo}/.env" "${wt_path}/.env"
  copy_env_if_safe "${main_repo}/.agents/.env" "${wt_path}/.agents/.env"
}

cmd_create() {
  local raw_slug=""
  local issue_num=""
  if [[ $# -eq 2 ]] && [[ "$1" == "--issue" ]]; then
    issue_num="$2"
    if [[ ! "${issue_num}" =~ ^[0-9]+$ ]]; then
      echo "Error: --issue expects a numeric issue number, got '${issue_num}'." >&2
      exit 1
    fi
    echo "Validating issue #${issue_num} via scripts/board.sh check..."
    raw_slug="$("${SCRIPT_REPO_ROOT}/scripts/board.sh" check "${issue_num}" --print-slug)"
  elif [[ $# -eq 1 ]]; then
    raw_slug="$1"
  else
    usage
  fi
  local slug
  slug="$(normalize_slug "${raw_slug}")"

  local main_repo wt_root wt_path branch base_sha
  main_repo="$(resolve_main_repo)"
  wt_root="$(worktrees_root_for "${main_repo}")"
  wt_path="${wt_root}/${slug}"
  branch="feat/${slug}"

  if [[ -e "${wt_path}" ]]; then
    echo "Error: worktree path already exists: ${wt_path}" >&2
    exit 1
  fi

  mkdir -p "${wt_root}"

  # Step 1: Sync main to latest origin/main
  echo "Syncing origin/main..."
  git -C "${main_repo}" fetch origin --prune
  local main_branch main_dirty
  main_branch="$(git -C "${main_repo}" symbolic-ref --quiet --short HEAD || true)"
  main_dirty="$(git -C "${main_repo}" status --porcelain)"
  if [[ "${main_branch}" == "main" ]] && [[ -z "${main_dirty}" ]]; then
    git -C "${main_repo}" pull --ff-only origin main
  fi
  base_sha="$(git -C "${main_repo}" rev-parse --verify "origin/main^{commit}")"

  # Step 2: Create worktree strictly from origin/main
  if git -C "${main_repo}" show-ref --verify --quiet "refs/heads/${branch}"; then
    git -C "${main_repo}" worktree add "${wt_path}" "${branch}"
  elif git -C "${main_repo}" show-ref --verify --quiet "refs/remotes/origin/${branch}"; then
    git -C "${main_repo}" worktree add --track -b "${branch}" "${wt_path}" "origin/${branch}"
  else
    git -C "${main_repo}" worktree add --no-track -b "${branch}" "${wt_path}" "origin/main"
  fi

  bootstrap_worktree "${main_repo}" "${wt_path}"

  local port
  port="$(suggest_metro_port "${slug}")"
  echo "Ready:"
  if [[ -n "${issue_num}" ]]; then
    echo "  Issue:      #${issue_num}"
  fi
  echo "  Worktree:   ${wt_path}"
  echo "  Branch:     ${branch} (based on origin/main @ ${base_sha::7})"
  echo "  Metro port: ${port} (npx expo start --port ${port})"
}

cmd_verify() {
  ensure_node_path
  local run_e2e=0
  local allow_dirty=0
  local change_name=""

  while [[ $# -gt 0 ]]; do
    case "$1" in
      --change)
        [[ $# -ge 2 ]] || usage
        change_name="$2"
        shift 2
        ;;
      --e2e)
        run_e2e=1
        shift
        ;;
      --allow-dirty)
        allow_dirty=1
        shift
        ;;
      *)
        usage
        ;;
    esac
  done

  local wt_root
  wt_root="$(git rev-parse --show-toplevel)"

  if [[ -n "$(git -C "${wt_root}" ls-files frontend/.env.local)" ]]; then
    echo "Error: frontend/.env.local must never be tracked in git." >&2
    exit 1
  fi

  echo "Running frontend typecheck..."
  (cd "${wt_root}/frontend" && npm run typecheck)

  if command -v openspec >/dev/null 2>&1; then
    echo "Validating OpenSpec main specs..."
    (cd "${wt_root}" && openspec validate --specs)
    if [[ -n "${change_name}" ]] && [[ -d "${wt_root}/openspec/changes/${change_name}" ]]; then
      echo "Validating OpenSpec change '${change_name}'..."
      (cd "${wt_root}" && openspec validate "${change_name}")
    fi
  fi

  if [[ "${run_e2e}" -eq 1 ]]; then
    echo "Running local Maestro E2E suite..."
    (cd "${wt_root}/frontend" && npm run e2e:test)
  fi

  if [[ "${allow_dirty}" -eq 0 ]]; then
    local dirty
    dirty="$(git -C "${wt_root}" status --porcelain)"
    if [[ -n "${dirty}" ]]; then
      echo "Error: working tree has uncommitted or untracked files:" >&2
      printf '%s\n' "${dirty}" >&2
      exit 1
    fi
  fi

  echo "Verification passed."
}

assert_spec_only_push() {
  local wt_root="$1"
  local branch="$2"
  local slug="${branch#feat/}"
  local base="origin/${branch}"

  if ! git -C "${wt_root}" rev-parse --verify --quiet "${base}" >/dev/null; then
    echo "Error: ${base} not found. Push the code commit with plain 'sync-and-push' first." >&2
    exit 1
  fi

  local changed
  changed="$(git -C "${wt_root}" diff --name-only "${base}...HEAD")"
  if [[ -z "${changed}" ]]; then
    echo "Error: no new commits since ${base}; nothing to push." >&2
    exit 1
  fi
  if grep -qv '^openspec/' <<< "${changed}"; then
    echo "Error: --spec-only push contains files outside openspec/:" >&2
    grep -v '^openspec/' <<< "${changed}" >&2
    exit 1
  fi
  if [[ -d "${wt_root}/openspec/changes/${slug}" ]]; then
    echo "Error: openspec/changes/${slug} still exists; run OpenSpec sync + archive first." >&2
    exit 1
  fi
  if ! ls -d "${wt_root}"/openspec/changes/archive/*-"${slug}" >/dev/null 2>&1; then
    echo "Error: no archived change found for ${slug} under openspec/changes/archive/." >&2
    exit 1
  fi
}

cmd_sync_and_push() {
  local spec_only=0
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --spec-only)
        spec_only=1
        shift
        ;;
      *)
        usage
        ;;
    esac
  done

  local wt_root branch git_dir
  wt_root="$(git rev-parse --show-toplevel)"
  git_dir="$(git rev-parse --git-dir)"
  branch="$(git -C "${wt_root}" symbolic-ref --quiet --short HEAD || true)"

  if [[ -d "${git_dir}/rebase-merge" ]] || [[ -d "${git_dir}/rebase-apply" ]]; then
    echo "Error: a rebase is currently in progress. Resolve and 'git rebase --continue', or 'git rebase --abort'." >&2
    exit 1
  fi

  if [[ -z "${branch}" ]] || [[ "${branch}" == "main" ]]; then
    echo "Error: sync-and-push must be run on a feature branch, not '${branch:-HEAD}'." >&2
    exit 1
  fi

  local dirty
  dirty="$(git -C "${wt_root}" status --porcelain)"
  if [[ -n "${dirty}" ]]; then
    echo "Error: commit or stash all changes before sync-and-push:" >&2
    printf '%s\n' "${dirty}" >&2
    exit 1
  fi

  echo "Fetching origin..."
  git -C "${wt_root}" fetch origin --prune

  if [[ "${spec_only}" -eq 1 ]]; then
    assert_spec_only_push "${wt_root}" "${branch}"
  fi

  echo "Rebasing ${branch} onto origin/main..."
  if ! git -C "${wt_root}" rebase origin/main; then
    echo "Rebase paused due to merge conflicts in:" >&2
    git -C "${wt_root}" diff --name-only --diff-filter=U >&2 || true
    echo "Resolve Tier 1/2 conflicts and run 'git rebase --continue' then re-run sync-and-push; for Tier 3 spec conflicts run 'git rebase --abort' and escalate to the user." >&2
    exit 2
  fi

  local slug="${branch#feat/}"
  if [[ -d "${wt_root}/openspec/changes/${slug}" ]]; then
    cmd_verify --change "${slug}"
  else
    cmd_verify
  fi

  echo "Pushing ${branch} to origin..."
  git -C "${wt_root}" push -u origin HEAD --force-with-lease
  echo "Synced, verified, and pushed ${branch}."
}

cmd_drop_archive() {
  local wt_root branch subject changed
  wt_root="$(git rev-parse --show-toplevel)"
  branch="$(git -C "${wt_root}" symbolic-ref --quiet --short HEAD || true)"

  if [[ -z "${branch}" ]] || [[ "${branch}" == "main" ]]; then
    echo "Error: drop-archive must be run on a feature branch." >&2
    exit 1
  fi
  if [[ -n "$(git -C "${wt_root}" status --porcelain)" ]]; then
    echo "Error: working tree is not clean." >&2
    exit 1
  fi

  subject="$(git -C "${wt_root}" log -1 --format=%s)"
  if [[ "${subject}" != "docs(openspec): sync & archive"* ]]; then
    echo "No archive commit on HEAD ('${subject}'); openspec/changes/${branch#feat/} remains active."
    return 0
  fi

  changed="$(git -C "${wt_root}" diff --name-only HEAD~1 HEAD)"
  if grep -qv '^openspec/' <<< "${changed}"; then
    echo "Error: the archive commit touches files outside openspec/; refusing to drop it." >&2
    exit 1
  fi

  git -C "${wt_root}" reset --hard HEAD~1
  git -C "${wt_root}" push --force-with-lease origin "HEAD:${branch}"
  echo "Dropped archive commit; openspec/changes/${branch#feat/} is active again. Continue with failure triage."
}

cmd_finalize() {
  local main_repo wt_root current_top slug wt_path branch
  main_repo="$(resolve_main_repo)"
  wt_root="$(worktrees_root_for "${main_repo}")"
  current_top="$(git rev-parse --show-toplevel)"

  if [[ $# -ge 1 ]]; then
    slug="$(normalize_slug "$1")"
  elif [[ "${current_top}" != "${main_repo}" ]]; then
    slug="$(basename "${current_top}")"
  else
    echo "Error: specify <slug> when running finalize from the main workspace." >&2
    exit 1
  fi

  wt_path="${wt_root}/${slug}"
  branch="feat/${slug}"

  cd "${main_repo}"
  git -C "${main_repo}" fetch origin --prune

  local main_branch main_dirty
  main_branch="$(git -C "${main_repo}" symbolic-ref --quiet --short HEAD || true)"
  main_dirty="$(git -C "${main_repo}" status --porcelain)"
  if [[ "${main_branch}" == "main" ]] && [[ -z "${main_dirty}" ]]; then
    echo "Fast-forwarding main workspace to origin/main..."
    git -C "${main_repo}" pull --ff-only origin main
  else
    echo "Note: main workspace is on '${main_branch}' or has local changes; skipped pull."
  fi

  if [[ -d "${wt_path}" ]]; then
    local wt_dirty
    wt_dirty="$(git -C "${wt_path}" status --porcelain)"
    if [[ -n "${wt_dirty}" ]]; then
      echo "Error: worktree ${wt_path} still has uncommitted files; refusing to delete." >&2
      exit 1
    fi
    git -C "${main_repo}" worktree remove "${wt_path}"
  fi

  git -C "${main_repo}" worktree prune

  if git -C "${main_repo}" show-ref --verify --quiet "refs/heads/${branch}"; then
    if git -C "${main_repo}" diff --quiet "origin/main" "${branch}" || ! git -C "${main_repo}" show-ref --verify --quiet "refs/remotes/origin/${branch}"; then
      git -C "${main_repo}" branch -D "${branch}"
    else
      echo "Note: kept local branch ${branch} because it still differs from origin/main and exists on origin."
    fi
  fi

  echo "Finalized ${slug}: main updated and worktree cleaned up."
}

cmd_list() {
  local main_repo
  main_repo="$(resolve_main_repo)"
  git -C "${main_repo}" worktree list | while IFS= read -r line; do
    local path
    path="$(printf '%s' "${line}" | awk '{print $1}')"
    if [[ -d "${path}" ]]; then
      local dirty state counts
      dirty="$(git -C "${path}" status --porcelain 2>/dev/null || true)"
      state="clean"
      [[ -n "${dirty}" ]] && state="dirty"
      counts="$(git -C "${path}" rev-list --left-right --count origin/main...HEAD 2>/dev/null | awk '{printf "behind=%s ahead=%s", $1, $2}' || echo "")"
      printf '%s  [%s] %s\n' "${line}" "${state}" "${counts}"
    else
      printf '%s  [missing]\n' "${line}"
    fi
  done
}

cmd_remove() {
  [[ $# -ge 1 ]] || usage
  local slug force=0
  slug="$(normalize_slug "$1")"
  shift
  if [[ "${1:-}" == "--force" ]]; then
    force=1
  fi

  local main_repo wt_path branch
  main_repo="$(resolve_main_repo)"
  wt_path="$(worktrees_root_for "${main_repo}")/${slug}"
  branch="feat/${slug}"

  cd "${main_repo}"
  if [[ -d "${wt_path}" ]]; then
    if [[ "${force}" -eq 1 ]]; then
      git -C "${main_repo}" worktree remove --force "${wt_path}"
    else
      git -C "${main_repo}" worktree remove "${wt_path}"
    fi
  fi
  git -C "${main_repo}" worktree prune

  if git -C "${main_repo}" show-ref --verify --quiet "refs/heads/${branch}"; then
    if [[ "${force}" -eq 1 ]]; then
      git -C "${main_repo}" branch -D "${branch}"
    else
      git -C "${main_repo}" branch -d "${branch}" || echo "Note: local branch ${branch} has unmerged commits (pass --force to delete)."
    fi
  fi
}

[[ $# -ge 1 ]] || usage
subcmd="$1"
shift

case "${subcmd}" in
  create)        cmd_create "$@" ;;
  verify)        cmd_verify "$@" ;;
  sync-and-push) cmd_sync_and_push "$@" ;;
  drop-archive)  cmd_drop_archive "$@" ;;
  finalize)      cmd_finalize "$@" ;;
  list)          cmd_list "$@" ;;
  remove)        cmd_remove "$@" ;;
  *)             usage ;;
esac
