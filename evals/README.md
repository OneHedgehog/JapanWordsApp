# Agent Evals

Minimalistic, repo-level evaluation rubrics and verification scripts for validating agent workflows in `JapanWordsApp`.

## Layout

- `evals/<name>.md` — Prompt, preconditions, binary pass/fail assertions, and cleanup notes for a single workflow scenario.
- `evals/verify-*.sh` — Zero-dependency verification scripts that check real repository or GitHub state programmatically.

## Available Evals

| Eval | Verifier | What it checks |
| :--- | :--- | :--- |
| [github-project-and-issues.md](./github-project-and-issues.md) | `evals/verify-github-project.sh` | Agent uses `agy-github-projects-pat` / `scripts/board.sh`, creates a repo-linked GitHub Project v2, attaches all created issues, and never silently falls back to issues-only. |
