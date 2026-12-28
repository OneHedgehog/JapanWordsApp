# Proposal: Skip Redundant E2E on Spec-Only Updates & Align Commit Hygiene

## Why

1. After Android and iOS E2E pass on a feature PR, the post-green `docs(openspec): sync & archive` commit only modifies `openspec/` files, yet GitHub Actions currently reruns the full ~20-minute Android Emulator and iOS Simulator E2E suites. Similarly, PRs that never touch `frontend/` or `.github/workflows/e2e.yml` do not need to run mobile E2E.
2. GitHub's default squash-merge commit body lists intermediate commit titles instead of the plain-language PR summary and key changed file references.
3. Project instructions currently only mention syncing `main` inside `scripts/worktree.sh create`, without a general rule to pull the latest `origin/main` before starting any change or discovery.

## What Changes

- Add a lightweight `detect-changes` gate job to `.github/workflows/e2e.yml` that runs E2E only when `frontend/` or `.github/workflows/e2e.yml` changed and has not already passed both E2E checks on an ancestor/previous commit with an identical app tree; skip `e2e-android`, `e2e-ios`, and `notify-telegram` otherwise so required status checks pass immediately as `skipped`.
- Update `AGENTS.md`, `.agents/skills/parallel-worktree/SKILL.md`, and `docs/README.md` to:
  - Require pulling the latest `origin/main` before making any change or running Step 0 discovery.
  - Require feature commit messages, PR descriptions (`<= 500` chars), and squash-merge commits (`gh pr merge --squash --subject ... --body ...`) to share the same concise plain-language summary with basic references to key changed files.
  - Document that post-green `--spec-only` commits fast-pass E2E via `detect-changes`.

## Capabilities

### Modified Capabilities
- `parallel-worktree-workflow`: Add pull-latest-`main` pre-change rule, pattern-based E2E skipping for spec/non-app-only updates after passing E2E, and aligned commit/PR/squash-merge message format with key file references.

## Impact

- `.github/workflows/e2e.yml`
- `AGENTS.md`
- `.agents/skills/parallel-worktree/SKILL.md`
- `docs/README.md`
- `openspec/specs/parallel-worktree-workflow/spec.md` (synced post-green)
