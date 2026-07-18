import { describe, expect, it } from 'vitest';
import { initialPlaybackState, playbackReducer } from './playback';

describe('playback reducer', () => {
  it('preserves elapsed time across pause and resume', () => {
    let state = playbackReducer(initialPlaybackState, { type: 'START', now: 100 });
    state = playbackReducer(state, { type: 'PAUSE', now: 1_100 });
    expect(state.elapsedMs).toBe(1_000);
    state = playbackReducer(state, { type: 'RESUME', now: 5_000 });
    state = playbackReducer(state, { type: 'TICK', now: 5_500 });
    expect(state.elapsedMs).toBe(1_500);
  });

  it('completes after advancing the final block', () => {
    let state = playbackReducer(initialPlaybackState, { type: 'START', now: 0 });
    state = playbackReducer(state, { type: 'ADVANCE', now: 100, blockCount: 2 });
    expect(state.currentIndex).toBe(1);
    state = playbackReducer(state, { type: 'ADVANCE', now: 200, blockCount: 2 });
    expect(state.status).toBe('completed');
  });
});
