# Design: Minimalistic GitHub Project & Issues Eval

## Context

The repository already uses a split credential model (`scripts/board.sh` + `.github/epic-projects.json`) where the Antigravity `gh` plugin handles repository operations (`repo` scope) and the macOS Keychain Classic PAT `agy-github-projects-pat` handles GitHub Projects v2 GraphQL calls. However, there is no `evals/` directory yet, and `AGENTS.md` did not explicitly prohibit falling back to issues-only or leaving a Project v2 unlinked from the repository.

## Decisions

- **Minimalistic layout (`evals/`)**: Keep evals lightweight—one Markdown rubric per scenario (`evals/<name>.md`) paired with a small, zero-dependency shell/Python verification script (`evals/verify-github-project.sh`). Avoid introducing a heavy eval runner framework until multiple evals exist.
- **Direct GraphQL verification with Keychain PAT**: `evals/verify-github-project.sh` reads `keychainService`, `owner`, and `repo` from `.github/epic-projects.json` (with `--repo` override), fetches the PAT from macOS Keychain without ever printing it, and queries `https://api.github.com/graphql` in a single request to check:
  1. Project v2 `#<project-number>` exists for the owner.
  2. The project is linked to `<owner>/<repo>` (appears in the repository's `projectsV2` connection).
  3. Every expected issue number is present in the project's `items` connection.
- **Explicit `AGENTS.md` guardrail**: Document the `agy-github-projects-pat` Keychain PAT, the requirement to link new Projects v2 to the repository, and the prohibition against silently substituting milestones or issues-only when project operations fail.

## Risks / Trade-offs

- **Pagination bound**: A single GraphQL query fetching the first 100 project items and first 50 linked repo projects is intentionally simple and sufficient for minimalistic epic evals; pagination can be added later if boards exceed 100 items.
- **Live GitHub state**: Running the verification script requires network access and the `agy-github-projects-pat` Keychain entry (with `project` + `repo`/`public_repo` scopes).
