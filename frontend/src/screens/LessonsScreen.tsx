import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppState } from '../context/AppStateContext';
import { IS_E2E_ENABLED } from '../e2e/e2eHarness';
import {
  countLessonMastered,
  isLessonCompleted,
  resolveCurrentLesson,
} from '../engine/currentLesson';
import { FULL_PERCENT } from '../engine/learning';
import { RootStackParamList } from '../navigation/types';
import { Lesson } from '../types';

const EMPTY_COUNT = 0;

export function LessonsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList, 'Lessons'>>();
  const {
    lessons,
    progress,
    currentLesson: currentLessonProp,
    refreshing,
    e2eSeedVersion,
    onRefresh,
    onSetCurrentLesson,
    onMarkVisitedLessonIfActive,
  } = useAppState();

  const onSelectLesson = (lesson: Lesson) => {
    onMarkVisitedLessonIfActive(lesson);
    navigation.navigate('Practice', { mode: 'lesson', lessonId: lesson.id });
  };

  const onPracticeAll = () => {
    navigation.navigate('Practice', { mode: 'all' });
  };

  const onViewLessonWords = (lesson: Lesson) => {
    onMarkVisitedLessonIfActive(lesson);
    navigation.navigate('Words', { mode: 'lesson', lessonId: lesson.id });
  };

  const onViewAllWords = () => {
    navigation.navigate('Words', { mode: 'all' });
  };

  const onOpenSettings = () => {
    navigation.navigate('Settings');
  };
  const activeLesson =
    currentLessonProp !== undefined
      ? currentLessonProp
      : resolveCurrentLesson(lessons, progress, null);

  const totalWords = lessons.reduce((sum, lesson) => sum + lesson.words.length, EMPTY_COUNT);
  const totalMastered = lessons.reduce(
    (sum, lesson) => sum + countLessonMastered(lesson, progress),
    EMPTY_COUNT,
  );

  const renderCurrentLessonHero = () => {
    if (lessons.length === EMPTY_COUNT) {
      return null;
    }

    if (!activeLesson) {
      return (
        <View
          testID="current-lesson-hero"
          style={[styles.heroCard, styles.heroCardCompleted]}
        >
          <Text style={[styles.heroEyebrow, styles.heroEyebrowCompleted]}>
            CURRENT LESSON
          </Text>
          <Text testID="current-lesson-title" style={styles.heroTitle}>
            All Lessons Completed ✓
          </Text>
          <Text style={styles.heroSubtitle}>
            {totalMastered} / {totalWords} mastered · Ready for review
          </Text>
          <View style={styles.progressRow}>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${FULL_PERCENT}%` }]} />
            </View>
            <Text style={[styles.progressPercent, styles.progressPercentCompleted]}>
              {FULL_PERCENT}%
            </Text>
          </View>
          <Pressable
            testID="current-lesson-cta"
            style={({ pressed }) => [styles.heroButton, pressed && styles.pressed]}
            onPress={onPracticeAll}
            accessibilityRole="button"
          >
            <Text style={styles.heroButtonText}>Review All Lessons</Text>
          </Pressable>
        </View>
      );
    }

    const total = activeLesson.words.length;
    const mastered = countLessonMastered(activeLesson, progress);
    const remaining = Math.max(total - mastered, EMPTY_COUNT);
    const percent = total > EMPTY_COUNT ? Math.round((mastered / total) * FULL_PERCENT) : EMPTY_COUNT;

    return (
      <View testID="current-lesson-hero" style={styles.heroCard}>
        <Text style={styles.heroEyebrow}>CURRENT LESSON</Text>
        <Text testID="current-lesson-title" style={styles.heroTitle}>
          {activeLesson.title}
        </Text>
        <Text testID="current-lesson-subtitle" style={styles.heroSubtitle}>
          {mastered} / {total} mastered · {remaining} left
        </Text>
        <View style={styles.progressRow}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFillCurrent, { width: `${percent}%` }]} />
          </View>
          <Text style={styles.progressPercent}>{percent}%</Text>
        </View>
        <Pressable
          testID="current-lesson-cta"
          style={({ pressed }) => [styles.heroButton, pressed && styles.pressed]}
          onPress={() => onSelectLesson(activeLesson)}
          accessibilityRole="button"
        >
          <Text style={styles.heroButtonText}>Continue Practice</Text>
        </Pressable>
      </View>
    );
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text testID="home-app-title" style={styles.appTitle}>
          Japanese Words
        </Text>
        <Pressable
          testID="home-settings-button"
          style={({ pressed }) => [styles.settingsButton, pressed && styles.pressed]}
          onPress={onOpenSettings}
          accessibilityRole="button"
          accessibilityLabel="Open Settings"
        >
          <Text style={styles.settingsButtonText}>Settings</Text>
        </Pressable>
      </View>

      {renderCurrentLessonHero()}

      <Pressable
        testID="practice-all-button"
        style={({ pressed }) => [styles.practiceAllButton, pressed && styles.pressed]}
        onPress={onPracticeAll}
      >
        <Text style={styles.practiceAllText}>Practice All Lessons</Text>
      </Pressable>
      <Pressable
        testID="all-words-button"
        style={({ pressed }) => [styles.allWordsButton, pressed && styles.pressed]}
        onPress={onViewAllWords}
      >
        <Text style={styles.allWordsText}>
          All Words · {totalMastered} / {totalWords} mastered
        </Text>
      </Pressable>
    </View>
  );

  const renderLesson = ({ item }: { item: Lesson }) => {
    const total = item.words.length;
    const mastered = countLessonMastered(item, progress);
    const isCompleted = isLessonCompleted(item, progress);
    const isCurrent = activeLesson?.id === item.id;
    const remaining = Math.max(total - mastered, EMPTY_COUNT);
    const percent =
      total > EMPTY_COUNT ? Math.round((mastered / total) * FULL_PERCENT) : EMPTY_COUNT;

    return (
      <View
        testID={`lesson-card-${item.id}`}
        collapsable={false}
        style={[
          styles.card,
          isCompleted && styles.cardCompleted,
          isCurrent && styles.cardCurrent,
        ]}
      >
        <Pressable
          testID={`lesson-open-${item.id}`}
          style={({ pressed }) => [styles.cardBody, pressed && styles.pressed]}
          onPress={() => onSelectLesson(item)}
        >
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{item.title}</Text>
            {isCurrent ? (
              <View testID={`lesson-badge-${item.id}`} style={styles.currentBadge}>
                <Text style={styles.currentBadgeText}>Current</Text>
              </View>
            ) : (
              isCompleted && (
                <View testID={`lesson-badge-${item.id}`} style={styles.completedBadge}>
                  <Text style={styles.completedBadgeText}>Completed ✓</Text>
                </View>
              )
            )}
          </View>
          <Text testID={`lesson-subtitle-${item.id}`} style={styles.cardSubtitle}>
            {isCompleted
              ? `${mastered} / ${total} mastered · Tap to review`
              : `${mastered} / ${total} mastered · ${remaining} left`}
          </Text>
          <View style={styles.progressRow}>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${percent}%` }]} />
            </View>
            <Text
              style={[
                styles.progressPercent,
                isCompleted && styles.progressPercentCompleted,
              ]}
            >
              {percent}%
            </Text>
          </View>
        </Pressable>

        <View style={styles.cardFooter}>
          {!isCurrent && !isCompleted ? (
            <Pressable
              testID={`lesson-set-current-${item.id}`}
              hitSlop={8}
              style={({ pressed }) => [styles.setCurrentButton, pressed && styles.pressed]}
              onPress={() => onSetCurrentLesson?.(item)}
              accessibilityRole="button"
            >
              <Text style={styles.setCurrentButtonText}>Set as current</Text>
            </Pressable>
          ) : (
            <View />
          )}
          <Pressable
            testID={`lesson-view-words-${item.id}`}
            hitSlop={8}
            style={({ pressed }) => [styles.wordsButton, pressed && styles.pressed]}
            onPress={() => onViewLessonWords(item)}
          >
            <Text style={styles.wordsButtonText}>View words ›</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView
      edges={IS_E2E_ENABLED ? ['top', 'left', 'right'] : undefined}
      style={styles.container}
    >
      <FlatList
        key={`lessons-${e2eSeedVersion}`}
        testID="lessons-flat-list"
        data={lessons}
        keyExtractor={(item) => item.id}
        renderItem={renderLesson}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={!IS_E2E_ENABLED}
        showsHorizontalScrollIndicator={!IS_E2E_ENABLED}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f7',
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  header: {
    marginBottom: 8,
    gap: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  appTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111827',
  },
  settingsButton: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  settingsButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  heroCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    gap: 10,
    borderWidth: 1.5,
    borderColor: '#93c5fd',
  },
  heroCardCompleted: {
    borderColor: '#a7f3d0',
  },
  heroEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: '#2563eb',
  },
  heroEyebrowCompleted: {
    color: '#059669',
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: '700',
    color: '#111827',
  },
  heroSubtitle: {
    fontSize: 14,
    color: '#6b7280',
  },
  heroButton: {
    backgroundColor: '#2563eb',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 2,
  },
  heroButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  practiceAllButton: {
    backgroundColor: '#eff6ff',
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    alignItems: 'center',
  },
  practiceAllText: {
    color: '#1d4ed8',
    fontSize: 15,
    fontWeight: '600',
  },
  allWordsButton: {
    backgroundColor: '#ffffff',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    alignItems: 'center',
  },
  allWordsText: {
    color: '#374151',
    fontSize: 15,
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  cardCompleted: {
    borderColor: '#a7f3d0',
  },
  cardCurrent: {
    borderColor: '#60a5fa',
  },
  cardBody: {
    padding: 16,
    gap: 8,
  },
  cardFooter: {
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  setCurrentButton: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  setCurrentButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4b5563',
  },
  wordsButton: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  wordsButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2563eb',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  currentBadge: {
    flexShrink: 0,
    backgroundColor: '#dbeafe',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  currentBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  completedBadge: {
    flexShrink: 0,
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  completedBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
  },
  cardSubtitle: {
    fontSize: 14,
    color: '#6b7280',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  progressTrack: {
    flex: 1,
    height: 8,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#10b981',
    borderRadius: 4,
  },
  progressFillCurrent: {
    height: '100%',
    backgroundColor: '#2563eb',
    borderRadius: 4,
  },
  progressPercent: {
    minWidth: 38,
    fontSize: 12,
    fontWeight: '600',
    color: '#4b5563',
    textAlign: 'right',
  },
  progressPercentCompleted: {
    color: '#059669',
  },
  pressed: {
    opacity: 0.75,
  },
});
