# Tasks

## 1. Dependencies & Navigation Infrastructure
- [x] 1.1 Install `@react-navigation/native`, `@react-navigation/native-stack`, and `react-native-screens` in `frontend/` using Expo-compatible versions.
- [x] 1.2 Create `frontend/src/navigation/types.ts` with `RootStackParamList` and typed `navigationRef`.
- [x] 1.3 Create `frontend/src/context/AppStateContext.tsx` holding shared app state (`lessons`, `allWords`, `progress`, `settings`, `currentLesson`, `permissionState`, `refreshing`, `forcedChoiceDirection`, `e2eSeedVersion`) and action callbacks.

## 2. Screen Migration
- [x] 2.1 Update `frontend/src/screens/LessonsScreen.tsx` to read shared state from `AppStateContext` and navigate via `useNavigation` (keeping `headerShown: false`).
- [x] 2.2 Update `frontend/src/screens/PracticeScreen.tsx` to read route params (`mode`, `lessonId`) and shared state, and pop via `navigation.goBack()` (keeping `headerShown: false`).
- [x] 2.3 Update `frontend/src/screens/WordsScreen.tsx` to read route params (`mode`, `lessonId`), configure the native stack header (`headerShown: true`) with title, mastery count, and back button, and remove the duplicate in-screen `topBar`.
- [x] 2.4 Update `frontend/src/screens/SettingsScreen.tsx` to use the native stack header (`headerShown: true`), remove the duplicate in-screen `topBar`, and hide the native header + disable swipe-back while the inline reminder editor (`isEditing`) is open.

## 3. App Root Wiring & Verification
- [x] 3.1 Replace manual `activeScreen` switching in `frontend/App.tsx` with `NavigationContainer` (`ref={navigationRef}`) and `NativeStackNavigator`, wiring notification taps and E2E resets through `navigationRef`.
- [x] 3.2 Run `npm run typecheck` and `openspec validate 09-react-navigation --strict` to verify types and spec validity.
