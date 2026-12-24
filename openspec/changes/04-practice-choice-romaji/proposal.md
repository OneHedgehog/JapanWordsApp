# Proposal

## Why

Users need the interactive practice screen for the first two learning stages—bidirectional Multiple Choice (Stage 1) and Romaji Typing (Stage 2)—along with Kanji+Furigana rendering, Japanese text-to-speech playback, instant feedback, and missed-word re-queuing.

## What Changes

- Create `frontend/src/components/JapaneseWord.tsx` to display `kanji ?? kana`, optional furigana above kanji when `showFurigana` is enabled, and a Japanese TTS speaker button (`expo-speech`, `ja-JP`).
- Create `frontend/src/screens/PracticeScreen.tsx` implementing the session loop:
  - Top bar with Back button, stage badge, and streak indicator dots.
  - Stage 1 (Multiple Choice): randomly `JP -> RU` or `RU -> JP` with 4 deduplicated choices and instant feedback.
  - Stage 2 (Romaji Typing): `RU -> type Japanese in romaji` using a plain Latin text input with normalized evaluation and feedback showing the Japanese word, romaji, and TTS button.
  - Missed words re-queued 2–3 cards later, with every answer persisted immediately via `progress.ts`.
- Connect `PracticeScreen` into `frontend/App.tsx`.

## Capabilities

### New Capabilities
- `practice-choice-romaji`: Delivers interactive Stage 1 (bidirectional multiple choice) and Stage 2 (Russian-to-romaji typing) practice sessions with Kanji/furigana display, Japanese TTS playback, instant feedback, and session re-queuing.

### Modified Capabilities
<!-- None -->

## Impact

- New files: `frontend/src/components/JapaneseWord.tsx`, `frontend/src/screens/PracticeScreen.tsx`.
- Modified files: `frontend/App.tsx`.
- Depends on `02-learning-engine-storage` and `03-lessons-list-screen`.
