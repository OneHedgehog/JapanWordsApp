# lesson-data-contract Specification

## Purpose

Defines the shared lesson manifest and vocabulary deck data contract and provides a bundled JSON asset lesson repository loaded into memory so the mobile app can run offline before remote storage is connected.

## Requirements

### Requirement: Lesson manifest schema
The system SHALL expose a lesson manifest containing a schema version, an ISO-8601 update timestamp, and an ordered list of lesson summaries, where each summary includes a stable lesson identifier, human-readable title, word count, update timestamp, and relative resource path.

#### Scenario: Retrieve lesson manifest
- **WHEN** the application requests the lesson manifest
- **THEN** the repository returns a manifest containing at least one lesson summary with `id`, `title`, `wordCount`, `updatedAt`, and `url` fields

### Requirement: Lesson deck and word entry schema
The system SHALL represent each lesson as an identifier, title, and ordered list of vocabulary entries, where each entry provides a stable `id`, optional `kanji` form (`null` when kana-only), full `kana` reading for display and furigana, a non-empty `readings` list of accepted kana forms, human-readable `romaji`, and a Russian translation (`ru`).

#### Scenario: Retrieve kana-only vocabulary entry
- **WHEN** a lesson contains a kana-only word such as `わたし` or `アメリカ`
- **THEN** the entry sets `kanji` to `null`, provides the full kana string in `kana`, includes it in `readings`, and provides `romaji` and `ru`

#### Scenario: Retrieve kanji word with partial furigana
- **WHEN** a lesson contains a kanji word such as `あの人` or `アメリカ人`
- **THEN** the entry stores the kanji display form in `kanji`, the complete combined kana reading in `kana` and `readings`, and the corresponding `romaji` and `ru`

#### Scenario: Retrieve word with multiple accepted readings
- **WHEN** a lesson contains a word with alternative forms such as `だれ/どなた`
- **THEN** the entry lists each accepted kana reading as a separate item in `readings`

### Requirement: Bundled JSON asset lesson repository
The system SHALL store lesson decks as standalone JSON assets under `frontend/assets/lessons/` (Lessons 1–25 as `lesson-01.json` through `lesson-25.json`), load them into memory behind the `LessonRepository` interface (`assetLessons`), and derive the manifest summaries from the bundled lesson decks.

#### Scenario: Load bundled lessons from JSON assets
- **WHEN** the application requests the manifest and lessons from the repository
- **THEN** the repository returns manifest entries for `lesson-01` through `lesson-25` in order and serves each lesson's vocabulary entries conforming to the word entry schema from memory
