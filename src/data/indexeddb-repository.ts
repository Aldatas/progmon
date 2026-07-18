import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  AudioAsset,
  JournalEntry,
  Meditation,
  MeditationBlock,
  MeditationSession,
  Reflection,
} from '@/domain/models';
import type { MeditationRepository } from '@/domain/ports';

interface SettingRecord {
  key: string;
  value: unknown;
}

interface ProgmonSchema extends DBSchema {
  meditations: { key: string; value: Meditation; indexes: { updatedAt: number } };
  blocks: {
    key: string;
    value: MeditationBlock;
    indexes: { meditationId: string; 'by-meditation-position': [string, number] };
  };
  audioAssets: { key: string; value: AudioAsset };
  sessions: {
    key: string;
    value: MeditationSession;
    indexes: { meditationId: string; startedAt: number };
  };
  reflections: { key: string; value: Reflection; indexes: { sessionId: string } };
  settings: { key: string; value: SettingRecord };
}

export class IndexedDbMeditationRepository implements MeditationRepository {
  private dbPromise?: Promise<IDBPDatabase<ProgmonSchema>>;

  constructor(private readonly dbName = 'progmon') {}

  private db() {
    this.dbPromise ??= openDB<ProgmonSchema>(this.dbName, 1, {
      upgrade(db) {
        const meditations = db.createObjectStore('meditations', { keyPath: 'id' });
        meditations.createIndex('updatedAt', 'updatedAt');

        const blocks = db.createObjectStore('blocks', { keyPath: 'id' });
        blocks.createIndex('meditationId', 'meditationId');
        blocks.createIndex('by-meditation-position', ['meditationId', 'position']);

        db.createObjectStore('audioAssets', { keyPath: 'id' });

        const sessions = db.createObjectStore('sessions', { keyPath: 'id' });
        sessions.createIndex('meditationId', 'meditationId');
        sessions.createIndex('startedAt', 'startedAt');

        const reflections = db.createObjectStore('reflections', { keyPath: 'id' });
        reflections.createIndex('sessionId', 'sessionId');

        db.createObjectStore('settings', { keyPath: 'key' });
      },
    });
    return this.dbPromise;
  }

  async listMeditations() {
    const all = await (await this.db()).getAll('meditations');
    return all.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async getMeditation(id: string) {
    const db = await this.db();
    const meditation = await db.get('meditations', id);
    if (!meditation) return undefined;
    const blocks = await db.getAllFromIndex('blocks', 'meditationId', id);
    return { ...meditation, blocks: blocks.sort((a, b) => a.position - b.position) };
  }

  async saveMeditation(meditation: Meditation, blocks: MeditationBlock[]) {
    const db = await this.db();
    const transaction = db.transaction(['meditations', 'blocks'], 'readwrite');
    const existing = await transaction.objectStore('blocks').index('meditationId').getAllKeys(meditation.id);
    await Promise.all(existing.map((key) => transaction.objectStore('blocks').delete(key)));
    await transaction.objectStore('meditations').put(meditation);
    await Promise.all(blocks.map((block) => transaction.objectStore('blocks').put(block)));
    await transaction.done;
  }

  async deleteMeditation(id: string) {
    const db = await this.db();
    const transaction = db.transaction(
      ['meditations', 'blocks', 'audioAssets', 'sessions', 'reflections'],
      'readwrite',
    );
    const blocksStore = transaction.objectStore('blocks');
    const blocks = await blocksStore.index('meditationId').getAll(id);
    const sessionsStore = transaction.objectStore('sessions');
    const sessions = await sessionsStore.index('meditationId').getAll(id);
    const reflectionStore = transaction.objectStore('reflections');
    const assetIds = new Set(
      blocks.filter((block): block is Extract<MeditationBlock, { type: 'voice' }> => block.type === 'voice').map((block) => block.audioAssetId),
    );

    for (const session of sessions) {
      const reflection = await reflectionStore.index('sessionId').get(session.id);
      if (reflection?.audioAssetId) assetIds.add(reflection.audioAssetId);
      if (reflection) await reflectionStore.delete(reflection.id);
      await sessionsStore.delete(session.id);
    }
    await Promise.all(blocks.map((block) => blocksStore.delete(block.id)));
    await Promise.all([...assetIds].map((assetId) => transaction.objectStore('audioAssets').delete(assetId)));
    await transaction.objectStore('meditations').delete(id);
    await transaction.done;
  }

  async saveAudioAsset(asset: AudioAsset) {
    await (await this.db()).put('audioAssets', asset);
  }

  async getAudioAsset(id: string) {
    return (await this.db()).get('audioAssets', id);
  }

  async deleteAudioAsset(id: string) {
    await (await this.db()).delete('audioAssets', id);
  }

  async saveSession(session: MeditationSession) {
    await (await this.db()).put('sessions', session);
  }

  async getSession(id: string) {
    return (await this.db()).get('sessions', id);
  }

  async saveReflection(reflection: Reflection) {
    const db = await this.db();
    const transaction = db.transaction(['reflections', 'audioAssets'], 'readwrite');
    const existing = await transaction.objectStore('reflections').index('sessionId').get(reflection.sessionId);
    if (existing?.audioAssetId && existing.audioAssetId !== reflection.audioAssetId) {
      await transaction.objectStore('audioAssets').delete(existing.audioAssetId);
    }
    if (existing && existing.id !== reflection.id) await transaction.objectStore('reflections').delete(existing.id);
    await transaction.objectStore('reflections').put(reflection);
    await transaction.done;
  }

  async listJournal(): Promise<JournalEntry[]> {
    const db = await this.db();
    const sessions = (await db.getAll('sessions')).sort((a, b) => b.startedAt - a.startedAt);
    const reflections = await db.getAll('reflections');
    const bySession = new Map(reflections.map((reflection) => [reflection.sessionId, reflection]));
    return sessions.map((session) => ({ session, reflection: bySession.get(session.id) }));
  }

  async getSetting<T>(key: string) {
    const record = await (await this.db()).get('settings', key);
    return record?.value as T | undefined;
  }

  async setSetting<T>(key: string, value: T) {
    await (await this.db()).put('settings', { key, value });
  }
}

let repository: IndexedDbMeditationRepository | undefined;

export const getRepository = () => {
  repository ??= new IndexedDbMeditationRepository();
  return repository;
};
