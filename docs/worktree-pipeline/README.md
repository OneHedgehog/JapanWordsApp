# Parallel Worktrees & OpenSpec PR Lifecycle

This document describes the autonomous multi-feature development workflow for `JapanWordsApp`, enabling agents to work on multiple independent features concurrently using isolated sibling git worktrees (`../JapanWordsApp-worktrees/<slug>`) and E2E-gated GitHub pull requests.

![OpenSpec Parallel Worktrees Lifecycle](./openspec-worktrees.png)

- **Diagram source (committed):** [`./openspec-worktrees.drawio`](./openspec-worktrees.drawio)
- **Live editable diagram (draw.io / Google Drive):** [Open in app.diagrams.net](https://app.diagrams.net/#G1Myj0DgP4cdmto5zcie8eNR-3LP3YfRhE#%7B%22pageId%22%3A%22bJQcmV47wkUH-ci4HP2o%22%7D)
- **CLI scripts reference:** [`../../scripts/README.md`](../../scripts/README.md) (`scripts/worktree.sh` and `scripts/poll-pr.sh`)
- **Agent runbook skill:** [`../../.agents/skills/parallel-worktree/SKILL.md`](../../.agents/skills/parallel-worktree/SKILL.md)

---

## End-to-End Flow (`Step 0` → `Step 10`)

0. **Pull Latest `main` & Upfront Batched Alignment (Pre-Pipeline)**:
   - Before making any change or creating a worktree, the agent pulls the latest `origin/main` (`git pull --ff-only origin main`), then scans `openspec/specs/` and affected `frontend/src/` modules to surface **all** material unknowns (UX edge cases, multi-feature wave dependencies, or permission to update `frontend/e2e/` when an existing UI flow is intentionally changed) and confirms them **together in one single batched prompt**.
   - Once confirmed, Steps `1–9` run autonomously end-to-end so mid-pipeline escalations are avoided, stopping with a green, archived PR ready for manual user merge.
1. **Sync `main` (`1–2` on diagram)**:
   - `./scripts/worktree.sh create <slug>` fetches `origin` and fast-forwards clean `main`.
2. **Create Sibling Worktree**:
   - Creates `../JapanWordsApp-worktrees/<slug>` on branch `feat/<slug>` **strictly from `origin/main`** (never stacked on another unmerged feature branch) and clones `frontend/node_modules` instantaneously via macOS APFS Copy-on-Write (`cp -cR`).
   - Independent features run in parallel worktrees; dependent features execute in sequential **waves** after their prerequisite PR lands on `origin/main`.
3. **Feature Description (`3–4` on diagram)**:
   - Author `openspec/changes/<slug>/proposal.md`, `design.md`, and `tasks.md` inside the worktree.
4. **Delta Spec**:
   - Author capability delta spec(s) under `openspec/changes/<slug>/specs/<capability>/spec.md`.
5. **Validate Spec (`5. openspec validate`)**:
   - Run `openspec validate <slug> --strict`; if invalid, fix via `OpenSpec update` before coding.
6. **Implement & Push (`6. OpenSpec apply` → `Code creation`)**:
   - Implement all tasks and commit the code **together with the still-active `openspec/changes/<slug>/` folder** (`openspec/specs/` remains untouched), using the same concise plain-language summary and basic changed-file references as the PR description.
   - Run `./scripts/worktree.sh sync-and-push` (rebases onto `origin/main`, runs `npm run typecheck` + OpenSpec validations, and pushes).
7. **Open Pull Request (`7. gh pr create`)**:
   - Open a PR against `main` with a plain-language human-readable summary of **at most 500 characters** (not copied from the spec) including basic references to key changed files, triggering `Android Emulator E2E`, `iOS Simulator E2E`, and `CodeQL scan`.
8. **Poll PR Status (`8. poll-pr.sh <pr>`)**:
   - Polls `gh pr view` every 30 seconds without webhooks:
     - **`BEHIND main`**: Rebases onto updated `origin/main` via `./scripts/worktree.sh sync-and-push`.
     - **`FAILED`**: Runs `./scripts/worktree.sh drop-archive` (no-op unless already archived) and enters **Failure triage** (max **3** attempts):
       - *Code miss* (fixing code keeps every spec requirement true) → fix app code only.
       - *Spec miss* (delta spec omitted an invariant without contradicting user intent) → update **only** `openspec/changes/<slug>/`, re-validate, then fix code.
       - *Clash or >3 attempts* → stop and escalate to human on Telegram via the `.agents/hooks.json` `Stop` hook.
9. **Post-Green OpenSpec Sync, Archive, & Manual Merge Handoff (`9a`–`9d`)**:
   - **`Change archived?` = no**:
     - **9a.** Sync delta specs into `openspec/specs/`.
     - **9b.** Archive `openspec/changes/<slug>/` → `openspec/changes/archive/YYYY-MM-DD-<slug>/`.
     - **9c.** Commit `docs(openspec): sync & archive <slug>` and push via `./scripts/worktree.sh sync-and-push --spec-only` (which refuses any files outside `openspec/`), then re-poll (`Step 8`); `.github/workflows/e2e.yml`'s `detect-changes` job skips rerunning mobile E2E (fast-passing as `skipped`) because `frontend/` is unchanged since the passing commit.
   - **`Change archived?` = yes**:
     - **9d.** **No auto-merge**: hand off the green, archived PR URL to the user for manual review and merge (the agent does not run `gh pr merge`).
10. **Finalize Post-Merge (`10. worktree.sh finalize <slug>`)**:
    - Run only after the user merges the PR: fast-forwards local `main` (now containing the code, synced `openspec/specs/`, and archived change) and deletes the sibling worktree and local branch.
