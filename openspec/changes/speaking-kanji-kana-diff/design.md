# Design

## Context

Stage 3 (`Stage.JapanesePronunciation` and `Stage.Mastered` review) uses `expo-speech-recognition` in `ja-JP` with `maxAlternatives: 5`. On iOS and Android, ASR often returns kanji transcripts (including words outside the current lesson or outside the app's vocabulary entirely) without a pure-kana alternative. `PracticeScreen` previously passed only `effectivePool` (the current lesson) to `resolveSpokenKana()` and fed that single string into both `Heard: "..."` and `buildKanaDiff()`.

## Goals / Non-Goals

**Goals:**
- Convert any common Japanese kanji word, compound, inflected verb/adjective stem, or single kanji to hiragana completely offline with zero native modules and zero network calls.
- Preserve both kanji and kana in the Stage 3 `"Heard:"` feedback line (`Heard: "明日 (あした)"`) when kanji is present, while avoiding duplication when the transcript is already pure kana (`Heard: "せんせ"`).
- Ensure `"Character diff"` always diffs the resolved kana reading (`heardKana`) against the expected word's kana readings.
- Preserve backward compatibility for pure-kana transcripts (including E2E simulated speech).

**Non-Goals:**
- Full context-dependent morphological disambiguation for ambiguous homographs in long sentences (single-word / short-phrase ASR outputs are the target).
- Changing `JapaneseWord` furigana toggle behavior for the expected answer word.

## Decisions

- **Compact offline reading map (`frontend/src/data/kanjiReadings.json`)**: Generated once from `scriptin/jmdict-simplified` (`jmdict-eng-common`) and `kanjidic2-en` (EDRDG / CC-BY-SA 4.0). Contains common kanji words/compounds, common ichidan/godan/i-adjective kanji stems (so inflected forms like `食べました` → `たべました` and `行きます` → `いきます` resolve cleanly), and single-kanji fallback readings from KANJIDIC2. Imported directly as a static JSON object so Metro/Hermes bundles it without Node `fs` or native plugins.
- **Longest-match-first greedy conversion (`convertKanjiToKana`)**: Scans the input string left-to-right; at each position containing kanji (detected via `wanakana.isKanji` or CJK Unified Ideographs / `々` iteration mark), finds the longest prefix (up to `MAX_READING_KEY_LENGTH`) present in `kanjiReadings.json`, emits its hiragana reading, and advances. Non-kanji characters (hiragana, katakana, etc.) pass through unchanged. Iteration mark `々` repeats the preceding kanji's reading when not already covered by a compound entry.
- **Structured transcript resolution (`resolveSpokenTranscript`)**: Returns `{ display: string; kana: string }`:
  1. Resolve `kana` in priority order: (a) `matchedWord` kana if matched, (b) pure-kana ASR alternative in `candidates`, (c) exact kanji match in `knownWords` (`allWords`), (d) `convertKanjiToKana(primaryKanjiCandidate)`.
  2. Identify `kanjiCandidate`: the first candidate containing kanji (if any).
  3. Format `display`: if `kanjiCandidate` exists and `kana` is non-empty and differs from `kanjiCandidate` (ignoring script/punctuation), format as `${kanjiCandidate} (${kana})`; otherwise use `kana || cleaned[0]`.
- **`PracticeScreen` integration**: Store `heardTranscript` (display) and `heardKana` (pure kana) on `CardState`, pass `allWords` to `resolveSpokenTranscript`, display `Heard: "${card.heardTranscript}"`, and pass `card.heardKana || card.heardTranscript` to `buildKanaDiff`.

## Risks / Trade-offs

- **Bundle size (~500–700 KB raw JSON, ~200 KB compressed)**: Acceptable for an offline mobile vocabulary app and far lighter than `kuromoji` (~41 MB unpacked) while requiring zero native build changes.
- **Homograph readings (e.g., `日本` → `にほん` vs `にっぽん`)**: App vocabulary (`allWords`) and matched target words take precedence over the generic JMdict fallback, ensuring lesson words always use their lesson readings.
