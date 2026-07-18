import type { AudioAsset, JournalEntry, Meditation, MeditationBlock, MeditationSession, MeditationWithBlocks, Reflection } from './models';

export interface MeditationRepository {
  listMeditations(): Promise<Meditation[]>;
  getMeditation(id: string): Promise<MeditationWithBlocks | undefined>;
  saveMeditation(meditation: Meditation, blocks: MeditationBlock[]): Promise<void>;
  deleteMeditation(id: string): Promise<void>;
  saveAudioAsset(asset: AudioAsset): Promise<void>;
  getAudioAsset(id: string): Promise<AudioAsset | undefined>;
  deleteAudioAsset(id: string): Promise<void>;
  saveSession(session: MeditationSession): Promise<void>;
  getSession(id: string): Promise<MeditationSession | undefined>;
  saveReflection(reflection: Reflection): Promise<void>;
  listJournal(): Promise<JournalEntry[]>;
  getSetting<T>(key: string): Promise<T | undefined>;
  setSetting<T>(key: string, value: T): Promise<void>;
}

export interface PlaybackHandle {
  pause(): void;
  resume(): void;
  stop(): void;
  release(): void;
}

export interface AudioPort {
  playAsset(asset: AudioAsset, onFinish: () => void, onError: (message: string) => void): PlaybackHandle;
  playBell(onFinish: () => void): PlaybackHandle;
}

export interface WakeLockPort {
  acquire(): Promise<boolean>;
  release(): Promise<void>;
}
