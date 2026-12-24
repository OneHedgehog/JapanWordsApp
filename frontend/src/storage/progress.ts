import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppSettings, WordProgress } from '../types';

const PROGRESS_KEY = 'progress';
const SETTINGS_KEY = 'settings';

export async function loadProgress(): Promise<Record<string, WordProgress>> {
  const raw = await AsyncStorage.getItem(PROGRESS_KEY);
  return raw ? (JSON.parse(raw) as Record<string, WordProgress>) : {};
}

export async function saveProgress(progress: Record<string, WordProgress>): Promise<void> {
  await AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
}

export async function loadSettings(): Promise<AppSettings> {
  const raw = await AsyncStorage.getItem(SETTINGS_KEY);
  return raw ? (JSON.parse(raw) as AppSettings) : { showFurigana: true };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
