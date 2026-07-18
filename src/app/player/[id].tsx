import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Eyebrow, Screen, TopBar } from '@/components/ui';
import { colors, typography } from '@/constants/theme';
import type { AudioAsset, MeditationSession, MeditationWithBlocks } from '@/domain/models';
import { blockDurationMs, breathingPhaseAt, createId, formatDuration, meditationDurationMs } from '@/domain/models';
import type { PlaybackHandle } from '@/domain/ports';
import { elapsedAt, initialPlaybackState, playbackReducer, timelineProgress } from '@/domain/playback';
import { audioPort } from '@/services/audio';
import { wakeLockPort } from '@/services/wake-lock';
import { appRepository } from '@/state/app-context';

const labels = { voice: 'Voice prompt', silence: 'Silence', breathing: 'Breathing', bell: 'Bell', timer: 'Timer' } as const;

export default function PlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [meditation, setMeditation] = useState<MeditationWithBlocks>();
  const [state, dispatch] = useReducer(playbackReducer, initialPlaybackState);
  const stateRef = useRef(state);
  const [assets, setAssets] = useState<Map<string, AudioAsset>>(new Map());
  const [preflightError, setPreflightError] = useState<string>();
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [sessionId, setSessionId] = useState<string>();
  const activeHandle = useRef<PlaybackHandle | undefined>(undefined);
  const activeIndex = useRef(-1);
  const sessionStartedAt = useRef<number | undefined>(undefined);
  const savedTerminalState = useRef(false);

  stateRef.current = state;

  useEffect(() => {
    if (!id) return;
    void appRepository.getMeditation(id).then((loaded) => loaded ? setMeditation(loaded) : router.replace('/'));
  }, [id]);

  const current = meditation?.blocks[state.currentIndex];
  const now = Date.now();
  const elapsed = elapsedAt(state, now);
  const currentDuration = current ? blockDurationMs(current) : 0;
  const overallProgress = meditation ? timelineProgress(meditation.blocks, state, now) : 0;

  const cleanupAudio = () => {
    activeHandle.current?.stop();
    activeHandle.current?.release();
    activeHandle.current = undefined;
    activeIndex.current = -1;
  };

  const begin = async () => {
    if (!meditation || meditation.blocks.length === 0) return;
    dispatch({ type: 'PREPARE' });
    setPreflightError(undefined);
    const loadedAssets = new Map<string, AudioAsset>();
    for (const block of meditation.blocks) {
      if (block.type !== 'voice') continue;
      const asset = await appRepository.getAudioAsset(block.audioAssetId);
      if (!asset?.blob?.size) {
        setPreflightError('A voice prompt is missing its recording. Return to the editor and replace that block.');
        dispatch({ type: 'ERROR', message: 'Missing voice recording' });
        return;
      }
      loadedAssets.set(asset.id, asset);
    }
    setAssets(loadedAssets);
    setWakeLockActive(await wakeLockPort.acquire());
    const startedAt = Date.now();
    sessionStartedAt.current = startedAt;
    savedTerminalState.current = false;
    dispatch({ type: 'START', now: startedAt });
  };

  useEffect(() => {
    if (!meditation || state.status !== 'playing' || !current) return;
    if (activeIndex.current === state.currentIndex) {
      activeHandle.current?.resume();
      return;
    }
    cleanupAudio();
    activeIndex.current = state.currentIndex;
    const finish = () => dispatch({ type: 'ADVANCE', now: Date.now(), blockCount: meditation.blocks.length });
    if (current.type === 'voice') {
      const asset = assets.get(current.audioAssetId);
      if (!asset) { dispatch({ type: 'ERROR', message: 'Voice recording unavailable' }); return; }
      activeHandle.current = audioPort.playAsset(asset, finish, (message) => dispatch({ type: 'ERROR', message }));
    } else if (current.type === 'bell') {
      activeHandle.current = audioPort.playBell(finish);
    }
  }, [assets, current, meditation, state.currentIndex, state.status]);

  useEffect(() => {
    if (state.status === 'paused') activeHandle.current?.pause();
    if (state.status !== 'playing' || !current || current.type === 'voice' || current.type === 'bell') return;
    const timer = setInterval(() => {
      const tickNow = Date.now();
      if (elapsedAt(stateRef.current, tickNow) >= blockDurationMs(current)) {
        dispatch({ type: 'ADVANCE', now: tickNow, blockCount: meditation?.blocks.length ?? 0 });
      } else {
        dispatch({ type: 'TICK', now: tickNow });
      }
    }, 100);
    return () => clearInterval(timer);
  }, [current, meditation?.blocks.length, state.status]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && stateRef.current.status === 'playing') {
        dispatch({ type: 'PAUSE', now: Date.now() });
        void wakeLockPort.release().then(() => setWakeLockActive(false));
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    if (!meditation || savedTerminalState.current || (state.status !== 'completed' && state.status !== 'stopped')) return;
    savedTerminalState.current = true;
    cleanupAudio();
    void wakeLockPort.release().then(() => setWakeLockActive(false));
    const endedAt = Date.now();
    const nextSessionId = createId();
    const session: MeditationSession = {
      id: nextSessionId,
      meditationId: meditation.id,
      meditationTitle: meditation.title,
      startedAt: sessionStartedAt.current ?? endedAt,
      endedAt,
      durationMs: endedAt - (sessionStartedAt.current ?? endedAt),
      status: state.status,
    };
    void appRepository.saveSession(session).then(() => setSessionId(nextSessionId));
  }, [meditation, state.status]);

  useEffect(() => {
    if (state.status !== 'error') return;
    cleanupAudio();
    void wakeLockPort.release().then(() => setWakeLockActive(false));
  }, [state.status]);

  useEffect(() => () => { cleanupAudio(); void wakeLockPort.release(); }, []);

  const pause = () => dispatch({ type: 'PAUSE', now: Date.now() });
  const resume = async () => {
    setWakeLockActive(await wakeLockPort.acquire());
    dispatch({ type: 'RESUME', now: Date.now() });
  };
  const stop = () => dispatch({ type: 'STOP' });

  const breathing = useMemo(() => current?.type === 'breathing' ? breathingPhaseAt(current, elapsed) : undefined, [current, elapsed]);

  if (!meditation) return <Screen><TopBar title="Player" back /><View style={styles.center}><Text style={styles.muted}>Preparing your meditation…</Text></View></Screen>;

  if (state.status === 'idle' || state.status === 'preparing' || (state.status === 'error' && preflightError)) {
    return (
      <Screen>
        <TopBar title="Ready to begin" back />
        <View style={styles.ready}>
          <View style={styles.readyOrb}><Text style={styles.readyMark}>◌</Text></View>
          <Eyebrow>{meditation.blocks.length} {meditation.blocks.length === 1 ? 'block' : 'blocks'} · {formatDuration(meditationDurationMs(meditation.blocks))}</Eyebrow>
          <Text style={styles.readyTitle}>{meditation.title}</Text>
          <Text style={styles.readyCopy}>Stay on this screen during your practice. PROGMON will pause safely if the app moves to the background.</Text>
          {preflightError ? <Text accessibilityRole="alert" style={styles.error}>{preflightError}</Text> : null}
          {preflightError ? <Button variant="secondary" onPress={() => router.replace(`/editor/${meditation.id}`)}>Return to editor</Button> : <Button disabled={state.status === 'preparing'} onPress={() => void begin()}>{state.status === 'preparing' ? 'Checking recordings…' : 'Begin meditation'}</Button>}
        </View>
      </Screen>
    );
  }

  if (state.status === 'completed' || state.status === 'stopped') {
    return (
      <Screen>
        <View style={styles.complete}>
          <View style={styles.completeOrb}><Text style={styles.completeMark}>✓</Text></View>
          <Eyebrow>{state.status === 'completed' ? 'Practice complete' : 'Practice ended'}</Eyebrow>
          <Text style={styles.readyTitle}>{state.status === 'completed' ? 'Take one quiet moment.' : 'Your session was saved.'}</Text>
          <Text style={styles.readyCopy}>If anything surfaced, leave a private note while it is still close.</Text>
          <Button disabled={!sessionId} onPress={() => sessionId && router.replace(`/reflection/${sessionId}`)}>Add a reflection</Button>
          <Button variant="ghost" onPress={() => router.replace('/')}>Not now</Button>
        </View>
      </Screen>
    );
  }

  if (state.status === 'error') {
    return <Screen><TopBar title="Playback paused" back /><View style={styles.ready}><Text style={styles.error}>{state.error}</Text><Button variant="secondary" onPress={() => router.replace(`/editor/${meditation.id}`)}>Check meditation</Button></View></Screen>;
  }

  return (
    <Screen scroll={false}>
      <View style={styles.playerTop}>
        <Pressable accessibilityRole="button" onPress={stop}><Text style={styles.exit}>End</Text></Pressable>
        <Text style={styles.playerTitle}>{meditation.title}</Text>
        <Text style={styles.wake}>{wakeLockActive ? 'Awake' : 'Open'}</Text>
      </View>
      <View style={styles.playerBody}>
        <Eyebrow>Block {state.currentIndex + 1} of {meditation.blocks.length}</Eyebrow>
        <View style={[styles.practiceOrb, breathing && { transform: [{ scale: breathing.label === 'Inhale' ? 0.86 + breathing.progress * 0.22 : breathing.label === 'Exhale' ? 1.08 - breathing.progress * 0.22 : 1.08 }] }]}>
          <View style={styles.practiceInner}>
            <Text style={styles.practiceIcon}>{current?.type === 'breathing' ? '◎' : current?.type === 'voice' ? '◉' : current?.type === 'bell' ? '♢' : current?.type === 'timer' ? '◷' : '· · ·'}</Text>
          </View>
        </View>
        <Text style={styles.phase}>{breathing?.label ?? (current ? labels[current.type] : '')}</Text>
        {breathing ? <Text style={styles.muted}>Cycle {breathing.cycle + 1} of {current?.type === 'breathing' ? current.cycles : 0}</Text> : null}
        {current?.type === 'timer' ? <Text style={styles.countdown}>{formatDuration(Math.max(0, currentDuration - elapsed))}</Text> : null}
        {current?.type === 'silence' ? <Text style={styles.muted}>Nothing to do. Nowhere to go.</Text> : null}
      </View>
      <View style={styles.controls}>
        <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${overallProgress * 100}%` }]} /></View>
        <Text style={styles.progressLabel}>{formatDuration(Math.min(currentDuration, elapsed))} of {formatDuration(currentDuration)}</Text>
        <Button onPress={state.status === 'paused' ? () => void resume() : pause}>{state.status === 'paused' ? 'Resume' : 'Pause'}</Button>
        {state.status === 'paused' ? <Text style={styles.pauseNote}>Paused safely. Tap resume when you are ready.</Text> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  muted: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  ready: { flex: 1, minHeight: 560, justifyContent: 'center', alignItems: 'center', gap: 17, paddingVertical: 32 },
  readyOrb: { width: 126, height: 126, borderRadius: 63, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sageLight, marginBottom: 8 },
  readyMark: { color: colors.gold, fontSize: 76, fontWeight: '200' },
  readyTitle: { color: colors.forest, fontFamily: typography.display, fontSize: 34, lineHeight: 41, textAlign: 'center' },
  readyCopy: { color: colors.muted, fontSize: 16, lineHeight: 25, textAlign: 'center', maxWidth: 440 },
  error: { color: colors.danger, backgroundColor: '#F8ECE9', padding: 14, borderRadius: 14, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  complete: { flex: 1, minHeight: 600, alignItems: 'center', justifyContent: 'center', gap: 17 },
  completeOrb: { width: 100, height: 100, borderRadius: 50, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.goldLight },
  completeMark: { color: colors.forest, fontSize: 36 },
  playerTop: { minHeight: 72, width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  exit: { color: colors.forest, fontSize: 14, fontWeight: '800', padding: 10 },
  playerTitle: { flex: 1, color: colors.forest, textAlign: 'center', fontSize: 14, fontWeight: '700' },
  wake: { color: colors.muted, width: 52, textAlign: 'right', fontSize: 11, fontWeight: '700' },
  playerBody: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', gap: 15 },
  practiceOrb: { width: 228, height: 228, borderRadius: 114, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sageLight, borderWidth: 1, borderColor: colors.sage, marginVertical: 18 },
  practiceInner: { width: 156, height: 156, borderRadius: 78, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper },
  practiceIcon: { color: colors.forest, fontSize: 46, fontWeight: '300' },
  phase: { color: colors.forest, fontFamily: typography.display, fontSize: 32 },
  countdown: { color: colors.forest, fontFamily: typography.display, fontSize: 24 },
  controls: { width: '100%', gap: 10, paddingBottom: 26 },
  progressTrack: { height: 5, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' },
  progressFill: { height: 5, borderRadius: 3, backgroundColor: colors.gold },
  progressLabel: { color: colors.muted, fontSize: 11, textAlign: 'center' },
  pauseNote: { color: colors.muted, fontSize: 12, textAlign: 'center' },
});
