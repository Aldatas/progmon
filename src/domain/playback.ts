import { blockDurationMs, type MeditationBlock } from './models';

export type PlaybackStatus = 'idle' | 'preparing' | 'playing' | 'paused' | 'completed' | 'stopped' | 'error';

export interface PlaybackState {
  status: PlaybackStatus;
  currentIndex: number;
  elapsedMs: number;
  startedAt?: number;
  error?: string;
}

export type PlaybackEvent =
  | { type: 'PREPARE' }
  | { type: 'START'; now: number }
  | { type: 'TICK'; now: number }
  | { type: 'PAUSE'; now: number }
  | { type: 'RESUME'; now: number }
  | { type: 'ADVANCE'; now: number; blockCount: number }
  | { type: 'STOP' }
  | { type: 'ERROR'; message: string }
  | { type: 'RESET' };

export const initialPlaybackState: PlaybackState = { status: 'idle', currentIndex: 0, elapsedMs: 0 };

export const elapsedAt = (state: PlaybackState, now: number) =>
  state.status === 'playing' && state.startedAt !== undefined
    ? state.elapsedMs + Math.max(0, now - state.startedAt)
    : state.elapsedMs;

export const playbackReducer = (state: PlaybackState, event: PlaybackEvent): PlaybackState => {
  switch (event.type) {
    case 'PREPARE': return { ...initialPlaybackState, status: 'preparing' };
    case 'START': return { status: 'playing', currentIndex: 0, elapsedMs: 0, startedAt: event.now };
    case 'TICK': return state.status === 'playing' ? { ...state, elapsedMs: elapsedAt(state, event.now), startedAt: event.now } : state;
    case 'PAUSE': return state.status === 'playing' ? { ...state, status: 'paused', elapsedMs: elapsedAt(state, event.now), startedAt: undefined } : state;
    case 'RESUME': return state.status === 'paused' ? { ...state, status: 'playing', startedAt: event.now } : state;
    case 'ADVANCE':
      if (state.currentIndex + 1 >= event.blockCount) return { status: 'completed', currentIndex: state.currentIndex, elapsedMs: state.elapsedMs };
      return { status: 'playing', currentIndex: state.currentIndex + 1, elapsedMs: 0, startedAt: event.now };
    case 'STOP': return { ...state, status: 'stopped', startedAt: undefined };
    case 'ERROR': return { ...state, status: 'error', startedAt: undefined, error: event.message };
    case 'RESET': return initialPlaybackState;
  }
};

export const timelineProgress = (blocks: MeditationBlock[], state: PlaybackState, now: number) => {
  const total = blocks.reduce((sum, block) => sum + blockDurationMs(block), 0);
  if (!total) return 0;
  const completed = blocks.slice(0, state.currentIndex).reduce((sum, block) => sum + blockDurationMs(block), 0);
  return Math.min(1, (completed + elapsedAt(state, now)) / total);
};
