import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { assetLessons } from './src/data/assetLessons';
import {
  computeNextCurrentLessonId,
  isLessonCompleted,
  resolveCurrentLesson,
} from './src/engine/currentLesson';
import { resetWordProgress } from './src/engine/learning';
import {
  NotificationPermissionState,
  ParsedNotificationTap,
  consumeInitialNotificationTap,
  getNotificationPermissionState,
  isNotificationsSupported,
  requestNotificationPermission,
  scheduleDebouncedReminderSync,
  subscribeToNotificationTaps,
} from './src/notifications/reminders';
import { LessonsScreen } from './src/screens/LessonsScreen';
import { PracticeScreen } from './src/screens/PracticeScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { WordSection, WordsScreen } from './src/screens/WordsScreen';
import {
  createDefaultSettings,
  disableExpiredOneTimeReminders,
  loadProgress,
  loadSettings,
  saveProgress,
  saveSettings,
} from './src/storage/progress';
import {
  AppSettings,
  Lesson,
  NotificationTarget,
  PracticeReminder,
  WordEntry,
  WordProgress,
} from './src/types';

const EMPTY_COUNT = 0;

type ActiveScreen =
  | { kind: 'lessons' }
  | { kind: 'settings' }
  | { kind: 'practice'; title: string; words: WordEntry[] }
  | {
      kind: 'words';
      title: string;
      sections: WordSection[];
      showSectionHeaders: boolean;
    };

async function fetchAllLessons(): Promise<Lesson[]> {
  const manifest = await assetLessons.getManifest();
  return Promise.all(manifest.lessons.map((summary) => assetLessons.getLesson(summary.id)));
}

