## ADDED Requirements

### Requirement: Issue-gated worktree creation
The worktree CLI (`scripts/worktree.sh create --issue <N>`) SHALL validate issue `#N` through `scripts/board.sh check <N>` (enforcing the public-repo trust boundary and zero open `blockedBy` dependencies), extract the `Change slug` from the issue body, and create the isolated worktree `../JapanWordsApp-worktrees/<slug>` on `feat/<slug>` strictly from `origin/main`.

#### Scenario: Refuse worktree creation for a blocked or untrusted issue
- **WHEN** `scripts/worktree.sh create --issue <N>` is invoked while issue `#N` fails trust checks or has open `blockedBy` blockers
- **THEN** the command exits non-zero without creating a worktree or branch

#### Scenario: Create worktree from a ready unblocked slice issue
- **WHEN** `scripts/worktree.sh create --issue <N>` is invoked for a trust-verified, unblocked issue whose `Change slug` is `<slug>`
- **THEN** it creates `../JapanWordsApp-worktrees/<slug>` on `feat/<slug>` from `origin/main` and prints the issue number alongside the worktree details
