# Spec Delta

## Purpose

Defines the shared lesson manifest and vocabulary deck data contract and provides an initial mock lesson repository populated with Lesson 1 vocabulary so the mobile app can run offline before remote storage is connected.

## ADDED Requirements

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

### Requirement: Initial Lesson 1 mock repository
The system SHALL provide a local mock lesson repository containing Lesson 1 (`lesson-01`) with all 30 vocabulary entries from `Слова 1 урока Карточки.pdf` accessible through the same asynchronous repository interface planned for remote storage.

#### Scenario: Load Lesson 1 from mock repository
- **WHEN** the application requests lesson `lesson-01` from the repository
- **THEN** the repository returns the Lesson 1 deck containing all 30 vocabulary entries matching the word entry schema
