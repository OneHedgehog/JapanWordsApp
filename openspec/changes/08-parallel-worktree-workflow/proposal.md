# Proposal

## Why

Developing features one at a time directly on a single checkout prevents multiple AI agents from implementing independent features concurrently and previously relied on an outdated single-branch workflow in `openspec/config.yaml`. With `main` now protected by GitHub `main-ruleset` (squash-only PRs, linear history, CodeQL, and cross-platform Android & iOS Maestro E2E checks), the repository needs deterministic git worktree tooling, webhook-free PR status polling, upfront batched clarification rules, and a post-green OpenSpec sync/archive lifecycle so parallel feature work runs autonomously without corrupting `main` specs.

## What Changes

- Add `scripts/worktree.sh` to manage sibling git worktrees under `../JapanWordsApp-worktrees/<slug>` branched strictly from `origin/main` (no stacked feature branches), with macOS APFS Copy-on-Write `frontend/node_modules` bootstrapping, local typecheck and OpenSpec verification, `sync-and-push --spec-only` post-green archive push guards, `drop-archive` rollback, and post-merge `finalize` cleanup.
- Add `scripts/poll-pr.sh` to poll GitHub PR status and required checks (`Android Emulator E2E`, `iOS Simulator E2E`, `CodeQL`) every 30 seconds without webhooks, returning distinct exit codes for ready-to-merge (`0`), fail-fast check failure (`10`), out-of-date `BEHIND` branch (`11`), and conflict/closed states (`12`).
- Define an upfront single-batch unknowns confirmation gate (`Step 0`) and standardized 10-step autonomous lifecycle across `openspec/config.yaml`, `AGENTS.md`, and an on-demand workspace skill (`.agents/skills/parallel-worktree/SKILL.md`), keeping `openspec/specs/` untouched until CI passes on the code PR and landing `openspec-sync-specs` + `openspec-archive-change` as the final spec-only commit of the same PR.
- Add `docs/README.md`, `docs/openspec-worktrees.drawio`, and `docs/openspec-worktrees.png` documenting the workflow and linking to the live draw.io diagram, and update `scripts/README.md`.

## Capabilities

### New Capabilities
- `parallel-worktree-workflow`: Sibling git worktree lifecycle CLI (`scripts/worktree.sh`), webhook-free GitHub PR check poller (`scripts/poll-pr.sh`), upfront batched unknowns alignment, bounded 3-attempt Code-Miss vs. Spec-Miss CI failure triage with Telegram `Stop`-hook escalation, and post-green spec-only OpenSpec sync & archive rules.

### Modified Capabilities

## Impact

- New files: `scripts/worktree.sh`, `scripts/poll-pr.sh`, `.agents/skills/parallel-worktree/SKILL.md`, `docs/README.md`, `docs/openspec-worktrees.drawio`, `docs/openspec-worktrees.png`.
- Modified files: `scripts/README.md`, `openspec/config.yaml`, `AGENTS.md`.
- No mobile runtime (`frontend/src/`) or CI workflow (`.github/workflows/e2e.yml`) behavior is changed.
