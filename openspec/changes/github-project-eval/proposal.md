# Change: Add minimalistic agent eval for GitHub Project and issue creation

## Why

When asked to create a GitHub Project together with issues, an agent can mistakenly fall back to creating issues only (or a milestone) when the default `gh` plugin lacks `project` scope, or leave a newly created Project v2 unlinked from the repository. A minimalistic eval case, verification script, and explicit rule in `AGENTS.md` codify the expected behavior and let us verify it programmatically.

## What Changes

- Add `evals/README.md` documenting the minimalistic repository eval layout.
- Add `evals/github-project-and-issues.md` defining the prompt, preconditions, and binary pass/fail rubric for creating a repo-linked GitHub Project v2 with issues.
- Add `evals/verify-github-project.sh` to verify via GitHub GraphQL (using `agy-github-projects-pat` from macOS Keychain) that a Project v2 exists, is linked to the repository, and contains every specified issue.
- Clarify `AGENTS.md` so agents explicitly use `scripts/board.sh` / `agy-github-projects-pat` for GitHub Projects v2, link created projects to the repository, and never silently fall back to issues-only when project creation or linking fails.

## Capabilities

### New Capabilities

- `agent-evals`: Minimalistic repository-level agent evaluation specs and verification scripts, starting with GitHub Project v2 and issue creation verification.

## Impact

- New files: `evals/README.md`, `evals/github-project-and-issues.md`, `evals/verify-github-project.sh`.
- Updated file: `AGENTS.md`.
- No application (`frontend/`) or E2E (`frontend/e2e/`) files modified.
