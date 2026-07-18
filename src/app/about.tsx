import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BottomNav, Button, Card, Eyebrow, Screen, Title } from '@/components/ui';
import { colors, typography } from '@/constants/theme';
import { useApp } from '@/state/app-context';

export default function AboutScreen() {
  const { replayOnboarding } = useApp();
  return (
    <View style={styles.full}>
      <Screen>
        <View style={styles.header}><Eyebrow>The studio</Eyebrow><Title>Made for your own voice.</Title><Text style={styles.copy}>PROGMON is a tool for designing practice—not a feed of someone else’s content.</Text></View>
        <Card style={styles.card}>
          <Text style={styles.cardTitle}>Local and private</Text>
          <Text style={styles.copy}>Meditations, recordings, and reflections stay inside this browser. There is no account and nothing is uploaded.</Text>
        </Card>
        <Card style={styles.warning}>
          <Text style={styles.cardTitle}>Keep this in mind</Text>
          <Text style={styles.copy}>Clearing this site’s browser data or uninstalling the web app can permanently remove your practice history.</Text>
        </Card>
        <Card style={styles.card}>
          <Text style={styles.cardTitle}>Foreground practice</Text>
          <Text style={styles.copy}>Keep PROGMON open while meditating. If your phone hides the app, playback pauses safely until you return.</Text>
        </Card>
        <View style={styles.actions}>
          <Button variant="secondary" onPress={async () => { await replayOnboarding(); router.replace('/'); }}>Replay introduction</Button>
        </View>
        <Text style={styles.version}>PROGMON MVP · 0.1.0</Text>
      </Screen>
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  full: { flex: 1 },
  header: { gap: 12, paddingTop: 40, paddingBottom: 28 },
  copy: { color: colors.muted, fontSize: 15, lineHeight: 23 },
  card: { gap: 9, marginBottom: 13 },
  warning: { gap: 9, marginBottom: 13, backgroundColor: colors.goldLight },
  cardTitle: { color: colors.forest, fontFamily: typography.display, fontSize: 21 },
  actions: { marginTop: 8 },
  version: { color: colors.muted, textAlign: 'center', fontSize: 11, marginTop: 24 },
});
