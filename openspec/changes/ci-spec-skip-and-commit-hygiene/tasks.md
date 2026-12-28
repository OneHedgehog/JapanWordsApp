# Tasks: ci-spec-skip-and-commit-hygiene

- [x] 1.1 Add `detect-changes` job to `.github/workflows/e2e.yml` to skip `e2e-android`, `e2e-ios`, and `notify-telegram` when no `frontend/` or `.github/workflows/e2e.yml` files changed in the PR or since a prior commit with passing Android and iOS E2E checks.
- [x] 1.2 Update `AGENTS.md` with the top-level rule to pull latest `origin/main` before any change, aligned commit/PR/squash-merge messages with basic file references, and fast-pass E2E behavior on post-green spec-only pushes.
- [x] 1.3 Update `.agents/skills/parallel-worktree/SKILL.md` and `docs/README.md` to reflect Step 0 `git pull --ff-only origin main`, aligned Step 6/7/9d commit and squash-merge messages with file references, and post-green spec-only E2E skipping.
- [x] 1.4 Verify workflow YAML syntax, run `openspec validate ci-spec-skip-and-commit-hygiene --strict`, commit, push via `./scripts/worktree.sh sync-and-push`, and confirm CI passes and skips E2E on the Step 9c spec-only commit.