export default function App() {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [progress, setProgress] = useState<Record<string, WordProgress>>({});
  const [settings, setSettings] = useState<AppSettings>(() => createDefaultSettings());
  const [permissionState, setPermissionState] = useState<NotificationPermissionState>(
    NotificationPermissionState.Undetermined,
  );
  const [hydrated, setHydrated] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>({ kind: 'lessons' });
  const [pendingTap, setPendingTap] = useState<ParsedNotificationTap | null>(() =>
    consumeInitialNotificationTap(),
  );
  const handledTapIdRef = useRef<string | null>(null);

  useEffect(() => {
    return subscribeToNotificationTaps((tap) => {
      setPendingTap(tap);
    });
  }, []);

  useEffect(() => {
    void (async () => {
      const [loadedLessons, loadedProgress, loadedSettings, initialPermission] =
        await Promise.all([
          fetchAllLessons(),
          loadProgress(),
          loadSettings(),
          getNotificationPermissionState(),
        ]);

      let nextSettings = loadedSettings;
      let nextPermission = initialPermission;

      const resolvedPersistedId = computeNextCurrentLessonId(
        loadedLessons,
        loadedProgress,
        nextSettings.currentLessonId,
      );
      if (resolvedPersistedId !== nextSettings.currentLessonId) {
        nextSettings = { ...nextSettings, currentLessonId: resolvedPersistedId };
        await saveSettings({ currentLessonId: resolvedPersistedId });
      }

      if (
        !nextSettings.notificationPermissionPrompted &&
        nextSettings.reminders.some((reminder) => reminder.enabled)
      ) {
        nextSettings = { ...nextSettings, notificationPermissionPrompted: true };
        await saveSettings({ notificationPermissionPrompted: true });
        if (
          isNotificationsSupported() &&
          nextPermission === NotificationPermissionState.Undetermined
        ) {
          nextPermission = await requestNotificationPermission();
        }
      }

      setLessons(loadedLessons);
      setProgress(loadedProgress);
      setSettings(nextSettings);
      setPermissionState(nextPermission);
      setHydrated(true);
    })();
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState !== 'active') {
        return;
      }
      void (async () => {
        const refreshedPermission = await getNotificationPermissionState();
        setPermissionState(refreshedPermission);

        setSettings((prev) => {
          const { reminders, changed } = disableExpiredOneTimeReminders(prev.reminders);
          if (!changed) {
            return prev;
          }
          void saveSettings({ reminders });
          return { ...prev, reminders };
        });
      })();
    });

    return () => {
      subscription.remove();
    };
  }, [hydrated]);

  const currentLesson = useMemo(
    () => resolveCurrentLesson(lessons, progress, settings.currentLessonId),
    [lessons, progress, settings.currentLessonId],
  );

  useEffect(() => {
    if (!hydrated || lessons.length === EMPTY_COUNT) {
      return;
    }
    const nextCurrentId = computeNextCurrentLessonId(
      lessons,
      progress,
      settings.currentLessonId,
    );
    if (nextCurrentId !== settings.currentLessonId) {
      setSettings((prev) => ({ ...prev, currentLessonId: nextCurrentId }));
      void saveSettings({ currentLessonId: nextCurrentId });
    }
  }, [hydrated, lessons, progress, settings.currentLessonId]);

  useEffect(() => {
    if (!hydrated || permissionState !== NotificationPermissionState.Granted) {
      return;
    }
    scheduleDebouncedReminderSync({
      reminders: settings.reminders,
      currentLesson,
      progress,
    });
  }, [hydrated, permissionState, settings.reminders, currentLesson, progress]);

  const allWords = useMemo(
    () => lessons.flatMap((lesson) => lesson.words),
    [lessons],
  );

  useEffect(() => {
    if (!hydrated || lessons.length === EMPTY_COUNT || !pendingTap) {
      return;
    }
    setPendingTap(null);
    if (handledTapIdRef.current === pendingTap.responseId) {
      return;
    }
    handledTapIdRef.current = pendingTap.responseId;

    if (pendingTap.target === NotificationTarget.CurrentLesson) {
      const matchedLesson =
        (pendingTap.lessonId
          ? lessons.find((item) => item.id === pendingTap.lessonId)
          : null) ?? currentLesson;
      if (matchedLesson) {
        setActiveScreen({
          kind: 'practice',
          title: matchedLesson.title,
          words: matchedLesson.words,
        });
        return;
      }
    }

    setActiveScreen({
      kind: 'practice',
      title: 'All Lessons',
      words: allWords,
    });
  }, [hydrated, lessons, pendingTap, currentLesson, allWords]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    const [loadedLessons, loadedProgress, loadedSettings] = await Promise.all([
      fetchAllLessons(),
      loadProgress(),
      loadSettings(),
    ]);
    setLessons(loadedLessons);
    setProgress(loadedProgress);
    setSettings(loadedSettings);
    setRefreshing(false);
  }, []);

  const handleToggleFurigana = useCallback((value: boolean) => {
    setSettings((prev) => ({ ...prev, showFurigana: value }));
    void saveSettings({ showFurigana: value });
  }, []);

  const handleSetCurrentLesson = useCallback((lesson: Lesson) => {
    setSettings((prev) => ({ ...prev, currentLessonId: lesson.id }));
    void saveSettings({ currentLessonId: lesson.id });
  }, []);

  const handleRemindersChange = useCallback(
    (nextReminders: PracticeReminder[]) => {
      setSettings((prev) => ({ ...prev, reminders: nextReminders }));
      void saveSettings({ reminders: nextReminders });
      if (
        nextReminders.some((item) => item.enabled) &&
        permissionState === NotificationPermissionState.Undetermined
      ) {
        void (async () => {
          const updated = await requestNotificationPermission();
          setPermissionState(updated);
        })();
      }
    },
    [permissionState],
  );

  const handleRequestPermission = useCallback(() => {
    void (async () => {
      const updated = await requestNotificationPermission();
      setPermissionState(updated);
    })();
  }, []);

  const markVisitedLessonIfActive = useCallback(
    (lesson: Lesson) => {
      if (isLessonCompleted(lesson, progress)) {
        return;
      }
      setSettings((prev) => {
        if (prev.currentLessonId === lesson.id) {
          return prev;
        }
        void saveSettings({ currentLessonId: lesson.id });
        return { ...prev, currentLessonId: lesson.id };
      });
    },
    [progress],
  );

  const handleSelectLesson = useCallback(
    (lesson: Lesson) => {
      markVisitedLessonIfActive(lesson);
      setActiveScreen({ kind: 'practice', title: lesson.title, words: lesson.words });
    },
    [markVisitedLessonIfActive],
  );

  const handlePracticeAll = useCallback(() => {
    setActiveScreen({
      kind: 'practice',
      title: 'All Lessons',
      words: allWords,
    });
  }, [allWords]);

  const handleViewLessonWords = useCallback(
    (lesson: Lesson) => {
      markVisitedLessonIfActive(lesson);
      setActiveScreen({
        kind: 'words',
        title: lesson.title,
        sections: [{ id: lesson.id, title: lesson.title, words: lesson.words }],
        showSectionHeaders: false,
      });
    },
    [markVisitedLessonIfActive],
  );

  const handleViewAllWords = useCallback(() => {
    setActiveScreen({
      kind: 'words',
      title: 'All Words',
      sections: lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        words: lesson.words,
      })),
      showSectionHeaders: true,
    });
  }, [lessons]);

  const handleOpenSettings = useCallback(() => {
    setActiveScreen({ kind: 'settings' });
  }, []);

  const handleBackToLessons = useCallback(() => {
    setActiveScreen({ kind: 'lessons' });
  }, []);

  const handleResetWord = useCallback((wordId: string) => {
    setProgress((prev) => {
      const next = resetWordProgress(prev, wordId);
      void saveProgress(next);
      return next;
    });
  }, []);

  if (activeScreen.kind === 'practice') {
    return (
      <>
        <StatusBar style="auto" />
        <PracticeScreen
          title={activeScreen.title}
          words={activeScreen.words}
          choicePool={activeScreen.words}
          progress={progress}
          showFurigana={settings.showFurigana}
          onProgressChange={setProgress}
          onBack={handleBackToLessons}
        />
      </>
    );
  }

  if (activeScreen.kind === 'words') {
    return (
      <>
        <StatusBar style="auto" />
        <WordsScreen
          title={activeScreen.title}
          sections={activeScreen.sections}
          showSectionHeaders={activeScreen.showSectionHeaders}
          progress={progress}
          showFurigana={settings.showFurigana}
          onResetWord={handleResetWord}
          onBack={handleBackToLessons}
        />
      </>
    );
  }

  if (activeScreen.kind === 'settings') {
    return (
      <>
        <StatusBar style="auto" />
        <SettingsScreen
          showFurigana={settings.showFurigana}
          reminders={settings.reminders}
          permissionState={permissionState}
          onToggleFurigana={handleToggleFurigana}
          onRemindersChange={handleRemindersChange}
          onRequestPermission={handleRequestPermission}
          onBack={handleBackToLessons}
        />
      </>
    );
  }

  return (
    <>
      <StatusBar style="auto" />
      <LessonsScreen
        lessons={lessons}
        progress={progress}
        currentLesson={currentLesson}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        onSelectLesson={handleSelectLesson}
        onSetCurrentLesson={handleSetCurrentLesson}
        onPracticeAll={handlePracticeAll}
        onViewLessonWords={handleViewLessonWords}
        onViewAllWords={handleViewAllWords}
        onOpenSettings={handleOpenSettings}
      />
    </>
  );
}
