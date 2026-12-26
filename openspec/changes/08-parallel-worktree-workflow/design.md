# Design

## Context

`OneHedgehog/JapanWordsApp` now protects `main` via GitHub repository ruleset `main-ruleset` (`30563481`), requiring pull requests (`squash`-only, `0` human approvals), linear history, `CodeQL` scanning, and strict up-to-date `Android Emulator E2E` + `iOS Simulator E2E` status checks (`strict_required_status_checks_policy: true`). Meanwhile, Antigravity agents run locally on macOS (APFS, Bash 3.2 default `/bin/bash`, Node 24 under `~/.nvm`), with a Keychain-backed Telegram `Stop` hook in `.agents/hooks.json` and a git-plugin credential boundary where `git` network commands use macOS `osxkeychain` while `gh` uses `~/.gemini/config/plugins/github/skills/github/scripts/gh`. See `proposal.md` for motivation.

## Goals / Non-Goals

**Goals:**
- Provide deterministic, Bash-3.2-compatible CLI scripts (`scripts/worktree.sh` and `scripts/poll-pr.sh`) that enforce flat `origin/main` branching, fast APFS dependency cloning, webhook-free PR status polling, and post-green spec-only archive guards.
- Ensure autonomous end-to-end execution after a single upfront batched unknowns check (`Step 0`), keeping mid-pipeline Telegram escalations rare.
- Keep `openspec/specs/` untouched until CI proves the code implementation, while still landing code, synced main specs, and the archived change in one squash-merged PR.

**Non-Goals:**
- Modifying `.github/workflows/e2e.yml` (both the initial implementation push and the post-green spec-only archive push intentionally run the full required CI suite).
- Introducing external webhook servers, background daemons, or GitHub repository setting mutations (`allow_auto_merge` remains unnecessary because the agent merges explicitly after polling).

## Decisions

1. **Sibling worktrees (`../JapanWordsApp-worktrees/<slug>`) with APFS Copy-on-Write (`cp -cR`)**:
   - *Rationale*: Placing worktrees outside the repo root prevents Metro bundler, Watchman, and IDE indexers from scanning nested checkouts. Using `cp -cR` on macOS APFS clones `frontend/node_modules` in under one second with zero extra disk blocks and avoids symlink resolution bugs in React Native / Metro (falling back to `npm ci` when `package-lock.json` hashes differ).
   - *Alternative considered*: `.worktrees/<slug>` inside the repo with symlinks—rejected due to Metro haste/symlink incompatibilities and file-watcher noise.

2. **Flat `origin/main`-only branching + wave execution for dependencies**:
   - *Rationale*: Stacked branches (`branch2` off `branch1`) suffer from squash-merge replay conflicts when `branch1` squash-merges into `main`. Hardcoding `origin/main` as the sole base in `worktree.sh create` keeps git history flat; dependent features execute in sequential waves after prerequisite PRs land.

3. **Separate `scripts/worktree.sh` (`git`) and `scripts/poll-pr.sh` (`gh`)**:
   - *Rationale*: Respects the Antigravity GitHub plugin rule against chaining `git` network operations and `gh` launcher commands in the same shell invocation, while allowing `poll-pr.sh` to run asynchronously in the background and exit fast on the first failing check (`exit 10`) or `BEHIND` state (`exit 11`).

4. **Post-green OpenSpec sync & archive inside the same PR (`--spec-only` + `drop-archive`)**:
   - *Rationale*: Syncing and archiving before E2E would pollute `openspec/specs/` and `openspec/changes/archive/` if E2E uncovers a Spec Miss; archiving after PR merge is impossible via direct push because `main-ruleset` blocks direct pushes to `main`. Committing `docs(openspec): sync & archive <slug>` as the final commit on `feat/<slug>` after green checks—guarded by `sync-and-push --spec-only` and reversible via `drop-archive`—keeps spec fixes scoped to `openspec/changes/<slug>/` during triage and lands everything atomically on squash-merge.

## Risks / Trade-offs

- **[Two full CI runs per feature PR]** → Accepted by design: running E2E + CodeQL on both the code push and the post-green archive push guarantees `main-ruleset` checks are green on the exact merged commit without modifying `e2e.yml`.
- **[Strict `BEHIND` invalidation when parallel PRs land]** → `poll-pr.sh` detects `mergeStateStatus == "BEHIND"` (`exit 11`) within 30 seconds so the agent immediately rebases via `sync-and-push` rather than waiting for stale runs.
- **[Non-login Bash missing `~/.nvm` Node 24]** → `worktree.sh` includes `ensure_node_path` to prepend `~/.nvm/versions/node/v24.*/bin` automatically when `npm` or `openspec` is absent from default `PATH`.
