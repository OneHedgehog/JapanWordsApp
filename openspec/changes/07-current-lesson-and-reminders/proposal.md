# Proposal

## Why

Learners studying multiple short sessions per day (such as morning, afternoon, and evening) currently have no local practice reminders and no concept of an active "current lesson" in the app—especially when studying lessons out of order rather than strictly `1` through `25`. Adding current-lesson tracking, a dedicated minimal `SettingsScreen`, and configurable 24-hour local notifications lets the app remind the learner how many words remain in their active lesson and jump straight into practicing that lesson with one tap.

## What Changes

- Track and resolve a **Current Lesson** across sessions: automatically set any visited uncompleted lesson (opened for practice or word inspection, or pinned via `Set as current`) as the current lesson without reviewing `100%`-completed lessons overwriting it, prefer already-started uncompleted lessons over untouched lessons when no current lesson is saved yet, and automatically advance to the next uncompleted lesson when the current lesson transitions to `100%` mastered (falling back to combined all-lessons review when every lesson is completed).
- Update `frontend/src/screens/LessonsScreen.tsx` to display a **Current Lesson** hero card at the top of the home screen (title, mastered/remaining word counts, progress bar, and `Continue Practice` button), mark the active lesson card in the list with a `Current` badge (and show `Set as current` on other unfinished/non-current cards), add a `Settings` action in the home header, and move the `Show Furigana` toggle out of the home header into `SettingsScreen`.
- Create `frontend/src/screens/SettingsScreen.tsx` with a minimal `← Back | Settings` top bar housing the relocated `Show Furigana` toggle, an OS notification permission banner when notifications are disabled, and an alarm-style 24-hour **Practice Reminders** list seeded by default with three enabled daily reminders (`10:00`, `16:00`, `22:00`).
- Support full reminder CRUD (add, edit, toggle on/off, delete) with a unified 24-hour `HH:MM` time selector and **Weekday + Specific Date** schedule control: selecting all 7 weekdays schedules a daily repeat (`Every day`), selecting 1–6 weekdays schedules weekly repeats (`Mon, Wed, Fri`), and selecting a specific calendar date (or 0 weekdays, defaulting to Today/Tomorrow) schedules a one-time reminder that clears weekday selection and automatically disables after firing.
- Add offline local notification scheduling via `expo-notifications` (`frontend/src/notifications/reminders.ts`): prompt for notification permission once on startup, re-sync scheduled OS triggers whenever progress, current lesson, or reminders change so notification text reflects the current lesson and words remaining, and handle notification taps by navigating directly into `PracticeScreen` for that lesson.
- Extend `AppSettings` persistence in `frontend/src/storage/progress.ts` (`frontend/src/types.ts`) with backward-compatible defaults for `currentLessonId`, `reminders`, and `notificationPermissionPrompted`.

## Capabilities

### New Capabilities
- `practice-reminders`: Dedicated `SettingsScreen` (minimal header, relocated `Show Furigana` toggle, permission status banner, and 24-hour alarm-style reminder list seeded with `10:00`, `16:00`, `22:00`), reminder CRUD with combined weekday-repeat and one-time calendar date scheduling, local OS notification syncing with current-lesson progress copy, one-time startup permission request, and tap-to-practice deep-linking.

### Modified Capabilities
- `lessons-list`: Adds the Current Lesson hero card (`Continue Practice`), per-card `Current` badge and `Set as current` action, automatic advancement to the next unfinished lesson upon completing the current lesson, a `Settings` header button, and removal of the inline `Show Furigana` toggle from the home screen (relocated to `SettingsScreen`).
- `learning-engine`: Extends local `AppSettings` persistence to store and restore `currentLessonId`, `reminders`, and `notificationPermissionPrompted` alongside `showFurigana` with backward-compatible defaults for existing installs.

## Impact

- New files: `frontend/src/screens/SettingsScreen.tsx`, `frontend/src/notifications/reminders.ts`, `frontend/src/engine/currentLesson.ts` (or helpers in `frontend/src/engine/learning.ts`).
- Modified files: `frontend/App.tsx`, `frontend/src/screens/LessonsScreen.tsx`, `frontend/src/storage/progress.ts`, `frontend/src/types.ts`, `frontend/package.json`, `frontend/app.json`.
- Dependencies & native config: Adds `expo-notifications` (and `POST_NOTIFICATIONS` / plugin config in `frontend/app.json`), requiring an Expo dev-client rebuild (`npx expo run:android` / `npx expo run:ios`) for native notification delivery while guarding optional native module loading so web / unbuilt binaries do not crash.
