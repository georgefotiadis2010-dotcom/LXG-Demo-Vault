import { useCallback, useRef, useState } from 'react';
import { formatDuration } from '../utils/audioUtils';

interface WaveformScrubberProps {
  peaks: number[];
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  onSeek: (seconds: number) => void;
  mode?: 'bar' | 'waveform';
}

export function WaveformScrubber({
  peaks,
  currentTime,
  duration,
  isPlaying,
  onSeek,
  mode = 'waveform',
}: WaveformScrubberProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dragRatio, setDragRatio] = useState<number | null>(null);

  const isDragging = dragRatio !== null;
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
  const pct = activeRatio * 100;

  return (
    <div className="w-full select-none">
      {mode === 'bar' ? (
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
          className="group relative flex h-8 w-full cursor-pointer items-center touch-none rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/80"
        >
          {/* Thin Apple Music Scrubber Track that thickens on hover/drag */}
          <div
            className={`relative w-full overflow-hidden rounded-full bg-white/[0.22] transition-[height] duration-150 ease-[cubic-bezier(0.32,0.72,0,1)] ${
              isDragging ? 'h-[8px]' : 'h-[4px] group-hover:h-[7px]'
            }`}
          >
            <div
              className={`h-full rounded-full transition-colors duration-150 ${
                isDragging ? 'bg-white' : 'bg-white/80 group-hover:bg-white'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>

          {/* Subtle Scrubber Knob on Hover/Drag */}
          <div
            aria-hidden="true"
            style={{ left: `${pct}%` }}
            className={`pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_1px_6px_rgba(0,0,0,0.45)] transition-all duration-150 ${
              isDragging
                ? 'h-3.5 w-3.5 scale-110 opacity-100'
                : 'h-3 w-3 opacity-0 group-hover:opacity-100'
            }`}
          />
        </div>
      ) : (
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
          className="group relative flex h-12 w-full cursor-pointer items-center gap-[2px] touch-none rounded-xl py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/80"
        >
          {bars.map((peak, index) => {
            const barPos = (index + 0.5) / bars.length;
            const isPlayed = barPos <= activeRatio;
            const isHead =
              Math.abs(barPos - activeRatio) < 1 / bars.length && safeDuration > 0;
            const heightPct = Math.max(16, Math.round(peak * 100));

            return (
              <div
                key={index}
                className="flex h-full flex-1 items-center justify-center"
              >
                <div
                  style={{ height: `${heightPct}%` }}
                  className={`w-full rounded-full transition-[background-color,transform] duration-150 ${
                    isHead
                      ? 'scale-y-115 bg-white shadow-[0_0_10px_rgba(255,255,255,0.75)]'
                      : isPlayed
                      ? isDragging
                        ? 'bg-white'
                        : 'bg-white/85 group-hover:bg-white'
                      : 'bg-white/[0.18] group-hover:bg-white/[0.28]'
                  } ${isPlaying && isHead ? 'scale-y-125' : ''}`}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Apple Music Elapsed & -Remaining Timestamps */}
      <div
        className={`mt-1 flex items-center justify-between tabular-nums text-[11px] font-medium transition-colors duration-150 ${
          isDragging ? 'text-white/95' : 'text-white/55'
        }`}
      >
        <span>{formatDuration(displayTime)}</span>
        <span>-{formatDuration(remaining)}</span>
      </div>
    </div>
  );
}
