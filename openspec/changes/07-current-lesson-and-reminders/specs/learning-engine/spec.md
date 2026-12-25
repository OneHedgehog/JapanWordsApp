# Spec Delta

## MODIFIED Requirements

### Requirement: Local persistence of progress and preferences
The system SHALL persist per-word mastery progress and user settings—including the global furigana visibility preference, pinned current lesson identifier, configured practice reminders, and startup notification-prompt state—locally on the device across app restarts without requiring user accounts, applying backward-compatible defaults when loading previously saved settings.

#### Scenario: Restore progress and furigana toggle after restart
- **WHEN** the application launches after saving word progress and toggling furigana off
- **THEN** the saved per-word progress map and furigana preference are restored

#### Scenario: Restore current lesson and reminders after restart
- **WHEN** the application launches after pinning Lesson 13 as current and customizing reminders
- **THEN** the Lesson 13 current selection and customized reminder list are restored

#### Scenario: Upgrade existing saved settings with default reminders
- **WHEN** the application loads legacy saved settings containing only `showFurigana`
- **THEN** `showFurigana` is preserved, `currentLessonId` defaults to unset (`null`), and the three default daily reminders (`10:00`, `16:00`, `22:00`) are initialized
