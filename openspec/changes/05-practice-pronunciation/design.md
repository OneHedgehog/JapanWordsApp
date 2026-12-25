# Design

## Context

Builds on completed changes `02-learning-engine-storage` (`checkSpeechAnswer`, `PRACTICE_STAGES`), `04-practice-choice-romaji` (`PracticeScreen`, `JapaneseWord`, `speakJapaneseWord`), and `06-practice-session-and-option-audio` (bounded sessions with `CardState`, `SESSION_TARGET_CARDS`, `unresolvedIds`, `requeue`, `Next`/`Finish`, completion summary, Stage 2 live `wanakana` `あ`/`ア` IME + `buildKanaDiff`, and auto-play feedback TTS). Follows `openspec/config.yaml` conventions (descriptive enums and named constants instead of raw magic numbers/literals).

Constraints: minimal code, happy-path only (no `try`/`catch`), no unit tests.

## Goals / Non-Goals

**Goals:**
- Minimal `SpeechInput.tsx` component using `expo-speech-recognition` (`ExpoSpeechRecognitionModule` + `useSpeechRecognitionEvent`) with `JAPANESE_SPEECH_LANG = 'ja-JP'` and `interimResults: true`.
- Clean recognition lifecycle: stop active recognition on final result, unmount, `Back`, or switching to typing fallback so the microphone is released before feedback TTS plays.
- Seamless per-card fallback to the full Stage 2 kana-IME typing experience via `CardState.useTypingFallback`.
- Accurate Japanese speech matching across all ASR transcript alternatives and optional bracketed kanji forms (e.g., `大変[な]`, `[公園を〜]散歩します`).

**Non-Goals:**
- Phonetic/pitch-accent scoring or audio recording storage.
- Russian speech recognition (pronunciation is Japanese-only).

## Decisions

- **Single-tap Start/Stop `ja-JP` recognition via `expo-speech-recognition`**: Requests permissions on first tap via `ExpoSpeechRecognitionModule.requestPermissionsAsync()`, starts recognition with `{ lang: JAPANESE_SPEECH_LANG, interimResults: true, maxAlternatives: SPEECH_MAX_ALTERNATIVES }`, displays live interim kana via `formatTranscript` (`resolveSpokenKana`), and on the final `result` event stops recognition and reports the resolved transcript plus all candidate transcripts (`event.results.map(r => r.transcript)`) to `PracticeScreen`.
- **`CardState` integration in `PracticeScreen.tsx`**: Add `useTypingFallback: boolean` and `heardTranscript: string` to `CardState` (initialized to `false` and `''` in `createCardState`). When `card.stage === Stage.JapanesePronunciation || card.stage === Stage.Mastered` and `!card.useTypingFallback`, render `SpeechInput`; otherwise fall through to the existing Stage 2 typing UI (live `あ`/`ア` IME, trailing `n`/`N` finalization, `buildKanaDiff`, `applyAnswer`).
- **Auto-play Japanese TTS & character diff on Stage 3 feedback**: After stopping recognition and evaluating the final transcript via `checkSpeechCandidates()`, resolve spoken kana via `resolveSpokenKana()`, call `void speakJapaneseWord(card.word)` and `applyAnswer(correct, null)`, and when incorrect render the same character-by-character `buildKanaDiff` view used in Stage 2 (with punctuation stripped) so the learner sees exact missing/wrong kana.
- **Bracketed kanji, kana resolution & multi-candidate matching in `learning.ts`**: Extend `checkSpeechAnswer(word, transcript)` to accept both the full kanji with brackets stripped (`大変[な]` → `大変な`) and the kanji with bracketed segments omitted (`大変[な]` → `大変`), alongside `word.readings`. Export `checkSpeechCandidates(word, transcripts)` and `resolveSpokenKana(candidates, knownWords, matchedWord?)` (preferring matched word kana, pure-kana ASR candidates via `wanakana.isKana`, or known deck kanji readings).
- **Activate `Stage.JapanesePronunciation` in `PRACTICE_STAGES`**: Appending `Stage.JapanesePronunciation` to `PRACTICE_STAGES` automatically updates `recordAnswer()`, `demoteMasteredWord()`, `remainingStepsForWord()`, `wordMasteryPercent()`, and completed-lesson review sessions without duplicating stage logic.

- **Optional native-module guard for Expo Go**: `expo-speech-recognition` calls `requireNativeModule('ExpoSpeechRecognition')` at module import time, which throws in Expo Go or unbuilt binaries. `SpeechInput.tsx` checks `requireOptionalNativeModule('ExpoSpeechRecognition')` before requiring `expo-speech-recognition`; when unavailable, it avoids crashing the app and surfaces the `"Can't speak now (type instead)"` fallback directly.

## Risks / Trade-offs

- **Requires Expo Dev Build (`cd frontend && npx expo run:ios` / `npx expo run:android`)** → Native speech recognition modules are not bundled in Expo Go; `frontend/app.json` plugin configuration from `01` ensures `prebuild` adds iOS/Android permissions automatically, while the optional native-module guard keeps Expo Go usable via typing fallback.
