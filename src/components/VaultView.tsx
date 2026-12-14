import { Disc3, FolderSync, Plus, Search, Sparkles, X } from 'lucide-react';
import { useMemo } from 'react';
import {
  TRACK_STATUSES,
  type SortMode,
  type Track,
  type TrackStatus,
  type TrackType,
} from '../types/track';
import { formatScore } from '../utils/audioUtils';
import { TrackArtwork, TrackCard } from './TrackCard';

interface VaultViewProps {
  rankedTracks: Track[];
  totalCount: number;
  sortMode: SortMode;
  typeFilter: TrackType | 'All';
  statusFilter: TrackStatus | 'All';
  searchQuery: string;
  activeTrackId: string | null;
  isPlaying: boolean;
  isSeedingSamples: boolean;
  localSyncState: {
    availableCount: number;
    isSyncing: boolean;
    completed: number;
    total: number;
    currentTitle: string;
  };
  onSortChange: (mode: SortMode) => void;
  onTypeFilterChange: (type: TrackType | 'All') => void;
  onStatusFilterChange: (status: TrackStatus | 'All') => void;
  onSearchChange: (q: string) => void;
  onOpenSheet: (track: Track) => void;
  onPlayToggle: (track: Track) => void;
  onNavigateUpload: () => void;
  onLoadSamples: () => void;
  onSyncLocalDemos: () => void;
}

const SORT_OPTIONS: Array<{ id: SortMode; label: string }> = [
  { id: 'combined', label: 'Combined' },
  { id: 'george', label: "George's Top" },
  { id: 'alexi', label: "Alexi's Top" },
  { id: 'newest', label: 'Newest' },
];

