## 1. Offline Kanji-to-Kana Dictionary & Converter

- [x] 1.1 Generate compact `frontend/src/data/kanjiReadings.json` from `jmdict-eng-common` (common compounds + verb/adjective stems) and `kanjidic2-en` (single-kanji fallbacks)
- [x] 1.2 Implement `convertKanjiToKana` and `containsKanji` in `frontend/src/engine/kanjiToKana.ts` using longest-match-first lookup

## 2. Learning Engine Transcript Resolution

- [x] 2.1 Add `SpokenTranscript` and `resolveSpokenTranscript(candidates, knownWords, matchedWord?)` in `frontend/src/engine/learning.ts`, delegating `resolveSpokenKana` to it

## 3. Stage 3 Practice Screen Integration

- [x] 3.1 Update `PracticeScreen.tsx` to store `heardTranscript` and `heardKana` in `CardState`, pass `allWords` to `resolveSpokenTranscript`, display `"kanji (kana)"` in `"Heard:"` (and live transcript), and pass `heardKana` to `buildKanaDiff`
- [x] 3.2 Run `npm run typecheck` and verify `convertKanjiToKana` / `resolveSpokenTranscript` behavior on common kanji compounds, inflected forms, lesson words, and pure-kana transcripts
- [x] 3.3 Add Maestro E2E coverage in `frontend/e2e/flows/04-stage3-pronunciation.yaml` (and `e2e-speech-fail-kanji` trigger in `SpeechInput.tsx`) asserting `Heard: "明日 (あした)"` and kana diff tokens without raw kanji tokens
