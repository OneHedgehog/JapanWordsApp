import React, { useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { E2E_PRESET_LIST, E2EPreset, IS_E2E_ENABLED } from './e2eHarness';

interface E2EPresetBarProps {
  activePreset: E2EPreset | null;
  onSelectPreset: (preset: E2EPreset) => void;
}

export function E2EPresetBar({ activePreset, onSelectPreset }: E2EPresetBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  if (!IS_E2E_ENABLED) {
    return null;
  }

  const handleToggleMenu = () => {
    Keyboard.dismiss();
    setMenuOpen((prev) => !prev);
  };

  const handleSelect = (preset: E2EPreset) => {
    Keyboard.dismiss();
    setMenuOpen(false);
    onSelectPreset(preset);
  };

  return (
    <>
      {menuOpen && (
        <SafeAreaView
          testID="e2e-preset-overlay"
          style={styles.overlay}
          edges={['top', 'bottom', 'left', 'right']}
        >
          <View style={styles.overlayHeader}>
            <Text style={styles.overlayTitle}>E2E Presets</Text>
            <Pressable
              testID="e2e-menu-close"
              style={styles.closeButton}
              onPress={() => setMenuOpen(false)}
            >
              <Text style={styles.closeButtonText}>Close</Text>
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={styles.overlayList}
            showsVerticalScrollIndicator={!IS_E2E_ENABLED}
          >
            {E2E_PRESET_LIST.map((preset) => (
              <Pressable
                key={preset}
                testID={`e2e-apply-${preset}`}
                style={({ pressed }) => [
                  styles.presetButton,
                  pressed && styles.pressed,
                ]}
                onPress={() => handleSelect(preset)}
              >
                <Text style={styles.presetButtonText}>{preset}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </SafeAreaView>
      )}

      <SafeAreaView
        edges={['bottom']}
        style={styles.barSafeArea}
        collapsable={false}
      >
        <View style={styles.bar} collapsable={false}>
          <Pressable
            testID="e2e-menu-toggle"
            style={({ pressed }) => [styles.toggleButton, pressed && styles.pressed]}
            onPress={handleToggleMenu}
          >
            <Text style={styles.toggleButtonText}>E2E Presets</Text>
          </Pressable>
          {activePreset && (
            <Text
              testID={`e2e-active-${activePreset}`}
              style={styles.activeLabel}
              numberOfLines={1}
            >
              {activePreset}
            </Text>
          )}
        </View>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  barSafeArea: {
    backgroundColor: '#111827',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 8,
  },
  toggleButton: {
    backgroundColor: '#374151',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  toggleButtonText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  activeLabel: {
    flex: 1,
    color: '#93c5fd',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'right',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#ffffff',
    zIndex: 999,
  },
  overlayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  overlayTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  closeButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
  },
  closeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  overlayList: {
    padding: 16,
    gap: 8,
  },
  presetButton: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  presetButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1d4ed8',
  },
  pressed: {
    opacity: 0.75,
  },
});
