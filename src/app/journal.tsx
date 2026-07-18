import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AudioPreview } from '@/components/audio-preview';
import { BottomNav, Button, Card, Eyebrow, Pill, Screen, Title } from '@/components/ui';
import { colors, typography } from '@/constants/theme';
import type { AudioAsset, JournalEntry } from '@/domain/models';
import { formatDuration } from '@/domain/models';
import { appRepository } from '@/state/app-context';

function JournalCard({ entry }: { entry: JournalEntry }) {
  const [audio, setAudio] = useState<AudioAsset>();
  useEffect(() => {
    if (entry.reflection?.audioAssetId) void appRepository.getAudioAsset(entry.reflection.audioAssetId).then(setAudio);
  }, [entry]);
  return (
    <Card style={styles.entry}>
      <View style={styles.entryTop}>
        <View style={styles.entryHeading}>
          <Text style={styles.entryTitle}>{entry.session.meditationTitle}</Text>
          <Text style={styles.date}>{new Date(entry.session.endedAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</Text>
        </View>
        <Pill tone={entry.session.status === 'completed' ? 'gold' : 'sage'}>{entry.session.status === 'completed' ? formatDuration(entry.session.durationMs) : 'Ended early'}</Pill>
      </View>
      {entry.reflection?.text ? <Text style={styles.reflection}>{entry.reflection.text}</Text> : null}
      {audio ? <AudioPreview asset={audio} label="Play audio reflection" /> : null}
      {!entry.reflection ? <Button variant="ghost" onPress={() => router.push(`/reflection/${entry.session.id}`)}>Add reflection</Button> : null}
    </Card>
  );
}

export default function JournalScreen() {
  const [entries, setEntries] = useState<JournalEntry[]>();
  useEffect(() => { void appRepository.listJournal().then(setEntries); }, []);
  return (
    <View style={styles.full}>
      <Screen>
        <View style={styles.header}><Eyebrow>Your notes</Eyebrow><Title>Reflection journal</Title><Text style={styles.copy}>A private history of showing up.</Text></View>
        {!entries ? <Text style={styles.copy}>Opening journal…</Text> : entries.length === 0 ? (
          <Card style={styles.empty}><Text style={styles.emptyMark}>◌</Text><Text style={styles.emptyTitle}>No sessions yet.</Text><Text style={styles.copy}>Complete a meditation and your reflection can begin here.</Text><Button onPress={() => router.push('/')}>Visit library</Button></Card>
        ) : <View style={styles.list}>{entries.map((entry) => <JournalCard key={entry.session.id} entry={entry} />)}</View>}
      </Screen>
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  full: { flex: 1 },
  header: { gap: 10, paddingTop: 40, paddingBottom: 28 },
  copy: { color: colors.muted, fontSize: 15, lineHeight: 23 },
  list: { gap: 14 },
  entry: { gap: 15 },
  entryTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  entryHeading: { flex: 1, gap: 4 },
  entryTitle: { color: colors.forest, fontFamily: typography.display, fontSize: 22 },
  date: { color: colors.muted, fontSize: 12 },
  reflection: { color: colors.ink, fontFamily: typography.display, fontSize: 18, lineHeight: 27, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  empty: { minHeight: 360, alignItems: 'center', justifyContent: 'center', gap: 15 },
  emptyMark: { color: colors.gold, fontSize: 70, fontWeight: '200' },
  emptyTitle: { color: colors.forest, fontFamily: typography.display, fontSize: 25 },
});
