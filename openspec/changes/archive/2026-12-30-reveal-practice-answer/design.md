# Design: Reveal Answer on Typing & Speaking Practice Cards

## Context

`PracticeScreen` manages three quiz modes:
1. Stage 1 (`Stage.MultipleChoice`) — 4-option multiple choice.
2. Stage 2 (`Stage.RomajiTyping`) — in-app romaji-to-kana typing input with `Check` button.
3. Stage 3 (`Stage.JapanesePronunciation`) and `Stage.Mastered` review — `SpeechInput` with `Speak` and `Can't speak now (type instead)` typing fallback.

Both Stage 2 and Stage 3/Mastered call `applyAnswer(correct, null)` to update word progress via `recordAnswer`, persist to storage, and update session state (`completedCards`, `unresolvedIds`, `requeue`).

## Goals / Non-Goals

**Goals:**
- Allow users to reveal the correct answer on typing and speaking cards with one tap without typing or speaking.
- Reuse the exact standard mistake path (`applyAnswer(false, null)`) so streak resets, `missStreak` increments (demoting after 2 consecutive misses), and the word is re-queued and tracked in `unresolvedIds`.
- Stop any active native speech recognition cleanly when revealing on a pronunciation card.
- Show clean feedback (`Answer revealed`, target word with TTS speaker, romaji, `Next`/`Finish`) without a misleading empty or partial character diff.

**Non-Goals:**
- Adding a reveal button to Stage 1 Multiple Choice.
- Changing the `recordAnswer` state machine or introducing immediate single-miss stage demotion.
- Modifying `frontend/e2e/` scenarios.

## Decisions

1. **Card state flag (`answerRevealed: boolean`)**:
   - Added to `CardState` (initialized `false` in `createCardState`).
   - Set to `true` by `handleRevealAnswer` alongside `applyAnswer(false, null)`.
   - Used in feedback cards to display `"Answer revealed"` instead of `"Incorrect"`, and to suppress `feedback-diff-box` and `feedback-heard-transcript`.
2. **Speech recognition cleanup in `SpeechInput`**:
   - Pass `onRevealAnswer?: () => void` into `SpeechInput`.
   - In `NativeSpeechInput`, wrap `onRevealAnswer` to stop `ExpoSpeechRecognitionModule` if `listeningRef.current` is true (mirroring `handleFallback`) before invoking `onRevealAnswer()`.
   - Render the `Show answer` button (`testID="reveal-answer-button"`) in both native and non-native fallback renders of `SpeechInput`, as well as below `Check` (`testID="romaji-check-button"`) on typing cards.
3. **Audio playback**:
   - `handleRevealAnswer` calls `void speakJapaneseWord(card.word)` just like `handleSubmitRomaji` and `handleSpeechResult`, so the learner immediately hears the forgotten word.
