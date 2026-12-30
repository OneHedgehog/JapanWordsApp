# agent-evals Specification

## Purpose

Defines minimalistic repository-level agent evaluation rubrics and programmatic verification scripts under `evals/`, starting with GitHub Project v2 and issue creation verification.

## Requirements

### Requirement: Minimalistic GitHub Project and issues eval rubric
The repository SHALL provide `evals/github-project-and-issues.md` defining a reproducible evaluation prompt, preconditions, and binary pass/fail assertions verifying that an agent uses `agy-github-projects-pat` (or `scripts/board.sh`), creates a GitHub Project v2 linked to the repository, attaches all created issues to that project, and never silently falls back to issues-only on project errors.

#### Scenario: Review eval rubric for project and issue creation
- **WHEN** a maintainer or evaluator opens `evals/github-project-and-issues.md`
- **THEN** the file specifies the exact prompt, required preconditions, binary pass/fail criteria covering credential usage, project creation, repository linking, issue attachment, and non-fallback behavior, plus verification commands

### Requirement: Programmatic GitHub Project and issues verifier
The repository SHALL provide an executable script `evals/verify-github-project.sh` that reads the `agy-github-projects-pat` token from macOS Keychain without printing it, queries GitHub GraphQL for `<project-number>` and one or more `<issue-number>` arguments, exits `0` only when the project exists, is linked to the target repository, and contains every specified issue, and exits non-zero with clear per-check diagnostics otherwise.

#### Scenario: Pass when project is linked to repo and contains all issues
- **WHEN** `evals/verify-github-project.sh <project-number> <issue-1> <issue-2>` is run for a Project v2 linked to the repository containing both issues
- **THEN** the script prints PASS for project existence, repository link, and issue membership and exits with code `0`

#### Scenario: Fail when an issue is missing or project is unlinked
- **WHEN** `evals/verify-github-project.sh` is run for a project that is not linked to the repository or omits any specified issue number
- **THEN** the script reports each failed check clearly on stdout/stderr and exits with a non-zero exit code

#### Scenario: Fail cleanly when Keychain PAT is missing
- **WHEN** `evals/verify-github-project.sh` cannot find the configured Keychain service token
- **THEN** the script prints setup guidance without leaking any secret and exits with a non-zero exit code
