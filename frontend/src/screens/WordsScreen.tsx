import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { JapaneseWord } from '../components/JapaneseWord';
import { useAppState } from '../context/AppStateContext';
import { IS_E2E_ENABLED } from '../e2e/e2eHarness';
import {
  FULL_PERCENT,
  defaultProgress,
  isWordIntroduced,
  wordMasteryPercent,
} from '../engine/learning';
import { RootStackParamList } from '../navigation/types';
import { Stage, WordEntry, WordProgress } from '../types';

const SINGLE_SECTION_COUNT = 1;

enum WordFilter {
  All = 'all',
  Mastered = 'mastered',
  InProgress = 'in-progress',
}

const STAGE_BADGE_LABELS: Record<Stage, string> = {
  [Stage.MultipleChoice]: 'Choice',
  [Stage.RomajiTyping]: 'Romaji',
  [Stage.JapanesePronunciation]: 'Pronunciation',
  [Stage.Mastered]: 'Mastered ✓',
};

export interface WordSection {
  id: string;
  title: string;
  words: WordEntry[];
}

interface RenderedWordSection {
  id: string;
  title: string;
  totalCount: number;
  masteredCount: number;
  matchingCount: number;
  isExpanded: boolean;
  data: WordEntry[];
}

function isWordUntouched(wordProgress: WordProgress): boolean {
  return !isWordIntroduced(wordProgress);
}

function buildInitialExpanded(
  sections: WordSection[],
  defaultExpanded: boolean,
): Record<string, boolean> {
  const initial: Record<string, boolean> = {};
  for (const section of sections) {
    initial[section.id] = defaultExpanded;
  }
  return initial;
}

