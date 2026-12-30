import { requireOptionalNativeModule } from 'expo';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { IS_E2E_ENABLED } from '../e2e/e2eHarness';

const NATIVE_SPEECH_MODULE_NAME = 'ExpoSpeechRecognition';
const JAPANESE_SPEECH_LANG = 'ja-JP';
const SPEECH_MAX_ALTERNATIVES = 5;
const MIN_KANA_FOR_PARTIAL = 2;
const PARTIAL_TRIM_CHARS = 1;
const FALLBACK_WRONG_KANA = 'あ';
const E2E_WRONG_KANJI_TRANSCRIPT = '明日';

type SpeechRecognitionPackage = typeof import('expo-speech-recognition');

const speechRecognitionPackage: SpeechRecognitionPackage | null =
  requireOptionalNativeModule(NATIVE_SPEECH_MODULE_NAME)
    ? (require('expo-speech-recognition') as SpeechRecognitionPackage)
    : null;

interface SpeechInputProps {
  disabled?: boolean;
  expectedReading?: string;
  formatTranscript?: (candidates: string[]) => string;
  onResult: (primaryTranscript: string, candidates: string[]) => void;
  onFallbackToTyping: () => void;
  onRevealAnswer?: () => void;
}

function buildPartialReading(expectedReading?: string): string {
  if (!expectedReading) {
    return FALLBACK_WRONG_KANA;
  }
  const chars = Array.from(expectedReading);
  if (chars.length >= MIN_KANA_FOR_PARTIAL) {
    return chars.slice(0, chars.length - PARTIAL_TRIM_CHARS).join('');
  }
  return FALLBACK_WRONG_KANA;
}

interface NativeSpeechInputProps extends SpeechInputProps {
  pkg: SpeechRecognitionPackage;
}

