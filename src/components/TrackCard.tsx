import { Pause, Play } from 'lucide-react';
import type { Track } from '../types/track';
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

export function TrackCard({
  track,
  rank,
  isActive,
  isPlaying,
  onOpenSheet,
  onPlayToggle,
}: TrackCardProps) {
  const isTop3 = rank <= 3 && track.combinedScore !== null;
  const isRankOne = rank === 1 && track.combinedScore !== null;
  const resolvedType =
    track.trackType ?? (track.vibeTag === 'Beat Only' ? 'Beat' : 'Vocal');

  return (
    <article
      className={`group relative flex items-center gap-3 rounded-2xl border p-3 transition-all duration-150 active:scale-[0.985] ${
        isActive
          ? 'border-[#B81D24]/60 bg-[#1B171A] shadow-[0_0_0_1px_rgba(184,29,36,0.22)]'
          : isRankOne
          ? 'border-[#C8963E]/30 bg-[#17171B] hover:border-[#C8963E]/50'
          : 'border-[#F3EFE6]/[0.07] bg-[#17171B] hover:border-[#F3EFE6]/15 hover:bg-[#1C1C22]'
      }`}
    >
      {/* Rank + Play Button column */}
      <div className="flex flex-col items-center gap-1.5 shrink-0">
        <span
          className={`font-mono-tabular text-[11px] font-bold tracking-tight ${
            isRankOne
              ? 'text-[#C8963E]'
              : isTop3
              ? 'text-[#C8963E]/85'
              : 'text-[#8E8E98]'
          }`}
        >
          #{rank}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPlayToggle(track);
          }}
          aria-label={isActive && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className={`flex h-11 w-11 items-center justify-center rounded-full transition-all duration-150 active:scale-90 ${
            isActive
              ? 'bg-[#B81D24] text-[#F3EFE6] shadow-[0_6px_18px_rgba(184,29,36,0.45)]'
              : 'bg-[#0D0D0F] text-[#F3EFE6] border border-[#F3EFE6]/10 hover:border-[#B81D24]/60 hover:bg-[#B81D24]/15'
          }`}
        >
          {isActive && isPlaying ? (
            <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4 translate-x-[1px] fill-current" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Main tappable track info area */}
      <button
        type="button"
        onClick={() => onOpenSheet(track)}
        className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B81D24] rounded-xl"
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-[15px] font-semibold tracking-tight text-[#F3EFE6]">
              {track.title}
            </h3>
            {isActive && isPlaying && (
              <span
                className="flex h-3 items-end gap-[2px] shrink-0"
                aria-hidden="true"
              >
                <span className="eq-bar-1 h-full w-[2.5px] rounded-full bg-[#B81D24]" />
                <span className="eq-bar-2 h-full w-[2.5px] rounded-full bg-[#B81D24]" />
                <span className="eq-bar-3 h-full w-[2.5px] rounded-full bg-[#B81D24]" />
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-[#8E8E98]">
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide ${
                resolvedType === 'Beat'
                  ? 'border-[#C8963E]/40 bg-[#C8963E]/15 text-[#E3B766]'
                  : 'border-[#B81D24]/40 bg-[#B81D24]/15 text-[#F2A3A7]'
              }`}
            >
              {resolvedType}
            </span>
            <StatusBadge status={track.status} compact />
            <span className="font-mono-tabular">
              {track.bpm ? `${track.bpm} BPM` : '— BPM'}
              {track.musicalKey ? ` · ${track.musicalKey}` : ''}
            </span>
            {track.duration > 0 && (
              <span className="font-mono-tabular text-[#8E8E98]/75">
                {formatDuration(track.duration)}
              </span>
            )}
          </div>
        </div>

        {/* Combined Score Pill + Sub-scores */}
        <div className="flex flex-col items-end gap-1 shrink-0">
          <div
            className={`flex min-w-[54px] items-center justify-center rounded-xl px-2.5 py-1 font-mono-tabular text-[15px] font-bold tracking-tight ${
              isRankOne
                ? 'bg-[#C8963E] text-[#0D0D0F] shadow-[0_4px_14px_rgba(200,150,62,0.35)]'
                : isTop3
                ? 'bg-[#C8963E]/18 text-[#E3B766] border border-[#C8963E]/35'
                : track.combinedScore !== null
                ? 'bg-[#0D0D0F] text-[#F3EFE6] border border-[#F3EFE6]/10'
                : 'bg-[#0D0D0F]/60 text-[#8E8E98] border border-[#F3EFE6]/[0.06]'
            }`}
          >
            {formatScore(track.combinedScore)}
          </div>
          <span className="font-mono-tabular text-[10px] tracking-tight text-[#8E8E98]">
            G:{' '}
            <strong className="font-semibold text-[#F3EFE6]/85">
              {formatScore(track.georgeRating)}
            </strong>{' '}
            <span className="text-[#8E8E98]/45">|</span> A:{' '}
            <strong className="font-semibold text-[#F3EFE6]/85">
              {formatScore(track.alexiRating)}
            </strong>
          </span>
        </div>
      </button>
    </article>
  );
}
