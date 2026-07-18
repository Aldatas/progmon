import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AudioPreview } from '@/components/audio-preview';
import { RecorderPanel } from '@/components/recorder-panel';
import { Button, Card, Eyebrow, Screen, Title, TopBar } from '@/components/ui';
import { colors, typography } from '@/constants/theme';
import type { AudioAsset, MeditationSession, Reflection } from '@/domain/models';
import { createId } from '@/domain/models';
import { appRepository } from '@/state/app-context';

export default function ReflectionScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const [session, setSession] = useState<MeditationSession>();
  const [existing, setExisting] = useState<Reflection>();
  const [text, setText] = useState('');
  const [audio, setAudio] = useState<AudioAsset>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!sessionId) return;
    void Promise.all([appRepository.getSession(sessionId), appRepository.listJournal()]).then(async ([loadedSession, journal]) => {
      if (!loadedSession) { router.replace('/journal'); return; }
      setSession(loadedSession);
      const reflection = journal.find((entry) => entry.session.id === sessionId)?.reflection;
      if (reflection) {
        setExisting(reflection);
        setText(reflection.text);
        if (reflection.audioAssetId) setAudio(await appRepository.getAudioAsset(reflection.audioAssetId));
      }
    });
  }, [sessionId]);

  const saveAudio = async (asset: AudioAsset) => {
    await appRepository.saveAudioAsset(asset);
    if (audio && audio.id !== existing?.audioAssetId) await appRepository.deleteAudioAsset(audio.id);
    setAudio(asset);
  };

  const save = async () => {
    if (!session) return;
    setSaving(true);
    const now = Date.now();
    await appRepository.saveReflection({
      id: existing?.id ?? createId(),
      sessionId: session.id,
      text: text.trim(),
      audioAssetId: audio?.id,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    setSaving(false);
    router.replace('/journal');
  };

  if (!session) return <Screen><TopBar title="Reflection" back /><View style={styles.loading}><Text style={styles.copy}>Opening your journal…</Text></View></Screen>;

  return (
    <Screen>
      <TopBar title="Reflection" back />
      <View style={styles.header}>
        <Eyebrow>{new Date(session.endedAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}</Eyebrow>
        <Title>What is here now?</Title>
        <Text style={styles.copy}>No analysis required. A word, a feeling, or silence is enough.</Text>
      </View>
      <Card style={styles.noteCard}>
        <Text style={styles.label}>Written note</Text>
        <TextInput
          accessibilityLabel="Written reflection"
          multiline
          placeholder="Notice what feels present…"
          placeholderTextColor={colors.muted}
          value={text}
          onChangeText={setText}
          style={styles.textarea}
        />
      </Card>
      <Card style={styles.audioCard}>
        <View style={styles.audioHeading}><Text style={styles.label}>Audio note</Text><Text style={styles.optional}>Optional</Text></View>
        {audio ? <AudioPreview asset={audio} label="Play audio note" /> : null}
        <RecorderPanel compact onSaved={saveAudio} />
      </Card>
      <Text style={styles.private}>Your reflection stays on this device and is never uploaded.</Text>
      <View style={styles.actions}>
        <Button disabled={saving || (!text.trim() && !audio)} onPress={() => void save()}>{saving ? 'Saving…' : 'Save reflection'}</Button>
        <Button variant="ghost" onPress={() => router.replace('/journal')}>Skip for now</Button>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { minHeight: 500, alignItems: 'center', justifyContent: 'center' },
  header: { gap: 12, paddingVertical: 28 },
  copy: { color: colors.muted, fontSize: 16, lineHeight: 24 },
  noteCard: { gap: 10, marginBottom: 14 },
  audioCard: { gap: 12 },
  label: { color: colors.forest, fontSize: 13, fontWeight: '800', letterSpacing: 0.4 },
  textarea: { minHeight: 150, color: colors.ink, fontFamily: typography.display, fontSize: 21, lineHeight: 31, textAlignVertical: 'top', outlineStyle: 'none' } as never,
  audioHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  optional: { color: colors.muted, fontSize: 12 },
  private: { color: colors.muted, fontSize: 12, textAlign: 'center', marginVertical: 18 },
  actions: { gap: 10 },
});
