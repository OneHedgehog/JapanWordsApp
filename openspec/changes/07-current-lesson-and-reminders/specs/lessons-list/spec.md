# Spec Delta

## ADDED Requirements

### Requirement: Current lesson resolution and automatic advancement
The system SHALL resolve a current lesson defaulting to the first uncompleted lesson in manifest order, allow the user to explicitly pin any lesson as current without reviewing other lessons overwriting that selection, and automatically advance the current lesson to the next uncompleted lesson (wrapping in manifest order) when the current lesson reaches 100% mastery.

#### Scenario: Default to first uncompleted lesson
- **WHEN** the user has not manually pinned a lesson and Lesson 1 is completed while Lesson 2 has unmastered words
- **THEN** Lesson 2 is resolved as the current lesson

#### Scenario: Manually set an out-of-order lesson as current
- **WHEN** the user taps `Set as current` on Lesson 13 while Lesson 2 is still uncompleted
- **THEN** Lesson 13 becomes the persisted current lesson

#### Scenario: Keep pinned current lesson when practicing another lesson
- **WHEN** Lesson 13 is set as the current lesson and the user practices or views Lesson 1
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
