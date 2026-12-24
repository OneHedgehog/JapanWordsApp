import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { JapaneseWord } from '../components/JapaneseWord';
import {
  buildChoices,
  checkRomajiAnswer,
  defaultProgress,
  pickNextWord,
  recordAnswer,
} from '../engine/learning';
import { saveProgress } from '../storage/progress';
import { Stage, WordEntry, WordProgress } from '../types';

const PROMOTION_STREAK = 3;
const REQUEUE_DELAY_CARDS = 2;
const CHOICE_DIRECTION_THRESHOLD = 0.5;

enum ChoiceDirection {
  JpToRu = 'jp-to-ru',
  RuToJp = 'ru-to-jp',
}

const STAGE_LABELS: Record<Stage, string> = {
  [Stage.MultipleChoice]: 'Stage 1 · Choice',
  [Stage.RomajiTyping]: 'Stage 2 · Romaji',
  [Stage.JapanesePronunciation]: 'Stage 3 · Pronunciation',
  [Stage.Mastered]: 'Mastered',
};

interface RequeueEntry {
  id: string;
  turnsLeft: number;
}

interface CardState {
  word: WordEntry;
  stage: Stage;
  direction: ChoiceDirection;
  choices: WordEntry[];
  selectedChoiceId: string | null;
  romajiInput: string;
  isCorrect: boolean | null;
}

interface PracticeScreenProps {
  title: string;
  words: WordEntry[];
  choicePool: WordEntry[];
  progress: Record<string, WordProgress>;
  showFurigana: boolean;
  onProgressChange: (nextProgress: Record<string, WordProgress>) => void;
  onBack: () => void;
}

function createCardState(
  word: WordEntry,
  progressMap: Record<string, WordProgress>,
  choicePool: WordEntry[],
): CardState {
  const wordProgress = progressMap[word.id] ?? defaultProgress();
  const direction =
    Math.random() < CHOICE_DIRECTION_THRESHOLD
      ? ChoiceDirection.JpToRu
      : ChoiceDirection.RuToJp;
  return {
    word,
    stage: wordProgress.stage,
    direction,
    choices: buildChoices(word, choicePool),
    selectedChoiceId: null,
    romajiInput: '',
    isCorrect: null,
  };
}

