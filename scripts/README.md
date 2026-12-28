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