export function VaultView({
  rankedTracks,
  totalCount,
  sortMode,
  typeFilter,
  statusFilter,
  searchQuery,
  activeTrackId,
  isPlaying,
  isSeedingSamples,
  localSyncState,
  onSortChange,
  onTypeFilterChange,
  onStatusFilterChange,
  onSearchChange,
  onOpenSheet,
  onPlayToggle,
  onNavigateUpload,
  onLoadSamples,
  onSyncLocalDemos,
}: VaultViewProps) {
  const recentlyAdded = useMemo(() => {
    return [...rankedTracks]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 6);
  }, [rankedTracks]);

  const hasActiveFilters =
    typeFilter !== 'All' || statusFilter !== 'All' || searchQuery.trim().length > 0;

  return (
    <div className="flex flex-col pb-6">
      {/* Sticky Apple Music Library Header */}
      <header className="sticky top-0 z-20 am-glass-heavy am-hairline-b safe-top">
        <div className="px-4 pt-3 pb-3 sm:px-6 md:pt-5">
          {/* Large Title Row */}
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[rgba(235,235,245,0.45)]">
                LXG Demo Vault ·{' '}
                <span className="tabular-nums">
                  {totalCount} {totalCount === 1 ? 'Demo' : 'Demos'}
                </span>
              </p>
              <h1 className="am-large-title mt-0.5 text-white">Library</h1>
            </div>

            <button
              type="button"
              onClick={onNavigateUpload}
              aria-label="Add demo to library"
              className="am-press flex h-9 items-center gap-1.5 rounded-full bg-[#FA243C] px-3.5 text-[13px] font-semibold text-white shadow-[0_4px_14px_rgba(250,36,60,0.35)] transition-colors hover:bg-[#FF375F]"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
              <span>Add</span>
            </button>
          </div>

          {/* iOS / macOS Rounded Search Input */}
          <div className="relative mt-3">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[rgba(235,235,245,0.45)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search demos, keys, vibes, or notes"
              aria-label="Search demos"
              className="w-full rounded-[10px] bg-[#1C1C1E] py-2 pr-9 pl-9 text-[15px] text-white placeholder-[rgba(235,235,245,0.45)] ring-1 ring-white/[0.06] transition-shadow focus:ring-[#FA243C]/70 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-white/20 text-white transition-colors hover:bg-white/30"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Sort Pills */}
          <div
            className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5"
            role="tablist"
            aria-label="Sort leaderboard"
          >
            {SORT_OPTIONS.map((opt) => {
              const active = sortMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSortChange(opt.id)}
                  className={`am-press shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#FA243C] text-white shadow-[0_2px_10px_rgba(250,36,60,0.3)]'
                      : 'bg-[#1C1C1E] text-[rgba(235,235,245,0.72)] ring-1 ring-white/[0.06] hover:bg-[#2C2C2E] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Type + Status Filter Pills */}
          <div className="no-scrollbar mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(['All', 'Vocal', 'Beat'] as const).map((t) => {
              const active = typeFilter === t;
              return (
                <button
                  key={`type-${t}`}
                  type="button"
                  onClick={() => onTypeFilterChange(t)}
                  className={`am-press shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#FA243C] text-white'
                      : 'bg-white/[0.06] text-[rgba(235,235,245,0.65)] hover:bg-white/[0.12] hover:text-white'
                  }`}
                >
                  {t === 'All' ? 'All Types' : t === 'Vocal' ? 'Vocals' : 'Beats'}
                </button>
              );
            })}
            <span
              className="mx-0.5 h-3.5 w-[0.5px] shrink-0 bg-white/[0.14]"
              aria-hidden="true"
            />
            {(['All', ...TRACK_STATUSES] as const).map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => onStatusFilterChange(status)}
                  className={`am-press shrink-0 rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'bg-[#FA243C] text-white'
                      : 'bg-white/[0.06] text-[rgba(235,235,245,0.65)] hover:bg-white/[0.12] hover:text-white'
                  }`}
                >
                  {status === 'All' ? 'All Statuses' : status}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Content Area */}
      <div className="flex-1 px-4 pt-5 sm:px-6">
        {/* Local iCloud / Mac Sync Progress */}
        {localSyncState.isSyncing && (
          <div className="am-card mb-5 p-4">
            <div className="flex items-center justify-between gap-2 text-[13px]">
              <span className="font-semibold text-white">
                Syncing Unreleased Demos to Library…
              </span>
              <span className="tabular-nums font-semibold text-[#FA243C]">
                {localSyncState.completed} / {localSyncState.total}
              </span>
            </div>
            <p className="mt-1 truncate text-[12px] text-[rgba(235,235,245,0.6)]">
              {localSyncState.currentTitle}
            </p>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-[#FA243C] transition-[width] duration-200"
                style={{
                  width: `${
                    localSyncState.total > 0
                      ? Math.round((localSyncState.completed / localSyncState.total) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Sync Available Prompt */}
        {!localSyncState.isSyncing &&
          localSyncState.availableCount > 0 &&
          totalCount < localSyncState.availableCount && (
            <button
              type="button"
              onClick={onSyncLocalDemos}
              className="am-press am-card mb-5 flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#2C2C2E]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#FA243C]/15 text-[#FA243C]">
                  <FolderSync className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-white">
                    Sync Unreleased LXG Demos ({localSyncState.availableCount} found)
                  </p>
                  <p className="truncate text-[12px] text-[rgba(235,235,245,0.6)]">
                    Vocal Songs/Demos &amp; Beats (Demos) from iCloud
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-[#FA243C] px-3 py-1 text-[12px] font-semibold text-white">
                Sync
              </span>
            </button>
          )}

        {/* Empty State: No tracks in vault */}
        {totalCount === 0 && !localSyncState.isSyncing ? (
          <div className="am-card mt-4 flex flex-col items-center px-6 py-12 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FA243C]/15 text-[#FA243C] ring-1 ring-[#FA243C]/25">
              <Disc3 className="h-8 w-8" aria-hidden="true" />
            </div>
            <h2 className="am-title-2 mt-5 text-white">Your Library is Empty</h2>
            <p className="mt-2 max-w-[30ch] text-[14px] leading-relaxed text-[rgba(235,235,245,0.6)]">
              Add your <code className="text-white/90">.mp3</code>,{' '}
              <code className="text-white/90">.wav</code>, or{' '}
              <code className="text-white/90">.m4a</code> demos. Everything stays
              offline on your device.
            </p>
            <div className="mt-6 flex w-full max-w-xs flex-col gap-2.5">
              <button
                type="button"
                onClick={onNavigateUpload}
                className="am-press flex w-full items-center justify-center gap-2 rounded-xl bg-[#FA243C] px-5 py-3 text-[15px] font-semibold text-white shadow-[0_8px_24px_rgba(250,36,60,0.3)] transition-colors hover:bg-[#FF375F]"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                Import Audio Demos
              </button>
              <button
                type="button"
                onClick={onLoadSamples}
                disabled={isSeedingSamples}
                className="am-press flex w-full items-center justify-center gap-2 rounded-xl bg-[#2C2C2E] px-5 py-3 text-[14px] font-medium text-white transition-colors hover:bg-[#3A3A3C] disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4 text-[#FA243C]" aria-hidden="true" />
                {isSeedingSamples
                  ? 'Generating Sample Audio…'
                  : 'Load 3 Playable Sample Demos'}
              </button>
            </div>
          </div>
        ) : rankedTracks.length === 0 ? (
          /* Empty State: No filter matches */
          <div className="am-card mt-6 flex flex-col items-center p-8 text-center">
            <p className="text-[15px] font-semibold text-white">No Results</p>
            <p className="mt-1 text-[13px] text-[rgba(235,235,245,0.6)]">
              No demos match your current search or filters.
            </p>
            <button
              type="button"
              onClick={() => {
                onTypeFilterChange('All');
                onStatusFilterChange('All');
                onSearchChange('');
              }}
              className="am-press mt-4 rounded-full bg-[#FA243C] px-4 py-1.5 text-[13px] font-semibold text-white"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="space-y-7">
            {/* Recently Added Horizontal Artwork Row */}
            {!hasActiveFilters && recentlyAdded.length > 0 && (
              <section aria-labelledby="recently-added-heading">
                <div className="mb-3 flex items-baseline justify-between">
                  <h2 id="recently-added-heading" className="am-title-2 text-white">
                    Recently Added
                  </h2>
                  <span className="text-[12px] font-medium text-[rgba(235,235,245,0.45)]">
                    Latest {recentlyAdded.length}
                  </span>
                </div>

                <div className="no-scrollbar -mx-4 flex snap-x gap-3.5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6">
                  {recentlyAdded.map((track) => {
                    const isActive = activeTrackId === track.id;
                    const resolvedType =
                      track.trackType ??
                      (track.vibeTag === 'Beat Only' ? 'Beat' : 'Vocal');

                    return (
                      <div
                        key={`recent-${track.id}`}
                        className="group w-[138px] shrink-0 snap-start sm:w-[154px]"
                      >
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => onOpenSheet(track)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onOpenSheet(track);
                            }
                          }}
                          className="cursor-pointer rounded-[12px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FA243C]"
                        >
                          <TrackArtwork
                            track={track}
                            isActive={isActive}
                            isPlaying={isPlaying}
                            size="card"
                            onPlayToggle={onPlayToggle}
                          />
                          <div className="mt-2 space-y-0.5 px-0.5">
                            <p
                              className={`truncate text-[13px] font-medium tracking-[-0.01em] ${
                                isActive ? 'text-[#FA243C]' : 'text-white'
                              }`}
                            >
                              {track.title}
                            </p>
                            <p className="truncate text-[12px] text-[rgba(235,235,245,0.6)]">
                              {resolvedType}
                              {track.combinedScore !== null
                                ? ` · ${formatScore(track.combinedScore)}`
                                : ''}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Track List Section */}
            <section aria-labelledby="ranked-demos-heading">
              <div className="mb-2.5 flex items-baseline justify-between">
                <h2 id="ranked-demos-heading" className="am-title-2 text-white">
                  {hasActiveFilters ? 'Matching Demos' : 'Songs'}
                </h2>
                <span className="tabular-nums text-[12px] font-medium text-[rgba(235,235,245,0.45)]">
                  {rankedTracks.length}{' '}
                  {rankedTracks.length === 1 ? 'track' : 'tracks'}
                </span>
              </div>

              <div className="overflow-hidden rounded-2xl bg-[#1C1C1E]/75 ring-1 ring-white/[0.06]">
                {rankedTracks.map((track, idx) => (
                  <TrackCard
                    key={track.id}
                    track={track}
                    rank={idx + 1}
                    isActive={activeTrackId === track.id}
                    isPlaying={isPlaying}
                    onOpenSheet={onOpenSheet}
                    onPlayToggle={onPlayToggle}
                  />
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
