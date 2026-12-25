# Design

## Context

Builds on `frontend/src/types.ts` from `01-scaffold-data-contract`. See `proposal.md` for motivation and `specs/learning-engine/spec.md` for behavioral requirements.

Constraints: minimal code, pure TypeScript engine, happy-path only (no `try`/`catch`), no unit tests.

## Goals / Non-Goals

**Goals:**
- Single pure module `frontend/src/engine/learning.ts` exporting `defaultProgress`, `recordAnswer`, `buildChoices`, `checkRomajiAnswer`, `checkSpeechAnswer`, and `pickNextWord`.
- Single thin persistence module `frontend/src/storage/progress.ts` using `@react-native-async-storage/async-storage`.

**Non-Goals:**
- Cloud sync, user accounts, or spaced-repetition (SM-2) timestamps.
- UI components or screen state.

## Decisions

- **`wanakana.toHiragana()` for romaji and speech normalization**: Converts both user input (`shi`/`si`, `tsu`/`tu`, `amerika`) and target `word.readings` (hiragana or katakana) into canonical hiragana in ~5 lines of code, eliminating hand-rolled romaji lookup tables.
- **Simple JSON blob in `AsyncStorage`**: Storing all word progress under one key (`progress`) and settings under one key (`settings`) keeps persistence to ~20 lines of code with instant reads/writes for hundreds of words.
- **In-memory re-queue array**: Missed word IDs are pushed into a short session queue so they reappear 2–3 cards later without adding timestamp scheduling complexity.

## Risks / Trade-offs

- **Exact normalized transcript match for speech** → Speech recognizers occasionally emit punctuation (`。`, `？`) or spaces; stripping punctuation and whitespace before comparing against `word.kanji` and `word.readings` handles common STT formatting cleanly without fuzzy-match false positives.
