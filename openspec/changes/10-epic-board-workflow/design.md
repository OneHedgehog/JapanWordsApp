# Design: Epic Board Workflow

## Context

`JapanWordsApp` already ships single-PR features through isolated sibling worktrees (`scripts/worktree.sh`) and E2E-gated PR polling (`scripts/poll-pr.sh`). Epics require multiple PRs with strict dependency ordering across and within epics, while keeping the public repository (`OneHedgehog/JapanWordsApp`) immune to prompt injection or unauthorized dispatch from external issues and comments.

## Decisions

### 1. Credential Split (Least Privilege)
- **Antigravity `gh` extension (`repo` scope):** handles all repository operations — creating/reading/labelling issues, reading native `blockedBy` links and issue timelines, and PR/CI operations.
- **`agy-github-projects-pat` (Classic PAT, `project`-only scope, stored in macOS Keychain):** handles GitHub Projects v2 GraphQL calls (`createProjectV2`, creating the `Order` number field, adding issues, reading Project membership/fields, and updating `Status`).
- Because Antigravity's `gh` plugin CLI shim overrides `GH_TOKEN` with the plugin OAuth token, `scripts/board.sh` calls `https://api.github.com/graphql` directly via `curl` using the Keychain token for Projects v2 calls, and never prints or logs the token value.

### 2. Public-Repo Trust Boundary
Before `scripts/board.sh next`, `claim`, or `check` treats an issue `#N` as eligible:
1. Issue `#N` must belong to a Project listed in `.github/epic-projects.json` (owned by `OneHedgehog`).
2. Issue author association must be `OWNER` or `COLLABORATOR` (or author login == `OneHedgehog`).
3. The `ready` label must be present, and the issue timeline must confirm the most recent `labeled` event for `ready` was performed by `OneHedgehog`.
4. The `Open questions` section in the issue body must be empty (or `None` / `_No response_`).
5. Only the issue body is parsed as input; comments are never read by dispatch tooling.
6. No GitHub Action ever invokes or triggers an agent; dispatch is strictly pull-based from local tooling.

### 3. Three-Layer Order Enforcement
1. **Picker (`scripts/board.sh next`):** filters allowlisted Project items to open, unassigned, trust-verified issues with zero open `blockedBy` issues, sorted by Project `Order` ascending (ties broken by issue number ascending).
2. **Worktree creation (`scripts/worktree.sh create --issue <N>`):** calls `scripts/board.sh check <N>` (refusing if trust gate or `blockedBy` fails), extracts the `Change slug` from the issue body, and delegates to standard `origin/main`-only worktree creation.
3. **CI PR gate (`.github/workflows/issue-order-check.yml`):** runs with read-only `GITHUB_TOKEN` on `pull_request` events, parses closing keywords (`Closes #N`, `Fixes #N`, `Resolves #N`) from the PR body, queries GitHub GraphQL `blockedBy` for each referenced issue, and fails if any blocker is still `OPEN`.

### 4. Project Schema & Status Transitions
- Each epic Project created by `scripts/board.sh init-epic "<title>"` gets:
  - A `NUMBER` custom field named `Order`.
  - Standard single-select `Status` options (`Backlog`, `Ready`, `In progress`, `In review`, `Done`) matched case-insensitively when updating status.
- `scripts/board.sh claim <N>` adds the `in-progress` label, assigns `OneHedgehog`, and moves Project `Status` to `In progress`.
- `scripts/board.sh release <N>` removes `in-progress`, unassigns, and returns Project `Status` to `Ready` (or `Backlog`).
- `scripts/board.sh status <N> <state>` updates labels and Project `Status` (e.g., `in-review` when PR opens).

## Risks & Trade-offs

- **Keychain access from local scripts:** `scripts/board.sh` reads `/usr/bin/security find-generic-password -s "agy-github-projects-pat" -w` into a shell variable without echoing it. Even if an agent can run `board.sh`, the PAT only grants `project` scope and cannot touch any repo or code.
- **Allowlist maintenance:** New Projects must be added to `.github/epic-projects.json` (which `init-epic` prints or updates locally) so outsider-created Projects are never trusted.
