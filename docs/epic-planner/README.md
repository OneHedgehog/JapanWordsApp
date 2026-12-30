# Epic Planner & Worktree Dispatch

![Epic Planner & Worktree Dispatch](./epic-planner.png)

- **Diagram source (committed):** [`./epic-planner.drawio`](./epic-planner.drawio)
- **Live editable diagram (draw.io / Google Drive):** [Open in app.diagrams.net](https://app.diagrams.net/#G15V-fTLcwwr0gLZkn7jqGpHAXH2u62Yx8#%7B%22pageId%22%3A%22yMQCzGVj1TpzVm4ZZOES%22%7D)
- **Worktree pipeline (page 2):** [`../worktree-pipeline/README.md`](../worktree-pipeline/README.md)

## Overview

- **1 epic = 1 GitHub Project** containing ordered slice issues with `blocked by` dependencies (including cross-epic links).
- **1 issue = 1 worktree = 1 branch = 1 OpenSpec change = 1 PR**; each issue holds the full kickoff contract (slug, goal, scope, affected specs, decisions, acceptance criteria, E2E permission, feature flag, empty open questions).
- **Ready gate & trust boundary:** only owner-approved `ready` issues in owner Projects with zero open blockers are claimed (lowest `Order` first); no GitHub Action triggers agents.
- **Credentials split:** AGY `gh` extension (`repo` scope) handles issues, `blocked by`, PRs, and CI polling; a `project`-only Classic PAT (`BOARD_GH_TOKEN`, no `repo` scope) handles Projects v2 (`Order`, `Status`).
- **Loop:** manual PR merge (`Closes #N`) auto-closes the issue, `worktree.sh finalize` cleans up, and blocked dependents become ready.
