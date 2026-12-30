# epic-planner-workflow Specification

## Purpose

Defines the GitHub Projects v2 epic planning layer, structured slice kickoff contract, public-repo trust boundary, split credential model, board dispatch CLI (`scripts/board.sh`), and CI PR issue-order guard above the parallel worktree pipeline.

## Requirements

### Requirement: Structured slice issue kickoff contract
The repository SHALL provide `.github/ISSUE_TEMPLATE/slice.yml` requiring each slice issue to specify a change slug, goal, in/out scope, affected specs, decisions, acceptance criteria, E2E edit permission, feature flag, and open questions so an agent can execute the slice autonomously without mid-run clarification.

#### Scenario: Author a ready slice issue from the template
- **WHEN** the owner or an agent drafts a new slice issue for an epic
- **THEN** the issue body includes structured sections for `Change slug`, `Goal`, `Scope`, `Affected specs`, `Decisions`, `Acceptance criteria`, `E2E edits allowed`, `Feature flag`, and `Open questions`

### Requirement: Split credential model for Projects v2 and repository operations
The board CLI (`scripts/board.sh`) SHALL use the signed-in `gh` CLI (`repo` scope) for repository issues, labels, timelines, and `blockedBy` queries, and SHALL read the `project`-only Classic PAT from macOS Keychain (`agy-github-projects-pat`) to call the GitHub GraphQL API directly for Projects v2 operations without ever printing the token.

#### Scenario: Query Projects v2 without overriding gh plugin auth
- **WHEN** `scripts/board.sh` creates or queries a GitHub Project v2
- **THEN** it reads `agy-github-projects-pat` from macOS Keychain, sends GraphQL requests directly to `https://api.github.com/graphql`, and never logs or prints the token value

#### Scenario: Fail cleanly when Keychain PAT is missing
- **WHEN** `scripts/board.sh` requires Projects v2 access and `agy-github-projects-pat` is absent from Keychain
- **THEN** it exits non-zero with setup instructions referencing `docs/epic-planner/README.md`

### Requirement: Public-repository trust boundary and ready gate
Before selecting or validating an issue for dispatch, `scripts/board.sh` SHALL verify that the issue belongs to a Project listed in `.github/epic-projects.json`, was authored by the repository owner or a collaborator, carries the `ready` label applied by the repository owner in its timeline, has no open questions, and has zero open `blockedBy` dependencies, ignoring issue comments.

#### Scenario: Reject untrusted outsider issue
- **WHEN** an external user opens an issue in the public repository or adds comments attempting to trigger work
- **THEN** `scripts/board.sh next` and `scripts/board.sh check` exclude or reject the issue because it is outside allowlisted Projects or lacks an owner-applied `ready` label

#### Scenario: Enforce native blockedBy dependencies across or within epics
- **WHEN** a `ready` slice issue has one or more open `blockedBy` issues (in the same Project or another epic Project)
- **THEN** `scripts/board.sh next` skips it and `scripts/board.sh check <N>` exits non-zero listing the open blocker issue numbers

#### Scenario: Select next eligible slice ordered by Project Order
- **WHEN** multiple `ready`, unassigned, trust-verified issues have zero open blockers
- **THEN** `scripts/board.sh next` returns the issue with the lowest numeric `Order` field (breaking ties by lowest issue number)

### Requirement: Issue claim, release, and status lifecycle
The board CLI (`scripts/board.sh`) SHALL provide `claim <N>`, `release <N>`, and `status <N> <state>` subcommands that update repository labels (`in-progress`, `in-review`), issue assignment, and the corresponding GitHub Project v2 `Status` column so parallel agents cannot claim the same slice simultaneously.

#### Scenario: Claim an eligible slice issue
- **WHEN** an agent runs `scripts/board.sh claim <N>` on a verified, unassigned, unblocked slice
- **THEN** the script adds the `in-progress` label, assigns the owner, updates Project `Status` to `In progress`, and prints the parsed change slug

#### Scenario: Release a claimed slice issue on abort
- **WHEN** an agent runs `scripts/board.sh release <N>`
- **THEN** the script removes `in-progress`, unassigns the issue, and resets Project `Status` back to `Ready`

### Requirement: CI pull request blocker order guard
The workflow `.github/workflows/issue-order-check.yml` SHALL run with read-only `GITHUB_TOKEN` on `pull_request` events, parse closing issue references (`Closes #N`, `Fixes #N`, `Resolves #N`) from the pull request body, and fail if any referenced issue has an open `blockedBy` dependency.

#### Scenario: Block pull request when linked issue has open blockers
- **WHEN** a pull request body contains `Closes #N` and issue `#N` still has an open `blockedBy` issue
- **THEN** `issue-order-check` fails and reports the open blocking issue numbers

#### Scenario: Pass when pull request has no blocked closing references
- **WHEN** a pull request references no closing issues or every referenced issue has zero open `blockedBy` issues
- **THEN** `issue-order-check` succeeds
