## MODIFIED Requirements

### Requirement: Concise human-readable pull request summary
When committing feature work and opening a pull request against `main`, the agent SHALL author a concise plain-language summary (at most `500` characters for the PR body, never raw specification text) with basic references to the key changed files so reviewers and git history have a clear description of the change.

#### Scenario: Open pull request within 500-character limit
- **WHEN** a feature branch passes local verification and opens a pull request against `main`
- **THEN** the pull request body is plain human-readable prose with basic references to key changed files and a character count of at most `500`

#### Scenario: Squash-merge with matching summary and file references
- **WHEN** the user merges a verified pull request (or explicitly instructs the agent to squash-merge it)
- **THEN** the PR title, plain-language summary, and basic changed-file references serve as the squash commit message on `main` rather than a raw list of intermediate commit titles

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
