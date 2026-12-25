import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { assetLessons } from './src/data/assetLessons';
import { resetWordProgress } from './src/engine/learning';
import { LessonsScreen } from './src/screens/LessonsScreen';
import { PracticeScreen } from './src/screens/PracticeScreen';
import { WordSection, WordsScreen } from './src/screens/WordsScreen';
import { loadProgress, loadSettings, saveProgress, saveSettings } from './src/storage/progress';
import { Lesson, WordEntry, WordProgress } from './src/types';

type ActiveScreen =
  | { kind: 'lessons' }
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
  const [showFurigana, setShowFurigana] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>({ kind: 'lessons' });

  useEffect(() => {
    void (async () => {
      const [loadedLessons, loadedProgress, settings] = await Promise.all([
        fetchAllLessons(),
        loadProgress(),
        loadSettings(),
      ]);
      setLessons(loadedLessons);
      setProgress(loadedProgress);
      setShowFurigana(settings.showFurigana);
    })();
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    const [loadedLessons, loadedProgress] = await Promise.all([
      fetchAllLessons(),
      loadProgress(),
    ]);
    setLessons(loadedLessons);
    setProgress(loadedProgress);
    setRefreshing(false);
  }, []);

  const handleToggleFurigana = useCallback((value: boolean) => {
    setShowFurigana(value);
    void saveSettings({ showFurigana: value });
  }, []);

  const handleSelectLesson = useCallback((lesson: Lesson) => {
    setActiveScreen({ kind: 'practice', title: lesson.title, words: lesson.words });
  }, []);

  const allWords = useMemo(
    () => lessons.flatMap((lesson) => lesson.words),
    [lessons],
  );

  const handlePracticeAll = useCallback(() => {
    setActiveScreen({
      kind: 'practice',
      title: 'All Lessons',
      words: allWords,
    });
  }, [allWords]);

  const handleViewLessonWords = useCallback((lesson: Lesson) => {
    setActiveScreen({
      kind: 'words',
      title: lesson.title,
      sections: [{ id: lesson.id, title: lesson.title, words: lesson.words }],
      showSectionHeaders: false,
    });
  }, []);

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
          showFurigana={showFurigana}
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
          showFurigana={showFurigana}
          onResetWord={handleResetWord}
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
        showFurigana={showFurigana}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        onToggleFurigana={handleToggleFurigana}
        onSelectLesson={handleSelectLesson}
        onPracticeAll={handlePracticeAll}
        onViewLessonWords={handleViewLessonWords}
        onViewAllWords={handleViewAllWords}
      />
    </>
  );
}
