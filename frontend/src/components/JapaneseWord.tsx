import * as Speech from 'expo-speech';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { WordEntry } from '../types';

const JAPANESE_LANGUAGE = 'ja-JP';

interface JapaneseWordProps {
  word: WordEntry;
  showFurigana: boolean;
  showSpeaker?: boolean;
  compact?: boolean;
}

export function JapaneseWord({
  word,
  showFurigana,
  showSpeaker = true,
  compact = false,
}: JapaneseWordProps) {
  const primaryText = word.kanji ?? word.kana;
  const displayFurigana = showFurigana && word.kanji !== null;

  const handleSpeak = () => {
    Speech.speak(primaryText, { language: JAPANESE_LANGUAGE });
  };

  return (
    <View style={styles.container}>
      <View style={styles.wordBlock}>
        {displayFurigana && (
          <Text style={[styles.furigana, compact && styles.furiganaCompact]}>
            {word.kana}
          </Text>
        )}
        <Text style={[styles.primary, compact && styles.primaryCompact]}>
          {primaryText}
        </Text>
      </View>
      {showSpeaker && (
        <Pressable
          style={({ pressed }) => [styles.speakerButton, pressed && styles.pressed]}
          onPress={handleSpeak}
          accessibilityLabel="Play Japanese pronunciation"
          accessibilityRole="button"
        >
          <Text style={styles.speakerIcon}>🔊</Text>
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
    gap: 12,
  },
  wordBlock: {
    alignItems: 'center',
  },
  furigana: {
    fontSize: 16,
    color: '#6b7280',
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
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speakerIcon: {
    fontSize: 20,
  },
  pressed: {
    opacity: 0.7,
  },
});
