import { describe, expect, it } from 'vitest';
import { breathingPhaseAt, duplicateBlock, makeBlock, meditationDurationMs, moveBlock } from './models';

describe('timeline helpers', () => {
  it('normalizes positions when moving and duplicating blocks', () => {
    const blocks = [makeBlock('silence', 'm1', 0), makeBlock('timer', 'm1', 1), makeBlock('bell', 'm1', 2)];
    expect(moveBlock(blocks, 2, 0).map((block) => block.position)).toEqual([0, 1, 2]);
    const duplicated = duplicateBlock(blocks, 1);
    expect(duplicated).toHaveLength(4);
    expect(duplicated[2].type).toBe('timer');
    expect(new Set(duplicated.map((block) => block.id)).size).toBe(4);
  });

  it('calculates total duration including breathing and bell', () => {
    const breathing = makeBlock('breathing', 'm1', 0);
    const timer = makeBlock('timer', 'm1', 1);
    expect(meditationDurationMs([breathing, timer])).toBe(120_000);
  });

  it('finds breathing phases at boundaries', () => {
    const block = makeBlock('breathing', 'm1', 0);
    if (block.type !== 'breathing') throw new Error('wrong block');
    expect(breathingPhaseAt(block, 0).label).toBe('Inhale');
    expect(breathingPhaseAt(block, 4_000).label).toBe('Hold');
    expect(breathingPhaseAt(block, 6_000).label).toBe('Exhale');
    expect(breathingPhaseAt(block, 12_000).cycle).toBe(1);
  });
});
