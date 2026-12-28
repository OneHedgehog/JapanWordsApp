import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppStateProvider } from './src/context/AppStateContext';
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
import { RootStackParamList, navigationRef } from './src/navigation/types';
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
import { WordsScreen } from './src/screens/WordsScreen';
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
  WordProgress,
} from './src/types';

const EMPTY_COUNT = 0;

const Stack = createNativeStackNavigator<RootStackParamList>();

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
  const [navReady, setNavReady] = useState(false);
  const [e2eApplying, setE2eApplying] = useState(false);
  const [activeE2EPreset, setActiveE2EPreset] = useState<E2EPreset | null>(null);
  const [e2eSeedVersion, setE2eSeedVersion] = useState(0);
  const [pendingE2EUrl, setPendingE2EUrl] = useState<string | null>(null);
  const [forcedChoiceDirection, setForcedChoiceDirection] =
    useState<E2EChoiceDirection | null>(null);
  const [refreshing, setRefreshing] = useState(false);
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
    if (navigationRef.isReady()) {
      navigationRef.reset({
        index: 0,
        routes: [{ name: 'Lessons' }],
      });
    }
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
    if (
      !hydrated ||
      !navReady ||
      !navigationRef.isReady() ||
      lessons.length === EMPTY_COUNT ||
      !pendingTap
    ) {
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
        navigationRef.navigate('Practice', {
          mode: 'lesson',
          lessonId: matchedLesson.id,
        });
        return;
      }
    }

    navigationRef.navigate('Practice', { mode: 'all' });
  }, [hydrated, navReady, lessons, pendingTap, currentLesson]);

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

  const handleResetWord = useCallback((wordId: string) => {
    setProgress((prev) => {
      const next = resetWordProgress(prev, wordId);
      void saveProgress(next);
      return next;
    });
  }, []);

  const appStateValue = useMemo(
    () => ({
      lessons,
      allWords,
      progress,
      settings,
      currentLesson,
      permissionState,
      refreshing,
      forcedChoiceDirection,
      e2eSeedVersion,
      setProgress,
      onRefresh: handleRefresh,
      onToggleFurigana: handleToggleFurigana,
      onSetCurrentLesson: handleSetCurrentLesson,
      onMarkVisitedLessonIfActive: markVisitedLessonIfActive,
      onRemindersChange: handleRemindersChange,
      onRequestPermission: handleRequestPermission,
      onResetWord: handleResetWord,
    }),
    [
      lessons,
      allWords,
      progress,
      settings,
      currentLesson,
      permissionState,
      refreshing,
      forcedChoiceDirection,
      e2eSeedVersion,
      handleRefresh,
      handleToggleFurigana,
      handleSetCurrentLesson,
      markVisitedLessonIfActive,
      handleRemindersChange,
      handleRequestPermission,
      handleResetWord,
    ],
  );

  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <AppStateProvider value={appStateValue}>
        <View style={styles.root}>
          <View style={styles.screenContainer}>
            <NavigationContainer
              ref={navigationRef}
              onReady={() => setNavReady(true)}
            >
              <Stack.Navigator initialRouteName="Lessons">
                <Stack.Screen
                  name="Lessons"
                  component={LessonsScreen}
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="Practice"
                  component={PracticeScreen}
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="Words"
                  component={WordsScreen}
                  options={{ headerShown: true }}
                />
                <Stack.Screen
                  name="Settings"
                  component={SettingsScreen}
                  options={{ headerShown: true }}
                />
              </Stack.Navigator>
            </NavigationContainer>
          </View>
          {IS_E2E_ENABLED && hydrated && lessons.length > EMPTY_COUNT && !e2eApplying && (
            <E2EPresetBar
              activePreset={activeE2EPreset}
              onSelectPreset={handleSelectE2EPreset}
            />
          )}
        </View>
      </AppStateProvider>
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
