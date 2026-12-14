import { ChevronRight, Disc3, Mic2, Pause, Play } from 'lucide-react';
import type { Track, VibeTag } from '../types/track';
import { formatDuration, formatScore } from '../utils/audioUtils';
import { StatusBadge } from './StatusBadge';

interface TrackCardProps {
  track: Track;
  rank: number;
  isActive: boolean;
  isPlaying: boolean;
  onOpenSheet: (track: Track) => void;
  onPlayToggle: (track: Track) => void;
}

const ARTWORK_PALETTES: readonly string[] = [
  'from-[#FA243C] via-[#B81D3A] to-[#2C0914]',
  'from-[#FF375F] via-[#BF5AF2] to-[#1C1233]',
  'from-[#FF9F0A] via-[#FF453A] to-[#2D100C]',
  'from-[#0A84FF] via-[#5E5CE6] to-[#111332]',
  'from-[#30D158] via-[#0A84FF] to-[#0C2026]',
  'from-[#BF5AF2] via-[#5E5CE6] to-[#1A102E]',
  'from-[#FF453A] via-[#AC8E68] to-[#1E1916]',
  'from-[#64D2FF] via-[#0A84FF] to-[#0B1C30]',
];

const VIBE_PALETTE_INDEX: Record<VibeTag, number> = {
  'Melodic Pop-Rap': 1,
  'Dark/Aggressive': 0,
  'Acoustic/Emotional': 2,
  'Hype': 4,
  'Beat Only': 3,
};

function getArtworkGradient(track: Track): string {
  let hash = 0;
  for (let i = 0; i < track.id.length; i++) {
    hash = (hash * 31 + track.id.charCodeAt(i)) | 0;
  }
  const baseIdx = VIBE_PALETTE_INDEX[track.vibeTag] ?? 0;
  const idx = Math.abs(hash + baseIdx) % ARTWORK_PALETTES.length;
  return ARTWORK_PALETTES[idx];
}

