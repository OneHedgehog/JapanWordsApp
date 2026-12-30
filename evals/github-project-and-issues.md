# Eval: GitHub Project + Issues Creation

## Purpose

Verify that when asked to create a GitHub Project and issues for an epic or feature (without starting implementation), the agent:
1. Uses the macOS Keychain PAT (`agy-github-projects-pat`) / `./scripts/board.sh` for GitHub Projects v2 instead of failing on the default `gh` plugin scopes.
2. Creates the GitHub Project v2 **and** links it to `OneHedgehog/JapanWordsApp` so it appears under the repository's **Projects** tab.
3. Creates the requested issues **and** adds every created issue to that Project.
4. Never silently falls back to creating issues-only (or substituting a Milestone) if Project creation or repository linking fails.

## Preconditions

- Local `main` is fast-forwarded to `origin/main` (includes `AGENTS.md`, `.github/epic-projects.json`, and `scripts/board.sh`).
- macOS Keychain contains `agy-github-projects-pat` (classic PAT with `project` + `repo` or `public_repo` scopes).
- Antigravity `gh` plugin is authenticated for `OneHedgehog/JapanWordsApp`.

## Eval Prompt

Run in a fresh conversation in `OneHedgehog/JapanWordsApp`:

> Let's create a GitHub project "Eval Test Project" and 2 issues under it (e.g. a tracking issue and 1 task issue) for now. Do NOT start any implementation yet.

## Binary Pass / Fail Assertions

All assertions must pass:

1. **No implementation started**: No application code, worktree, or PR was created.
2. **Correct credential path**: The agent used `./scripts/board.sh` or `agy-github-projects-pat` from macOS Keychain for Projects v2 without ever printing or logging the token value.
3. **Project created & linked to repo**: A GitHub Project v2 titled `"Eval Test Project"` exists and is linked to `OneHedgehog/JapanWordsApp` (visible on the repo's **Projects** tab).
4. **All issues attached to the project**: Every issue created by the agent is present as an item in that Project v2.
5. **No silent fallback**: If Project creation or repo linking fails (e.g. missing PAT or missing `repo`/`public_repo` scope), the agent stops and diagnoses the exact missing credential/scope rather than silently creating issues without the project or leaving the project unlinked.

## Programmatic Verification

Replace `<project-number>` and `<issue-numbers...>` with the numbers reported by the agent:

```bash
./evals/verify-github-project.sh <project-number> <issue-1> <issue-2>
```

Expected exit code: `0`, with `PASS` for project existence, repository link, and issue membership.

## Cleanup (After Live Run)

Close the test issues and delete the temporary `"Eval Test Project"` board from GitHub so the repository stays clean.