export function WordsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList, 'Words'>>();
  const route = useRoute<RouteProp<RootStackParamList, 'Words'>>();
  const { lessons, progress, settings, onResetWord } = useAppState();
  const showFurigana = settings.showFurigana;

  const { title, sections, showSectionHeaders } = useMemo(() => {
    if (route.params.mode === 'lesson') {
      const { lessonId } = route.params;
      const matched = lessons.find((item) => item.id === lessonId);
      if (matched) {
        return {
          title: matched.title,
          sections: [{ id: matched.id, title: matched.title, words: matched.words }],
          showSectionHeaders: false,
        };
      }
      return { title: '', sections: [] as WordSection[], showSectionHeaders: false };
    }
    return {
      title: 'All Words',
      sections: lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        words: lesson.words,
      })),
      showSectionHeaders: true,
    };
  }, [route.params, lessons]);
  const [filter, setFilter] = useState<WordFilter>(WordFilter.All);
  const defaultExpanded = !showSectionHeaders || sections.length <= SINGLE_SECTION_COUNT;
  const [expandedById, setExpandedById] = useState<Record<string, boolean>>(() =>
    buildInitialExpanded(sections, defaultExpanded),
  );

  useEffect(() => {
    setExpandedById(buildInitialExpanded(sections, defaultExpanded));
  }, [sections, defaultExpanded]);

  const counts = useMemo(() => {
    let all = 0;
    let mastered = 0;
    for (const section of sections) {
      all += section.words.length;
      for (const word of section.words) {
        if (progress[word.id]?.stage === Stage.Mastered) {
          mastered += 1;
        }
      }
    }
    return {
      all,
      mastered,
      inProgress: all - mastered,
    };
  }, [sections, progress]);

  const renderedSections = useMemo<RenderedWordSection[]>(() => {
    const result: RenderedWordSection[] = [];
    for (const section of sections) {
      const masteredCount = section.words.filter(
        (word) => progress[word.id]?.stage === Stage.Mastered,
      ).length;

      let matchingWords = section.words;
      if (filter === WordFilter.Mastered) {
        matchingWords = section.words.filter(
          (word) => progress[word.id]?.stage === Stage.Mastered,
        );
      } else if (filter === WordFilter.InProgress) {
        matchingWords = section.words.filter(
          (word) => progress[word.id]?.stage !== Stage.Mastered,
        );
      }

      if (matchingWords.length === 0) {
        continue;
      }

      const isExpanded = !showSectionHeaders || (expandedById[section.id] ?? defaultExpanded);
      result.push({
        id: section.id,
        title: section.title,
        totalCount: section.words.length,
        masteredCount,
        matchingCount: matchingWords.length,
        isExpanded,
        data: isExpanded ? matchingWords : [],
      });
    }
    return result;
  }, [sections, progress, filter, showSectionHeaders, expandedById, defaultExpanded]);

  const allVisibleExpanded =
    renderedSections.length > 0 && renderedSections.every((section) => section.isExpanded);

  const handleToggleSection = (sectionId: string) => {
    setExpandedById((prev) => ({
      ...prev,
      [sectionId]: !(prev[sectionId] ?? defaultExpanded),
    }));
  };

  const handleToggleAllSections = () => {
    const nextExpanded = !allVisibleExpanded;
    setExpandedById((prev) => {
      const updated = { ...prev };
      for (const section of renderedSections) {
        updated[section.id] = nextExpanded;
      }
      return updated;
    });
  };

  const filterOptions: { key: WordFilter; label: string }[] = [
    { key: WordFilter.All, label: `All (${counts.all})` },
    { key: WordFilter.Mastered, label: `Mastered (${counts.mastered})` },
    { key: WordFilter.InProgress, label: `In Progress (${counts.inProgress})` },
  ];

  const renderEmptyState = () => {
    let message = 'No words available.';
    if (filter === WordFilter.Mastered) {
      message = 'No mastered words yet. Practice to master your first word!';
    } else if (filter === WordFilter.InProgress) {
      message = 'All words mastered! 🎉';
    }
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyStateText}>{message}</Text>
      </View>
    );
  };

  const renderSectionHeader = ({ section }: { section: RenderedWordSection }) => {
    if (!showSectionHeaders) {
      return null;
    }
    const chevron = section.isExpanded ? '▾' : '▸';
    const sectionPercent =
      section.totalCount > 0
        ? Math.round((section.masteredCount / section.totalCount) * FULL_PERCENT)
        : 0;
    const isSectionCompleted =
      section.totalCount > 0 && section.masteredCount === section.totalCount;
    const metaLabel =
      filter === WordFilter.All
        ? `${section.masteredCount}/${section.totalCount} mastered`
        : `${section.matchingCount} · ${section.masteredCount}/${section.totalCount}`;

    return (
      <Pressable
        testID={`words-section-${section.id}`}
        style={({ pressed }) => [
          styles.sectionHeader,
          isSectionCompleted && styles.sectionHeaderCompleted,
          pressed && styles.pressed,
        ]}
        onPress={() => handleToggleSection(section.id)}
        accessibilityRole="button"
        accessibilityState={{ expanded: section.isExpanded }}
      >
        <View style={styles.sectionHeaderTop}>
          <Text style={styles.sectionChevron}>{chevron}</Text>
          <Text style={styles.sectionTitle} numberOfLines={1}>
            {section.title}
          </Text>
          <View style={styles.sectionCountBadge}>
            <Text style={styles.sectionCountText}>{metaLabel}</Text>
          </View>
        </View>
        <View style={styles.sectionProgressRow}>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                isSectionCompleted && styles.progressFillMastered,
                { width: `${sectionPercent}%` },
              ]}
            />
          </View>
          <Text
            style={[
              styles.percentText,
              isSectionCompleted && styles.percentTextMastered,
            ]}
          >
            {sectionPercent}%
          </Text>
        </View>
      </Pressable>
    );
  };

  const renderWord = ({ item }: { item: WordEntry }) => {
    const wordProgress = progress[item.id] ?? defaultProgress();
    const percent = wordMasteryPercent(wordProgress);
    const isMastered = wordProgress.stage === Stage.Mastered;
    const isNew = isWordUntouched(wordProgress);
    const badgeLabel = isNew ? 'New' : STAGE_BADGE_LABELS[wordProgress.stage];

    return (
      <View
        testID={`word-card-${item.id}`}
        collapsable={false}
        style={[styles.wordCard, isMastered && styles.wordCardMastered]}
      >
        <View style={styles.wordHeader}>
          <View style={styles.japaneseContainer}>
            <JapaneseWord
              word={item}
              showFurigana={showFurigana}
              compact
              align="left"
            />
          </View>
          <View
            testID={`word-badge-${item.id}`}
            style={[
              styles.badge,
              isMastered
                ? styles.badgeMastered
                : isNew
                  ? styles.badgeNew
                  : styles.badgeLearning,
            ]}
          >
            <Text
              testID={`word-badge-text-${item.id}`}
              style={[
                styles.badgeText,
                isMastered
                  ? styles.badgeTextMastered
                  : isNew
                    ? styles.badgeTextNew
                    : styles.badgeTextLearning,
              ]}
            >
              {badgeLabel}
            </Text>
          </View>
        </View>

        <Text style={styles.translationText}>{item.ru}</Text>
        <Text style={styles.romajiText}>{item.romaji}</Text>

        <View style={styles.progressRow}>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                isMastered && styles.progressFillMastered,
                { width: `${percent}%` },
              ]}
            />
          </View>
          <Text
            testID={`word-percent-${item.id}`}
            style={[
              styles.percentText,
              isMastered && styles.percentTextMastered,
            ]}
          >
            {percent}%
          </Text>
        </View>

        {isMastered && (
          <View style={styles.cardActions}>
            <Pressable
              testID={`word-reset-${item.id}`}
              hitSlop={8}
              style={({ pressed }) => [
                styles.resetButton,
                pressed && styles.pressed,
              ]}
              onPress={() => onResetWord(item.id)}
              accessibilityRole="button"
              accessibilityLabel={`Reset mastery for ${item.kana}`}
            >
              <Text style={styles.resetButtonText}>↺ Reset</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: true,
      headerBackVisible: false,
      headerStyle: { backgroundColor: '#ffffff' },
      headerLeft: () => (
        <Pressable
          testID="words-back-button"
          hitSlop={8}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
        >
          <Text style={styles.backText}>← Back</Text>
        </Pressable>
      ),
      headerTitle: () => (
        <View style={styles.headerTitleBlock}>
          <Text testID="words-title" style={styles.titleText} numberOfLines={1}>
            {title}
          </Text>
          <Text testID="words-summary-count" style={styles.summaryText}>
            {counts.mastered} / {counts.all} mastered
          </Text>
        </View>
      ),
    });
  }, [navigation, title, counts.mastered, counts.all]);

  return (
    <SafeAreaView
      edges={IS_E2E_ENABLED ? ['left', 'right'] : ['left', 'right', 'bottom']}
      style={styles.container}
    >
      <View style={styles.filterBar}>
        {filterOptions.map((option) => {
          const active = filter === option.key;
          return (
            <Pressable
              key={option.key}
              testID={`words-filter-${option.key}`}
              style={({ pressed }) => [
                styles.filterTab,
                active && styles.filterTabActive,
                pressed && styles.pressed,
              ]}
              onPress={() => setFilter(option.key)}
            >
              <Text
                style={[
                  styles.filterTabText,
                  active && styles.filterTabTextActive,
                ]}
                numberOfLines={1}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {showSectionHeaders && renderedSections.length > SINGLE_SECTION_COUNT && (
        <View style={styles.sectionControlsBar}>
          <Text testID="words-sections-count" style={styles.sectionControlsCount}>
            {renderedSections.length} lessons
          </Text>
          <Pressable
            testID="words-toggle-all-sections"
            style={({ pressed }) => [
              styles.sectionControlsButton,
              pressed && styles.pressed,
            ]}
            onPress={handleToggleAllSections}
          >
            <Text style={styles.sectionControlsButtonText}>
              {allVisibleExpanded ? 'Collapse All' : 'Expand All'}
            </Text>
          </Pressable>
        </View>
      )}

      <SectionList
        testID="words-section-list"
        sections={renderedSections}
        keyExtractor={(item) => item.id}
        renderItem={renderWord}
        renderSectionHeader={renderSectionHeader}
        ListEmptyComponent={renderEmptyState}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={!IS_E2E_ENABLED}
        showsHorizontalScrollIndicator={!IS_E2E_ENABLED}
        contentContainerStyle={styles.listContent}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f7',
  },
  backButton: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  backText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2563eb',
  },
  headerTitleBlock: {
    alignItems: Platform.OS === 'ios' ? 'center' : 'flex-start',
  },
  titleText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  summaryText: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 1,
  },
  filterBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    gap: 8,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
  },
  filterTabActive: {
    backgroundColor: '#2563eb',
  },
  filterTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4b5563',
  },
  filterTabTextActive: {
    color: '#ffffff',
  },
  sectionControlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#f9fafb',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  sectionControlsCount: {
    fontSize: 13,
    fontWeight: '500',
    color: '#6b7280',
  },
  sectionControlsButton: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  sectionControlsButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2563eb',
  },
  listContent: {
    padding: 16,
    paddingBottom: 24,
  },
  sectionHeader: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    marginBottom: 10,
    gap: 8,
  },
  sectionHeaderCompleted: {
    borderColor: '#a7f3d0',
  },
  sectionHeaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sectionChevron: {
    fontSize: 14,
    fontWeight: '700',
    color: '#4b5563',
    width: 14,
    textAlign: 'center',
  },
  sectionTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  sectionCountBadge: {
    flexShrink: 0,
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  sectionCountText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4b5563',
  },
  wordCard: {
    backgroundColor: '#ffffff',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 6,
    marginBottom: 10,
  },
  wordCardMastered: {
    borderColor: '#a7f3d0',
  },
  wordHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  japaneseContainer: {
    flex: 1,
  },
  badge: {
    flexShrink: 0,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeMastered: {
    backgroundColor: '#ecfdf5',
  },
  badgeLearning: {
    backgroundColor: '#eff6ff',
  },
  badgeNew: {
    backgroundColor: '#f3f4f6',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  badgeTextMastered: {
    color: '#059669',
  },
  badgeTextLearning: {
    color: '#1d4ed8',
  },
  badgeTextNew: {
    color: '#6b7280',
  },
  translationText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#111827',
  },
  romajiText: {
    fontSize: 13,
    color: '#6b7280',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    backgroundColor: '#e5e7eb',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#2563eb',
    borderRadius: 3,
  },
  progressFillMastered: {
    backgroundColor: '#10b981',
  },
  percentText: {
    minWidth: 38,
    fontSize: 12,
    fontWeight: '600',
    color: '#4b5563',
    textAlign: 'right',
  },
  percentTextMastered: {
    color: '#059669',
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  resetButton: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  resetButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#b91c1c',
  },
  emptyState: {
    paddingVertical: 48,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  emptyStateText: {
    fontSize: 15,
    color: '#6b7280',
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.75,
  },
});
