import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BottomNav, Button, Card, Eyebrow, Pill, Screen, Title } from '@/components/ui';
import { colors, typography } from '@/constants/theme';
import { useApp, appRepository } from '@/state/app-context';
import { formatDuration, meditationDurationMs, type Meditation } from '@/domain/models';

const tutorial = [
  { number: '01', eyebrow: 'Build', title: 'Arrange your own guidance.', body: 'Combine your voice, breathing, silence, bells, and timers into one personal sequence.', visual: ['Voice prompt', 'Breathe · 5 cycles', 'Silence · 30s'] },
  { number: '02', eyebrow: 'Practice', title: 'Press play. Let the plan lead.', body: 'PROGMON moves through each block while you stay with the practice—not the clock.', visual: ['Inhale', 'Hold', 'Exhale'] },
  { number: '03', eyebrow: 'Reflect', title: 'Keep what surfaced.', body: 'Afterward, leave a private text or audio note. Everything stays in this browser.', visual: ['Today · 8 min', 'A little more spacious.'] },
];

function Tutorial() {
  const [page, setPage] = useState(0);
  const { completeOnboarding } = useApp();
  const item = tutorial[page];
  const finish = () => void completeOnboarding();
  return (
    <Screen>
      <View style={styles.tutorialTop}>
        <Text style={styles.wordmark}>PROGMON</Text>
        <Pressable accessibilityRole="button" onPress={finish}><Text style={styles.skip}>Skip</Text></Pressable>
      </View>
      <View style={styles.tutorialBody}>
        <View style={styles.numberCircle}><Text style={styles.number}>{item.number}</Text></View>
        <Eyebrow>{item.eyebrow}</Eyebrow>
        <Title>{item.title}</Title>
        <Text style={styles.tutorialCopy}>{item.body}</Text>
        <Card style={styles.tutorialVisual}>
          {item.visual.map((line, index) => (
            <View key={line} style={[styles.visualLine, index === 0 && styles.visualLineActive]}>
              <View style={[styles.visualDot, index === 0 && styles.visualDotActive]} />
              <Text style={styles.visualText}>{line}</Text>
            </View>
          ))}
        </Card>
      </View>
      <View style={styles.tutorialFooter}>
        <View style={styles.dots}>{tutorial.map((_, index) => <View key={index} style={[styles.pageDot, index === page && styles.pageDotActive]} />)}</View>
        <Button onPress={page === tutorial.length - 1 ? finish : () => setPage((current) => current + 1)}>{page === tutorial.length - 1 ? 'Enter the studio' : 'Continue'}</Button>
      </View>
    </Screen>
  );
}

