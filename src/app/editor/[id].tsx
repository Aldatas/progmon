import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AudioPreview } from '@/components/audio-preview';
import { RecorderPanel } from '@/components/recorder-panel';
import { Button, Card, Eyebrow, IconButton, Pill, Screen, TopBar } from '@/components/ui';
import { colors, typography } from '@/constants/theme';
import type { AudioAsset, Meditation, MeditationBlock } from '@/domain/models';
import { blockDurationMs, createId, duplicateBlock, formatDuration, makeBlock, meditationDurationMs, moveBlock, normalizePositions } from '@/domain/models';
import { appRepository, useApp } from '@/state/app-context';

const blockMeta = {
  voice: { icon: '◉', label: 'Voice prompt', tone: '#E7DDD3' },
  silence: { icon: '· · ·', label: 'Silence', tone: '#E4ECE6' },
  breathing: { icon: '◎', label: 'Breathing', tone: '#DFE9ED' },
  bell: { icon: '♢', label: 'Bell', tone: '#F3E4BE' },
  timer: { icon: '◷', label: 'Timer', tone: '#EBE5EF' },
} as const;

function NumberField({ label, value, onChange, suffix = 'sec' }: { label: string; value: number; onChange: (value: number) => void; suffix?: string }) {
  return (
    <View style={styles.numberField}>
      <Text style={styles.numberLabel}>{label}</Text>
      <View style={styles.numberInputWrap}>
        <TextInput
          accessibilityLabel={label}
          inputMode="numeric"
          value={String(value)}
          onChangeText={(text) => onChange(Math.max(0, Number.parseInt(text.replace(/\D/g, ''), 10) || 0))}
          style={styles.numberInput}
        />
        <Text style={styles.suffix}>{suffix}</Text>
      </View>
    </View>
  );
}

function VoicePreviewById({ assetId }: { assetId: string }) {
  const [asset, setAsset] = useState<AudioAsset>();
  useEffect(() => { void appRepository.getAudioAsset(assetId).then(setAsset); }, [assetId]);
  return asset ? <AudioPreview asset={asset} /> : <Text style={styles.missing}>Recording unavailable</Text>;
}

