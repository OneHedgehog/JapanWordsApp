# Proposal: Epic Board Workflow

## Why

Multi-PR epics (such as Kanji lessons and Voice chat) span several ordered slices that cannot fit into a single OpenSpec change or PR. Without a structured dispatch layer above the worktree pipeline, agents lack a conflict-free way to pick the next unblocked slice, enforce dependency order, and stay safe against untrusted issues on a public repository.

## What Changes

- Add `.github/ISSUE_TEMPLATE/slice.yml` defining the structured kickoff contract for each slice issue (`slug`, `goal`, `scope`, `affected specs`, `decisions`, `acceptance criteria`, `E2E allowed?`, `feature flag`, `open questions`).
- Add `.github/epic-projects.json` as an owner-maintained allowlist of GitHub Projects v2 numbers under `OneHedgehog`.
- Add `scripts/board.sh` (`init-epic`, `add-issue`, `next`, `claim`, `release`, `check`, `status`) enforcing the public-repo trust boundary, native `blockedBy` dependencies, and `Order`-based dispatch using a split credential model (`agy-github-projects-pat` from macOS Keychain via GraphQL `curl` for Projects v2; Antigravity `gh` extension for issues/labels/PRs).
- Extend `scripts/worktree.sh create` with `--issue <N>` to validate the issue via `scripts/board.sh check <N>` and derive the change slug automatically.
- Add `.github/workflows/issue-order-check.yml` to verify on PRs that any linked issue (`Closes #N`) has zero open `blockedBy` dependencies.
- Update `.agents/skills/parallel-worktree/SKILL.md`, `AGENTS.md`, and `scripts/README.md` to document epic planning and issue-driven dispatch.

## Capabilities

### New Capabilities

- `epic-planner-workflow`: Epic-level GitHub Projects v2 planning, kickoff-contract issue form, public-repo trust boundary, credential split, `scripts/board.sh` dispatch CLI, and CI PR blocker verification.

### Modified Capabilities

- `parallel-worktree-workflow`: Add `--issue <N>` support to `scripts/worktree.sh create` so issue-driven worktrees validate trust and blocker gates before creation.

## Impact

- New files: `.github/ISSUE_TEMPLATE/slice.yml`, `.github/epic-projects.json`, `.github/workflows/issue-order-check.yml`, `scripts/board.sh`.
- Modified files: `scripts/worktree.sh`, `scripts/README.md`, `.agents/skills/parallel-worktree/SKILL.md`, `AGENTS.md`.
- No changes to `frontend/` application code or `frontend/e2e/` scenarios.
