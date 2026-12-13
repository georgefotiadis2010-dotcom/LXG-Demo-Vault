import { Pause, Play } from 'lucide-react';
import type { Track } from '../types/track';
import { formatDuration, formatScore } from '../utils/audioUtils';

interface MiniPlayerProps {
  track: Track;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onTogglePlay: () => void;
  onOpenSheet: () => void;
}

export function MiniPlayer({
  track,
  isPlaying,
  currentTime,
  duration,
  onTogglePlay,
  onOpenSheet,
}: MiniPlayerProps) {
  const safeDur = duration > 0 ? duration : track.duration || 1;
  const pct = Math.min(100, Math.max(0, (currentTime / safeDur) * 100));

  return (
    <div className="mx-3 mb-2 overflow-hidden rounded-2xl border border-[#F3EFE6]/12 bg-[#17171B]/95 shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-xl">
      {/* Hairline Progress Bar */}
      <div className="h-[2.5px] w-full bg-[#F3EFE6]/8">
        <div
          className="h-full bg-[#B81D24] transition-[width] duration-150"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="flex items-center gap-3 px-3 py-2.5">
        <button
          type="button"
          onClick={onOpenSheet}
          className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B81D24] rounded-lg"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0D0D0F] border border-[#B81D24]/35">
            {isPlaying ? (
              <span className="flex h-4 items-end gap-[2.5px]" aria-hidden="true">
                <span className="eq-bar-1 h-full w-[3px] rounded-full bg-[#B81D24]" />
                <span className="eq-bar-2 h-full w-[3px] rounded-full bg-[#B81D24]" />
                <span className="eq-bar-3 h-full w-[3px] rounded-full bg-[#B81D24]" />
              </span>
            ) : (
              <span className="font-mono-tabular text-xs font-bold text-[#C8963E]">
                {formatScore(track.combinedScore)}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#F3EFE6]">
              {track.title}
            </p>
            <p className="truncate font-mono-tabular text-[11px] text-[#8E8E98]">
              {formatDuration(currentTime)} / {formatDuration(safeDur)} ·{' '}
              <span className="text-[#C8963E]">
                {formatScore(track.combinedScore)}
              </span>
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#B81D24] text-[#F3EFE6] shadow-[0_4px_14px_rgba(184,29,36,0.45)] transition-transform active:scale-90"
        >
          {isPlaying ? (
            <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4 translate-x-[1px] fill-current" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}
