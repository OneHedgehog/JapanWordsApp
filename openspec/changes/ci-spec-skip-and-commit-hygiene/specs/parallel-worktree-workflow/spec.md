## ADDED Requirements

### Requirement: Pull latest main before any change
Before making any repository change or running Step 0 discovery on `main`, an agent SHALL fetch `origin` and fast-forward clean `main` to `origin/main` (`git pull --ff-only origin main`) so all edits and spec scans start from the latest upstream state.

#### Scenario: Sync main before starting discovery or direct edits
- **WHEN** an agent begins a new task or Step 0 discovery in the main workspace
- **THEN** it runs `git pull --ff-only origin main` before reading specs or modifying files

### Requirement: Skip redundant E2E runs on non-app and post-green spec-only updates
The E2E workflow (`.github/workflows/e2e.yml`) SHALL gate `Android Emulator E2E` and `iOS Simulator E2E` on a fast `detect-changes` job that skips both suites (and Telegram failure alerts) when a PR modifies no files under `frontend/` or `.github/workflows/e2e.yml`, or when those paths are byte-identical to an ancestor or prior PR commit where both E2E checks already passed with `success`.

#### Scenario: Skip E2E on post-green spec sync and archive commit
- **WHEN** a PR has passing `Android Emulator E2E` and `iOS Simulator E2E` checks and pushes a follow-up commit touching only `openspec/`
- **THEN** `detect-changes` outputs `run_e2e=false`, `e2e-android` and `e2e-ios` finish as `skipped` to satisfy required checks immediately, and `notify-telegram` is skipped

#### Scenario: Rerun E2E when rebase introduces frontend changes
- **WHEN** a PR is rebased onto an updated `origin/main` that modifies files under `frontend/`
- **THEN** `detect-changes` detects a diff under `frontend/` against prior passing commits and runs both `e2e-android` and `e2e-ios`

## MODIFIED Requirements

### Requirement: Concise human-readable pull request summary
When committing feature work, opening a pull request, and squash-merging into `main`, the agent SHALL author a concise plain-language summary (at most `500` characters for the PR body, never raw specification text) with basic references to the key changed files, and MUST pass that same summary and file references via `--subject` and `--body` during `gh pr merge --squash` so git commit history matches the GitHub PR description.

#### Scenario: Open pull request within 500-character limit
- **WHEN** a feature branch passes local verification and opens a pull request against `main`
- **THEN** the pull request body is plain human-readable prose with basic references to key changed files and a character count of at most `500`

#### Scenario: Squash-merge with matching summary and file references
- **WHEN** a verified pull request is squash-merged into `main`
- **THEN** the agent passes `--subject` and `--body` to `gh pr merge --squash` containing the same plain-language summary and basic changed-file references as the PR description rather than a raw list of intermediate commit titles
