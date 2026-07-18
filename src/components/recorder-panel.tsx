import { useState } from 'react';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { StyleSheet, Text, View } from 'react-native';
import { colors, typography } from '@/constants/theme';
import type { AudioAsset } from '@/domain/models';
import { createId, formatDuration } from '@/domain/models';
import { Button } from './ui';

export function RecorderPanel({ onSaved, compact = false }: { onSaved: (asset: AudioAsset) => Promise<void> | void; compact?: boolean }) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 100);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const start = async () => {
    setError(undefined);
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      setError('Microphone access is off. Allow it in your browser settings, then try again.');
      return;
    }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      setError('Recording could not start. Check that no other app is using the microphone.');
    }
  };

  const stop = async () => {
    setSaving(true);
    setError(undefined);
    const durationMs = Math.max(300, state.durationMillis);
    try {
      await recorder.stop();
      const uri = recorder.uri ?? recorder.getStatus().url;
      if (!uri) throw new Error('No recording URL');
      const response = await fetch(uri);
      const blob = await response.blob();
      const asset: AudioAsset = {
        id: createId(),
        blob,
        mimeType: blob.type || 'audio/webm',
        durationMs,
        createdAt: Date.now(),
      };
      await onSaved(asset);
      const storage = navigator.storage as StorageManager & { persist?: () => Promise<boolean> };
      const persistenceRequest = storage?.persist?.();
      if (persistenceRequest) void persistenceRequest.catch(() => undefined);
    } catch {
      setError('The recording ended, but it could not be saved. Please record it again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.panel, compact && styles.compact]}>
      <View style={styles.statusRow}>
        <View style={[styles.dot, state.isRecording && styles.dotLive]} />
        <Text style={styles.status}>{state.isRecording ? `Recording · ${formatDuration(state.durationMillis)}` : 'Microphone ready when you are'}</Text>
      </View>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Button disabled={saving} variant={state.isRecording ? 'danger' : 'secondary'} onPress={state.isRecording ? stop : start}>
        {saving ? 'Saving…' : state.isRecording ? 'Stop & save' : 'Record audio'}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 12, padding: 16, borderRadius: 18, backgroundColor: colors.sageLight },
  compact: { padding: 12 },
  statusRow: { flexDirection: 'row', gap: 9, alignItems: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.sage },
  dotLive: { backgroundColor: colors.danger },
  status: { color: colors.forest, fontFamily: typography.body, fontSize: 13, fontWeight: '700' },
  error: { color: colors.danger, fontSize: 13, lineHeight: 19 },
});
