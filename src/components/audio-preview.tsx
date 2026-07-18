import { useRef, useState } from 'react';
import type { AudioAsset } from '@/domain/models';
import type { PlaybackHandle } from '@/domain/ports';
import { audioPort } from '@/services/audio';
import { Button } from './ui';

export function AudioPreview({ asset, label = 'Play recording' }: { asset: AudioAsset; label?: string }) {
  const [playing, setPlaying] = useState(false);
  const handle = useRef<PlaybackHandle | undefined>(undefined);

  const toggle = () => {
    if (playing) {
      handle.current?.stop();
      handle.current?.release();
      handle.current = undefined;
      setPlaying(false);
      return;
    }
    setPlaying(true);
    handle.current = audioPort.playAsset(asset, () => {
      handle.current?.release();
      handle.current = undefined;
      setPlaying(false);
    }, () => setPlaying(false));
  };

  return <Button variant="ghost" onPress={toggle}>{playing ? 'Stop recording' : label}</Button>;
}
