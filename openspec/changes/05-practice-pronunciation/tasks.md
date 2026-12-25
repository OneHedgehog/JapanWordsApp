# Tasks

## 1. Learning Engine Stage 3 Support

- [x] 1.1 Add `Stage.JapanesePronunciation` to `PRACTICE_STAGES` in `frontend/src/engine/learning.ts`, extend `checkSpeechAnswer()` to accept optional bracketed kanji forms (e.g., `大変[な]` → `大変な` or `大変`), and export `checkSpeechCandidates(word, transcripts)`

## 2. Japanese Speech Input Component

- [x] 2.1 Create `frontend/src/components/SpeechInput.tsx` wrapping `expo-speech-recognition` (`ExpoSpeechRecognitionModule` + `useSpeechRecognitionEvent`) with `JAPANESE_SPEECH_LANG = 'ja-JP'`, `interimResults: true`, permission request on tap, Start/Stop toggle, live transcript display, clean stop on unmount/fallback, and a `"Can't speak now (type instead)"` button (happy-path only, no `try`/`catch`)

## 3. Wire Stage 3 into Practice Screen & Verify

- [x] 3.1 Update `frontend/src/screens/PracticeScreen.tsx` to add `useTypingFallback` and `heardTranscript` to `CardState`, render `SpeechInput` for `Stage.JapanesePronunciation` and `Stage.Mastered` cards (when not using typing fallback), evaluate final transcript candidates via `checkSpeechCandidates()`, auto-play `speakJapaneseWord()` on feedback, display heard transcript + `JapaneseWord` + `romaji` with `Next`/`Finish`, and fall back per-card to the full Stage 2 kana-IME typing UI without penalizing stage/streak
- [x] 3.2 Resolve spoken ASR candidates to Hiragana/Katakana live and on feedback via `resolveSpokenKana()` (requesting `maxAlternatives: 5`), strip punctuation in `buildKanaDiff()`, and render the character-by-character kana diff on incorrect Stage 3 answers
- [x] 3.3 Verify `cd frontend && npx tsc --noEmit` passes