function NativeSpeechInput({
  pkg,
  disabled = false,
  expectedReading,
  formatTranscript,
  onResult,
  onFallbackToTyping,
  onRevealAnswer,
}: NativeSpeechInputProps) {
  const { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } = pkg;
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const listeningRef = useRef(false);
  const submittedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (listeningRef.current) {
        ExpoSpeechRecognitionModule.stop();
        listeningRef.current = false;
      }
    };
  }, [ExpoSpeechRecognitionModule]);

  useSpeechRecognitionEvent('start', () => {
    listeningRef.current = true;
    setListening(true);
  });

  useSpeechRecognitionEvent('end', () => {
    listeningRef.current = false;
    setListening(false);
  });

  useSpeechRecognitionEvent('error', () => {
    listeningRef.current = false;
    setListening(false);
  });

  useSpeechRecognitionEvent('result', (event) => {
    const candidates = event.results
      .map((item) => item.transcript.trim())
      .filter((text) => text.length > 0);
    const primary = candidates[0] ?? '';
    const display =
      candidates.length > 0 && formatTranscript
        ? formatTranscript(candidates)
        : primary;

    if (display) {
      setTranscript(display);
    }

    if (event.isFinal && primary && !disabled && !submittedRef.current) {
      submittedRef.current = true;
      if (listeningRef.current) {
        ExpoSpeechRecognitionModule.stop();
        listeningRef.current = false;
      }
      setListening(false);
      onResult(display || primary, candidates);
    }
  });

  const handleToggleSpeak = async () => {
    if (disabled) {
      return;
    }
    if (listeningRef.current) {
      ExpoSpeechRecognitionModule.stop();
      listeningRef.current = false;
      setListening(false);
      return;
    }

    const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!permission.granted) {
      return;
    }

    submittedRef.current = false;
    setTranscript('');
    ExpoSpeechRecognitionModule.start({
      lang: JAPANESE_SPEECH_LANG,
      interimResults: true,
      maxAlternatives: SPEECH_MAX_ALTERNATIVES,
    });
  };

  const handleFallback = () => {
    if (listeningRef.current) {
      ExpoSpeechRecognitionModule.stop();
      listeningRef.current = false;
      setListening(false);
    }
    onFallbackToTyping();
  };

  const handleRevealAnswer = () => {
    if (disabled || submittedRef.current) {
      return;
    }
    submittedRef.current = true;
    if (listeningRef.current) {
      ExpoSpeechRecognitionModule.stop();
      listeningRef.current = false;
      setListening(false);
    }
    onRevealAnswer?.();
  };

  const handleSimulatedSpeech = (spoken: string) => {
    if (disabled || submittedRef.current) {
      return;
    }
    submittedRef.current = true;
    if (listeningRef.current) {
      ExpoSpeechRecognitionModule.stop();
      listeningRef.current = false;
      setListening(false);
    }
    const candidates = [spoken];
    const display = formatTranscript ? formatTranscript(candidates) : spoken;
    setTranscript(display || spoken);
    onResult(display || spoken, candidates);
  };

  return (
    <View style={styles.container}>
      <View testID="speech-transcript-box" style={styles.transcriptBox}>
        <Text
          testID="speech-transcript-text"
          style={[
            styles.transcriptText,
            !transcript && styles.transcriptPlaceholder,
          ]}
        >
          {transcript ||
            (listening
              ? 'Listening...'
              : 'Tap Speak and say the word in Japanese')}
        </Text>
      </View>

      <Pressable
        testID="speech-speak-button"
        style={({ pressed }) => [
          styles.speakButton,
          listening && styles.speakButtonListening,
          disabled && styles.buttonDisabled,
          pressed && !disabled && styles.pressed,
        ]}
        disabled={disabled}
        onPress={() => void handleToggleSpeak()}
        accessibilityRole="button"
        accessibilityLabel={listening ? 'Stop listening' : 'Speak Japanese word'}
      >
        <Text style={styles.speakButtonText}>
          {listening ? '⏹ Stop Listening' : '🎤 Speak'}
        </Text>
      </Pressable>

      <Pressable
        testID="speech-typing-fallback-button"
        style={({ pressed }) => [
          styles.fallbackButton,
          disabled && styles.buttonDisabled,
          pressed && !disabled && styles.pressed,
        ]}
        disabled={disabled}
        onPress={handleFallback}
        accessibilityRole="button"
      >
        <Text style={styles.fallbackButtonText}>
          Can't speak now (type instead)
        </Text>
      </Pressable>

      {onRevealAnswer && (
        <Pressable
          testID="reveal-answer-button"
          style={({ pressed }) => [
            styles.revealButton,
            disabled && styles.buttonDisabled,
            pressed && !disabled && styles.pressed,
          ]}
          disabled={disabled}
          onPress={handleRevealAnswer}
          accessibilityRole="button"
        >
          <Text style={styles.revealButtonText}>Show answer</Text>
        </Pressable>
      )}

      {IS_E2E_ENABLED && expectedReading && (
        <View style={styles.e2eRow}>
          <Pressable
            testID="e2e-speech-pass"
            style={styles.e2eButton}
            disabled={disabled}
            onPress={() => handleSimulatedSpeech(expectedReading)}
          >
            <Text style={styles.e2eButtonText}>E2E Speak Pass</Text>
          </Pressable>
          <Pressable
            testID="e2e-speech-fail-partial"
            style={styles.e2eButton}
            disabled={disabled}
            onPress={() => handleSimulatedSpeech(buildPartialReading(expectedReading))}
          >
            <Text style={styles.e2eButtonText}>E2E Partial</Text>
          </Pressable>
          <Pressable
            testID="e2e-speech-fail-kanji"
            style={styles.e2eButton}
            disabled={disabled}
            onPress={() => handleSimulatedSpeech(E2E_WRONG_KANJI_TRANSCRIPT)}
          >
            <Text style={styles.e2eButtonText}>E2E Kanji</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export function SpeechInput(props: SpeechInputProps) {
  if (speechRecognitionPackage) {
    return <NativeSpeechInput {...props} pkg={speechRecognitionPackage} />;
  }

  const triggerFallbackSim = (spoken: string) => {
    if (props.disabled) {
      return;
    }
    const candidates = [spoken];
    const display = props.formatTranscript
      ? props.formatTranscript(candidates)
      : spoken;
    props.onResult(display || spoken, candidates);
  };

  return (
    <View style={styles.container}>
      <View testID="speech-transcript-box" style={styles.transcriptBox}>
        <Text style={styles.transcriptPlaceholder}>
          Speech recognition requires an Expo Dev Build. Use typing fallback below.
        </Text>
      </View>

      <Pressable
        testID="speech-typing-fallback-button"
        style={({ pressed }) => [
          styles.speakButton,
          props.disabled && styles.buttonDisabled,
          pressed && !props.disabled && styles.pressed,
        ]}
        disabled={props.disabled}
        onPress={props.onFallbackToTyping}
        accessibilityRole="button"
      >
        <Text style={styles.speakButtonText}>
          Can't speak now (type instead)
        </Text>
      </Pressable>

      {props.onRevealAnswer && (
        <Pressable
          testID="reveal-answer-button"
          style={({ pressed }) => [
            styles.revealButton,
            props.disabled && styles.buttonDisabled,
            pressed && !props.disabled && styles.pressed,
          ]}
          disabled={props.disabled}
          onPress={props.onRevealAnswer}
          accessibilityRole="button"
        >
          <Text style={styles.revealButtonText}>Show answer</Text>
        </Pressable>
      )}

      {IS_E2E_ENABLED && props.expectedReading && (
        <View style={styles.e2eRow}>
          <Pressable
            testID="e2e-speech-pass"
            style={styles.e2eButton}
            disabled={props.disabled}
            onPress={() => triggerFallbackSim(props.expectedReading!)}
          >
            <Text style={styles.e2eButtonText}>E2E Speak Pass</Text>
          </Pressable>
          <Pressable
            testID="e2e-speech-fail-partial"
            style={styles.e2eButton}
            disabled={props.disabled}
            onPress={() => triggerFallbackSim(buildPartialReading(props.expectedReading))}
          >
            <Text style={styles.e2eButtonText}>E2E Partial</Text>
          </Pressable>
          <Pressable
            testID="e2e-speech-fail-kanji"
            style={styles.e2eButton}
            disabled={props.disabled}
            onPress={() => triggerFallbackSim(E2E_WRONG_KANJI_TRANSCRIPT)}
          >
            <Text style={styles.e2eButtonText}>E2E Kanji</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  transcriptBox: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#d1d5db',
    paddingHorizontal: 16,
    paddingVertical: 16,
    minHeight: 56,
    justifyContent: 'center',
    alignItems: 'center',
  },
  transcriptText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#111827',
    textAlign: 'center',
  },
  transcriptPlaceholder: {
    fontSize: 15,
    fontWeight: '400',
    color: '#9ca3af',
    textAlign: 'center',
  },
  speakButton: {
    backgroundColor: '#2563eb',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  speakButtonListening: {
    backgroundColor: '#dc2626',
  },
  speakButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '600',
  },
  fallbackButton: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#d1d5db',
    paddingVertical: 12,
    alignItems: 'center',
  },
  fallbackButtonText: {
    color: '#4b5563',
    fontSize: 14,
    fontWeight: '600',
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
  buttonDisabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.75,
  },
  e2eRow: {
    flexDirection: 'row',
    gap: 8,
  },
  e2eButton: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d1d5db',
    paddingVertical: 8,
    alignItems: 'center',
  },
  e2eButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
});
