import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { mockLessons } from './src/data/mockLessons';
import { LessonsScreen } from './src/screens/LessonsScreen';
import { PracticeScreen } from './src/screens/PracticeScreen';
import { loadProgress, loadSettings, saveSettings } from './src/storage/progress';
import { Lesson, WordEntry, WordProgress } from './src/types';

interface ActiveSession {
  title: string;
  words: WordEntry[];
}

async function fetchAllLessons(): Promise<Lesson[]> {
  const manifest = await mockLessons.getManifest();
  return Promise.all(manifest.lessons.map((summary) => mockLessons.getLesson(summary.id)));
}

export default function App() {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [progress, setProgress] = useState<Record<string, WordProgress>>({});
  const [showFurigana, setShowFurigana] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);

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
    setActiveSession({ title: lesson.title, words: lesson.words });
  }, []);

  const allWords = useMemo(
    () => lessons.flatMap((lesson) => lesson.words),
    [lessons],
  );

  const handlePracticeAll = useCallback(() => {
    setActiveSession({
      title: 'All Lessons',
      words: allWords,
    });
  }, [allWords]);

  if (activeSession) {
    return (
      <>
        <StatusBar style="auto" />
        <PracticeScreen
          title={activeSession.title}
          words={activeSession.words}
          choicePool={allWords}
          progress={progress}
          showFurigana={showFurigana}
          onProgressChange={setProgress}
          onBack={() => setActiveSession(null)}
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
      />
    </>
  );
}
