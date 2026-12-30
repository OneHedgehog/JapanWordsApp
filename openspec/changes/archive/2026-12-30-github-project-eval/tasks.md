## 1. Documentation & Agent Rules

- [x] 1.1 Update `AGENTS.md` to explicitly require using `scripts/board.sh` / macOS Keychain PAT (`agy-github-projects-pat`) for GitHub Projects v2, linking new projects to the repository, and never silently falling back to issues-only when project creation or linking fails.

## 2. Minimalistic Eval Spec & Verifier

- [x] 2.1 Create `evals/README.md` describing the minimalistic eval layout and how to run verification scripts.
- [x] 2.2 Create `evals/github-project-and-issues.md` with the prompt, preconditions, and binary pass/fail assertions for creating a repo-linked GitHub Project v2 with issues.
- [x] 2.3 Create executable `evals/verify-github-project.sh` to verify via GitHub GraphQL that a Project v2 exists, is linked to the target repository, and contains all specified issue numbers without printing the PAT.

## 3. Validation

- [x] 3.1 Verify `evals/verify-github-project.sh` against the existing `Voice Chat` project (`4`) and issues (`12..19`) and verify failure behavior on missing issue numbers or missing arguments.
- [x] 3.2 Run `openspec validate github-project-eval --strict` and `./scripts/worktree.sh verify --change github-project-eval`.
