import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createId, makeBlock, type Meditation } from '@/domain/models';
import { IndexedDbMeditationRepository } from './indexeddb-repository';

const makeRepository = () => {
  const name = `progmon-test-${createId()}`;
  return new IndexedDbMeditationRepository(name);
};

describe('IndexedDbMeditationRepository', () => {
  it('saves ordered blocks and replaces them transactionally', async () => {
    const repository = makeRepository();
    const meditation: Meditation = { id: 'm1', title: 'Morning', createdAt: 1, updatedAt: 2 };
    await repository.saveMeditation(meditation, [makeBlock('bell', 'm1', 1), makeBlock('silence', 'm1', 0)]);
    const loaded = await repository.getMeditation('m1');
    expect(loaded?.blocks.map((block) => block.position)).toEqual([0, 1]);

    await repository.saveMeditation({ ...meditation, updatedAt: 3 }, [makeBlock('timer', 'm1', 0)]);
    expect((await repository.getMeditation('m1'))?.blocks).toHaveLength(1);
  });

  it('deletes meditation voice assets and sessions', async () => {
    const repository = makeRepository();
    const meditation: Meditation = { id: 'm1', title: 'Morning', createdAt: 1, updatedAt: 2 };
    const asset = { id: 'a1', blob: new Blob(['audio']), mimeType: 'audio/webm', durationMs: 500, createdAt: 1 };
    await repository.saveAudioAsset(asset);
    await repository.saveMeditation(meditation, [{ id: 'b1', meditationId: 'm1', position: 0, type: 'voice', audioAssetId: 'a1', durationMs: 500 }]);
    await repository.saveSession({ id: 's1', meditationId: 'm1', meditationTitle: 'Morning', startedAt: 1, endedAt: 2, durationMs: 1, status: 'completed' });
    await repository.deleteMeditation('m1');
    expect(await repository.getMeditation('m1')).toBeUndefined();
    expect(await repository.getAudioAsset('a1')).toBeUndefined();
    expect(await repository.listJournal()).toEqual([]);
  });
});
