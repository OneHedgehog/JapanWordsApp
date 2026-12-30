# parallel-worktree-workflow Specification

## Purpose

Defines the isolated git worktree lifecycle, upfront batched unknowns confirmation, webhook-free GitHub pull request polling, bounded failure triage, and post-green OpenSpec sync and archive rules for autonomous parallel feature development.

## Requirements

### Requirement: Pull latest main before any change
Before making any repository change or running Step 0 discovery on `main`, an agent SHALL fetch `origin` and fast-forward clean `main` to `origin/main` (`git pull --ff-only origin main`) so all edits and spec scans start from the latest upstream state.

#### Scenario: Sync main before starting discovery or direct edits
- **WHEN** an agent begins a new task or Step 0 discovery in the main workspace
- **THEN** it runs `git pull --ff-only origin main` before reading specs or modifying files

### Requirement: Upfront single-batch unknowns confirmation
Before creating a feature worktree or starting autonomous execution, an agent SHALL scan existing specifications and affected source files to surface all material unknowns and MUST confirm them with the user together in a single batched prompt rather than asking questions sequentially across turns.

#### Scenario: Batch multiple feature unknowns into one prompt
- **WHEN** a requested feature has multiple ambiguities (such as UX edge cases, multi-feature dependency ordering, or authorization to update affected E2E flows)
- **THEN** the agent presents all clarifying questions together in one batched prompt with recommended defaults and executes autonomously after receiving the user's answers

#### Scenario: Proceed directly when requirements are unambiguous
- **WHEN** a requested feature has no material ambiguities against existing specifications
- **THEN** the agent states its brief assumptions and starts the worktree pipeline without asking unnecessary questions

### Requirement: Strict origin/main-only sibling worktree creation
The worktree CLI (`scripts/worktree.sh create <slug>`) SHALL sync `origin/main` first and MUST create every feature worktree at `../JapanWordsApp-worktrees/<slug>` on branch `feat/<slug>` directly from `origin/main`, prohibiting layered branches off unmerged feature branches and bootstrapping dependencies without copying `EXPO_PUBLIC_E2E=1` environment overrides.

#### Scenario: Create isolated worktree from latest origin/main
- **WHEN** `scripts/worktree.sh create <slug>` is invoked for a new feature
- **THEN** the script fetches `origin`, fast-forwards clean `main`, creates `../JapanWordsApp-worktrees/<slug>` on `feat/<slug>` from `origin/main`, bootstraps `frontend/node_modules`, and prints a deterministic Metro port between `8082` and `8099`

#### Scenario: Sequence dependent features in waves
- **WHEN** Feature B depends on types, components, or storage contracts introduced by unmerged Feature A
- **THEN** Feature B's worktree is not created until Feature A's pull request merges into `origin/main`

### Requirement: Local rebase, verification, and spec-only archive guards
The worktree CLI (`scripts/worktree.sh sync-and-push`) SHALL require a clean working tree on a non-`main` branch, rebase onto `origin/main`, and run frontend typechecking plus OpenSpec validation before pushing. When `--spec-only` is passed, it MUST reject the push if any changed file since `origin/feat/<slug>` lies outside `openspec/`, if `openspec/changes/<slug>` still exists, or if no archived copy exists under `openspec/changes/archive/`.

#### Scenario: Reject spec-only push containing application code
- **WHEN** `scripts/worktree.sh sync-and-push --spec-only` is invoked while commits ahead of `origin/feat/<slug>` modify files outside `openspec/`
- **THEN** the command exits non-zero without pushing and lists the non-`openspec/` paths

#### Scenario: Idempotently drop post-green archive commit on failure
- **WHEN** `scripts/worktree.sh drop-archive` is invoked on a clean feature branch
- **THEN** it resets and force-pushes `HEAD~1` if `HEAD` is a `docs(openspec): sync & archive` commit touching only `openspec/`, or exits `0` as a no-op if no archive commit is on `HEAD`

### Requirement: Concise human-readable pull request summary
When committing feature work and opening a pull request against `main`, the agent SHALL author a concise plain-language summary (at most `500` characters for the PR body, never raw specification text) with basic references to the key changed files so reviewers and git history have a clear description of the change.

#### Scenario: Open pull request within 500-character limit
- **WHEN** a feature branch passes local verification and opens a pull request against `main`
- **THEN** the pull request body is plain human-readable prose with basic references to key changed files and a character count of at most `500`

#### Scenario: Squash-merge with matching summary and file references
- **WHEN** the user merges a verified pull request (or explicitly instructs the agent to squash-merge it)
- **THEN** the PR title, plain-language summary, and basic changed-file references serve as the squash commit message on `main` rather than a raw list of intermediate commit titles

