import * as Speech from 'expo-speech';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { IS_E2E_ENABLED } from '../e2e/e2eHarness';
import { WordEntry } from '../types';

const JAPANESE_LANGUAGE = 'ja-JP';
const JAPANESE_LANGUAGE_PREFIX = 'ja';

let cachedJapaneseVoiceId: string | undefined;
let voiceLookupAttempted = false;

async function getJapaneseVoiceId(): Promise<string | undefined> {
  if (voiceLookupAttempted) {
    return cachedJapaneseVoiceId;
  }
  voiceLookupAttempted = true;
  const voices = await Speech.getAvailableVoicesAsync();
  const exactMatch = voices.find(
    (voice) => voice.language.toLowerCase().replace('_', '-') === 'ja-jp',
  );
  const prefixMatch = voices.find((voice) =>
    voice.language.toLowerCase().startsWith(JAPANESE_LANGUAGE_PREFIX),
  );
  cachedJapaneseVoiceId = (exactMatch ?? prefixMatch)?.identifier;
  return cachedJapaneseVoiceId;
}

export async function speakJapaneseWord(word: WordEntry): Promise<void> {
  if (IS_E2E_ENABLED) {
    return;
  }
  const voice = await getJapaneseVoiceId();
  await Speech.stop();
  Speech.speak(word.kana, {
    language: JAPANESE_LANGUAGE,
    ...(voice ? { voice } : {}),
  });
}

interface JapaneseWordProps {
  word: WordEntry;
  showFurigana: boolean;
  showSpeaker?: boolean;
  compact?: boolean;
  align?: 'center' | 'left';
}

export function JapaneseWord({
  word,
  showFurigana,
  showSpeaker = true,
  compact = false,
  align = 'center',
}: JapaneseWordProps) {
  const primaryText = word.kanji ?? word.kana;
  const displayFurigana = showFurigana && word.kanji !== null;
  const isLeft = align === 'left';

  const handleSpeak = () => {
    void speakJapaneseWord(word);
  };

  return (
    <View
      style={[
        styles.container,
        compact && styles.containerCompact,
        isLeft && styles.containerLeft,
      ]}
    >
      <View style={[styles.wordBlock, isLeft && styles.wordBlockLeft]}>
        {displayFurigana && (
          <Text
            testID="japanese-furigana"
            style={[
              styles.furigana,
              compact && styles.furiganaCompact,
              isLeft && styles.textLeft,
            ]}
          >
            {word.kana}
          </Text>
        )}
        <Text
          testID="japanese-primary"
          style={[
            styles.primary,
            compact && styles.primaryCompact,
            isLeft && styles.textLeft,
          ]}
        >
          {primaryText}
        </Text>
      </View>
      {showSpeaker && (
        <Pressable
          testID={`japanese-speaker-${word.id}`}
          style={({ pressed }) => [
            styles.speakerButton,
            compact && styles.speakerButtonCompact,
            pressed && styles.pressed,
          ]}
          onPress={() => void handleSpeak()}
          accessibilityLabel="Play Japanese pronunciation"
          accessibilityRole="button"
        >
          <Text style={[styles.speakerIcon, compact && styles.speakerIconCompact]}>
            🔊
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: '100%',
    gap: 12,
  },
  containerCompact: {
    gap: 10,
  },
  containerLeft: {
    justifyContent: 'flex-start',
  },
  wordBlock: {
    flexShrink: 1,
    alignItems: 'center',
  },
  wordBlockLeft: {
    alignItems: 'flex-start',
  },
  textLeft: {
    textAlign: 'left',
  },
  furigana: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 2,
  },
  furiganaCompact: {
    fontSize: 12,
    marginBottom: 1,
  },
  primary: {
    fontSize: 36,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
  },
  primaryCompact: {
    fontSize: 20,
    fontWeight: '600',
  },
  speakerButton: {
    flexShrink: 0,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speakerButtonCompact: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  speakerIcon: {
    fontSize: 20,
  },
  speakerIconCompact: {
    fontSize: 16,
  },
  pressed: {
    opacity: 0.7,
  },
});
