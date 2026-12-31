import {
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { notify } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { authHeader } from '@/lib/supabase';
import { readRecording, RECORDING_OPTIONS } from '@/lib/voice';
import { useAuth } from '@/state/auth';

const MAX_MS = 5 * 60 * 1000;
const BARS = [0.45, 0.75, 1, 0.75, 0.45];

async function transcribeAudio(uri: string): Promise<string> {
  const body = await readRecording(uri);
  const res = await fetch('/api/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await authHeader()) },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
  if (!res.ok) throw new Error(json.error ?? `Voice is unavailable (HTTP ${res.status}).`);
  return json.text ?? '';
}

/** Mic level in dBFS (about -60 quiet … 0 loud) → 0…1. */
function levelOf(metering: number | undefined): number {
  if (metering == null || !Number.isFinite(metering)) return 0;
  return Math.max(0, Math.min(1, (metering + 55) / 45));
}

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * Tap to record, tap again to stop. The transcript goes into the text box so it can be fixed before sending.
 * While recording, a halo pulses with their voice and a "Listening…" pill shows the time and live level,
 * so it's clear the mic is picking them up. Hidden until they sign in (when accounts are on): the server
 * only transcribes for signed-in people, and nobody should talk for minutes and then lose it.
 */
export function MicButton(props: { onText: (text: string) => void; disabled?: boolean }) {
  return useVoiceAvailable() ? <Recorder {...props} /> : null;
}

/** Whether voice answers work right now. */
export function useVoiceAvailable(): boolean {
  const { enabled, session } = useAuth();
  return !enabled || !!session;
}

function Recorder({ onText, disabled }: { onText: (text: string) => void; disabled?: boolean }) {
  const theme = useTheme();
  const recorder = useAudioRecorder(RECORDING_OPTIONS);
  const status = useAudioRecorderState(recorder, 100);
  const [state, setState] = useState<'idle' | 'recording' | 'transcribing'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  // A steady breathing pulse while recording, even if the device doesn't report levels.
  const recording = state === 'recording';
  useEffect(() => {
    if (!recording) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [recording, pulse]);

  const start = async () => {
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      notify('Microphone off', 'Allow microphone access in your settings to answer by voice.');
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    setState('recording');
    timer.current = setTimeout(stop, MAX_MS);
  };

  const stop = async () => {
    if (timer.current) clearTimeout(timer.current);
    setState('transcribing');
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      if (!recorder.uri) throw new Error('Nothing was recorded.');
      const text = await transcribeAudio(recorder.uri);
      if (text) onText(text);
      else notify('No speech heard', 'Try again a little closer to the microphone.');
    } catch (e) {
      notify('Voice didn’t work', e instanceof Error ? e.message : 'Try again, or type instead.');
    } finally {
      setState('idle');
    }
  };

  const level = recording ? levelOf(status.metering) : 0;
  const haloScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1.1 + level * 0.5, 1.25 + level * 0.6] });
  const haloOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.15] });

  return (
    <View style={styles.wrap}>
      {state !== 'idle' && (
        <View
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          style={[styles.pill, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          {recording ? (
            <>
              <View style={[styles.dot, { backgroundColor: theme.danger }]} />
              <ThemedText type="small">Listening… {clock(status.durationMillis)}</ThemedText>
              <View style={styles.bars}>
                {BARS.map((weight, i) => (
                  <View
                    key={i}
                    style={[styles.bar, { backgroundColor: theme.danger, height: 4 + Math.round(14 * level * weight) }]}
                  />
                ))}
              </View>
            </>
          ) : (
            <ThemedText type="small" themeColor="textSecondary">
              Writing it down…
            </ThemedText>
          )}
        </View>
      )}
      {recording && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.halo,
            { backgroundColor: theme.danger, opacity: haloOpacity, transform: [{ scale: haloScale }] },
          ]}
        />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={recording ? 'Stop recording' : 'Answer by voice'}
        disabled={disabled || state === 'transcribing'}
        onPress={() => (recording ? stop() : start().catch((e) => notify('Microphone error', String(e))))}
        style={[
          styles.button,
          { backgroundColor: recording ? theme.danger : theme.backgroundElement, opacity: disabled ? 0.5 : 1 },
        ]}>
        {state === 'transcribing' ? (
          <ActivityIndicator color={theme.accent} />
        ) : (
          <ThemedText style={[styles.icon, recording && { color: '#FFFFFF' }]}>{recording ? '■' : '🎙'}</ThemedText>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  button: {
    borderWidth: 1,
    borderColor: Colors.light.border,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: { position: 'absolute', width: 48, height: 48, borderRadius: 24 },
  icon: { fontSize: 20, lineHeight: 24 },
  pill: {
    position: 'absolute',
    bottom: 58,
    right: 0,
    zIndex: 10,
    // Anchored to the 48 px button, so it needs its own width or the text would wrap.
    width: 196,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.five,
    borderWidth: 1,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  bars: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 18 },
  bar: { width: 3, borderRadius: 2 },
});
