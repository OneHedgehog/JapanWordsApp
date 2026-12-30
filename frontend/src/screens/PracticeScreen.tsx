import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { JapaneseWord, speakJapaneseWord } from '../components/JapaneseWord';
import { SpeechInput } from '../components/SpeechInput';
import { useAppState } from '../context/AppStateContext';
import { E2EChoiceDirection, IS_E2E_ENABLED } from '../e2e/e2eHarness';
import {
  KanaDiffKind,
  KanaScript,
  PROMOTION_STREAK,
  RECENT_WORD_COOLDOWN,
  SESSION_TARGET_CARDS,
  buildChoices,
  buildKanaDiff,
  checkRomajiAnswer,
  checkSpeechCandidates,
  convertRomajiInput,
  countRemainingLessonSteps,
  defaultProgress,
  demoteMasteredWord,
  finalizeRomajiInput,
  isWordIntroduced,
  markWordIntroduced,
  pickNextWord,
  recordAnswer,
  resolveSpokenTranscript,
} from '../engine/learning';
import { RootStackParamList } from '../navigation/types';
import { saveProgress } from '../storage/progress';
import { Stage, WordEntry, WordProgress } from '../types';

const REQUEUE_DELAY_CARDS = 2;
const CHOICE_DIRECTION_THRESHOLD = 0.5;
const SECONDS_PER_CARD_ESTIMATE = 8;
const SECONDS_PER_MINUTE = 60;
const MIN_CHOICES_POOL_SIZE = 4;
const FULL_PERCENT = 100;

const INTRO_STAGE_LABEL = 'New Word';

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
  isIntro: boolean;
  direction: ChoiceDirection;
  choices: WordEntry[];
  selectedChoiceId: string | null;
  demotedChoice: WordEntry | null;
  romajiInput: string;
  kanaScript: KanaScript;
  useTypingFallback: boolean;
  heardTranscript: string;
  heardKana: string;
  isCorrect: boolean | null;
  answerRevealed: boolean;
}

interface SessionState {
  isReviewSession: boolean;
  isFinalStretch: boolean;
  sessionTarget: number;
  completedCards: number;
  unresolvedIds: string[];
  requeue: RequeueEntry[];
  recentIds: string[];
  masteredAtStart: number;
  sessionFinished: boolean;
  card: CardState | null;
}

function countMasteredWords(
  words: WordEntry[],
  progressMap: Record<string, WordProgress>,
): number {
  return words.filter((word) => progressMap[word.id]?.stage === Stage.Mastered).length;
}

function formatEstimatedTime(cardsLeft: number): string {
  if (cardsLeft <= 0) {
    return 'Done';
  }
  const estimatedSeconds = cardsLeft * SECONDS_PER_CARD_ESTIMATE;
  if (estimatedSeconds < SECONDS_PER_MINUTE) {
    return '< 1 min';
  }
  const minutes = Math.ceil(estimatedSeconds / SECONDS_PER_MINUTE);
  return `~${minutes} min`;
}

function resolveChoiceDirection(
  forced?: E2EChoiceDirection | null,
): ChoiceDirection {
  if (IS_E2E_ENABLED && forced === E2EChoiceDirection.JpToRu) {
    return ChoiceDirection.JpToRu;
  }
  if (IS_E2E_ENABLED && forced === E2EChoiceDirection.RuToJp) {
    return ChoiceDirection.RuToJp;
  }
  return Math.random() < CHOICE_DIRECTION_THRESHOLD
    ? ChoiceDirection.JpToRu
    : ChoiceDirection.RuToJp;
}

function createCardState(
  word: WordEntry,
  progressMap: Record<string, WordProgress>,
  choicePool: WordEntry[],
  forcedChoiceDirection?: E2EChoiceDirection | null,
): CardState {
  const savedProgress = progressMap[word.id];
  const wordProgress = savedProgress ?? defaultProgress();
  const isIntro = !isWordIntroduced(savedProgress);
  const direction = resolveChoiceDirection(forcedChoiceDirection);
  return {
    word,
    stage: wordProgress.stage,
    isIntro,
    direction,
    choices: buildChoices(word, choicePool),
    selectedChoiceId: null,
    demotedChoice: null,
    romajiInput: '',
    kanaScript: KanaScript.Hiragana,
    useTypingFallback: false,
    heardTranscript: '',
    heardKana: '',
    isCorrect: null,
    answerRevealed: false,
  };
}

