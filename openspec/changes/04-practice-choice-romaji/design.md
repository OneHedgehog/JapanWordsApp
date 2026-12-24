# Design

## Context

Builds on `02-learning-engine-storage` and `03-lessons-list-screen`. See `proposal.md` for motivation and `specs/practice-choice-romaji/spec.md` for behavioral requirements.

Constraints: minimal code, happy-path only (no `try`/`catch`), no unit tests.

## Goals / Non-Goals

**Goals:**
- Reusable `JapaneseWord.tsx` component (kanji + optional furigana + `expo-speech` TTS button).
- Clean `PracticeScreen.tsx` managing Stage 1 and Stage 2 flows, session re-queuing, and immediate persistence.

**Non-Goals:**
- Stage 3 native speech recognition (added in `05-practice-pronunciation`; until then, Stage 3/4 words can temporarily render the Stage 2 typing input so the session never dead-ends).

## Decisions

- **Immediate `AsyncStorage` write on every answer**: Persisting `progressMap` right after `recordAnswer()` ensures zero progress loss if the user closes the app mid-session.
- **Simple countdown re-queue**: When a word is missed, store `{ id, turnsLeft: 2 }` in session state, decrement on each card advance, and pass due IDs (`turnsLeft <= 0`) to `pickNextWord()`.
- **Plain Latin `TextInput` settings**: Set `autoCapitalize="none"`, `autoCorrect={false}`, and `spellCheck={false}` so iOS/Android keyboards never fight romaji input.

## Risks / Trade-offs

- **No animations library** → Instant highlight colors + a clear "Next" button on feedback keeps the UI snappy with zero extra dependencies.