function BlockCard({
  block,
  index,
  count,
  expanded,
  onExpand,
  onChange,
  onMove,
  onDuplicate,
  onDelete,
}: {
  block: MeditationBlock;
  index: number;
  count: number;
  expanded: boolean;
  onExpand: () => void;
  onChange: (block: MeditationBlock) => void;
  onMove: (direction: -1 | 1) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const meta = blockMeta[block.type];
  return (
    <View style={styles.timelineRow}>
      <View style={styles.timelineRail}>
        <View style={[styles.blockIcon, { backgroundColor: meta.tone }]}><Text style={styles.blockIconText}>{meta.icon}</Text></View>
        {index < count - 1 ? <View style={styles.railLine} /> : null}
      </View>
      <Card style={styles.blockCard}>
        <Pressable accessibilityRole="button" onPress={onExpand} style={styles.blockHeader}>
          <View style={styles.blockHeading}>
            <Text style={styles.blockTitle}>{meta.label}</Text>
            <Text style={styles.blockDuration}>{formatDuration(blockDurationMs(block))}</Text>
          </View>
          <Text style={styles.chevron}>{expanded ? '−' : '+'}</Text>
        </Pressable>
        {expanded ? (
          <View style={styles.editorBody}>
            {block.type === 'voice' ? <VoicePreviewById assetId={block.audioAssetId} /> : null}
            {(block.type === 'silence' || block.type === 'timer') ? (
              <NumberField label="Duration" value={Math.round(block.durationMs / 1000)} onChange={(seconds) => onChange({ ...block, durationMs: Math.max(1, seconds) * 1000 })} />
            ) : null}
            {block.type === 'breathing' ? (
              <View style={styles.fieldGrid}>
                <NumberField label="Inhale" value={block.inhaleMs / 1000} onChange={(seconds) => onChange({ ...block, inhaleMs: Math.max(1, seconds) * 1000 })} />
                <NumberField label="Hold" value={block.holdInMs / 1000} onChange={(seconds) => onChange({ ...block, holdInMs: seconds * 1000 })} />
                <NumberField label="Exhale" value={block.exhaleMs / 1000} onChange={(seconds) => onChange({ ...block, exhaleMs: Math.max(1, seconds) * 1000 })} />
                <NumberField label="Rest" value={block.holdOutMs / 1000} onChange={(seconds) => onChange({ ...block, holdOutMs: seconds * 1000 })} />
                <NumberField label="Cycles" value={block.cycles} suffix="times" onChange={(cycles) => onChange({ ...block, cycles: Math.max(1, cycles) })} />
              </View>
            ) : null}
            {block.type === 'bell' ? <Text style={styles.helper}>A warm two-tone bell plays once, then the next block begins.</Text> : null}
            <View style={styles.blockTools}>
              <IconButton label="Move block up" icon="↑" disabled={index === 0} onPress={() => onMove(-1)} />
              <IconButton label="Move block down" icon="↓" disabled={index === count - 1} onPress={() => onMove(1)} />
              <IconButton label="Duplicate block" icon="⧉" onPress={onDuplicate} />
              <IconButton label="Delete block" icon="×" onPress={onDelete} />
            </View>
          </View>
        ) : null}
      </Card>
    </View>
  );
}

export default function EditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { saveMeditation } = useApp();
  const [meditation, setMeditation] = useState<Meditation>();
  const [blocks, setBlocks] = useState<MeditationBlock[]>([]);
  const [expandedId, setExpandedId] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [addingVoice, setAddingVoice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!id) return;
    void appRepository.getMeditation(id).then((loaded) => {
      if (!loaded) { router.replace('/'); return; }
      const { blocks: loadedBlocks, ...loadedMeditation } = loaded;
      setMeditation(loadedMeditation);
      setBlocks(loadedBlocks);
    });
  }, [id]);

  const duration = useMemo(() => meditationDurationMs(blocks), [blocks]);
  const changeBlocks = (next: MeditationBlock[]) => { setBlocks(normalizePositions(next)); setDirty(true); };

  const save = async () => {
    if (!meditation) return;
    setSaving(true);
    await saveMeditation(meditation, blocks);
    setDirty(false);
    setSaving(false);
  };

  const add = (type: 'silence' | 'breathing' | 'bell' | 'timer') => {
    if (!meditation) return;
    const block = makeBlock(type, meditation.id, blocks.length);
    changeBlocks([...blocks, block]);
    setExpandedId(block.id);
    setAdding(false);
  };

  const saveVoice = async (asset: AudioAsset) => {
    if (!meditation) return;
    await appRepository.saveAudioAsset(asset);
    const block: MeditationBlock = { id: createId(), meditationId: meditation.id, position: blocks.length, type: 'voice', audioAssetId: asset.id, durationMs: asset.durationMs };
    changeBlocks([...blocks, block]);
    setExpandedId(block.id);
    setAddingVoice(false);
    setAdding(false);
  };

  if (!meditation) return <Screen><TopBar title="Editor" back /><View style={styles.loading}><Text style={styles.helper}>Opening meditation…</Text></View></Screen>;

  return (
    <Screen>
      <TopBar title={dirty ? 'Unsaved changes' : 'Meditation editor'} back action={<Pressable accessibilityRole="button" onPress={() => void save()}><Text style={styles.save}>{saving ? 'Saving…' : 'Save'}</Text></Pressable>} />
      <View style={styles.editorHeader}>
        <Eyebrow>Design your practice</Eyebrow>
        <TextInput
          accessibilityLabel="Meditation title"
          value={meditation.title}
          onChangeText={(title) => { setMeditation({ ...meditation, title }); setDirty(true); }}
          placeholder="Meditation title"
          placeholderTextColor={colors.muted}
          style={styles.titleInput}
        />
        <View style={styles.summaryRow}><Pill tone="gold">{formatDuration(duration)}</Pill><Text style={styles.summary}>{blocks.length} {blocks.length === 1 ? 'block' : 'blocks'}</Text></View>
      </View>

      {blocks.length === 0 ? (
        <Card style={styles.empty}><Text style={styles.emptyTitle}>Begin with one block.</Text><Text style={styles.helper}>Your timeline will unfold here, from top to bottom.</Text></Card>
      ) : (
        <View style={styles.timeline}>
          {blocks.map((block, index) => (
            <BlockCard
              key={block.id}
              block={block}
              index={index}
              count={blocks.length}
              expanded={expandedId === block.id}
              onExpand={() => setExpandedId(expandedId === block.id ? undefined : block.id)}
              onChange={(next) => changeBlocks(blocks.map((item) => item.id === next.id ? next : item))}
              onMove={(direction) => changeBlocks(moveBlock(blocks, index, index + direction))}
              onDuplicate={() => changeBlocks(duplicateBlock(blocks, index))}
              onDelete={() => changeBlocks(blocks.filter((item) => item.id !== block.id))}
            />
          ))}
        </View>
      )}

      {adding ? (
        <Card style={styles.addPanel}>
          <View style={styles.addHeader}><Text style={styles.addTitle}>Choose a block</Text><Pressable onPress={() => { setAdding(false); setAddingVoice(false); }}><Text style={styles.close}>×</Text></Pressable></View>
          {addingVoice ? <RecorderPanel onSaved={saveVoice} /> : (
            <View style={styles.blockChoices}>
              <Button variant="secondary" onPress={() => setAddingVoice(true)}>◉ Record voice prompt</Button>
              <Button variant="secondary" onPress={() => add('breathing')}>◎ Breathing exercise</Button>
              <Button variant="secondary" onPress={() => add('silence')}>· · · Silence</Button>
              <Button variant="secondary" onPress={() => add('bell')}>♢ Bell</Button>
              <Button variant="secondary" onPress={() => add('timer')}>◷ Visible timer</Button>
            </View>
          )}
        </Card>
      ) : <Button variant="secondary" onPress={() => setAdding(true)}>＋ Add block</Button>}

      <View style={styles.footerActions}>
        <Button variant="ghost" onPress={() => void save()}>Save changes</Button>
        <Button disabled={blocks.length === 0} onPress={async () => { if (dirty) await save(); router.push(`/player/${meditation.id}`); }}>Begin meditation</Button>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { minHeight: 400, alignItems: 'center', justifyContent: 'center' },
  save: { color: colors.forest, fontSize: 14, fontWeight: '800', padding: 10 },
  editorHeader: { gap: 10, paddingVertical: 24 },
  titleInput: { color: colors.forest, fontFamily: typography.display, fontSize: 36, lineHeight: 44, padding: 0, outlineStyle: 'none' } as never,
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  summary: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  empty: { gap: 10, marginBottom: 16, alignItems: 'center', paddingVertical: 32 },
  emptyTitle: { color: colors.forest, fontFamily: typography.display, fontSize: 23 },
  helper: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  timeline: { marginBottom: 8 },
  timelineRow: { flexDirection: 'row', gap: 12 },
  timelineRail: { width: 50, alignItems: 'center' },
  blockIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  blockIconText: { color: colors.forest, fontWeight: '800', fontSize: 15 },
  railLine: { width: 2, flex: 1, minHeight: 20, backgroundColor: colors.line },
  blockCard: { flex: 1, padding: 0, marginBottom: 14, borderRadius: 20 },
  blockHeader: { minHeight: 70, paddingHorizontal: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  blockHeading: { gap: 4 },
  blockTitle: { color: colors.forest, fontFamily: typography.display, fontSize: 19 },
  blockDuration: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  chevron: { color: colors.muted, fontSize: 22 },
  editorBody: { gap: 14, padding: 16, borderTopWidth: 1, borderTopColor: colors.line },
  fieldGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  numberField: { flexGrow: 1, flexBasis: 110, gap: 6 },
  numberLabel: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  numberInputWrap: { minHeight: 46, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.canvas, paddingHorizontal: 12 },
  numberInput: { flex: 1, color: colors.forest, fontSize: 16, fontWeight: '700', outlineStyle: 'none' } as never,
  suffix: { color: colors.muted, fontSize: 12 },
  blockTools: { flexDirection: 'row', gap: 8, paddingTop: 2 },
  missing: { color: colors.danger, fontSize: 13 },
  addPanel: { gap: 14, marginTop: 4 },
  addHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  addTitle: { color: colors.forest, fontFamily: typography.display, fontSize: 23 },
  close: { color: colors.muted, fontSize: 26, padding: 6 },
  blockChoices: { gap: 9 },
  footerActions: { gap: 10, marginTop: 24 },
});
