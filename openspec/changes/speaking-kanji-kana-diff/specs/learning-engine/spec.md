## ADDED Requirements

### Requirement: Offline Japanese kanji-to-kana conversion
The system SHALL provide a synchronous offline `convertKanjiToKana(text)` utility backed by a bundled Japanese reading dictionary (covering common JMdict compounds, verb/adjective stems, and KANJIDIC2 single-kanji fallbacks) that converts kanji segments in arbitrary Japanese strings into hiragana via longest-match-first lookup while preserving surrounding kana characters.

#### Scenario: Convert common kanji compound outside app lessons
- **WHEN** `convertKanjiToKana("図書館")` or `convertKanjiToKana("明日")` is called offline
- **THEN** it returns `"としょかん"` or `"あした"` respectively

#### Scenario: Convert mixed kanji and kana expression
- **WHEN** `convertKanjiToKana("食べました")` or `convertKanjiToKana("大きい")` is called offline
- **THEN** it returns `"たべました"` or `"おおきい"` respectively

#### Scenario: Preserve pure kana input unchanged
- **WHEN** `convertKanjiToKana("せんせい")` is called
- **THEN** it returns `"せんせい"` unchanged

### Requirement: Structured spoken transcript resolution with kanji and kana
The system SHALL resolve ASR speech candidates via `resolveSpokenTranscript(candidates, knownWords, matchedWord?)` into both a `kana` reading (prioritizing `matchedWord`, pure-kana ASR candidates, all loaded vocabulary words in `knownWords`, and offline `convertKanjiToKana`) and a `display` string formatted as `"<kanji> (<kana>)"` whenever a kanji candidate is present with a distinct resolved kana reading, or plain `<kana>` when no kanji candidate is present.

#### Scenario: Format kanji ASR transcript with resolved kana
- **WHEN** ASR returns `["明日"]` with no pure-kana alternative
- **THEN** `resolveSpokenTranscript` returns `{ display: "明日 (あした)", kana: "あした" }`

#### Scenario: Keep pure-kana ASR transcript concise
- **WHEN** ASR returns `["せんせ"]` with no kanji candidate
- **THEN** `resolveSpokenTranscript` returns `{ display: "せんせ", kana: "せんせ" }`
