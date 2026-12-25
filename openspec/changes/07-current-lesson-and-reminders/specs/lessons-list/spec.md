# Spec Delta

## ADDED Requirements

### Requirement: Current lesson resolution and automatic advancement
The system SHALL automatically track the last visited uncompleted lesson (opened for practice or words inspection, or explicitly selected via `Set as current`) as the current lesson without reviewing completed lessons overwriting it, SHALL prefer already-started uncompleted lessons before untouched lessons when no current lesson is saved, and SHALL advance to the next uncompleted lesson (wrapping in manifest order) when the current lesson reaches 100% mastery.

#### Scenario: Default to started uncompleted lesson before untouched lessons
- **WHEN** no current lesson identifier is saved yet and Lesson 13 has practiced words while Lesson 1 is untouched
- **THEN** Lesson 13 is resolved as the current lesson

#### Scenario: Default to first uncompleted lesson when no lessons are started
- **WHEN** no current lesson identifier is saved yet and no uncompleted lesson has practiced words (with Lesson 1 completed and Lesson 2 untouched)
- **THEN** Lesson 2 is resolved as the current lesson

#### Scenario: Automatically track last visited uncompleted lesson
- **WHEN** the user opens an uncompleted lesson (such as Lesson 13) for practice or words inspection, or taps `Set as current` on it
- **THEN** Lesson 13 becomes the persisted current lesson

#### Scenario: Keep current lesson when reviewing a completed lesson
- **WHEN** Lesson 13 is the current lesson and the user practices or views words of a `100%`-completed Lesson 1
- **THEN** Lesson 13 remains the current lesson

#### Scenario: Auto-advance current lesson upon reaching 100% mastery
- **WHEN** the user masters the final remaining word of their current lesson (Lesson 13) and Lesson 14 is uncompleted
- **THEN** the current lesson automatically advances to Lesson 14

### Requirement: Current lesson hero card and list badge
The system SHALL display a Current Lesson hero card in the home header showing the current lesson's title, mastered and remaining word counts, mastery progress bar, and a `Continue Practice` action that launches practice for that lesson (or an all-lessons review state when all lessons are completed), and SHALL display a `Current` badge on that lesson's card in the list while showing `Set as current` on non-current lesson cards.

#### Scenario: Launch current lesson from hero card
- **WHEN** Lesson 13 is the current lesson and the user taps `Continue Practice` on the Current Lesson hero card
- **THEN** the application transitions directly to a practice session for Lesson 13

#### Scenario: Display Current badge and Set as current actions in list
- **WHEN** the user views the lessons list while Lesson 13 is the current lesson
- **THEN** Lesson 13's card displays a `Current` badge without a `Set as current` button, and other uncompleted lesson cards display `Set as current`

#### Scenario: Display all-completed state when every lesson is mastered
- **WHEN** all loaded lessons have reached 100% mastery
- **THEN** the Current Lesson hero card indicates all lessons are completed and its primary action launches combined all-lessons review

### Requirement: Navigate to Settings screen from home header
The system SHALL display a `Settings` action in the home screen header that opens the Settings screen.

#### Scenario: Open Settings from home header
- **WHEN** the user taps `Settings` in the home screen header
- **THEN** the application navigates to the Settings screen

## REMOVED Requirements

### Requirement: Global furigana visibility toggle
**Reason**: Relocated from the home screen header into the dedicated Settings screen to keep the home layout focused on the current lesson and lesson list.
**Migration**: Toggle "Show Furigana" from the Settings screen opened via the home header `Settings` button.
