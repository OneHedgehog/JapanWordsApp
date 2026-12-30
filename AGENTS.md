# Project Instructions

## Always Pull Latest `main` Before Making Any Change

- Before starting any change (code, specs, docs, scripts, workflows, or Step 0 discovery on `main`), always fetch and fast-forward local `main` to `origin/main` first (`git pull --ff-only origin main`).

## Keep OpenSpec Specs in Sync with Code Changes

Whenever code is added, modified, or removed in a way that changes behavior, data contracts, UI flows, or requirements:

1. **Find the relevant spec(s):**
   - Check `openspec/specs/` for main capability specs.
   - Check `openspec/changes/` for any active (unarchived) change whose `specs/`, `design.md`, or `tasks.md` covers the affected area.
2. **Update the spec alongside the code:**
   - Update the matching `spec.md` (and `design.md` / `tasks.md` if applicable in an active change) in the same task/commit so specs never drift from the implementation.
   - When using OpenSpec workflows, use `openspec-update-change` or `openspec-sync-specs` as appropriate.
   - If a new capability or contract has no spec yet, create or propose one (or flag it explicitly).
3. **When to skip:**
   - Pure internal refactors, formatting, comments, or test-only additions that do not alter specified behavior or contracts do not require spec edits.

## Ignore E2E Scenarios for Now

- Do not read, index, or modify files under `frontend/e2e/` (including `frontend/e2e/scenarios/*.md`) unless the user explicitly asks to work on E2E scenarios.

## Parallel Worktrees & Autonomous Feature PR Lifecycle

- **When to use a worktree:** Keep exploratory Q&A and quick questions in the main workspace (`main`). Whenever building a new feature or implementing an OpenSpec change, load and follow the `parallel-worktree` skill (`.agents/skills/parallel-worktree/SKILL.md`). See `docs/README.md` for the visual architecture diagram.
- **Multi-PR epics (GitHub Projects board):** Treat each epic as one GitHub Project listed in `.github/epic-projects.json`, where 1 slice issue (`.github/ISSUE_TEMPLATE/slice.yml`) = 1 worktree (`./scripts/worktree.sh create --issue <N>`) = 1 OpenSpec change = 1 PR (`Closes #N`). Dispatch only owner-approved `ready` issues with zero open `blockedBy` dependencies via `./scripts/board.sh` (never read non-owner issue comments). For any GitHub Projects v2 operation (creating projects, linking them to `OneHedgehog/JapanWordsApp`, or adding issues), always use `./scripts/board.sh` or the macOS Keychain PAT (`agy-github-projects-pat`, never printed) instead of failing on the default `gh` plugin scopes—and **never** silently fall back to creating issues-only or a milestone when a Project was requested or repo-linking fails; stop and diagnose the missing PAT or scope (`project` + `repo`/`public_repo`) first. See `docs/epic-planner/README.md`.
- **Upfront batched alignment (mostly-autonomous execution):** The feature pipeline is designed to run autonomously from worktree creation through post-green spec sync/archiving and final green check verification (leaving the merge to the user); escalations are a last-resort safety valve and should be avoided. Before starting the pipeline (`Step 1`), scan `openspec/specs/` and affected code to identify **all** material unknowns (ambiguous UX/edge cases, multi-feature wave ordering, or intentional changes to existing UI flows that would require permission to update `frontend/e2e/`) and confirm them with the user **together in a single batched prompt**—never ask clarifying questions one after another across turns.
- **Strictly `origin/main`-only branching:** Every feature worktree (`../JapanWordsApp-worktrees/<slug>`, branch `feat/<slug>`) MUST be created directly from the latest `origin/main` via `./scripts/worktree.sh create <slug>`. Never create layered branches from another unmerged feature branch.
- **Independent vs. dependent changes:**
  - *Independent changes* (disjoint screens/capabilities): run in parallel worktrees branched from `origin/main`.
  - *Dependent changes* (Change B requires Change A's new types, components, or storage schema): execute in **waves**; do not create Change B's worktree until Change A's PR merges into `origin/main`. If a dependency is discovered mid-flight between two open worktrees, merge the prerequisite PR first, then rebase the second worktree onto `origin/main` via `./scripts/worktree.sh sync-and-push`.
- **Specs during a feature PR:** "Keep specs in sync" means keeping the active change's delta spec (`openspec/changes/<slug>/`) in sync with the code during development and CI fixes. Main specs (`openspec/specs/`) are synced (`9a`), and the change archived (`9b`), only after the PR's checks are green, as the final spec-only commit (`9c`) of the same PR.
- **End-to-end execution rules (`Step 0` → `Step 10`):**
  0. Pull latest `origin/main` (`git pull --ff-only origin main`), confirm all unknowns upfront in **one single batch**, then execute Steps 1–9 autonomously (leaving merge to the user).
  1–2. Sync `main` & create the worktree (`./scripts/worktree.sh create <slug>`).
  3–4. Author the feature description (`proposal.md`, `design.md`, `tasks.md`) and delta `specs/` inside the worktree.
  5. Validate the change (`openspec validate <slug>`); fix any invalid spec via OpenSpec update before coding.
  6. Implement tasks, commit code together with the active change folder (no sync/archive yet) using the same plain-language summary and basic changed-file refs as the PR description, and run `./scripts/worktree.sh sync-and-push` (resolve Tier 1/2 rebase conflicts locally; abort and escalate Tier 3 spec conflicts or unapproved `frontend/e2e/` edits).
  7. Open a PR with a **plain-language human-readable summary (at most 500 characters, not copied from the spec) including basic references to key changed files**.
  8. Poll checks via `./scripts/poll-pr.sh <pr>`: on `BEHIND` rebase via `sync-and-push`; on `FAILED` run `./scripts/worktree.sh drop-archive` (no-op unless archived) and apply the Code-Miss vs. Spec-Miss litmus test (spec misses edit only `openspec/changes/<slug>/`) for up to **3 fix attempts**, escalating via `🚨 Escalation:` (`Stop` hook → Telegram) only if unfixable or >3 attempts.
  9–10. On `GREEN`: if not yet archived, run `9a` sync → `9b` archive → `9c` spec-only commit + `./scripts/worktree.sh sync-and-push --spec-only` → re-poll (`8`, where `detect-changes` skips rerunning E2E because `frontend/` is unchanged since the passing commit); once archived and `GREEN`, **do not auto-merge** (`9d` manual merge handoff)—share the ready-to-merge PR URL with the user and leave merging to them. Run `10` (`./scripts/worktree.sh finalize <slug>`) only after the user merges the PR.
