# Spec Delta

## Purpose

Delivers the interactive vocabulary practice flow for Stage 1 (bidirectional multiple choice) and Stage 2 (romaji typing), including Kanji with toggleable furigana, Japanese audio playback, instant feedback, and session re-queuing of missed words.

## ADDED Requirements

### Requirement: Japanese word display with toggleable furigana and TTS
The system SHALL render a Japanese word using its kanji form when present (otherwise its kana form), display the full kana reading above the kanji only when furigana is enabled, and provide a speaker control that plays the Japanese pronunciation using `ja-JP` text-to-speech.

#### Scenario: Display kanji with furigana enabled
- **WHEN** a word with `kanji` `"先生"` and `kana` `"せんせい"` is rendered with furigana enabled
- **THEN** `"先生"` is shown as the primary text with `"せんせい"` displayed directly above it

#### Scenario: Hide furigana when disabled
- **WHEN** the same word is rendered with furigana disabled
- **THEN** only `"先生"` is shown without the furigana line above it

#### Scenario: Play Japanese pronunciation audio
- **WHEN** the user taps the speaker button on a Japanese word or feedback panel
- **THEN** the device speaks the Japanese word in `ja-JP`

### Requirement: Stage 1 bidirectional multiple-choice practice
The system SHALL present Stage 1 words as a 4-option multiple-choice prompt in a randomly chosen direction (`JP -> RU` or `RU -> JP`), show immediate visual feedback on selection, update and persist the word's progress, and re-queue missed words 2–3 cards later in the session.

#### Scenario: Correct multiple-choice selection
- **WHEN** the user selects the matching translation among the four choices
- **THEN** the choice highlights as correct, the word's streak increments and is persisted, and the user can advance to the next card

#### Scenario: Incorrect multiple-choice selection
- **WHEN** the user selects a wrong choice
- **THEN** the system highlights the wrong and correct choices, displays the Japanese word with a speaker button, resets the word's streak, persists progress, and re-queues the word 2–3 cards later

### Requirement: Stage 2 Russian-to-romaji typing practice
The system SHALL present Stage 2 words by showing the Russian translation and a plain Latin text input (autocapitalize and autocorrect disabled), evaluate the submitted romaji using normalized kana matching, and display feedback with the Japanese word, romaji, and speaker button.

#### Scenario: Submit valid romaji answer
- **WHEN** the user sees `"учитель/преподаватель"`, types `"sensei"`, and submits
- **THEN** the system marks the answer correct, reveals the Japanese word with speaker button, updates and persists the word's progress, and advances to the next card

#### Scenario: Submit incorrect romaji answer
- **WHEN** the user submits romaji that does not match any accepted reading
- **THEN** the system marks the answer incorrect, shows the expected Japanese word and romaji with a speaker button, updates and persists progress, and re-queues the word 2–3 cards later

### Requirement: Session header with stage and streak status
The system SHALL display a back button to return to the lessons list, the active word's current stage label, and its current streak progress (`0–3`) during practice.

#### Scenario: Return to lessons list
- **WHEN** the user taps the back button during a practice session
- **THEN** the app returns to the lessons list showing updated mastery counts
