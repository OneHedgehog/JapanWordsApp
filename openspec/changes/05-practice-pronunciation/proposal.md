# Proposal

## Why

Once a learner reliably recalls and types a Japanese word in romaji (Stage 2), Stage 3 completes the active recall loop by asking them to pronounce the word in Japanese from the Russian prompt using native speech recognition—while still offering a typing fallback when they cannot speak aloud.

## What Changes

- Create `frontend/src/components/SpeechInput.tsx` wrapping `expo-speech-recognition` (`ja-JP`) with permission requests, a Speak button, live recognized transcript display, and a **"Can't speak now (type instead)"** fallback.
- Wire `SpeechInput` into `frontend/src/screens/PracticeScreen.tsx` for Stage 3 (Pronunciation) and Stage 4 (Mastered review) words, evaluating recognized speech with `checkSpeechAnswer()` and providing feedback with the Japanese word and TTS speaker button.

## Capabilities

### New Capabilities
- `practice-pronunciation`: Adds Stage 3 Japanese pronunciation practice from Russian prompts using native `ja-JP` speech-to-text, transcript feedback, TTS playback, and a non-penalizing "Can't speak now" typing fallback.

### Modified Capabilities
<!-- None -->

## Impact

- New files: `frontend/src/components/SpeechInput.tsx`.
- Modified files: `frontend/src/screens/PracticeScreen.tsx`.
- Native permissions (already configured in `frontend/app.json` in `01`): iOS microphone & speech recognition, Android `RECORD_AUDIO`.
- Depends on `02-learning-engine-storage` (`checkSpeechAnswer`) and `04-practice-choice-romaji` (`PracticeScreen`).
