import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import type { Meditation, MeditationBlock } from '@/domain/models';
import { createId, normalizePositions } from '@/domain/models';
import { getRepository } from '@/data/indexeddb-repository';

interface AppContextValue {
  ready: boolean;
  error?: string;
  onboardingComplete: boolean;
  meditations: Meditation[];
  completeOnboarding(): Promise<void>;
  replayOnboarding(): Promise<void>;
  createMeditation(): Promise<string>;
  saveMeditation(meditation: Meditation, blocks: MeditationBlock[]): Promise<void>;
  duplicateMeditation(id: string): Promise<string | undefined>;
  deleteMeditation(id: string): Promise<void>;
  refresh(): Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);
const repository = getRepository();

export function AppProvider({ children }: PropsWithChildren) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string>();
  const [onboardingComplete, setOnboardingComplete] = useState(false);
  const [meditations, setMeditations] = useState<Meditation[]>([]);

  const refresh = useCallback(async () => {
    setMeditations(await repository.listMeditations());
  }, []);

  useEffect(() => {
    Promise.all([repository.getSetting<boolean>('onboardingComplete'), repository.listMeditations()])
      .then(([onboarded, items]) => {
        setOnboardingComplete(Boolean(onboarded));
        setMeditations(items);
      })
      .catch(() => setError('PROGMON could not open local storage. Private browsing may be blocking it.'))
      .finally(() => setReady(true));
  }, []);

  const completeOnboarding = useCallback(async () => {
    await repository.setSetting('onboardingComplete', true);
    setOnboardingComplete(true);
  }, []);

  const replayOnboarding = useCallback(async () => {
    await repository.setSetting('onboardingComplete', false);
    setOnboardingComplete(false);
  }, []);

  const createMeditation = useCallback(async () => {
    const now = Date.now();
    const meditation: Meditation = { id: createId(), title: 'Untitled meditation', createdAt: now, updatedAt: now };
    await repository.saveMeditation(meditation, []);
    await refresh();
    return meditation.id;
  }, [refresh]);

  const saveMeditation = useCallback(async (meditation: Meditation, blocks: MeditationBlock[]) => {
    await repository.saveMeditation({ ...meditation, updatedAt: Date.now() }, normalizePositions(blocks));
    await refresh();
  }, [refresh]);

  const duplicateMeditation = useCallback(async (id: string) => {
    const source = await repository.getMeditation(id);
    if (!source) return undefined;
    const nextId = createId();
    const assetMap = new Map<string, string>();
    const blocks: MeditationBlock[] = [];
    for (const block of source.blocks) {
      if (block.type === 'voice') {
        let audioAssetId = assetMap.get(block.audioAssetId);
        if (!audioAssetId) {
          const asset = await repository.getAudioAsset(block.audioAssetId);
          audioAssetId = createId();
          if (asset) await repository.saveAudioAsset({ ...asset, id: audioAssetId, blob: asset.blob.slice() });
          assetMap.set(block.audioAssetId, audioAssetId);
        }
        blocks.push({ ...block, id: createId(), meditationId: nextId, audioAssetId });
      } else {
        blocks.push({ ...block, id: createId(), meditationId: nextId });
      }
    }
    const now = Date.now();
    await repository.saveMeditation({ id: nextId, title: `${source.title} copy`, createdAt: now, updatedAt: now }, blocks);
    await refresh();
    return nextId;
  }, [refresh]);

  const deleteMeditation = useCallback(async (id: string) => {
    await repository.deleteMeditation(id);
    await refresh();
  }, [refresh]);

  const value = useMemo<AppContextValue>(() => ({
    ready, error, onboardingComplete, meditations, completeOnboarding, replayOnboarding,
    createMeditation, saveMeditation, duplicateMeditation, deleteMeditation, refresh,
  }), [ready, error, onboardingComplete, meditations, completeOnboarding, replayOnboarding, createMeditation, saveMeditation, duplicateMeditation, deleteMeditation, refresh]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
};

export const appRepository = repository;
