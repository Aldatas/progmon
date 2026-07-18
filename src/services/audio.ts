import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import type { AudioAsset } from '@/domain/models';
import type { AudioPort, PlaybackHandle } from '@/domain/ports';

class ExpoPlaybackHandle implements PlaybackHandle {
  constructor(private player: AudioPlayer, private objectUrl: string, private subscription: { remove(): void }) {}
  pause() { this.player.pause(); }
  resume() { this.player.play(); }
  stop() { this.player.pause(); void this.player.seekTo(0); }
  release() {
    this.subscription.remove();
    this.player.release();
    URL.revokeObjectURL(this.objectUrl);
  }
}

class BellHandle implements PlaybackHandle {
  private timer?: ReturnType<typeof setTimeout>;
  private remaining = 1_250;
  private startedAt = Date.now();
  private stopped = false;

  constructor(private finish: () => void) {
    this.sound();
    this.schedule();
  }

  private sound() {
    const AudioContextClass = (globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext }).AudioContext
      ?? (globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.28, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 1.2);
    gain.connect(context.destination);
    [528, 792].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      oscillator.connect(gain);
      oscillator.start(context.currentTime + index * 0.025);
      oscillator.stop(context.currentTime + 1.22);
    });
    setTimeout(() => void context.close(), 1_400);
  }

  private schedule() {
    this.startedAt = Date.now();
    this.timer = setTimeout(() => { if (!this.stopped) this.finish(); }, this.remaining);
  }
  pause() { if (this.timer) clearTimeout(this.timer); this.remaining = Math.max(0, this.remaining - (Date.now() - this.startedAt)); }
  resume() { if (!this.stopped) this.schedule(); }
  stop() { this.stopped = true; if (this.timer) clearTimeout(this.timer); }
  release() { this.stop(); }
}

export class ExpoAudioPort implements AudioPort {
  playAsset(asset: AudioAsset, onFinish: () => void, onError: (message: string) => void) {
    const url = URL.createObjectURL(asset.blob);
    const player = createAudioPlayer(url, { updateInterval: 100 });
    const subscription = player.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) onFinish();
      if (status.playbackState === 'error') onError('This recording could not be played.');
    });
    try { player.play(); } catch { onError('Audio playback was blocked. Tap resume and try again.'); }
    return new ExpoPlaybackHandle(player, url, subscription);
  }

  playBell(onFinish: () => void) {
    return new BellHandle(onFinish);
  }
}

export const audioPort = new ExpoAudioPort();
