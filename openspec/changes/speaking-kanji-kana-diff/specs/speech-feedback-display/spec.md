# speech-feedback-display Specification

## Purpose

Defines how Stage 3 Japanese pronunciation feedback renders heard kanji alongside resolved kana readings and computes character-level kana diffs.

## ADDED Requirements

### Requirement: Render both kanji and kana in Stage 3 heard transcript and kana diff
When Stage 3 speech recognition returns a transcript containing kanji, the feedback card SHALL render both kanji and resolved kana in the `"Heard:"` line as `Heard: "<kanji> (<kana>)"`, and SHALL compute `"Character diff"` tokens from the resolved kana reading rather than raw kanji. When no kanji is present, `"Heard:"` SHALL render the plain kana transcript without duplication.

#### Scenario: Incorrect kanji speech shows both kanji and kana in Heard and kana in Character diff
- **WHEN** the user is prompted for `先生` (`せんせい`) on a Stage 3 card and speech recognition returns `["明日"]`
- **THEN** the feedback card renders `Heard: "明日 (あした)"` and the `"Character diff"` box diffs `"あした"` against `"せんせい"` in kana

#### Scenario: Correct kanji speech shows both kanji and kana in Heard
- **WHEN** the user is prompted for `先生` (`せんせい`) on a Stage 3 card and speech recognition returns `["先生"]`
- **THEN** the feedback card marks the answer correct and renders `Heard: "先生 (せんせい)"`

#### Scenario: Pure-kana speech renders without duplication
- **WHEN** the user is prompted for `先生` (`せんせい`) on a Stage 3 card and speech recognition returns `["せんせ"]`
- **THEN** the feedback card renders `Heard: "せんせ"` and the `"Character diff"` box diffs `"せんせ"` against `"せんせい"`
