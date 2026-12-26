# Tasks

## 1. Worktree and PR Polling Scripts

- [x] 1.1 Create executable `scripts/worktree.sh` (`create`, `verify`, `sync-and-push [--spec-only]`, `drop-archive`, `finalize`, `list`, `remove`) enforcing `origin/main`-only branching and APFS Copy-on-Write dependency bootstrap, and verify `bash -n scripts/worktree.sh` and `./scripts/worktree.sh list` succeed
- [x] 1.2 Create executable `scripts/poll-pr.sh` implementing webhook-free 30-second GitHub PR check polling (`0` ready/merged, `10` check failed, `11` behind `main`, `12` closed/conflicting), and verify `bash -n scripts/poll-pr.sh` succeeds
- [x] 1.3 Update `scripts/README.md` with usage documentation for `scripts/worktree.sh` and `scripts/poll-pr.sh`, and verify all documented flags match the script `--help`/usage output

## 2. Project Rules, OpenSpec Guidance, and Workspace Skill

- [x] 2.1 Update `openspec/config.yaml` with upfront batched unknowns alignment, dependency wave guidance, `origin/main`-only worktree `apply` rules, and post-green spec-only `archive` guidance, and verify `openspec instructions apply --change 08-parallel-worktree-workflow --json` parses `config.yaml` without `lifecycleError`
- [x] 2.2 Update `AGENTS.md` (preserving existing OpenSpec sync and `frontend/e2e/` boundary rules) with the `Parallel Worktrees & Autonomous Feature PR Lifecycle` section covering Step 0 upfront single-batch unknowns confirmation, wave dependencies, and Steps 1–10 execution rules, verifying markdown structure is intact
- [x] 2.3 Create `.agents/skills/parallel-worktree/SKILL.md` with the complete Step 0–10 autonomous runbook, Code-Miss vs. Spec-Miss litmus test, 3-tier rebase conflict resolution, 500-character PR description check, and 3-attempt Telegram `Stop`-hook escalation protocol, verifying YAML frontmatter and paths are valid

## 3. Diagram Assets and Workflow Documentation

- [x] 3.1 Export and commit `docs/openspec-worktrees.drawio` (full `<mxfile>` XML source), `docs/openspec-worktrees.png` (clean dark-mode 2x PNG without editor chrome or cursor overlays), and `docs/README.md` linking the image, XML source, and live `app.diagrams.net` URL, verifying XML has zero dangling edges and PNG renders cleanly

## 4. Guard and Integration Verification

- [x] 4.1 Test local safety guards (`sync-and-push --spec-only` rejecting non-`openspec/` changes and unarchived changes, `drop-archive` no-op on non-archive `HEAD`, and `scripts/worktree.sh verify --change 08-parallel-worktree-workflow --allow-dirty`), verifying all checks pass

## Workflow follow-up

- Push the implementation + active `openspec/changes/08-parallel-worktree-workflow/` folder, open the PR (`<= 500` chars), and poll required checks (`Android Emulator E2E`, `iOS Simulator E2E`, `CodeQL`) via `./scripts/poll-pr.sh`.
- Once checks are green, sync delta specs into `openspec/specs/parallel-worktree-workflow/spec.md`, archive `08-parallel-worktree-workflow` into `openspec/changes/archive/`, push via `./scripts/worktree.sh sync-and-push --spec-only`, re-poll checks until green, squash-merge, and run `./scripts/worktree.sh finalize 08-parallel-worktree-workflow`.