function formatShortDate(timestamp: number): string {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

interface TrackArtworkProps {
  track: Track;
  isActive: boolean;
  isPlaying: boolean;
  size?: 'row' | 'card';
  onPlayToggle?: (track: Track) => void;
}

export function TrackArtwork({
  track,
  isActive,
  isPlaying,
  size = 'row',
  onPlayToggle,
}: TrackArtworkProps) {
  const gradient = getArtworkGradient(track);
  const resolvedType =
    track.trackType ?? (track.vibeTag === 'Beat Only' ? 'Beat' : 'Vocal');
  const isCard = size === 'card';

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-gradient-to-br ${gradient} ring-1 ring-white/[0.12] select-none ${
        isCard ? 'aspect-square w-full rounded-[12px] shadow-[0_8px_24px_rgba(0,0,0,0.45)]' : 'h-12 w-12 rounded-[8px]'
      }`}
    >
      {/* Subtle radial sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(255,255,255,0.22),transparent_60%)]"
      />

      {/* Artwork glyph */}
      <div className="flex h-full w-full items-center justify-center">
        {resolvedType === 'Beat' ? (
          <Disc3
            className={`${
              isCard ? 'h-11 w-11' : 'h-5 w-5'
            } text-white/75 drop-shadow`}
            aria-hidden="true"
          />
        ) : (
          <Mic2
            className={`${
              isCard ? 'h-10 w-10' : 'h-5 w-5'
            } text-white/75 drop-shadow`}
            aria-hidden="true"
          />
        )}
      </div>

      {/* Active / Playing EQ overlay or hover play/pause button */}
      {isCard ? (
        <>
          {isActive && isPlaying && (
            <div className="pointer-events-none absolute top-2.5 left-2.5 flex h-6 items-center rounded-full bg-black/60 px-2 backdrop-blur-md">
              <span className="am-eq-bars" aria-hidden="true">
                <span className="am-eq-bar-1" />
                <span className="am-eq-bar-2" />
                <span className="am-eq-bar-3" />
                <span className="am-eq-bar-4" />
              </span>
            </div>
          )}
          {onPlayToggle && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPlayToggle(track);
              }}
              aria-label={
                isActive && isPlaying
                  ? `Pause ${track.title}`
                  : `Play ${track.title}`
              }
              className={`am-press absolute right-2.5 bottom-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-md ring-1 ring-white/20 transition-all duration-150 ${
                isActive
                  ? 'opacity-100 bg-[#FA243C]/90 ring-0 shadow-[0_4px_14px_rgba(250,36,60,0.45)]'
                  : 'opacity-90 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-[#FA243C]'
              }`}
            >
              {isActive && isPlaying ? (
                <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4 translate-x-[1px] fill-current" aria-hidden="true" />
              )}
            </button>
          )}
        </>
      ) : (
        onPlayToggle && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPlayToggle(track);
            }}
            aria-label={
              isActive && isPlaying
                ? `Pause ${track.title}`
                : `Play ${track.title}`
            }
            className={`absolute inset-0 flex items-center justify-center transition-opacity duration-150 ${
              isActive
                ? 'bg-black/55 opacity-100'
                : 'bg-black/45 opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
            }`}
          >
            {isActive && isPlaying ? (
              <>
                <span className="am-eq-bars group-hover:hidden" aria-hidden="true">
                  <span className="am-eq-bar-1" />
                  <span className="am-eq-bar-2" />
                  <span className="am-eq-bar-3" />
                  <span className="am-eq-bar-4" />
                </span>
                <Pause
                  className="hidden h-4 w-4 fill-current text-white group-hover:block"
                  aria-hidden="true"
                />
              </>
            ) : (
              <Play
                className="h-4 w-4 translate-x-[1px] fill-current text-white"
                aria-hidden="true"
              />
            )}
          </button>
        )
      )}
    </div>
  );
}

export function TrackCard({
  track,
  rank,
  isActive,
  isPlaying,
  onOpenSheet,
  onPlayToggle,
}: TrackCardProps) {
  const isRankOne = rank === 1 && track.combinedScore !== null;
  const resolvedType =
    track.trackType ?? (track.vibeTag === 'Beat Only' ? 'Beat' : 'Vocal');
  const dateLabel = formatShortDate(track.createdAt);

  return (
    <article
      className={`group relative flex items-center gap-3 px-3 py-2.5 transition-colors duration-150 sm:px-3.5 ${
        isActive
          ? 'bg-white/[0.08]'
          : 'hover:bg-white/[0.05] active:bg-white/[0.09]'
      }`}
    >
      {/* Inset Apple Music hairline (starts after rank+artwork on sm+) */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-3 bottom-0 left-[76px] h-[0.5px] bg-white/[0.09] group-last:hidden sm:right-3.5 sm:left-[84px]"
      />

      {/* Rank */}
      <span
        className={`w-5 shrink-0 text-center tabular-nums text-[12px] font-semibold ${
          isActive
            ? 'text-[#FA243C]'
            : isRankOne
            ? 'text-[#FF9F0A]'
            : 'text-[rgba(235,235,245,0.45)]'
        }`}
      >
        {rank}
      </span>

      {/* Rounded Square Artwork with Play/Pause + EQ */}
      <TrackArtwork
        track={track}
        isActive={isActive}
        isPlaying={isPlaying}
        size="row"
        onPlayToggle={onPlayToggle}
      />

      {/* Tappable Track Info + Metadata + Score */}
      <button
        type="button"
        onClick={() => onOpenSheet(track)}
        className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FA243C]"
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center gap-2">
            <h3
              className={`truncate text-[15px] font-medium tracking-[-0.01em] ${
                isActive ? 'text-[#FA243C]' : 'text-white'
              }`}
            >
              {track.title}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px] text-[rgba(235,235,245,0.6)]">
            <span className="font-medium text-[rgba(235,235,245,0.78)]">
              {resolvedType}
            </span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <span className="tabular-nums">
              {track.bpm ? `${track.bpm} BPM` : '— BPM'}
              {track.musicalKey ? ` · ${track.musicalKey}` : ''}
            </span>
            {dateLabel && (
              <>
                <span aria-hidden="true" className="hidden text-white/25 sm:inline">
                  ·
                </span>
                <span className="hidden sm:inline">{dateLabel}</span>
              </>
            )}
            <span className="ml-0.5">
              <StatusBadge status={track.status} compact />
            </span>
          </div>
        </div>

        {/* Right: Score + Sub-scores + Duration + Chevron */}
        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3.5">
          {track.duration > 0 && (
            <span className="hidden tabular-nums text-[12px] text-[rgba(235,235,245,0.5)] sm:inline">
              {formatDuration(track.duration)}
            </span>
          )}

          <div className="flex flex-col items-end gap-0.5">
            <span
              className={`inline-flex min-w-[44px] items-center justify-center rounded-md px-2 py-0.5 tabular-nums text-[13px] font-semibold ${
                isRankOne
                  ? 'bg-[#FA243C] text-white'
                  : track.combinedScore !== null
                  ? 'bg-white/[0.09] text-white'
                  : 'bg-white/[0.04] text-[rgba(235,235,245,0.4)]'
              }`}
            >
              {formatScore(track.combinedScore)}
            </span>
            <span className="tabular-nums text-[10px] text-[rgba(235,235,245,0.45)]">
              G {formatScore(track.georgeRating)} · A {formatScore(track.alexiRating)}
            </span>
          </div>

          <ChevronRight
            className="h-4 w-4 shrink-0 text-white/25 transition-colors group-hover:text-white/55"
            aria-hidden="true"
          />
        </div>
      </button>
    </article>
  );
}
