# Change: Reveal Answer on Typing & Speaking Practice Cards

## Why

When a learner completely forgets a Japanese word during Stage 2 (Romaji typing), Stage 3 (Japanese pronunciation), or Mastered review cards, the app currently requires typing or speaking an incorrect guess just to see the correct answer. Providing a direct "Show answer" action removes that friction while still counting the reveal as a mistake.

## What Changes

- Add a `Show answer` secondary button to unanswered Stage 2 (Romaji typing), Stage 3 (Japanese pronunciation), and Mastered review cards (including when using typing fallback).
- Stop active speech recognition if listening when `Show answer` is tapped on a pronunciation card.
- Record a standard mistake via `recordAnswer(progress, false)` (resetting streak, incrementing miss streak, demoting on two consecutive misses, persisting progress, adding to `unresolvedIds`, and re-queuing 2–3 cards later).
- Auto-play the target word's `ja-JP` pronunciation and show the feedback card with an `Answer revealed` banner, target `JapaneseWord` (with speaker button), romaji, and `Next`/`Finish` button—omitting the character diff and heard-transcript lines.
- Leave Stage 1 (Multiple Choice) cards unchanged.

## Capabilities

### Modified Capabilities
- `practice-choice-romaji`: Add the `Show answer` reveal flow for typing and speaking practice cards.

## Impact

- `frontend/src/screens/PracticeScreen.tsx`: Add `answerRevealed` card state, `handleRevealAnswer`, `Show answer` button on typing cards, and feedback rendering without character diff when revealed.
- `frontend/src/components/SpeechInput.tsx`: Accept an optional `onRevealAnswer` callback, stop active recognition before invoking it, and render the `Show answer` button below the typing fallback button.
