import { requireOptionalNativeModule } from 'expo';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const NATIVE_SPEECH_MODULE_NAME = 'ExpoSpeechRecognition';
const JAPANESE_SPEECH_LANG = 'ja-JP';
const SPEECH_MAX_ALTERNATIVES = 5;

type SpeechRecognitionPackage = typeof import('expo-speech-recognition');

const speechRecognitionPackage: SpeechRecognitionPackage | null =
  requireOptionalNativeModule(NATIVE_SPEECH_MODULE_NAME)
    ? (require('expo-speech-recognition') as SpeechRecognitionPackage)
    : null;

interface SpeechInputProps {
  disabled?: boolean;
  formatTranscript?: (candidates: string[]) => string;
  onResult: (primaryTranscript: string, candidates: string[]) => void;
  onFallbackToTyping: () => void;
}

interface NativeSpeechInputProps extends SpeechInputProps {
  pkg: SpeechRecognitionPackage;
}

function NativeSpeechInput({
  pkg,
  disabled = false,
  formatTranscript,
  onResult,
  onFallbackToTyping,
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

  return (
    <View style={styles.container}>
      <View style={styles.transcriptBox}>
        <Text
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
    </View>
  );
}

export function SpeechInput(props: SpeechInputProps) {
  if (speechRecognitionPackage) {
    return <NativeSpeechInput {...props} pkg={speechRecognitionPackage} />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.transcriptBox}>
        <Text style={styles.transcriptPlaceholder}>
          Speech recognition requires an Expo Dev Build. Use typing fallback below.
        </Text>
      </View>

      <Pressable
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
  buttonDisabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.75,
  },
});
