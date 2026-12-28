# Change: Migrate Screen Switching to React Navigation Native Stack

## Why

The app currently switches between `Lessons`, `Practice`, `Words`, and `Settings` using a single `activeScreen` `useState` hook and conditional rendering in `frontend/App.tsx`. That approach unmounts `LessonsScreen` on every navigation (losing scroll position), lacks iOS swipe-back gestures and native push/pop transitions, and does not handle Android hardware/gesture back presses on `PracticeScreen` or `WordsScreen`.

## What Changes

- Add `@react-navigation/native`, `@react-navigation/native-stack`, and `react-native-screens` to `frontend/package.json`.
- Introduce a typed `RootStackParamList` (`Lessons`, `Practice`, `Words`, `Settings`) with a shared `AppStateContext` so screens consume `lessons`, `progress`, `settings`, and state actions without passing non-serializable callbacks through route params.
- Use native OS headers (`headerShown: true`) on `Words` and `Settings` (hiding the native header while the inline reminder editor is open inside `SettingsScreen`), and keep custom in-screen headers (`headerShown: false`) on `Lessons` and `Practice`.
- Wire notification taps and E2E deep-link/preset resets through a `navigationRef` so imperative navigation works reliably with the native stack.

## Capabilities

### New Capabilities
- `app-navigation`: Native stack screen navigation, hardware/gesture back handling, state preservation across stack pushes, native OS headers on `Words` and `Settings`, and imperative navigation for notification taps and E2E resets.

## Impact

- `frontend/package.json`, `frontend/package-lock.json`
- `frontend/App.tsx`
- `frontend/src/navigation/` (new stack types, navigator, `navigationRef`)
- `frontend/src/context/AppStateContext.tsx` (new shared state provider)
- `frontend/src/screens/LessonsScreen.tsx`, `PracticeScreen.tsx`, `WordsScreen.tsx`, `SettingsScreen.tsx`
- `frontend/e2e/` (only if native header selectors require adjustment)
