import { createNavigationContainerRef } from '@react-navigation/native';

export type PracticeRouteParams =
  | { mode: 'lesson'; lessonId: string }
  | { mode: 'all' };

export type WordsRouteParams =
  | { mode: 'lesson'; lessonId: string }
  | { mode: 'all' };

export type RootStackParamList = {
  Lessons: undefined;
  Practice: PracticeRouteParams;
  Words: WordsRouteParams;
  Settings: undefined;
};

export const navigationRef = createNavigationContainerRef<RootStackParamList>();
