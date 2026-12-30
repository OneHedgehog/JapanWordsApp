## 1. GitHub Issue Template & Allowlist Config

- [x] 1.1 Create `.github/ISSUE_TEMPLATE/slice.yml` with the required kickoff contract fields (`Change slug`, `Goal`, `In scope`, `Out of scope`, `Affected specs`, `Decisions already made`, `Acceptance criteria`, `E2E edits allowed`, `Feature flag`, `Open questions`).
- [x] 1.2 Create `.github/epic-projects.json` configuring the repository owner (`OneHedgehog`), repo (`JapanWordsApp`), Keychain service (`agy-github-projects-pat`), and allowlisted Project numbers array.

## 2. Epic Board Dispatch CLI (`scripts/board.sh`)

- [x] 2.1 Implement `scripts/board.sh` with macOS Keychain PAT lookup (`agy-github-projects-pat`, never printed) + GraphQL `curl` helper for Projects v2 and `gh` CLI calls for repository issues, labels, timelines, and `blockedBy`.
- [x] 2.2 Implement `init-epic`, `add-issue`, `check`, `next`, `claim`, `release`, and `status` subcommands with full public-repo trust boundary verification and `Order`-sorted unblocked selection.
- [x] 2.3 Verify `scripts/board.sh` syntax (`bash -n`), `--help`, and live read-only checks against GitHub.

## 3. Worktree & CI Order Enforcement

- [x] 3.1 Extend `scripts/worktree.sh create` to accept `--issue <N>`, invoking `scripts/board.sh check <N>` and parsing the slug before creating the worktree from `origin/main`.
- [x] 3.2 Add `.github/workflows/issue-order-check.yml` using read-only `GITHUB_TOKEN` to fail PRs whose `Closes/Fixes/Resolves #N` issue still has open `blockedBy` issues.

## 4. Agent Runbook & Documentation

- [x] 4.1 Update `scripts/README.md` with `board.sh` usage and `worktree.sh create --issue <N>`.
- [x] 4.2 Update `.agents/skills/parallel-worktree/SKILL.md` and `AGENTS.md` to document epic planning and issue-driven worktree dispatch.
