# Design: Skip Redundant E2E on Spec-Only Updates & Align Commit Hygiene

## Decisions

### 1. Path-Pattern & Post-Green E2E Gate (`detect-changes` in `.github/workflows/e2e.yml`)

GitHub repository ruleset `main-ruleset` requires `Android Emulator E2E` and `iOS Simulator E2E` on every PR. Using top-level `on.pull_request.paths-ignore` would prevent the workflow from running at all, leaving required checks permanently pending. Instead, we add a fast `detect-changes` job (`ubuntu-latest`, `permissions: { contents: read, checks: read }`) that always runs and sets `outputs.run_e2e` (`true` | `false`):

- `workflow_dispatch` / `workflow_call`: always `run_e2e=true`.
- `pull_request`:
  - E2E-relevant paths: `frontend/` and `.github/workflows/e2e.yml`.
  - **Check 1 (PR-wide pattern):** If `git diff --name-only "${BASE_SHA}...${HEAD_SHA}" -- frontend/ .github/workflows/e2e.yml` is empty, emit `run_e2e=false` (`no-app-changes-in-pr`).
  - **Check 2 (Post-green non-app commit on code PR):** Inspect candidate commits (`github.event.before` if available + up to 5 first-parent ancestors of `HEAD_SHA`). If any candidate `C` has zero diff against `HEAD_SHA` across `frontend/` and `.github/workflows/e2e.yml` **and** GitHub's Check Runs API reports both `Android Emulator E2E` and `iOS Simulator E2E` completed with latest conclusion `success` on `C`, emit `run_e2e=false` (`app-unchanged-since-passing-e2e`).
  - Otherwise emit `run_e2e=true`.

`e2e-android` and `e2e-ios` depend on `detect-changes` with `if: needs.detect-changes.outputs.run_e2e == 'true'`. When skipped, GitHub marks both required checks `skipped` (which satisfies the ruleset and `scripts/poll-pr.sh`) without booting an Android emulator or macOS runner. `notify-telegram` also checks `needs.detect-changes.outputs.run_e2e == 'true'` so skipped runs do not send false failure alerts.

If `main` receives a `frontend/` change and the PR rebases onto it, the diff between any prior passing commit `C` and `HEAD_SHA` under `frontend/` becomes non-empty, forcing E2E to rerun.

### 2. Commit Message Alignment with PR Summary & File References

`gh pr merge --squash --delete-branch` defaults to concatenating intermediate commit subjects unless `--subject` and `--body` are explicitly supplied. Updating `AGENTS.md`, `.agents/skills/parallel-worktree/SKILL.md`, and `docs/README.md` to require the same concise plain-language summary plus basic references to key changed files in Step 6 (feature commit), Step 7 (PR body `<= 500` chars), and Step 9d (`gh pr merge --squash --delete-branch --subject ... --body ...`) keeps git history readable and consistent with GitHub PR descriptions.

### 3. Pull Latest `main` Before Any Change

Adding an explicit top-level rule in `AGENTS.md` and at the start of Step 0 in `.agents/skills/parallel-worktree/SKILL.md` ensures local `main` is fast-forwarded to `origin/main` before any direct edit, workflow change, or pre-worktree spec/code discovery.
