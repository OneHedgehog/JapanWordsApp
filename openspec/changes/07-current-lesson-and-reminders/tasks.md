# Tasks

## 1. Dependencies, Types, and Settings Persistence

- [x] 1.1 Install `expo-notifications` in `frontend/package.json` and configure `android.permission.POST_NOTIFICATIONS` plus the `expo-notifications` plugin in `frontend/app.json`, verifying installation and `npx expo config` succeed
- [x] 1.2 Define `Weekday` enum, `NotificationTarget` enum, `PracticeReminder` interface, extended `AppSettings` (`showFurigana`, `currentLessonId`, `reminders`, `notificationPermissionPrompted`), and named reminder constants (`DEFAULT_REMINDER_HOURS`, `DEFAULT_REMINDER_MINUTE`, `DAYS_IN_WEEK`, `HOURS_IN_DAY`, `MINUTES_IN_HOUR`) in `frontend/src/types.ts`, verifying `cd frontend && npx tsc --noEmit` compiles
- [x] 1.3 Update `loadSettings()` and `saveSettings()` in `frontend/src/storage/progress.ts` to normalize legacy saved settings with backward-compatible defaults (`10:00`, `16:00`, `22:00` enabled daily reminders and `currentLessonId: null`) and auto-disable expired one-time date reminders, verifying existing `showFurigana` values are preserved

## 2. Current Lesson Resolution and Home Screen Updates

- [x] 2.1 Create `frontend/src/engine/currentLesson.ts` implementing `resolveCurrentLesson()` and auto-advance helpers (preferring started uncompleted lessons before untouched lessons when unset, honoring the last visited/selected uncompleted lesson, and advancing in manifest order with wrap-around when the current lesson reaches 100% mastery), verifying `npx tsc --noEmit` passes
- [x] 2.2 Update `frontend/src/screens/LessonsScreen.tsx` to replace the inline `Show Furigana` row with a `Settings` header button, render the **Current Lesson** hero card (`Continue Practice`, mastered/remaining counts, progress bar, and all-completed review fallback), display a `Current` badge on the active lesson card, and render `Set as current` on non-current uncompleted lesson cards, verifying the home screen renders cleanly without TypeScript errors

## 3. Local Notification Service

- [x] 3.1 Create `frontend/src/notifications/reminders.ts` with an optional native-module/platform guard around `expo-notifications`, Android channel registration, permission check/request helpers, debounced `syncScheduledReminders()` (`DAILY`, `WEEKLY`, and `DATE` OS triggers populated with current-lesson progress copy and `NotificationTarget` payload), and tap-response listener helpers, verifying `npx tsc --noEmit` passes and web/unbuilt binaries do not throw on import

## 4. Settings Screen and Reminder Editor

- [x] 4.1 Create `frontend/src/screens/SettingsScreen.tsx` with a minimal `← Back | Settings` top bar, the relocated `Show Furigana` toggle, a notification permission status/enable banner when OS permissions are not granted, and the 24-hour `HH:MM` Practice Reminders list supporting per-item enable/disable and deletion, verifying layout and state updates compile cleanly
- [x] 4.2 Implement the full-screen keyboard-safe Add/Edit Reminder editor in `frontend/src/screens/SettingsScreen.tsx` (`KeyboardAvoidingView`, Android keyboard scroll clearance, `keyboardShouldPersistTaps="handled"`, Android `BackHandler`) with 24-hour `HH:MM` selection, seven weekday repeat pills (`Mon`–`Sun` displaying `Every day` or selected weekdays), and mutual-exclusion calendar date selection (`YYYY-MM-DD`, defaulting to Today/Tomorrow when zero weekdays are selected), verifying weekday selection clears a one-time date and picking a date clears weekday selection

## 5. App Integration and End-to-End Verification

- [x] 5.1 Wire `SettingsScreen`, `currentLesson` resolution + automatic visit tracking on uncompleted lessons + durable auto-advance on 100% completion, one-time startup notification permission prompt, foreground expired-reminder cleanup, debounced `syncScheduledReminders()`, and cold-start/live notification tap navigation directly into `PracticeScreen` in `frontend/App.tsx`, verifying `cd frontend && npx tsc --noEmit` passes with zero errors