function createSessionState(
  words: WordEntry[],
  progressMap: Record<string, WordProgress>,
  choicePool: WordEntry[],
  forcedChoiceDirection?: E2EChoiceDirection | null,
): SessionState {
  const initialRemainingSteps = countRemainingLessonSteps(words, progressMap);
  const isReviewSession = words.length > 0 && initialRemainingSteps === 0;
  const isFinalStretch =
    !isReviewSession && initialRemainingSteps <= SESSION_TARGET_CARDS;
  const sessionTarget = isReviewSession
    ? Math.min(SESSION_TARGET_CARDS, words.length)
    : Math.min(SESSION_TARGET_CARDS, initialRemainingSteps);
  const firstWord = pickNextWord(words, progressMap);

  return {
    isReviewSession,
    isFinalStretch,
    sessionTarget,
    completedCards: 0,
    unresolvedIds: [],
    requeue: [],
    recentIds: firstWord ? [firstWord.id] : [],
    masteredAtStart: countMasteredWords(words, progressMap),
    sessionFinished: false,
    card: firstWord
      ? createCardState(firstWord, progressMap, choicePool, forcedChoiceDirection)
      : null,
  };
}

export function PracticeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList, 'Practice'>>();
  const route = useRoute<RouteProp<RootStackParamList, 'Practice'>>();
  const {
    lessons,
    allWords,
    progress,
    settings,
    forcedChoiceDirection,
    setProgress: onProgressChange,
  } = useAppState();

  const { title, words } = useMemo(() => {
    if (route.params.mode === 'lesson') {
      const { lessonId } = route.params;
      const matched = lessons.find((item) => item.id === lessonId);
      if (matched) {
        return { title: matched.title, words: matched.words };
      }
      return { title: '', words: [] as WordEntry[] };
    }
    return { title: 'All Lessons', words: allWords };
  }, [route.params, lessons, allWords]);

  const showFurigana = settings.showFurigana;
  const onBack = () => {
    navigation.goBack();
  };
  const choicePool = words;
  const effectivePool =
    choicePool.length >= MIN_CHOICES_POOL_SIZE ? choicePool : words;

  const [session, setSession] = useState<SessionState>(() =>
    createSessionState(words, progress, effectivePool, forcedChoiceDirection),
  );
  const romajiInputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const practiceScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const safeEdges = IS_E2E_ENABLED
    ? (['top', 'left', 'right'] as const)
    : undefined;

  useEffect(() => {
    if (
      !session.sessionFinished &&
      session.card &&
      (session.card.isIntro ||
        (session.card.stage === Stage.MultipleChoice &&
          session.card.direction === ChoiceDirection.JpToRu &&
          session.card.isCorrect === null))
    ) {
      void speakJapaneseWord(session.card.word);
    }
  }, [session.card, session.sessionFinished]);

  useEffect(() => {
    if (!session.sessionFinished && session.card && session.card.isCorrect !== null) {
      requestAnimationFrame(() => {
        practiceScrollRef.current?.scrollToEnd({ animated: false });
      });
    }
  }, [session.card?.isCorrect, session.sessionFinished]);
  const masteredNow = countMasteredWords(words, progress);
  const allMastered = words.length > 0 && masteredNow === words.length;
  const liveRemainingSteps = countRemainingLessonSteps(words, progress);

  const baseRemaining = session.isReviewSession
    ? Math.max(session.sessionTarget - session.completedCards, 0)
    : session.isFinalStretch
      ? liveRemainingSteps
      : Math.min(
          Math.max(session.sessionTarget - session.completedCards, 0),
          liveRemainingSteps,
        );

  const cardsLeft = Math.max(baseRemaining, session.unresolvedIds.length);
  const progressTotal = session.completedCards + cardsLeft;
  const sessionProgressRatio =
    progressTotal > 0 ? session.completedCards / progressTotal : 1;
  const timeLabel = formatEstimatedTime(cardsLeft);

  const handleStartNextSession = () => {
    setSession(
      createSessionState(words, progress, effectivePool, forcedChoiceDirection),
    );
  };

  if (session.sessionFinished) {
    const isLessonComplete = !session.isReviewSession && allMastered;
    const newlyMastered = Math.max(masteredNow - session.masteredAtStart, 0);
    const wordsLeftToMaster = Math.max(words.length - masteredNow, 0);
    const lessonRatio = words.length > 0 ? masteredNow / words.length : 0;

    return (
      <SafeAreaView edges={safeEdges} style={styles.container}>
        <View style={styles.topBar}>
          <Pressable
            testID="practice-back-button"
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            onPress={onBack}
          >
            <Text style={styles.backText}>← Back</Text>
          </Pressable>
          <Text style={styles.titleText} numberOfLines={1}>
            {title}
          </Text>
        </View>

        <View style={styles.summaryWrapper}>
          <View testID="practice-summary-card" style={styles.summaryCard}>
            <View
              testID="summary-badge"
              style={[
                styles.summaryBadge,
                isLessonComplete
                  ? styles.summaryBadgeLesson
                  : styles.summaryBadgeSession,
              ]}
            >
              <Text
                style={[
                  styles.summaryBadgeText,
                  isLessonComplete
                    ? styles.summaryBadgeTextLesson
                    : styles.summaryBadgeTextSession,
                ]}
              >
                {isLessonComplete ? 'Completed ✓' : 'Batch Finished'}
              </Text>
            </View>

            <Text testID="summary-title" style={styles.summaryTitle}>
              {isLessonComplete ? 'Lesson Complete!' : 'Session Complete!'}
            </Text>

            <Text testID="summary-stats" style={styles.summaryStats}>
              {session.completedCards} correct answers
              {newlyMastered > 0 ? ` · +${newlyMastered} newly mastered` : ''}
            </Text>

            <View style={styles.summaryProgressBox}>
              <View style={styles.summaryProgressHeader}>
                <Text style={styles.summaryProgressLabel}>
                  {masteredNow} / {words.length} mastered
                </Text>
                <Text style={styles.summaryProgressRemaining}>
                  {allMastered ? 'All mastered' : `${wordsLeftToMaster} left`}
                </Text>
              </View>
              <View style={styles.lessonProgressTrack}>
                <View
                  style={[
                    styles.lessonProgressFill,
                    { width: `${lessonRatio * FULL_PERCENT}%` },
                  ]}
                />
              </View>
            </View>

            {isLessonComplete ? (
              <View style={styles.summaryActions}>
                <Pressable
                  testID="summary-primary-button"
                  style={({ pressed }) => [
                    styles.primaryButton,
                    pressed && styles.pressed,
                  ]}
                  onPress={onBack}
                >
                  <Text style={styles.primaryButtonText}>Back to Lessons</Text>
                </Pressable>
                <Pressable
                  testID="summary-secondary-button"
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    pressed && styles.pressed,
                  ]}
                  onPress={handleStartNextSession}
                >
                  <Text style={styles.secondaryButtonText}>Review Lesson</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.summaryActions}>
                <Pressable
                  testID="summary-primary-button"
                  style={({ pressed }) => [
                    styles.primaryButton,
                    pressed && styles.pressed,
                  ]}
                  onPress={handleStartNextSession}
                >
                  <Text style={styles.primaryButtonText}>
                    {allMastered ? 'Review Again' : 'Continue Practicing'}
                  </Text>
                </Pressable>
                <Pressable
                  testID="summary-secondary-button"
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    pressed && styles.pressed,
                  ]}
                  onPress={onBack}
                >
                  <Text style={styles.secondaryButtonText}>Back to Lessons</Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const card = session.card;

  if (!card) {
    return (
      <SafeAreaView edges={safeEdges} style={styles.container}>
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

  const applyAnswer = (
    correct: boolean,
    selectedChoice: WordEntry | null,
    revealed = false,
  ) => {
    const activeWordId = card.word.id;
    const currentWordProgress = progress[activeWordId] ?? defaultProgress();
    const updatedWordProgress = recordAnswer(currentWordProgress, correct);
    const demotedProgress =
      !correct && selectedChoice
        ? demoteMasteredWord(progress[selectedChoice.id])
        : null;
    const demotedChoice = demotedProgress ? selectedChoice : null;
    const nextProgress: Record<string, WordProgress> = {
      ...progress,
      [activeWordId]: updatedWordProgress,
      ...(demotedProgress && selectedChoice
        ? { [selectedChoice.id]: demotedProgress }
        : {}),
    };

    onProgressChange(nextProgress);
    void saveProgress(nextProgress);

    setSession((prev) => ({
      ...prev,
      completedCards: correct ? prev.completedCards + 1 : prev.completedCards,
      unresolvedIds: correct
        ? prev.unresolvedIds.filter((id) => id !== activeWordId)
        : prev.unresolvedIds.includes(activeWordId)
          ? prev.unresolvedIds
          : [...prev.unresolvedIds, activeWordId],
      requeue: correct
        ? prev.requeue.filter((entry) => entry.id !== activeWordId)
        : [
            ...prev.requeue.filter((entry) => entry.id !== activeWordId),
            { id: activeWordId, turnsLeft: REQUEUE_DELAY_CARDS },
          ],
      card: prev.card
        ? {
            ...prev.card,
            selectedChoiceId: selectedChoice?.id ?? null,
            demotedChoice,
            isCorrect: correct,
            answerRevealed: revealed,
          }
        : null,
    }));
  };

  const handleSelectChoice = (choice: WordEntry) => {
    if (answered) {
      return;
    }
    void speakJapaneseWord(choice);
    applyAnswer(choice.id === card.word.id, choice);
  };

  const handleSelectKanaScript = (script: KanaScript) => {
    if (answered) {
      return;
    }
    if (card.kanaScript !== script) {
      setSession((prev) =>
        prev.card
          ? { ...prev, card: { ...prev.card, kanaScript: script } }
          : prev,
      );
    }
    romajiInputRef.current?.focus();
  };

  const handleSubmitRomaji = () => {
    if (answered || !card.romajiInput.trim()) {
      return;
    }
    const finalized = finalizeRomajiInput(card.romajiInput, card.kanaScript);
    setSession((prev) =>
      prev.card
        ? { ...prev, card: { ...prev.card, romajiInput: finalized } }
        : prev,
    );
    void speakJapaneseWord(card.word);
    applyAnswer(checkRomajiAnswer(card.word, finalized), null);
  };

  const handleSpeechResult = (primaryTranscript: string, candidates: string[]) => {
    if (answered) {
      return;
    }
    const correct = checkSpeechCandidates(card.word, candidates);
    const resolved = resolveSpokenTranscript(
      candidates,
      allWords,
      correct ? card.word : undefined,
    );
    const heardTranscript = resolved.display || primaryTranscript;
    const heardKana = resolved.kana || primaryTranscript;
    setSession((prev) =>
      prev.card
        ? { ...prev, card: { ...prev.card, heardTranscript, heardKana } }
        : prev,
    );
    void speakJapaneseWord(card.word);
    applyAnswer(correct, null);
  };

  const handleFallbackToTyping = () => {
    if (answered) {
      return;
    }
    setSession((prev) =>
      prev.card
        ? { ...prev, card: { ...prev.card, useTypingFallback: true } }
        : prev,
    );
  };

  const handleRevealAnswer = () => {
    if (answered) {
      return;
    }
    void speakJapaneseWord(card.word);
    applyAnswer(false, null, true);
  };

  const advanceToNextCard = (currentProgress: Record<string, WordProgress>) => {
    if (cardsLeft === 0) {
      setSession((prev) => ({ ...prev, sessionFinished: true }));
      return;
    }

    const decremented = session.requeue.map((entry) => ({
      ...entry,
      turnsLeft: entry.turnsLeft - 1,
    }));
    const requeueDueIds = decremented
      .filter((entry) => entry.turnsLeft <= 0)
      .map((entry) => entry.id);
    const dueIds =
      baseRemaining === 0
        ? Array.from(new Set([...requeueDueIds, ...session.unresolvedIds]))
        : requeueDueIds;

    const nextWord = pickNextWord(words, currentProgress, dueIds, session.recentIds);
    if (!nextWord) {
      onBack();
      return;
    }

    setSession((prev) => ({
      ...prev,
      requeue: decremented.filter((entry) => entry.id !== nextWord.id),
      recentIds: [nextWord.id, ...prev.recentIds].slice(0, RECENT_WORD_COOLDOWN),
      card: createCardState(
        nextWord,
        currentProgress,
        effectivePool,
        forcedChoiceDirection,
      ),
    }));
  };

  const handleGotIt = () => {
    const activeWordId = card.word.id;
    const nextProgress = {
      ...progress,
      [activeWordId]: markWordIntroduced(progress[activeWordId]),
    };

    onProgressChange(nextProgress);
    void saveProgress(nextProgress);
    advanceToNextCard(nextProgress);
  };

  const handleNext = () => {
    advanceToNextCard(progress);
  };

  const streakCount =
    liveProgress.stage === Stage.Mastered ? PROMOTION_STREAK : liveProgress.streak;

  let wrongMasteredIndex = 0;
  let wrongUnmasteredIndex = 0;

  return (
    <SafeAreaView edges={safeEdges} style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.topBar}>
          <Pressable
            testID="practice-back-button"
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            onPress={onBack}
          >
            <Text style={styles.backText}>← Back</Text>
          </Pressable>

          <View
            testID="practice-stage-badge"
            collapsable={false}
            style={[styles.stageBadge, card.isIntro && styles.introBadge]}
          >
            <Text
              testID="practice-stage-badge-text"
              style={[
                styles.stageBadgeText,
                card.isIntro && styles.introBadgeText,
              ]}
            >
              {card.isIntro ? INTRO_STAGE_LABEL : STAGE_LABELS[liveProgress.stage]}
            </Text>
          </View>

          <View
            testID={`practice-streak-${streakCount}`}
            collapsable={false}
            style={styles.streakDots}
          >
            {Array.from({ length: PROMOTION_STREAK }).map((_, index) => (
              <View
                key={index}
                testID={`practice-streak-dot-${index}-${index < streakCount ? 'filled' : 'empty'}`}
                collapsable={false}
                style={[
                  styles.streakDot,
                  index < streakCount && styles.streakDotFilled,
                ]}
              />
            ))}
          </View>
        </View>

        <View style={styles.sessionStrip}>
          <View style={styles.sessionMetaRow}>
            <Text
              testID="practice-session-deck-text"
              style={styles.sessionDeckText}
              numberOfLines={1}
            >
              {title} ·{' '}
              {session.isReviewSession
                ? 'Review'
                : `${masteredNow}/${words.length} mastered`}
            </Text>
            <Text
              testID="practice-remaining-text"
              style={styles.sessionRemainingText}
            >
              {cardsLeft} left · {timeLabel}
            </Text>
          </View>
          <View style={styles.sessionProgressTrack}>
            <View
              style={[
                styles.sessionProgressFill,
                { width: `${sessionProgressRatio * FULL_PERCENT}%` },
              ]}
            />
          </View>
        </View>

        <ScrollView
          ref={practiceScrollRef}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={!IS_E2E_ENABLED}
          showsHorizontalScrollIndicator={!IS_E2E_ENABLED}
        >
          {card.isIntro ? (
            <View style={styles.stageSection}>
              <View testID="intro-card" style={styles.introCard}>
                <JapaneseWord word={card.word} showFurigana={showFurigana} />
                <View style={styles.introDivider} />
                <Text style={styles.introTranslation}>{card.word.ru}</Text>
                <Text style={styles.introRomaji}>{card.word.romaji}</Text>
              </View>

              <Pressable
                testID="intro-got-it-button"
                style={({ pressed }) => [
                  styles.primaryButton,
                  pressed && styles.pressed,
                ]}
                onPress={handleGotIt}
              >
                <Text style={styles.primaryButtonText}>Got it</Text>
              </Pressable>
            </View>
          ) : card.stage === Stage.MultipleChoice ? (
            <View style={styles.stageSection}>
              <View testID="practice-prompt-card" style={styles.promptCard}>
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
                  const isChoiceMastered =
                    progress[choice.id]?.stage === Stage.Mastered;
                  const e2eRoleId = isTarget
                    ? 'e2e-choice-target'
                    : isChoiceMastered
                      ? `e2e-choice-wrong-mastered-${wrongMasteredIndex++}`
                      : `e2e-choice-wrong-unmastered-${wrongUnmasteredIndex++}`;

                  const choiceTestId = IS_E2E_ENABLED
                    ? e2eRoleId
                    : `choice-option-${choice.id}`;

                  const choiceContent =
                    card.direction === ChoiceDirection.JpToRu ? (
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
                        showSpeaker={answered}
                        compact
                      />
                    );

                  if (answered) {
                    return (
                      <View
                        key={choice.id}
                        testID={choiceTestId}
                        collapsable={false}
                        style={[
                          styles.choiceButton,
                          showCorrect && styles.choiceCorrect,
                          showWrong && styles.choiceWrong,
                        ]}
                      >
                        {choiceContent}
                      </View>
                    );
                  }

                  return (
                    <Pressable
                      key={choice.id}
                      testID={choiceTestId}
                      style={({ pressed }) => [
                        styles.choiceButton,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => handleSelectChoice(choice)}
                    >
                      {choiceContent}
                    </Pressable>
                  );
                })}
              </View>

              {answered && (
                <View testID="feedback-card" style={styles.feedbackCard}>
                  <Text
                    testID="feedback-banner"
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
                  {!card.isCorrect && card.demotedChoice && (
                    <View
                      testID="feedback-demoted-notice"
                      collapsable={false}
                      style={styles.demotedNotice}
                    >
                      <Text style={styles.demotedNoticeText}>
                        {card.demotedChoice.kanji ?? card.demotedChoice.kana} (
                        {card.demotedChoice.ru}) returned to deck
                      </Text>
                    </View>
                  )}
                  <Pressable
                    testID="feedback-next-button"
                    style={({ pressed }) => [
                      styles.primaryButton,
                      pressed && styles.pressed,
                    ]}
                    onPress={handleNext}
                  >
                    <Text style={styles.primaryButtonText}>
                      {cardsLeft === 0 ? 'Finish' : 'Next'}
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          ) : (card.stage === Stage.JapanesePronunciation ||
              card.stage === Stage.Mastered) &&
            !card.useTypingFallback ? (
            <View style={styles.stageSection}>
              <View testID="practice-prompt-card" style={styles.promptCard}>
                <Text style={styles.russianPrompt}>{card.word.ru}</Text>
              </View>

              {!answered ? (
                <SpeechInput
                  key={`${card.word.id}-${session.completedCards}`}
                  disabled={answered}
                  expectedReading={card.word.readings[0] ?? card.word.kana}
                  formatTranscript={(candidates) =>
                    resolveSpokenTranscript(candidates, allWords).display
                  }
                  onResult={handleSpeechResult}
                  onFallbackToTyping={handleFallbackToTyping}
                  onRevealAnswer={handleRevealAnswer}
                />
              ) : (
                <View testID="feedback-card" style={styles.feedbackCard}>
                  <Text
                    testID="feedback-banner"
                    style={[
                      styles.feedbackBanner,
                      card.isCorrect ? styles.feedbackCorrect : styles.feedbackWrong,
                    ]}
                  >
                    {card.isCorrect
                      ? 'Correct!'
                      : card.answerRevealed
                        ? 'Answer revealed'
                        : 'Incorrect'}
                  </Text>
                  {!card.answerRevealed && card.heardTranscript.length > 0 && (
                    <Text
                      testID="feedback-heard-transcript"
                      style={styles.heardTranscriptText}
                    >
                      Heard: "{card.heardTranscript}"
                    </Text>
                  )}
                  <View style={styles.feedbackWord}>
                    <JapaneseWord word={card.word} showFurigana={showFurigana} />
                    <Text style={styles.feedbackSubtext}>{card.word.romaji}</Text>
                  </View>
                  {!card.isCorrect &&
                    !card.answerRevealed &&
                    card.heardTranscript.length > 0 && (
                    <View
                      testID="feedback-diff-box"
                      collapsable={false}
                      style={styles.diffBox}
                    >
                      <Text style={styles.diffLabel}>Character diff</Text>
                      <View style={styles.diffTokensRow}>
                        {buildKanaDiff(
                          card.word,
                          card.heardKana || card.heardTranscript,
                        ).map(
                          (token, index) => (
                            <Text
                              key={`${index}-${token.kind}-${token.text}`}
                              testID={`diff-token-${token.kind}-${token.text}`}
                              style={[
                                styles.diffToken,
                                token.kind === KanaDiffKind.Match &&
                                  styles.diffTokenMatch,
                                token.kind === KanaDiffKind.Missing &&
                                  styles.diffTokenMissing,
                                token.kind === KanaDiffKind.Extra &&
                                  styles.diffTokenExtra,
                              ]}
                            >
                              {token.text}
                            </Text>
                          ),
                        )}
                      </View>
                      <View style={styles.diffLegend}>
                        <Text style={styles.diffLegendItem}>
                          <Text style={styles.diffLegendMissing}>Green</Text> = missing
                        </Text>
                        <Text style={styles.diffLegendItem}>
                          <Text style={styles.diffLegendExtra}>Red</Text> = wrong / extra
                        </Text>
                      </View>
                    </View>
                  )}
                  <Pressable
                    testID="feedback-next-button"
                    style={({ pressed }) => [
                      styles.primaryButton,
                      pressed && styles.pressed,
                    ]}
                    onPress={handleNext}
                  >
                    <Text style={styles.primaryButtonText}>
                      {cardsLeft === 0 ? 'Finish' : 'Next'}
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          ) : (
            <View style={styles.stageSection}>
              <View testID="practice-prompt-card" style={styles.promptCard}>
                <Text style={styles.russianPrompt}>{card.word.ru}</Text>
              </View>

              <View style={styles.romajiInputRow}>
                <TextInput
                  ref={romajiInputRef}
                  testID="romaji-input"
                  style={styles.romajiInput}
                  value={card.romajiInput}
                  onChangeText={(text) => {
                    const converted = convertRomajiInput(text, card.kanaScript);
                    setSession((prev) =>
                      prev.card
                        ? { ...prev, card: { ...prev.card, romajiInput: converted } }
                        : prev,
                    );
                  }}
                  placeholder={
                    card.kanaScript === KanaScript.Katakana
                      ? 'Type romaji → カナ...'
                      : 'Type romaji → かな...'
                  }
                  placeholderTextColor="#9ca3af"
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  editable={!answered}
                  returnKeyType="done"
                  onSubmitEditing={handleSubmitRomaji}
                />

                <View style={styles.scriptToggle} accessibilityRole="radiogroup">
                  <Pressable
                    testID="script-toggle-hiragana"
                    style={({ pressed }) => [
                      styles.scriptOption,
                      card.kanaScript === KanaScript.Hiragana &&
                        styles.scriptOptionActive,
                      pressed && !answered && styles.pressed,
                    ]}
                    disabled={answered}
                    accessibilityRole="radio"
                    accessibilityState={{
                      selected: card.kanaScript === KanaScript.Hiragana,
                    }}
                    accessibilityLabel="Hiragana input mode"
                    onPress={() => handleSelectKanaScript(KanaScript.Hiragana)}
                  >
                    <Text
                      style={[
                        styles.scriptOptionText,
                        card.kanaScript === KanaScript.Hiragana &&
                          styles.scriptOptionTextActive,
                      ]}
                    >
                      あ
                    </Text>
                  </Pressable>
                  <Pressable
                    testID="script-toggle-katakana"
                    style={({ pressed }) => [
                      styles.scriptOption,
                      card.kanaScript === KanaScript.Katakana &&
                        styles.scriptOptionActive,
                      pressed && !answered && styles.pressed,
                    ]}
                    disabled={answered}
                    accessibilityRole="radio"
                    accessibilityState={{
                      selected: card.kanaScript === KanaScript.Katakana,
                    }}
                    accessibilityLabel="Katakana input mode"
                    onPress={() => handleSelectKanaScript(KanaScript.Katakana)}
                  >
                    <Text
                      style={[
                        styles.scriptOptionText,
                        card.kanaScript === KanaScript.Katakana &&
                          styles.scriptOptionTextActive,
                      ]}
                    >
                      ア
                    </Text>
                  </Pressable>
                </View>
              </View>

              {!answered ? (
                <View style={styles.typingActions}>
                  <Pressable
                    testID="romaji-check-button"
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
                  <Pressable
                    testID="reveal-answer-button"
                    style={({ pressed }) => [
                      styles.revealButton,
                      pressed && styles.pressed,
                    ]}
                    onPress={handleRevealAnswer}
                    accessibilityRole="button"
                  >
                    <Text style={styles.revealButtonText}>Show answer</Text>
                  </Pressable>
                </View>
              ) : (
                <View testID="feedback-card" style={styles.feedbackCard}>
                  <Text
                    testID="feedback-banner"
                    style={[
                      styles.feedbackBanner,
                      card.isCorrect ? styles.feedbackCorrect : styles.feedbackWrong,
                    ]}
                  >
                    {card.isCorrect
                      ? 'Correct!'
                      : card.answerRevealed
                        ? 'Answer revealed'
                        : 'Incorrect'}
                  </Text>
                  <View style={styles.feedbackWord}>
                    <JapaneseWord word={card.word} showFurigana={showFurigana} />
                    <Text style={styles.feedbackSubtext}>{card.word.romaji}</Text>
                  </View>
                  {!card.isCorrect && !card.answerRevealed && (
                    <View
                      testID="feedback-diff-box"
                      collapsable={false}
                      style={styles.diffBox}
                    >
                      <Text style={styles.diffLabel}>Character diff</Text>
                      <View style={styles.diffTokensRow}>
                        {buildKanaDiff(card.word, card.romajiInput).map(
                          (token, index) => (
                            <Text
                              key={`${index}-${token.kind}-${token.text}`}
                              testID={`diff-token-${token.kind}-${token.text}`}
                              style={[
                                styles.diffToken,
                                token.kind === KanaDiffKind.Match &&
                                  styles.diffTokenMatch,
                                token.kind === KanaDiffKind.Missing &&
                                  styles.diffTokenMissing,
                                token.kind === KanaDiffKind.Extra &&
                                  styles.diffTokenExtra,
                              ]}
                            >
                              {token.text}
                            </Text>
                          ),
                        )}
                      </View>
                      <View style={styles.diffLegend}>
                        <Text style={styles.diffLegendItem}>
                          <Text style={styles.diffLegendMissing}>Green</Text> = missing
                        </Text>
                        <Text style={styles.diffLegendItem}>
                          <Text style={styles.diffLegendExtra}>Red</Text> = wrong / extra
                        </Text>
                      </View>
                    </View>
                  )}
                  <Pressable
                    testID="feedback-next-button"
                    style={({ pressed }) => [
                      styles.primaryButton,
                      pressed && styles.pressed,
                    ]}
                    onPress={handleNext}
                  >
                    <Text style={styles.primaryButtonText}>
                      {cardsLeft === 0 ? 'Finish' : 'Next'}
                    </Text>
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
  introBadge: {
    backgroundColor: '#fef3c7',
  },
  introBadgeText: {
    color: '#b45309',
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
  sessionStrip: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    gap: 8,
  },
  sessionMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sessionDeckText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: '#6b7280',
  },
  sessionRemainingText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111827',
  },
  sessionProgressTrack: {
    height: 6,
    backgroundColor: '#e5e7eb',
    borderRadius: 3,
    overflow: 'hidden',
  },
  sessionProgressFill: {
    height: '100%',
    backgroundColor: '#2563eb',
    borderRadius: 3,
  },
  content: {
    padding: 16,
    gap: 16,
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
  introCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    gap: 14,
  },
  introDivider: {
    width: '100%',
    height: 1,
    backgroundColor: '#e5e7eb',
  },
  introTranslation: {
    fontSize: 22,
    fontWeight: '600',
    color: '#111827',
    textAlign: 'center',
  },
  introRomaji: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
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
    paddingVertical: 12,
    paddingHorizontal: 16,
    minHeight: 60,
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
  romajiInputRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
  },
  romajiInput: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 18,
    color: '#111827',
  },
  scriptToggle: {
    flexDirection: 'row',
    backgroundColor: '#e5e7eb',
    borderRadius: 12,
    padding: 3,
    gap: 2,
  },
  scriptOption: {
    minWidth: 42,
    paddingHorizontal: 10,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scriptOptionActive: {
    backgroundColor: '#2563eb',
  },
  scriptOptionText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#4b5563',
  },
  scriptOptionTextActive: {
    color: '#ffffff',
  },
  primaryButton: {
    backgroundColor: '#2563eb',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryButton: {
    backgroundColor: '#eff6ff',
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
  secondaryButtonText: {
    color: '#1d4ed8',
    fontSize: 16,
    fontWeight: '600',
  },
  typingActions: {
    gap: 10,
  },
  revealButton: {
    backgroundColor: 'transparent',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    paddingVertical: 12,
    alignItems: 'center',
  },
  revealButtonText: {
    color: '#6b7280',
    fontSize: 14,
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
  demotedNotice: {
    backgroundColor: '#fef3c7',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  demotedNoticeText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#b45309',
    textAlign: 'center',
  },
  diffBox: {
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 8,
  },
  diffLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  diffTokensRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 3,
  },
  diffToken: {
    fontSize: 22,
    fontWeight: '600',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  diffTokenMatch: {
    color: '#111827',
  },
  diffTokenMissing: {
    color: '#047857',
    backgroundColor: '#d1fae5',
  },
  diffTokenExtra: {
    color: '#b91c1c',
    backgroundColor: '#fee2e2',
    textDecorationLine: 'line-through',
  },
  diffLegend: {
    flexDirection: 'row',
    gap: 14,
  },
  diffLegendItem: {
    fontSize: 12,
    color: '#6b7280',
  },
  diffLegendMissing: {
    fontWeight: '700',
    color: '#047857',
  },
  diffLegendExtra: {
    fontWeight: '700',
    color: '#b91c1c',
  },
  summaryWrapper: {
    flex: 1,
    justifyContent: 'center',
    padding: 16,
  },
  summaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 24,
    gap: 16,
    alignItems: 'center',
  },
  summaryBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  summaryBadgeLesson: {
    backgroundColor: '#ecfdf5',
  },
  summaryBadgeSession: {
    backgroundColor: '#eff6ff',
  },
  summaryBadgeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  summaryBadgeTextLesson: {
    color: '#059669',
  },
  summaryBadgeTextSession: {
    color: '#1d4ed8',
  },
  summaryTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
  },
  summaryStats: {
    fontSize: 15,
    color: '#4b5563',
    textAlign: 'center',
  },
  summaryProgressBox: {
    alignSelf: 'stretch',
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  summaryProgressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryProgressLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  summaryProgressRemaining: {
    fontSize: 13,
    fontWeight: '500',
    color: '#6b7280',
  },
  lessonProgressTrack: {
    height: 8,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
    overflow: 'hidden',
  },
  lessonProgressFill: {
    height: '100%',
    backgroundColor: '#10b981',
    borderRadius: 4,
  },
  summaryActions: {
    alignSelf: 'stretch',
    gap: 10,
    marginTop: 4,
  },
  heardTranscriptText: {
    fontSize: 15,
    fontWeight: '500',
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
