## 1. Update Workflow Rules, Skill, Config, and Docs

- [x] 1.1 Update `AGENTS.md` to stop after post-green spec sync/archive verification (`9c` + green re-poll), prohibit automatic `gh pr merge`, and defer `./scripts/worktree.sh finalize <slug>` until after the user merges.
- [x] 1.2 Update `.agents/skills/parallel-worktree/SKILL.md` to replace Step `9d` auto-merge with a manual merge handoff and clarify post-merge Step `10` cleanup.
- [x] 1.3 Update `openspec/config.yaml` context and `archive` guidance to reflect manual PR merging and post-merge finalization.
- [x] 1.4 Update `docs/README.md` to document manual merge handoff in Step `9d` and post-merge `finalize` in Step `10`.
