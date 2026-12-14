import { Disc3, Pause, Play, SkipForward } from 'lucide-react';
import type { Track } from '../types/track';
import { getTrackArtworkTheme } from '../utils/artworkTheme';
import { formatDuration, formatScore } from '../utils/audioUtils';

interface MiniPlayerProps {
  track: Track;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onTogglePlay: () => void;
  onOpenSheet: () => void;
  onNextTrack?: () => void;
}

export function MiniPlayer({
  track,
  isPlaying,
  currentTime,
  duration,
  onTogglePlay,
  onOpenSheet,
  onNextTrack,
}: MiniPlayerProps) {
  const safeDur = duration > 0 ? duration : track.duration || 1;
  const pct = Math.min(100, Math.max(0, (currentTime / safeDur) * 100));
  const artwork = getTrackArtworkTheme(track);

  return (
    <div className="am-glass-heavy relative overflow-hidden rounded-[14px] border border-white/[0.12] shadow-[0_12px_36px_rgba(0,0,0,0.65)] md:rounded-2xl">
      <div className="flex items-center gap-3 px-3 py-2">
        {/* Tappable Artwork + Track Info -> Opens NowPlayingSheet */}
        <button
          type="button"
          onClick={onOpenSheet}
          className="am-press flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FA243C]"
        >
          {/* Rounded Square Artwork */}
          <div
            className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[8px] shadow-[0_2px_8px_rgba(0,0,0,0.4)] ring-1 ring-white/15"
            style={{ background: artwork.gradient }}
          >
            {isPlaying ? (
              <span
                className="am-eq-bars text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.5)]"
                aria-hidden="true"
              >
                <span className="am-eq-bar-1" />
                <span className="am-eq-bar-2" />
                <span className="am-eq-bar-3" />
                <span className="am-eq-bar-4" />
              </span>
            ) : (
              <Disc3 className="h-5 w-5 text-white/90 drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]" aria-hidden="true" />
            )}
          </div>

          {/* Track Title + Subtitle */}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold leading-tight tracking-tight text-white">
              {track.title}
            </p>
            <p className="mt-0.5 truncate tabular-nums text-[12px] text-[var(--am-text-secondary)]">
              {track.vibeTag}
              {track.combinedScore !== null ? ` · ${formatScore(track.combinedScore)}` : ''}
              {' · '}
              {formatDuration(currentTime)}
            </p>
          </div>
        </button>

        {/* Crisp Apple Music Transport Controls */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
            className="am-press flex h-10 w-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FA243C]"
          >
            {isPlaying ? (
              <Pause className="h-[20px] w-[20px] fill-current" aria-hidden="true" />
            ) : (
              <Play className="h-[20px] w-[20px] translate-x-[1px] fill-current" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onNextTrack}
            disabled={!onNextTrack}
            aria-label="Next track"
            className="am-press flex h-9 w-9 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 disabled:pointer-events-none disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FA243C]"
          >
            <SkipForward className="h-[18px] w-[18px] fill-current" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Subtle Thin Progress Indicator */}
      <div className="h-[2px] w-full bg-white/[0.08]" aria-hidden="true">
        <div
          className="h-full bg-white/80 transition-[width] duration-150 ease-linear"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