### Requirement: Skip redundant E2E runs on non-app and post-green spec-only updates
The E2E workflow (`.github/workflows/e2e.yml`) SHALL gate `Android Emulator E2E` and `iOS Simulator E2E` on a fast `detect-changes` job that skips both suites (and Telegram failure alerts) when a PR modifies no files under `frontend/` or `.github/workflows/e2e.yml`, or when those paths are byte-identical to an ancestor or prior PR commit where both E2E checks already passed with `success`.

#### Scenario: Skip E2E on post-green spec sync and archive commit
- **WHEN** a PR has passing `Android Emulator E2E` and `iOS Simulator E2E` checks and pushes a follow-up commit touching only `openspec/`
- **THEN** `detect-changes` outputs `run_e2e=false`, `e2e-android` and `e2e-ios` finish as `skipped` to satisfy required checks immediately, and `notify-telegram` is skipped

#### Scenario: Rerun E2E when rebase introduces frontend changes
- **WHEN** a PR is rebased onto an updated `origin/main` that modifies files under `frontend/`
- **THEN** `detect-changes` detects a diff under `frontend/` against prior passing commits and runs both `e2e-android` and `e2e-ios`

### Requirement: Webhook-free PR check polling
The PR poller (`scripts/poll-pr.sh`) SHALL poll GitHub pull request status without webhooks and MUST exit `0` when the PR is merged or `CLEAN` with `Android Emulator E2E` and `iOS Simulator E2E` passing, exit `10` immediately when any required check fails, exit `11` when `mergeStateStatus` is `BEHIND`, and exit `12` when the PR is closed or conflicting.

#### Scenario: Fail fast when one required check fails early
- **WHEN** `CodeQL` or `Android Emulator E2E` completes with `FAILURE` while another job is still running
- **THEN** `scripts/poll-pr.sh` exits immediately with code `10` and prints the failed check details without waiting for remaining jobs

#### Scenario: Report out-of-date branch under strict protection
- **WHEN** a parallel pull request merges into `main` and marks an open pull request `BEHIND`
- **THEN** `scripts/poll-pr.sh` exits with code `11` so the branch can be rebased onto `origin/main`

### Requirement: Bounded failure triage and post-green spec archiving
During PR verification, main specs (`openspec/specs/`) SHALL remain untouched while code and the active change folder (`openspec/changes/<slug>/`) are tested; agents MUST classify failures via the Code-Miss vs. Spec-Miss litmus test for at most `3` fix attempts before escalating via Telegram, MUST sync and archive specs only after all required checks pass, and MUST NOT auto-merge the pull request—instead handing off the green, archived PR for manual merge by the user.

#### Scenario: Edit only active delta spec on recoverable spec miss
- **WHEN** a CI check fails within the 3-attempt limit because the new feature's delta spec omitted an existing invariant without contradicting user intent
- **THEN** the agent updates only `openspec/changes/<slug>/`, re-validates the change, updates code to match, and pushes without modifying `openspec/specs/` yet

#### Scenario: Escalate immediately on E2E boundary clash or exhausted retries
- **WHEN** fixing a failure requires unapproved edits under `frontend/e2e/`, contradicts user requirements, or fails after `3` fix attempts
- **THEN** the agent stops retrying and ends its turn with a `🚨 Escalation` summary delivered to Telegram by the `Stop` hook

#### Scenario: Sync and archive specs after green checks then finalize
- **WHEN** all required PR checks pass while `openspec/changes/<slug>/` is still active
- **THEN** the agent syncs delta specs into `openspec/specs/`, archives the change under `openspec/changes/archive/`, pushes a single spec-only commit via `sync-and-push --spec-only`, re-polls until green, and hands off the ready-to-merge PR URL to the user without running `gh pr merge`; `scripts/worktree.sh finalize <slug>` runs only after the user merges the PR into `main`

### Requirement: Issue-gated worktree creation
The worktree CLI (`scripts/worktree.sh create --issue <N>`) SHALL validate issue `#N` through `scripts/board.sh check <N>` (enforcing the public-repo trust boundary and zero open `blockedBy` dependencies), extract the `Change slug` from the issue body, and create the isolated worktree `../JapanWordsApp-worktrees/<slug>` on `feat/<slug>` strictly from `origin/main`.

#### Scenario: Refuse worktree creation for a blocked or untrusted issue
- **WHEN** `scripts/worktree.sh create --issue <N>` is invoked while issue `#N` fails trust checks or has open `blockedBy` blockers
- **THEN** the command exits non-zero without creating a worktree or branch

#### Scenario: Create worktree from a ready unblocked slice issue
- **WHEN** `scripts/worktree.sh create --issue <N>` is invoked for a trust-verified, unblocked issue whose `Change slug` is `<slug>`
- **THEN** it creates `../JapanWordsApp-worktrees/<slug>` on `feat/<slug>` from `origin/main` and prints the issue number alongside the worktree details
