import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { assetLessons } from './src/data/assetLessons';
import { E2EPresetBar } from './src/e2e/E2EPresetBar';
import {
  E2EChoiceDirection,
  E2EPreset,
  E2ESeedPayload,
  IS_E2E_ENABLED,
  buildE2ESeed,
  buildE2ESeedFromUrl,
} from './src/e2e/e2eHarness';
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
  const [e2eApplying, setE2eApplying] = useState(false);
  const [activeE2EPreset, setActiveE2EPreset] = useState<E2EPreset | null>(null);
  const [e2eSeedVersion, setE2eSeedVersion] = useState(0);
  const [pendingE2EUrl, setPendingE2EUrl] = useState<string | null>(null);
  const [forcedChoiceDirection, setForcedChoiceDirection] =
    useState<E2EChoiceDirection | null>(null);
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

  const applyE2ESeed = useCallback(async (seed: E2ESeedPayload): Promise<void> => {
    setActiveE2EPreset(null);
    setE2eApplying(true);
    await Promise.all([saveProgress(seed.progress), saveSettings(seed.settings)]);
    setProgress(seed.progress);
    setSettings(seed.settings);
    setForcedChoiceDirection(seed.forcedChoiceDirection);
    setE2eSeedVersion((prev) => prev + 1);
    setActiveScreen({ kind: 'lessons' });
    setE2eApplying(false);
    // Expose e2e-active-<preset> only after LessonsScreen commits its native touch responders
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setActiveE2EPreset(seed.preset);
      });
    });
  }, []);

  const applyE2EUrl = useCallback(
    async (url: string, loadedLessons: readonly Lesson[]): Promise<boolean> => {
      const seed = buildE2ESeedFromUrl(url, loadedLessons);
      if (!seed) {
        return false;
      }
      await applyE2ESeed(seed);
      return true;
    },
    [applyE2ESeed],
  );

  const handleSelectE2EPreset = useCallback(
    (preset: E2EPreset) => {
      if (!IS_E2E_ENABLED || lessons.length === EMPTY_COUNT) {
        return;
      }
      const seed = buildE2ESeed(preset, lessons);
      void applyE2ESeed(seed);
    },
    [applyE2ESeed, lessons],
  );

  useEffect(() => {
    void (async () => {
      const [
        loadedLessons,
        loadedProgress,
        loadedSettings,
        initialPermission,
        initialUrl,
      ] = await Promise.all([
        fetchAllLessons(),
        loadProgress(),
        loadSettings(),
        getNotificationPermissionState(),
        IS_E2E_ENABLED ? Linking.getInitialURL() : Promise.resolve(null),
      ]);

      const initialSeed =
        IS_E2E_ENABLED && initialUrl
          ? buildE2ESeedFromUrl(initialUrl, loadedLessons)
          : null;

      if (initialSeed) {
        await Promise.all([
          saveProgress(initialSeed.progress),
          saveSettings(initialSeed.settings),
        ]);
        setLessons(loadedLessons);
        setProgress(initialSeed.progress);
        setSettings(initialSeed.settings);
        setForcedChoiceDirection(initialSeed.forcedChoiceDirection);
        setActiveE2EPreset(initialSeed.preset);
        setPermissionState(initialPermission);
        setHydrated(true);
        return;
      }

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
    if (!IS_E2E_ENABLED) {
      return;
    }
    const subscription = Linking.addEventListener('url', (event) => {
      setPendingE2EUrl(event.url);
    });
    return () => {
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!IS_E2E_ENABLED || !hydrated || lessons.length === EMPTY_COUNT || !pendingE2EUrl) {
      return;
    }
    const urlToApply = pendingE2EUrl;
    setPendingE2EUrl(null);
    void applyE2EUrl(urlToApply, lessons);
  }, [applyE2EUrl, hydrated, lessons, pendingE2EUrl]);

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

  const renderScreen = () => {
    if (e2eApplying) {
      return null;
    }

    if (activeScreen.kind === 'practice') {
      return (
        <PracticeScreen
          title={activeScreen.title}
          words={activeScreen.words}
          choicePool={activeScreen.words}
          progress={progress}
          showFurigana={settings.showFurigana}
          forcedChoiceDirection={forcedChoiceDirection}
          onProgressChange={setProgress}
          onBack={handleBackToLessons}
        />
      );
    }

    if (activeScreen.kind === 'words') {
      return (
        <WordsScreen
          title={activeScreen.title}
          sections={activeScreen.sections}
          showSectionHeaders={activeScreen.showSectionHeaders}
          progress={progress}
          showFurigana={settings.showFurigana}
          onResetWord={handleResetWord}
          onBack={handleBackToLessons}
        />
      );
    }

    if (activeScreen.kind === 'settings') {
      return (
        <SettingsScreen
          showFurigana={settings.showFurigana}
          reminders={settings.reminders}
          permissionState={permissionState}
          onToggleFurigana={handleToggleFurigana}
          onRemindersChange={handleRemindersChange}
          onRequestPermission={handleRequestPermission}
          onBack={handleBackToLessons}
        />
      );
    }

    return (
      <LessonsScreen
        key={`lessons-${e2eSeedVersion}`}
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
    );
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <View style={styles.root}>
        <View style={styles.screenContainer}>{renderScreen()}</View>
        {IS_E2E_ENABLED && hydrated && lessons.length > EMPTY_COUNT && !e2eApplying && (
          <E2EPresetBar
            activePreset={activeE2EPreset}
            onSelectPreset={handleSelectE2EPreset}
          />
        )}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  screenContainer: {
    flex: 1,
  },
});