function MeditationCard({ meditation, onDuplicate, onDelete }: { meditation: Meditation; onDuplicate: () => void; onDelete: () => void }) {
  const [duration, setDuration] = useState<number>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => { void appRepository.getMeditation(meditation.id).then((item) => setDuration(item ? meditationDurationMs(item.blocks) : 0)); }, [meditation]);
  return (
    <Card style={styles.meditationCard}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${meditation.title}`} onPress={() => router.push(`/editor/${meditation.id}`)}>
        <View style={styles.cardMain}>
          <Pill>{duration === undefined ? 'Loading' : formatDuration(duration)}</Pill>
          <Text style={styles.cardTitle}>{meditation.title}</Text>
          <Text style={styles.cardMeta}>Updated {new Date(meditation.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
        </View>
      </Pressable>
      {confirmDelete ? (
        <View style={styles.confirmDelete}>
          <Text style={styles.confirmCopy}>Delete this meditation and its journal entries?</Text>
          <View style={styles.confirmActions}>
            <Pressable accessibilityRole="button" onPress={() => setConfirmDelete(false)} style={styles.textAction}><Text style={styles.textActionLabel}>Cancel</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={onDelete} style={styles.textAction}><Text style={[styles.textActionLabel, styles.deleteLabel]}>Delete forever</Text></Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.cardActions}>
          <Pressable accessibilityRole="button" onPress={onDuplicate} style={styles.textAction}><Text style={styles.textActionLabel}>Duplicate</Text></Pressable>
          <Pressable accessibilityRole="button" onPress={() => setConfirmDelete(true)} style={styles.textAction}><Text style={[styles.textActionLabel, styles.deleteLabel]}>Delete</Text></Pressable>
        </View>
      )}
    </Card>
  );
}

function Library() {
  const { meditations, createMeditation, duplicateMeditation, deleteMeditation } = useApp();
  const create = async () => router.push(`/editor/${await createMeditation()}`);
  return (
    <View style={styles.full}>
      <Screen>
        <View style={styles.libraryHeader}>
          <View><Eyebrow>Your practice</Eyebrow><Title>Meditation library</Title></View>
          <Text style={styles.headerGlyph}>◌</Text>
        </View>
        {meditations.length === 0 ? (
          <Card style={styles.empty}>
            <View style={styles.emptyOrb}><Text style={styles.emptyOrbText}>＋</Text></View>
            <Text style={styles.emptyTitle}>Your studio is quiet.</Text>
            <Text style={styles.emptyCopy}>Create a meditation and arrange your first sequence of guidance.</Text>
            <Button onPress={create}>Create meditation</Button>
          </Card>
        ) : (
          <View style={styles.list}>
            <Button onPress={create}>＋ New meditation</Button>
            {meditations.map((meditation) => (
              <MeditationCard
                key={meditation.id}
                meditation={meditation}
                onDuplicate={() => void duplicateMeditation(meditation.id)}
                onDelete={() => void deleteMeditation(meditation.id)}
              />
            ))}
          </View>
        )}
        <Text style={styles.localNote}>Private by design · Stored only in this browser</Text>
      </Screen>
      <BottomNav />
    </View>
  );
}

export default function HomeScreen() {
  const { ready, error, onboardingComplete } = useApp();
  if (!ready) return <Screen><View style={styles.center}><Text style={styles.loading}>Opening your studio…</Text></View></Screen>;
  if (error) return <Screen><View style={styles.center}><Title size="medium">Local storage is unavailable.</Title><Text style={styles.tutorialCopy}>{error}</Text></View></Screen>;
  return onboardingComplete ? <Library /> : <Tutorial />;
}

const styles = StyleSheet.create({
  full: { flex: 1 },
  center: { flex: 1, minHeight: 500, alignItems: 'center', justifyContent: 'center', gap: 16 },
  loading: { color: colors.forest, fontFamily: typography.display, fontSize: 22 },
  tutorialTop: { paddingTop: 24, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  wordmark: { color: colors.forest, fontFamily: typography.body, fontSize: 14, fontWeight: '900', letterSpacing: 2.4 },
  skip: { color: colors.muted, fontSize: 14, fontWeight: '700', padding: 12 },
  tutorialBody: { flex: 1, justifyContent: 'center', gap: 14, paddingVertical: 24 },
  numberCircle: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.goldLight },
  number: { color: colors.forest, fontFamily: typography.display, fontSize: 18 },
  tutorialCopy: { color: colors.muted, fontFamily: typography.body, fontSize: 17, lineHeight: 26, maxWidth: 540 },
  tutorialVisual: { marginTop: 12, gap: 12 },
  visualLine: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, padding: 12, backgroundColor: colors.canvas },
  visualLineActive: { backgroundColor: colors.sageLight },
  visualDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.line },
  visualDotActive: { backgroundColor: colors.gold },
  visualText: { color: colors.forest, fontSize: 14, fontWeight: '700' },
  tutorialFooter: { gap: 18, paddingBottom: 12 },
  dots: { flexDirection: 'row', gap: 7, justifyContent: 'center' },
  pageDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.line },
  pageDotActive: { width: 22, backgroundColor: colors.forest },
  libraryHeader: { paddingTop: 36, paddingBottom: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerGlyph: { color: colors.gold, fontSize: 54, fontWeight: '200' },
  empty: { alignItems: 'center', gap: 16, paddingVertical: 42 },
  emptyOrb: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sageLight },
  emptyOrbText: { color: colors.forest, fontSize: 34, fontWeight: '300' },
  emptyTitle: { color: colors.forest, fontFamily: typography.display, fontSize: 26 },
  emptyCopy: { color: colors.muted, fontSize: 15, lineHeight: 23, textAlign: 'center', maxWidth: 360, marginBottom: 4 },
  list: { gap: 14 },
  meditationCard: { padding: 0, overflow: 'hidden' },
  cardMain: { padding: 20, gap: 9 },
  cardTitle: { color: colors.forest, fontFamily: typography.display, fontSize: 24 },
  cardMeta: { color: colors.muted, fontSize: 13 },
  cardActions: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.line },
  textAction: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  textActionLabel: { color: colors.forest, fontSize: 13, fontWeight: '700' },
  deleteLabel: { color: colors.danger },
  confirmDelete: { borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: '#F8ECE9' },
  confirmCopy: { color: colors.danger, fontSize: 13, lineHeight: 19, paddingHorizontal: 16, paddingTop: 14, textAlign: 'center' },
  confirmActions: { flexDirection: 'row' },
  localNote: { color: colors.muted, textAlign: 'center', fontSize: 12, marginTop: 28 },
});
