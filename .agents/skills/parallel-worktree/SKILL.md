---
name: parallel-worktree
description: Autonomous parallel feature development lifecycle using isolated sibling git worktrees, OpenSpec validation, webhook-free GitHub PR polling, bounded 3-attempt Code-Miss vs. Spec-Miss failure triage, and post-green spec sync & archiving. Use whenever building a feature, running an OpenSpec change end-to-end, or running multiple feature agents concurrently.
---

# Parallel Worktrees & Autonomous Feature PR Runbook

Follow this runbook to ship one or more features autonomously through isolated sibling git worktrees (`../JapanWordsApp-worktrees/<slug>`) and E2E-gated GitHub pull requests (`OneHedgehog/JapanWordsApp`). See [`docs/README.md`](../../../docs/README.md) for the visual lifecycle diagram.

---

## Core Invariants

1. **Pull Latest `main` First**: Before making any change or scanning `openspec/specs/` / `frontend/src/` in `Step 0`, always sync local `main` via `git pull --ff-only origin main`.
2. **Mostly-Autonomous Execution (Avoid Mid-Run Escalations)**: Confirm **all** unknowns upfront in **one single batched prompt** (`Step 0`), then execute `Steps 1–9` hands-off until the archived PR is green and ready for manual user merge. Escalation to the human is a last-resort safety valve, not a routine step.
3. **Strictly `origin/main`-Only Branching**: Every feature branch (`feat/<slug>`) is created exclusively from `origin/main` (`./scripts/worktree.sh create <slug>`). **Never** branch one feature from another unmerged feature branch.
4. **Separate `git` and `gh` Commands**: Run `./scripts/worktree.sh` (`git` operations) and `gh` / `./scripts/poll-pr.sh` (`~/.gemini/config/plugins/github/skills/github/scripts/gh`) as separate commands, never chained with `&&` on the same command line.
5. **Post-Green Spec Sync & Archive**: Keep `openspec/specs/` untouched during initial implementation and CI fixes (editing only `openspec/changes/<slug>/`). Sync into `openspec/specs/` and archive under `openspec/changes/archive/` **only after** all required PR checks pass, as the final `--spec-only` commit of the same PR (which fast-passes E2E via `.github/workflows/e2e.yml`'s `detect-changes` gate).

---

## Step 0: Pull Latest `main`, Upfront Batched Discovery & Dependency Waves

Before creating any worktree:

1. **Pull latest `main`**: Run `git pull --ff-only origin main` in the main workspace so spec and code discovery uses the latest upstream state.
2. **Epic-board dispatch (optional, for multi-PR epics)**:
   - See [`docs/epic-planner/README.md`](../../../docs/epic-planner/README.md).
   - To plan a new epic: create a Project with `./scripts/board.sh init-epic "<title>"`, draft slice issues using `.github/ISSUE_TEMPLATE/slice.yml` with `blocked by` links, add them via `./scripts/board.sh add-issue <proj> <issue> --order <N>`, and stop so the owner can review and apply `ready`.
   - To pick an existing slice: run `./scripts/board.sh next` and `./scripts/board.sh claim <N>`, then read the issue body as the pre-confirmed kickoff contract (ignoring non-owner comments) and create the worktree with `./scripts/worktree.sh create --issue <N>`. Include `Closes #<N>` in the PR body and run `./scripts/board.sh status <N> in-review` once the PR is open.
3. **Scan specs & affected code in `main`**:
   - Read relevant `openspec/specs/*/spec.md` and `frontend/src/` files to identify every material ambiguity at once:
     - Underspecified UX states, persistence rules, or validation edge cases.
     - Whether an intentional change to an existing screen/flow replaces UI asserted by E2E tests (since `AGENTS.md` forbids reading/modifying `frontend/e2e/` unless the user explicitly authorizes it—ask for that authorization here if an existing flow is intentionally being replaced!).
     - Multi-feature dependency ordering (**Wave 1**: independent features run in parallel from `origin/main`; **Wave 2+**: dependent features wait until their prerequisite PR finishes `Step 10` and lands on `origin/main`).
3. **Ask ALL questions together in ONE batch**:
   - If any material unknowns exist, ask them **all at once** using `ask_question` (with `(Recommended)` defaults first) or a single numbered batch. **Never** ask one question per turn.
   - If requirements are already clear against existing specs, state brief assumptions and start `Step 1` immediately.

---

## Steps 1–2: Sync `main` & Create Sibling Worktree

From `/Users/andriil.lobanov/IdeaProjects/JapanWordsApp` (or any worktree):

```bash
./scripts/worktree.sh create <slug>
```

- Fetches `origin`, fast-forwards clean `main`, creates `../JapanWordsApp-worktrees/<slug>` on `feat/<slug>` from `origin/main`, and clones `frontend/node_modules` via APFS Copy-on-Write.
- For coordinator + subagent parallel runs: run `./scripts/worktree.sh create <slug>` for each Wave 1 feature and invoke `self` subagents (`invoke_subagent`) scoped strictly to their assigned `../JapanWordsApp-worktrees/<slug>` directory.

---

## Steps 3–5: Propose & Validate OpenSpec Change Inside the Worktree

All subsequent work happens inside `../JapanWordsApp-worktrees/<slug>`:

1. Initialize and author the change under `openspec/changes/<slug>/`:
   - `openspec new change <slug>`
   - `proposal.md` (why, what changes, capabilities, impact)
   - `specs/<capability>/spec.md` (delta `ADDED` / `MODIFIED` / `REMOVED` requirements, keeping each requirement text `<= 500` chars with `#### Scenario:` `WHEN`/`THEN` steps)
   - `design.md` (technical decisions & trade-offs)
   - `tasks.md` (checkbox implementation tasks `- [ ] X.Y ...`)
2. **Validate (`Step 5`)**:
   ```bash
   openspec validate <slug> --strict
   ```
   If invalid, fix `openspec/changes/<slug>/` (`OpenSpec update`) and re-validate before writing application code.

---

## Step 6: Implement Tasks & Push Code + Active Change Folder

1. Implement every task in `openspec/changes/<slug>/tasks.md`, checking off `- [x]` as each completes.
2. **Do NOT sync `openspec/specs/` or archive the change yet.**
3. Stage and commit all code changes together with `openspec/changes/<slug>/` on `feat/<slug>` using a conventional subject (`<type>(<scope>): <concise title>`) and a commit body matching the plain-language PR summary with basic references to the key changed files (e.g., `Files: frontend/src/..., openspec/changes/<slug>/`), then run:
   ```bash
   ./scripts/worktree.sh sync-and-push
   ```
   *(Rebases onto `origin/main`, runs `npm run typecheck` + `openspec validate --specs` + `openspec validate <slug>`, and pushes `feat/<slug>`.)*

### 3-Tier Rebase Conflict Resolution (if `sync-and-push` exits `2`)
- **Tier 1 (Mechanical / Additive)**: Non-overlapping imports, routes, separate `### Requirement:` blocks, or `frontend/package-lock.json` (accept `origin/main`'s lockfile and re-run `npm install`) → resolve, `git rebase --continue`, and re-run `./scripts/worktree.sh sync-and-push`.
- **Tier 2 (Landed Signature / Contract Update)**: Inspect the newly landed commit and `openspec/specs/` on `origin/main`, adapt `feat/<slug>`'s call sites without reverting `origin/main`, continue rebase, and re-run `sync-and-push`.
- **Tier 3 (Contradictory Spec Rules or Unapproved `frontend/e2e/` Edits)**: Run `git rebase --abort` and escalate via the `Stop` hook.

---

## Step 7: Open Pull Request (`<= 500` Characters)

Draft a concise, **plain-language human-readable PR summary** describing what changed and why—including basic references to the key changed files and **never** copying raw OpenSpec markdown—and verify its length is at most `500` characters before creating the PR:

```bash
BODY="<plain-language summary + basic key file refs, <= 500 chars>"
test "$(printf '%s' "${BODY}" | wc -m | tr -d ' ')" -le 500
~/.gemini/config/plugins/github/skills/github/scripts/gh pr create \
  -R OneHedgehog/JapanWordsApp \
  --base main \
  --head "feat/<slug>" \
  --title "<type>(<scope>): <concise title>" \
  --body "${BODY}"
```

---

## Step 8: Poll Checks & Bounded 3-Attempt Failure Triage

Launch `./scripts/poll-pr.sh <pr-number>` as a background task (`WaitMsBeforeAsync: 500`, `NotificationTimeoutSeconds: 2700`) and yield the turn until it completes:

- **Exit `11` (`BEHIND_MAIN`)**: Another PR landed on `main` (under `strict` branch protection). Run `./scripts/worktree.sh sync-and-push` to rebase onto the new `origin/main` and restart `./scripts/poll-pr.sh <pr-number>` *(does not consume a failure attempt)*.
- **Exit `10` (`CHECKS_FAILED` or `RULESET_BLOCKED`)**:
  1. First run `./scripts/worktree.sh drop-archive` *(no-op if not archived yet; if failure happened after Step 9c, drops the archive commit so `openspec/changes/<slug>/` is active again)*.
  2. Increment failure counter (`attempt = 1..3`). If `attempt > 3`, **stop and escalate**.
  3. Inspect logs via `gh run list -R OneHedgehog/JapanWordsApp --branch "feat/<slug>" --limit 3` and `gh run view <run-id> -R OneHedgehog/JapanWordsApp --log-failed | tail -200`, then apply the **Litmus Test**:

  > *"If I change the code so the failing check passes, does every `### Requirement:` and `#### Scenario:` in `openspec/changes/<slug>/specs/` and `openspec/specs/` remain 100% accurate without changing a word?"*

  | Litmus Result | Classification | Action |
  | :--- | :--- | :--- |
  | **YES** | **Code Miss** | Fix app code only (leave specs & PR body untouched), commit, `./scripts/worktree.sh sync-and-push`, re-poll. |
  | **NO** *(delta spec omitted an edge case / invariant without contradicting user intent)* | **Spec Miss** | Update **only `openspec/changes/<slug>/`** (`OpenSpec update`), run `openspec validate <slug> --strict`, update code to match, commit, `./scripts/worktree.sh sync-and-push`, re-poll. Update PR body (`<= 500` chars) only if user-visible summary changed. |
  | **NO** *(requires unapproved `frontend/e2e/` edits or contradicts user request)* | **Clash → Escalate** | Stop immediately (do not burn remaining retries) and escalate. |

### Escalation Format (Triggers `.agents/hooks.json` Telegram `Stop` Hook)
When escalating (Tier 3 conflict, E2E boundary clash, or >3 failed CI attempts), stop calling tools and start your final message with:
> `🚨 Escalation needed on PR #<num> (feat/<slug>): <1-sentence root cause & PR URL>`

---

## Steps 9–10: Post-Green Spec Sync, Archive, Manual Merge Handoff, & Post-Merge Finalize

When `./scripts/poll-pr.sh <pr-number>` exits `0` (`READY_TO_MERGE`):

1. **Check `Change archived?` (`test -d openspec/changes/<slug>`)**:
   - **If `openspec/changes/<slug>` STILL EXISTS (`no` branch on diagram)**:
     - **9a. OpenSpec sync**: Run the `openspec-sync-specs` workflow to merge `openspec/changes/<slug>/specs/` into `openspec/specs/` and verify `openspec validate --specs`.
     - **9b. OpenSpec archive**: Move `openspec/changes/<slug>` to `openspec/changes/archive/YYYY-MM-DD-<slug>`.
     - **9c. Spec-only commit & push**:
       ```bash
       git add openspec/
       git commit -m "docs(openspec): sync & archive <slug>"
       ./scripts/worktree.sh sync-and-push --spec-only
       ```
     - Loop back to **Step 8** (`./scripts/poll-pr.sh <pr-number>`) so `detect-changes` fast-passes E2E (marking `Android Emulator E2E` and `iOS Simulator E2E` as `skipped` because `frontend/` is unchanged since the passing commit) and CodeQL verifies the final head commit.
   - **If `openspec/changes/<slug>` is ALREADY ARCHIVED (`yes` branch on diagram)**:
     - **9d. Hand off for manual merge (NO auto-merge)**:
       Do **NOT** run `gh pr merge`. Stop and report to the user that the PR is green, specs are synced and archived, and it is ready for manual review and merge (including the PR URL and the post-merge cleanup command `./scripts/worktree.sh finalize <slug>`).
     - **10. Finalize (post-merge only)**:
       Only after the user merges the PR into `main`, run (or let the user run):
       ```bash
       ./scripts/worktree.sh finalize <slug>
       ```
       *(Fast-forwards local `main` to the merged commit and deletes `../JapanWordsApp-worktrees/<slug>` + local `feat/<slug>`.)*
