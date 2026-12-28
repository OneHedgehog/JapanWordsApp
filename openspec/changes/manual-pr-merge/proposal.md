# Change: Disable Automatic PR Merging in Parallel Worktree Lifecycle

## Why

The autonomous parallel worktree workflow currently ends by running `gh pr merge --squash --delete-branch` and `./scripts/worktree.sh finalize <slug>` automatically as soon as checks pass after spec sync and archiving. Merging directly into `main` without a human review gate removes the user's final approval step.

## What Changes

- Update the parallel worktree workflow instructions, OpenSpec configuration, documentation, and capability spec so agents execute every step autonomously up through post-green OpenSpec sync, archive, push, and final green check verification, but **never** run `gh pr merge` automatically.
- Replace Step `9d` (auto-merge) with a manual merge handoff: once the archived PR is `READY_TO_MERGE`, the agent reports the PR URL, confirms checks are green and specs are synced/archived, and leaves merging to the user.
- Defer Step `10` (`./scripts/worktree.sh finalize <slug>`) until after the user merges the PR.

## Capabilities

### Modified Capabilities
- `parallel-worktree-workflow`: Remove automatic `gh pr merge` execution after post-green spec sync and archive; require handing off the green, archived PR for manual user merge and running `finalize` only post-merge.

## Impact

- `AGENTS.md`
- `.agents/skills/parallel-worktree/SKILL.md`
- `openspec/config.yaml`
- `docs/README.md`
- `openspec/specs/parallel-worktree-workflow/spec.md` (synced post-green)
