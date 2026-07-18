export type BlockType = 'voice' | 'silence' | 'breathing' | 'bell' | 'timer';

export interface BaseBlock {
  id: string;
  meditationId: string;
  position: number;
  type: BlockType;
}

export interface VoiceBlock extends BaseBlock {
  type: 'voice';
  audioAssetId: string;
  durationMs: number;
}

export interface SilenceBlock extends BaseBlock {
  type: 'silence';
  durationMs: number;
}

export interface BreathingBlock extends BaseBlock {
  type: 'breathing';
  inhaleMs: number;
  holdInMs: number;
  exhaleMs: number;
  holdOutMs: number;
  cycles: number;
}

export interface BellBlock extends BaseBlock {
  type: 'bell';
  bellId: 'warm';
}

export interface TimerBlock extends BaseBlock {
  type: 'timer';
  durationMs: number;
}

export type MeditationBlock =
  | VoiceBlock
  | SilenceBlock
  | BreathingBlock
  | BellBlock
  | TimerBlock;

export interface Meditation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export interface MeditationWithBlocks extends Meditation {
  blocks: MeditationBlock[];
}

export interface AudioAsset {
  id: string;
  blob: Blob;
  mimeType: string;
  durationMs: number;
  createdAt: number;
}

export interface MeditationSession {
  id: string;
  meditationId: string;
  meditationTitle: string;
  startedAt: number;
  endedAt: number;
  durationMs: number;
  status: 'completed' | 'stopped';
}

export interface Reflection {
  id: string;
  sessionId: string;
  text: string;
  audioAssetId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface JournalEntry {
  session: MeditationSession;
  reflection?: Reflection;
}

export const createId = () => {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

export const blockDurationMs = (block: MeditationBlock): number => {
  switch (block.type) {
    case 'voice':
    case 'silence':
    case 'timer':
      return block.durationMs;
    case 'breathing':
      return (block.inhaleMs + block.holdInMs + block.exhaleMs + block.holdOutMs) * block.cycles;
    case 'bell':
      return 1800;
  }
};

export const meditationDurationMs = (blocks: MeditationBlock[]) =>
  blocks.reduce((total, block) => total + blockDurationMs(block), 0);

export const normalizePositions = (blocks: MeditationBlock[]): MeditationBlock[] =>
  blocks.map((block, position) => ({ ...block, position }));

export const moveBlock = (blocks: MeditationBlock[], from: number, to: number) => {
  if (from < 0 || from >= blocks.length || to < 0 || to >= blocks.length || from === to) return blocks;
  const next = [...blocks];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return normalizePositions(next);
};

export const duplicateBlock = (blocks: MeditationBlock[], index: number) => {
  const source = blocks[index];
  if (!source) return blocks;
  const next = [...blocks];
  next.splice(index + 1, 0, { ...source, id: createId() });
  return normalizePositions(next);
};

export const formatDuration = (durationMs: number) => {
  const totalSeconds = Math.max(0, Math.round(durationMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes > 0 ? `${minutes}:${seconds.toString().padStart(2, '0')}` : `${seconds}s`;
};

export interface BreathingPhase {
  label: 'Inhale' | 'Hold' | 'Exhale' | 'Rest';
  progress: number;
  cycle: number;
}

export const breathingPhaseAt = (block: BreathingBlock, elapsedMs: number): BreathingPhase => {
  const cycleMs = block.inhaleMs + block.holdInMs + block.exhaleMs + block.holdOutMs;
  const cycle = Math.min(block.cycles - 1, Math.floor(Math.max(0, elapsedMs) / cycleMs));
  const within = Math.max(0, elapsedMs) % cycleMs;
  const points = [
    { label: 'Inhale' as const, duration: block.inhaleMs },
    { label: 'Hold' as const, duration: block.holdInMs },
    { label: 'Exhale' as const, duration: block.exhaleMs },
    { label: 'Rest' as const, duration: block.holdOutMs },
  ];
  let cursor = 0;
  for (const point of points) {
    if (point.duration > 0 && within < cursor + point.duration) {
      return { label: point.label, progress: (within - cursor) / point.duration, cycle };
    }
    cursor += point.duration;
  }
  return { label: 'Rest', progress: 1, cycle };
};

export const makeBlock = (type: Exclude<BlockType, 'voice'>, meditationId: string, position: number): MeditationBlock => {
  const base = { id: createId(), meditationId, position };
  switch (type) {
    case 'silence': return { ...base, type, durationMs: 30_000 };
    case 'timer': return { ...base, type, durationMs: 60_000 };
    case 'breathing': return { ...base, type, inhaleMs: 4_000, holdInMs: 2_000, exhaleMs: 6_000, holdOutMs: 0, cycles: 5 };
    case 'bell': return { ...base, type, bellId: 'warm' };
  }
};
