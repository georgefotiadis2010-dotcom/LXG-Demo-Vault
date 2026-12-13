import { useCallback, useRef, useState } from 'react';
import { formatDuration } from '../utils/audioUtils';

interface WaveformScrubberProps {
  peaks: number[];
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  onSeek: (seconds: number) => void;
}

export function WaveformScrubber({
  peaks,
  currentTime,
  duration,
  isPlaying,
  onSeek,
}: WaveformScrubberProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dragRatio, setDragRatio] = useState<number | null>(null);

  const safeDuration = duration > 0 ? duration : 0;
  const activeRatio =
    dragRatio !== null
      ? dragRatio
      : safeDuration > 0
      ? Math.min(1, Math.max(0, currentTime / safeDuration))
      : 0;

  const computeRatioFromClientX = useCallback((clientX: number): number => {
    const el = containerRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (safeDuration <= 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const ratio = computeRatioFromClientX(e.clientX);
    setDragRatio(ratio);
    onSeek(ratio * safeDuration);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRatio === null || safeDuration <= 0) return;
    const ratio = computeRatioFromClientX(e.clientX);
    setDragRatio(ratio);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRatio === null || safeDuration <= 0) return;
    const ratio = computeRatioFromClientX(e.clientX);
    onSeek(ratio * safeDuration);
    setDragRatio(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (safeDuration <= 0) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onSeek(Math.min(safeDuration, currentTime + 5));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onSeek(Math.max(0, currentTime - 5));
    }
  };

  const bars = peaks.length > 0 ? peaks : Array.from({ length: 64 }, () => 0.4);
  const displayTime = dragRatio !== null ? dragRatio * safeDuration : currentTime;
  const remaining = Math.max(0, safeDuration - displayTime);

  return (
    <div className="w-full select-none">
      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label="Audio progress"
        aria-valuemin={0}
        aria-valuemax={Math.round(safeDuration)}
        aria-valuenow={Math.round(displayTime)}
        aria-valuetext={`${formatDuration(displayTime)} of ${formatDuration(safeDuration)}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => setDragRatio(null)}
        onKeyDown={handleKeyDown}
        className="group relative flex h-16 w-full cursor-pointer items-center gap-[2px] touch-none rounded-xl px-1 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B81D24]"
      >
        {bars.map((peak, index) => {
          const barPos = (index + 0.5) / bars.length;
          const isPlayed = barPos <= activeRatio;
          const isHead =
            Math.abs(barPos - activeRatio) < 1 / bars.length && safeDuration > 0;
          const heightPct = Math.max(14, Math.round(peak * 100));

          return (
            <div
              key={index}
              className="flex h-full flex-1 items-center justify-center"
            >
              <div
                style={{ height: `${heightPct}%` }}
                className={`w-full rounded-full transition-[background-color,transform] duration-150 ${
                  isHead
                    ? 'scale-y-110 bg-[#F3EFE6] shadow-[0_0_10px_rgba(184,29,36,0.9)]'
                    : isPlayed
                    ? 'bg-[#B81D24]'
                    : 'bg-[#F3EFE6]/16 group-hover:bg-[#F3EFE6]/26'
                } ${isPlaying && isHead ? 'scale-y-115' : ''}`}
              />
            </div>
          );
        })}
      </div>

      <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono-tabular text-[#8E8E98]">
        <span>{formatDuration(displayTime)}</span>
        <span>-{formatDuration(remaining)}</span>
      </div>
    </div>
  );
}
