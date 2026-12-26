# Project Instructions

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
