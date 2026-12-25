# Spec Delta

## MODIFIED Requirements

### Requirement: Launch single-lesson or all-lessons practice
The system SHALL allow the user to tap an in-progress lesson card to start a bounded learning session for that lesson, tap a `Completed ✓` lesson card to start a bounded review session in the highest active stage (`Stage.JapanesePronunciation`), or tap "Practice All Lessons" to practice words aggregated across all loaded lessons.

#### Scenario: Start review session on a completed lesson
- **WHEN** the user taps a lesson card marked `Completed ✓`
- **THEN** the app transitions to a bounded review session presenting that lesson's mastered words in `Stage.JapanesePronunciation`
