export interface Manifest {
  version: number;
  updatedAt: string;
  lessons: LessonSummary[];
}

export interface LessonSummary {
  id: string;
  title: string;
  wordCount: number;
  updatedAt: string;
  url: string;
}

export interface Lesson {
  id: string;
  title: string;
  words: WordEntry[];
}

export interface WordEntry {
  id: string;
  kanji: string | null;
  kana: string;
  readings: string[];
  romaji: string;
  ru: string;
}

export type Stage = 1 | 2 | 3 | 4;

export interface WordProgress {
  stage: Stage;
  streak: number;
  missStreak: number;
}

export interface AppSettings {
  showFurigana: boolean;
}

export interface LessonRepository {
  getManifest(): Promise<Manifest>;
  getLesson(id: string): Promise<Lesson>;
}
