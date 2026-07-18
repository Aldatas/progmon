import type { WakeLockPort } from '@/domain/ports';

interface WakeSentinel { release(): Promise<void> }

class BrowserWakeLock implements WakeLockPort {
  private sentinel?: WakeSentinel;

  async acquire() {
    try {
      const wakeLock = (globalThis.navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<WakeSentinel> } }).wakeLock;
      if (!wakeLock) return false;
      this.sentinel = await wakeLock.request('screen');
      return true;
    } catch {
      return false;
    }
  }

  async release() {
    if (this.sentinel) await this.sentinel.release().catch(() => undefined);
    this.sentinel = undefined;
  }
}

export const wakeLockPort = new BrowserWakeLock();