export function PracticeScreen({
  title,
  words,
  choicePool,
  progress,
  showFurigana,
  onProgressChange,
  onBack,
}: PracticeScreenProps) {
  const effectivePool = choicePool.length >= 4 ? choicePool : words;

  const [requeue, setRequeue] = useState<RequeueEntry[]>([]);
  const [card, setCard] = useState<CardState | null>(() => {
    const first = pickNextWord(words, progress);
    return first ? createCardState(first, progress, effectivePool) : null;
  });

  if (!card) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.topBar}>
          <Pressable
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            onPress={onBack}
          >
            <Text style={styles.backText}>← Back</Text>
          </Pressable>
          <Text style={styles.titleText} numberOfLines={1}>
            {title}
          </Text>
        </View>
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No words available in this lesson.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const liveProgress = progress[card.word.id] ?? defaultProgress();
  const answered = card.isCorrect !== null;

  const applyAnswer = (correct: boolean, selectedChoiceId: string | null) => {
    const currentWordProgress = progress[card.word.id] ?? defaultProgress();
    const updatedWordProgress = recordAnswer(currentWordProgress, correct);
    const nextProgress = {
      ...progress,
      [card.word.id]: updatedWordProgress,
    };

    onProgressChange(nextProgress);
    void saveProgress(nextProgress);

    if (!correct) {
      setRequeue((prev) => [
        ...prev.filter((entry) => entry.id !== card.word.id),
        { id: card.word.id, turnsLeft: REQUEUE_DELAY_CARDS },
      ]);
    }

    setCard((prev) =>
      prev
        ? {
            ...prev,
            selectedChoiceId,
            isCorrect: correct,
          }
        : null,
    );
  };

  const handleSelectChoice = (choice: WordEntry) => {
    if (answered) {
      return;
    }
    applyAnswer(choice.id === card.word.id, choice.id);
  };

  const handleSubmitRomaji = () => {
    if (answered || !card.romajiInput.trim()) {
      return;
    }
    applyAnswer(checkRomajiAnswer(card.word, card.romajiInput), null);
  };

  const handleNext = () => {
    const decremented = requeue.map((entry) => ({
      ...entry,
      turnsLeft: entry.turnsLeft - 1,
    }));
    const dueIds = decremented
      .filter((entry) => entry.turnsLeft <= 0)
      .map((entry) => entry.id);

    const nextWord = pickNextWord(words, progress, dueIds);
    if (!nextWord) {
      onBack();
      return;
    }

    setRequeue(decremented.filter((entry) => entry.id !== nextWord.id));
    setCard(createCardState(nextWord, progress, effectivePool));
  };

  const streakCount =
    liveProgress.stage === Stage.Mastered ? PROMOTION_STREAK : liveProgress.streak;

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.topBar}>
          <Pressable
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            onPress={onBack}
          >
            <Text style={styles.backText}>← Back</Text>
          </Pressable>

          <View style={styles.stageBadge}>
            <Text style={styles.stageBadgeText}>{STAGE_LABELS[liveProgress.stage]}</Text>
          </View>

          <View style={styles.streakDots}>
            {Array.from({ length: PROMOTION_STREAK }).map((_, index) => (
              <View
                key={index}
                style={[
                  styles.streakDot,
                  index < streakCount && styles.streakDotFilled,
                ]}
              />
            ))}
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.lessonTitle}>{title}</Text>

          {card.stage === Stage.MultipleChoice ? (
            <View style={styles.stageSection}>
              <View style={styles.promptCard}>
                {card.direction === ChoiceDirection.JpToRu ? (
                  <JapaneseWord word={card.word} showFurigana={showFurigana} />
                ) : (
                  <Text style={styles.russianPrompt}>{card.word.ru}</Text>
                )}
              </View>

              <View style={styles.choicesList}>
                {card.choices.map((choice) => {
                  const isSelected = card.selectedChoiceId === choice.id;
                  const isTarget = choice.id === card.word.id;
                  const showCorrect = answered && isTarget;
                  const showWrong = answered && isSelected && !isTarget;

                  return (
                    <Pressable
                      key={choice.id}
                      disabled={answered}
                      style={({ pressed }) => [
                        styles.choiceButton,
                        showCorrect && styles.choiceCorrect,
                        showWrong && styles.choiceWrong,
                        pressed && !answered && styles.pressed,
                      ]}
                      onPress={() => handleSelectChoice(choice)}
                    >
                      {card.direction === ChoiceDirection.JpToRu ? (
                        <Text
                          style={[
                            styles.choiceText,
                            showCorrect && styles.choiceTextCorrect,
                            showWrong && styles.choiceTextWrong,
                          ]}
                        >
                          {choice.ru}
                        </Text>
                      ) : (
                        <JapaneseWord
                          word={choice}
                          showFurigana={showFurigana}
                          showSpeaker={false}
                          compact
                        />
                      )}
                    </Pressable>
                  );
                })}
              </View>

              {answered && (
                <View style={styles.feedbackCard}>
                  <Text
                    style={[
                      styles.feedbackBanner,
                      card.isCorrect ? styles.feedbackCorrect : styles.feedbackWrong,
                    ]}
                  >
                    {card.isCorrect ? 'Correct!' : 'Incorrect'}
                  </Text>
                  {!card.isCorrect && (
                    <View style={styles.feedbackWord}>
                      <JapaneseWord word={card.word} showFurigana={showFurigana} />
                      <Text style={styles.feedbackSubtext}>
                        {card.word.romaji} · {card.word.ru}
                      </Text>
                    </View>
                  )}
                  <Pressable
                    style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                    onPress={handleNext}
                  >
                    <Text style={styles.primaryButtonText}>Next</Text>
                  </Pressable>
                </View>
              )}
            </View>
          ) : (
            <View style={styles.stageSection}>
              <View style={styles.promptCard}>
                <Text style={styles.russianPrompt}>{card.word.ru}</Text>
              </View>

              <TextInput
                style={styles.romajiInput}
                value={card.romajiInput}
                onChangeText={(text) =>
                  setCard((prev) => (prev ? { ...prev, romajiInput: text } : null))
                }
                placeholder="Type romaji..."
                placeholderTextColor="#9ca3af"
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                editable={!answered}
                returnKeyType="done"
                onSubmitEditing={handleSubmitRomaji}
              />

              {!answered ? (
                <Pressable
                  style={({ pressed }) => [
                    styles.primaryButton,
                    !card.romajiInput.trim() && styles.buttonDisabled,
                    pressed && card.romajiInput.trim() && styles.pressed,
                  ]}
                  disabled={!card.romajiInput.trim()}
                  onPress={handleSubmitRomaji}
                >
                  <Text style={styles.primaryButtonText}>Check</Text>
                </Pressable>
              ) : (
                <View style={styles.feedbackCard}>
                  <Text
                    style={[
                      styles.feedbackBanner,
                      card.isCorrect ? styles.feedbackCorrect : styles.feedbackWrong,
                    ]}
                  >
                    {card.isCorrect ? 'Correct!' : 'Incorrect'}
                  </Text>
                  <View style={styles.feedbackWord}>
                    <JapaneseWord word={card.word} showFurigana={showFurigana} />
                    <Text style={styles.feedbackSubtext}>{card.word.romaji}</Text>
                  </View>
                  <Pressable
                    style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                    onPress={handleNext}
                  >
                    <Text style={styles.primaryButtonText}>Next</Text>
                  </Pressable>
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f7',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    gap: 8,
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
  titleText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    textAlign: 'right',
  },
  stageBadge: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  stageBadgeText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1d4ed8',
  },
  streakDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  streakDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#e5e7eb',
  },
  streakDotFilled: {
    backgroundColor: '#10b981',
  },
  content: {
    padding: 16,
    gap: 16,
  },
  lessonTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6b7280',
    textAlign: 'center',
  },
  stageSection: {
    gap: 16,
  },
  promptCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    minHeight: 130,
    alignItems: 'center',
    justifyContent: 'center',
  },
  russianPrompt: {
    fontSize: 24,
    fontWeight: '600',
    color: '#111827',
    textAlign: 'center',
  },
  choicesList: {
    gap: 10,
  },
  choiceButton: {
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceCorrect: {
    borderColor: '#10b981',
    backgroundColor: '#ecfdf5',
  },
  choiceWrong: {
    borderColor: '#ef4444',
    backgroundColor: '#fef2f2',
  },
  choiceText: {
    fontSize: 17,
    fontWeight: '500',
    color: '#111827',
    textAlign: 'center',
  },
  choiceTextCorrect: {
    color: '#065f46',
    fontWeight: '600',
  },
  choiceTextWrong: {
    color: '#991b1b',
    fontWeight: '600',
  },
  romajiInput: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 18,
    color: '#111827',
  },
  primaryButton: {
    backgroundColor: '#2563eb',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  buttonDisabled: {
    backgroundColor: '#93c5fd',
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  feedbackCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    gap: 14,
  },
  feedbackBanner: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  feedbackCorrect: {
    color: '#059669',
  },
  feedbackWrong: {
    color: '#dc2626',
  },
  feedbackWord: {
    alignItems: 'center',
    gap: 6,
  },
  feedbackSubtext: {
    fontSize: 15,
    color: '#4b5563',
    textAlign: 'center',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyText: {
    fontSize: 16,
    color: '#6b7280',
  },
  pressed: {
    opacity: 0.75,
  },
});
