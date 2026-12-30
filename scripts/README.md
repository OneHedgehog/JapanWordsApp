# Scripts

## `pdf-to-lesson.sh`

Converts a Japanese vocabulary flashcard PDF into a `Lesson` JSON file matching `lesson.schema.json` using the signed-in `agy` CLI session (no API key required). Uses `gemini-4-neon-low` by default (override with `AGY_MODEL`).

**Prerequisites:** `agy` (authenticated via `agy login`) and `jq`.

```bash
# Print JSON to stdout
./scripts/pdf-to-lesson.sh "path/to/Слова 1 урока Карточки.pdf" lesson-01

# Or write directly to a file
./scripts/pdf-to-lesson.sh "path/to/Слова 1 урока Карточки.pdf" lesson-01 lesson-01.json
```

---

## `worktree.sh`

Manages isolated sibling git worktrees under `../JapanWordsApp-worktrees/<slug>` (branched strictly from `origin/main` as `feat/<slug>`) for parallel feature development and autonomous PR shipping. See [`../docs/README.md`](../docs/README.md) for the full lifecycle diagram.

```bash
# Sync origin/main and create ../JapanWordsApp-worktrees/<slug> on feat/<slug>
# (clones frontend/node_modules via macOS APFS Copy-on-Write)
./scripts/worktree.sh create <slug>

# Or derive <slug> from a trust-verified, unblocked epic slice issue
./scripts/worktree.sh create --issue <number>

# Run local frontend typecheck + OpenSpec validation (+ clean working tree check)
./scripts/worktree.sh verify [--change <slug>] [--e2e] [--allow-dirty]

# Rebase onto latest origin/main, verify, and push feat/<slug>
# Pass --spec-only for the post-green OpenSpec sync & archive commit
./scripts/worktree.sh sync-and-push [--spec-only]

# Roll back a post-green 'docs(openspec): sync & archive' commit if subsequent checks fail
# (safe no-op if HEAD is not an archive commit)
./scripts/worktree.sh drop-archive

# Fast-forward main workspace to origin/main and remove the merged worktree + local branch
./scripts/worktree.sh finalize [slug]

# List active worktrees or remove an unmerged worktree
./scripts/worktree.sh list
./scripts/worktree.sh remove <slug> [--force]
```

---

## `poll-pr.sh`

Webhook-free GitHub pull request status poller using the `gh` CLI. Polls `gh pr view` every 30 seconds (configurable) and exits deterministically:

- `0` — `READY_TO_MERGE` (`mergeStateStatus == "CLEAN"` with `Android Emulator E2E` and `iOS Simulator E2E` passing) or `ALREADY_MERGED`
- `10` — `CHECKS_FAILED` (fails fast as soon as any required check fails) or `RULESET_BLOCKED`
- `11` — `BEHIND_MAIN` (`strict` branch protection requires rebasing onto updated `origin/main`)
- `12` — `CONFLICTING` or `PR_CLOSED`

```bash
./scripts/poll-pr.sh <pr-number> [--repo OneHedgehog/JapanWordsApp] [--interval 30]
```

---

## `board.sh`

Epic-level GitHub Projects v2 dispatch CLI enforcing the public-repo trust boundary (`.github/epic-projects.json` allowlist, owner-applied `ready` label, empty `Open questions`, zero open `blockedBy` issues). Uses Antigravity's `gh` plugin (`repo` scope) for issues/labels/timelines and macOS Keychain PAT (`agy-github-projects-pat`, `project`-only scope) via direct GraphQL for Projects v2. See [`../docs/epic-planner/README.md`](../docs/epic-planner/README.md).

```bash
# Create an epic Project with an Order field and add it to .github/epic-projects.json
./scripts/board.sh init-epic "Kanji lessons"

# Attach a slice issue to a Project with a numeric Order
./scripts/board.sh add-issue <project-number> <issue-number> [--order <N>]

# Validate an issue against the trust boundary and blockedBy gate
./scripts/board.sh check <issue-number> [--print-slug]

# Pick the next ready, unblocked, unassigned slice ordered by Order
./scripts/board.sh next [--project <project-number>] [--json]

# Claim / release / update status on a slice issue and its Project column
./scripts/board.sh claim <issue-number>
./scripts/board.sh release <issue-number>
./scripts/board.sh status <issue-number> <ready|in-progress|in-review|done>
```
