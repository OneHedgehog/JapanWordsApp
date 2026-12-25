# lessons-list Specification

## Purpose

Provides the home screen where users view available Japanese vocabulary lessons, monitor mastery progress, inspect individual words and per-word mastery percentages, toggle furigana visibility, refresh lesson data, and start practicing a single lesson or all lessons together.

## Requirements

### Requirement: Display lessons with mastery progress
The system SHALL display every lesson returned by the lesson repository with its title, the count of mastered words out of total words (`X / N mastered`), the count of unmastered words remaining when in progress (`Y left`), a visual progress bar with mastery percentage (`0%–100%`) reflecting mastery ratio, and a `Completed ✓` status badge when all words in the lesson are mastered (`total > 0 && mastered === total`).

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

### Requirement: Inspect words and per-word mastery progress
The system SHALL provide a per-lesson `View words` button on each lesson card and a global `All Words` button in the home header (displaying aggregate mastered count) that open a words list view showing each word's Japanese text (respecting the global furigana toggle), pronunciation audio button, Russian translation, romaji, current stage/mastered badge, and a compact horizontal mastery progress bar with percentage (`0%–100%`). The words list view MUST provide filter tabs (`All`, `Mastered`, `In Progress`) defaulting to `All`, with per-tab counts and appropriate empty states.

#### Scenario: Open words list for a single lesson
- **WHEN** the user taps `View words` on a lesson card
- **THEN** the app opens the words list scoped to that lesson's words without starting a practice session

#### Scenario: Open global words list across all lessons
- **WHEN** the user taps `All Words` on the home screen
- **THEN** the app opens the words list containing words aggregated across all loaded lessons

#### Scenario: Filter by Mastered or In Progress
- **WHEN** the user selects the `Mastered` or `In Progress` tab in the words list
- **THEN** only words matching that mastery status are shown, or a descriptive empty state is displayed when none match

#### Scenario: Display per-word progress bar and percentage
- **WHEN** the user views the words list after practicing some words
- **THEN** each word displays its current stage or `Mastered ✓` badge alongside a progress bar and mastery percentage (`0%–100%`) reflecting its progress

### Requirement: Reset mastered words back to lesson
The system SHALL display a `Reset` button on each mastered word (`Stage.Mastered`) in the words list view that resets the word's progress to untouched (`0%`), persists the updated progress locally, updates mastered counts and lesson completion status, and returns the word to the lesson's active learning queue.

#### Scenario: Reset a mastered word from the words list
- **WHEN** the user taps `Reset` on a mastered word in the words list
- **THEN** the word's mastery resets to `0%` (`New`), the change is persisted locally, mastered counts decrement, and the word is included again when practicing its lesson

### Requirement: Group and collapse words by lesson in All Words
When viewing `All Words`, the system SHALL group words into collapsible sections by lesson, with each section header displaying an expand/collapse indicator, the lesson title, its mastery/filtered word count, and a compact lesson progress bar with mastery percentage (`0%–100%`). When `All Words` contains a single lesson, its section MUST start expanded; when it contains multiple lessons, sections MUST start collapsed with an `Expand All` / `Collapse All` control. Active mastery filters (`Mastered`, `In Progress`) MUST hide lessons with zero matching words. Single-lesson word lists opened via `View words` SHALL render words directly without a redundant lesson section header.

#### Scenario: Collapse and expand lessons in All Words
- **WHEN** the user opens `All Words` with multiple loaded lessons
- **THEN** each lesson appears as a collapsed section header showing its title, mastered count, and progress bar with percentage, tapping a header toggles that lesson's words, and `Expand All` / `Collapse All` toggles all visible lessons together

#### Scenario: Default expanded when All Words has a single lesson
- **WHEN** the user opens `All Words` and only one lesson is loaded
- **THEN** that lesson's section header is shown and expanded by default

#### Scenario: Hide empty lessons under Mastered or In Progress filter
- **WHEN** the user selects `Mastered` in `All Words` and a lesson has zero mastered words
- **THEN** that lesson's section is hidden from the list until matching words exist or the filter changes

### Requirement: Global furigana visibility toggle
The system SHALL provide a furigana toggle on the home screen that updates and persists the user's furigana preference locally.

#### Scenario: Toggle furigana off
- **WHEN** the user switches the "Show Furigana" toggle off
- **THEN** the preference is saved locally and passed to practice sessions

### Requirement: Pull-to-refresh lesson reload
The system SHALL support pull-to-refresh on the lessons list to reload the manifest and lessons from the lesson repository.

#### Scenario: Pull to refresh lessons list
- **WHEN** the user pulls down on the lessons list
- **THEN** the list reloads lessons from the repository and updates the displayed entries

### Requirement: Safe area and status bar clearance
The system SHALL offset the screen content below the device status bar and safe area insets on both iOS and Android so the header does not overlap system status icons or clock.

#### Scenario: Render header on Android devices with status bar
- **WHEN** the user opens the home screen on an Android device
- **THEN** the "Japanese Words" header is positioned below the system status bar without intersecting the clock or notification icons
