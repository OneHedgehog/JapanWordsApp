import React from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Lesson, Stage, WordProgress } from '../types';

const FULL_PERCENT = 100;

interface LessonsScreenProps {
  lessons: Lesson[];
  progress: Record<string, WordProgress>;
  showFurigana: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onToggleFurigana: (value: boolean) => void;
  onSelectLesson: (lesson: Lesson) => void;
  onPracticeAll: () => void;
}

function countMastered(lesson: Lesson, progress: Record<string, WordProgress>): number {
  return lesson.words.filter((word) => progress[word.id]?.stage === Stage.Mastered).length;
}

export function LessonsScreen({
  lessons,
  progress,
  showFurigana,
  refreshing,
  onRefresh,
  onToggleFurigana,
  onSelectLesson,
  onPracticeAll,
}: LessonsScreenProps) {
  const renderHeader = () => (
    <View style={styles.header}>
      <Text style={styles.appTitle}>Japanese Words</Text>
      <View style={styles.toggleRow}>
        <Text style={styles.toggleLabel}>Show Furigana</Text>
        <Switch value={showFurigana} onValueChange={onToggleFurigana} />
      </View>
      <Pressable
        style={({ pressed }) => [styles.practiceAllButton, pressed && styles.pressed]}
        onPress={onPracticeAll}
      >
        <Text style={styles.practiceAllText}>Practice All Lessons</Text>
      </Pressable>
    </View>
  );

  const renderLesson = ({ item }: { item: Lesson }) => {
    const total = item.words.length;
    const mastered = countMastered(item, progress);
    const isCompleted = total > 0 && mastered === total;
    const remaining = Math.max(total - mastered, 0);
    const ratio = total > 0 ? mastered / total : 0;

    return (
      <Pressable
        style={({ pressed }) => [
          styles.card,
          isCompleted && styles.cardCompleted,
          pressed && styles.pressed,
        ]}
        onPress={() => onSelectLesson(item)}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>{item.title}</Text>
          {isCompleted && (
            <View style={styles.completedBadge}>
              <Text style={styles.completedBadgeText}>Completed ✓</Text>
            </View>
          )}
        </View>
        <Text style={styles.cardSubtitle}>
          {isCompleted
            ? `${mastered} / ${total} mastered · Tap to review`
            : `${mastered} / ${total} mastered · ${remaining} left`}
        </Text>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${ratio * FULL_PERCENT}%` }]} />
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={lessons}
        keyExtractor={(item) => item.id}
        renderItem={renderLesson}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f7',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0,
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  header: {
    marginBottom: 8,
    gap: 12,
  },
  appTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111827',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  toggleLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#111827',
  },
  practiceAllButton: {
    backgroundColor: '#2563eb',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  practiceAllText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 8,
  },
  cardCompleted: {
    borderColor: '#a7f3d0',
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
  progressTrack: {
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
  pressed: {
    opacity: 0.75,
  },
});
