# Design: Manual PR Merge Handoff

## Context

Previously, Step 9d of the parallel worktree workflow instructed agents to squash-merge PRs automatically via `gh pr merge --squash --delete-branch` once the post-green `docs(openspec): sync & archive` commit passed checks, followed immediately by `./scripts/worktree.sh finalize <slug>` (Step 10).

## Decisions

1. **Preserve full autonomy through post-green spec sync & archive:**
   - Steps `0` through `9c` and the final green re-poll (`Step 8`) remain unchanged. The PR arrives at the user's review queue completely ready to merge: code verified by CI/E2E, delta specs synced to `openspec/specs/`, change archived under `openspec/changes/archive/`, and all required checks green.
2. **Prohibit automatic `gh pr merge`:**
   - Replace Step `9d` with a handoff step: when `poll-pr.sh` returns `READY_TO_MERGE` and `openspec/changes/<slug>` is already archived, the agent stops, reports the PR URL and green status to the user, and leaves merging to the user (unless the user explicitly asks the agent to merge later).
3. **Defer `worktree.sh finalize` until post-merge:**
   - Keep the sibling worktree intact until the user merges the PR; include `./scripts/worktree.sh finalize <slug>` in the handoff message so cleanup runs after merge (either by the user or on request).
   - No changes are needed to `scripts/worktree.sh` or `scripts/poll-pr.sh` because both scripts already separate polling (`READY_TO_MERGE`) from post-merge cleanup (`finalize`).

## Risks / Trade-offs

- **Slightly more open worktrees until merged:** Worktrees remain on disk until the user merges and runs `finalize`, which is minimal overhead and avoids deleting branches before review.
