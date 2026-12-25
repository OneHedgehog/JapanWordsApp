# Spec Delta

## MODIFIED Requirements

### Requirement: Display lessons with mastery progress
The system SHALL display every lesson returned by the lesson repository with its title, the count of mastered words out of total words (`X / N mastered`), the count of unmastered words remaining when in progress (`Y left`), a visual progress bar reflecting mastery ratio, and a `Completed ✓` status badge when all words in the lesson are mastered (`total > 0 && mastered === total`).

#### Scenario: Render Lesson 1 with initial progress
- **WHEN** the user opens the home screen with no prior progress
- **THEN** Lesson 1 is shown with `0 / 30 mastered · 30 left` and a 0% progress bar

#### Scenario: Reflect updated mastery after practice
- **WHEN** the user returns to the home screen after mastering 4 words in Lesson 1
- **THEN** the lesson card displays `4 / 30 mastered · 26 left` and an updated progress bar

#### Scenario: Mark lesson Completed when all words reach Mastered
- **WHEN** all 30 words in Lesson 1 have reached `Stage.Mastered`
- **THEN** the lesson card displays a `Completed ✓` badge, `30 / 30 mastered · Tap to review`, and a 100% progress bar

### Requirement: Launch single-lesson or all-lessons practice
The system SHALL allow the user to tap an in-progress lesson card to start a bounded learning session for that lesson, tap a `Completed ✓` lesson card to start a bounded review session in the highest active stage (`Stage.RomajiTyping`), or tap "Practice All Lessons" to practice words aggregated across all loaded lessons.

#### Scenario: Start single lesson practice
- **WHEN** the user taps an in-progress lesson card
- **THEN** the app transitions to a bounded learning session scoped to that lesson's words

#### Scenario: Start review session on a completed lesson
- **WHEN** the user taps a lesson card marked `Completed ✓`
- **THEN** the app transitions to a bounded review session presenting that lesson's mastered words in `Stage.RomajiTyping`

#### Scenario: Start combined practice across all lessons
- **WHEN** the user taps "Practice All Lessons"
- **THEN** the app transitions to a bounded practice session containing words from all loaded lessons
