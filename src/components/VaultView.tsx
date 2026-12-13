import { Disc3, FolderSync, Plus, Search, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import {
  TRACK_STATUSES,
  type SortMode,
  type Track,
  type TrackStatus,
  type TrackType,
} from '../types/track';
import { TrackCard } from './TrackCard';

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
  const [showSearch, setShowSearch] = useState(false);

  return (
    <div className="flex flex-col pb-40">
      {/* Sticky Editorial Header */}
      <header className="sticky top-0 z-20 border-b border-[#F3EFE6]/[0.06] bg-[#0D0D0F]/92 backdrop-blur-xl safe-top">
        <div className="px-4 pb-3 pt-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-block h-2 w-2 rounded-full bg-[#B81D24] shadow-[0_0_10px_#B81D24]" />
                <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8E8E98]">
                  LOCAL VAULT · {totalCount} {totalCount === 1 ? 'DEMO' : 'DEMOS'}
                </span>
              </div>
              <h1 className="mt-0.5 text-[22px] font-bold tracking-tight text-[#F3EFE6]">
                LXG Demo Vault
              </h1>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowSearch((prev) => {
                    if (prev) onSearchChange('');
                    return !prev;
                  });
                }}
                aria-label={showSearch ? 'Close search' : 'Search demos'}
                className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
                  showSearch || searchQuery
                    ? 'border-[#B81D24]/60 bg-[#B81D24]/15 text-[#F3EFE6]'
                    : 'border-[#F3EFE6]/10 bg-[#17171B] text-[#8E8E98] hover:text-[#F3EFE6]'
                }`}
              >
                {showSearch ? (
                  <X className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Search className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={onNavigateUpload}
                aria-label="Import demos"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#B81D24] text-[#F3EFE6] shadow-[0_4px_14px_rgba(184,29,36,0.4)] transition-transform active:scale-90"
              >
                <Plus className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {showSearch && (
            <div className="mt-3">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search title, key, vibe, or notes..."
                autoFocus
                className="w-full rounded-xl border border-[#F3EFE6]/12 bg-[#17171B] px-3.5 py-2.5 text-sm text-[#F3EFE6] placeholder-[#8E8E98] focus:border-[#B81D24] focus:outline-none"
              />
            </div>
          )}

          {/* Sort Mode Selector */}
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
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                    active
                      ? 'bg-[#F3EFE6] text-[#0D0D0F]'
                      : 'bg-[#17171B] text-[#8E8E98] border border-[#F3EFE6]/[0.07] hover:text-[#F3EFE6]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Type + Status Filter Chips */}
          <div className="no-scrollbar mt-2 flex items-center gap-1.5 overflow-x-auto">
            {(['All', 'Vocal', 'Beat'] as const).map((t) => {
              const active = typeFilter === t;
              return (
                <button
                  key={`type-${t}`}
                  type="button"
                  onClick={() => onTypeFilterChange(t)}
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? t === 'Beat'
                        ? 'bg-[#C8963E]/25 text-[#E3B766] border border-[#C8963E]/60'
                        : t === 'Vocal'
                        ? 'bg-[#B81D24]/25 text-[#F2A3A7] border border-[#B81D24]/60'
                        : 'bg-[#F3EFE6]/15 text-[#F3EFE6] border border-[#F3EFE6]/35'
                      : 'bg-transparent text-[#8E8E98] border border-[#F3EFE6]/[0.06] hover:text-[#F3EFE6]'
                  }`}
                >
                  {t === 'All' ? 'All Types' : t === 'Vocal' ? 'Vocals' : 'Beats'}
                </button>
              );
            })}
            <span className="mx-0.5 h-3.5 w-px shrink-0 bg-[#F3EFE6]/10" aria-hidden="true" />
            {(['All', ...TRACK_STATUSES] as const).map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => onStatusFilterChange(status)}
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? status === 'Release Ready'
                        ? 'bg-[#5B7A6A]/30 text-[#B4DAC6] border border-[#5B7A6A]/60'
                        : 'bg-[#B81D24]/20 text-[#F3EFE6] border border-[#B81D24]/50'
                      : 'bg-transparent text-[#8E8E98] border border-[#F3EFE6]/[0.06] hover:text-[#F3EFE6]'
                  }`}
                >
                  {status}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Track List or Empty State */}
      <main className="flex-1 px-4 pt-4">
        {/* Local iCloud/Mac Sync Banner */}
        {localSyncState.isSyncing && (
          <div className="mb-3 rounded-2xl border border-[#B81D24]/45 bg-[#17171B] p-3.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#F3EFE6]">
                Importing Unreleased Demos into IndexedDB...
              </span>
              <span className="font-mono-tabular font-bold text-[#C8963E]">
                {localSyncState.completed} / {localSyncState.total}
              </span>
            </div>
            <p className="mt-1 truncate text-[11px] text-[#8E8E98]">
              {localSyncState.currentTitle}
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#0D0D0F]">
              <div
                className="h-full rounded-full bg-[#B81D24] transition-[width] duration-200"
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

        {!localSyncState.isSyncing &&
          localSyncState.availableCount > 0 &&
          totalCount < localSyncState.availableCount && (
            <button
              type="button"
              onClick={onSyncLocalDemos}
              className="mb-3 flex w-full items-center justify-between gap-3 rounded-2xl border border-[#C8963E]/40 bg-[#C8963E]/12 px-4 py-3 text-left transition-transform active:scale-[0.985]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FolderSync className="h-4 w-4 shrink-0 text-[#C8963E]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#F3EFE6]">
                    Sync Unreleased LXG Demos ({localSyncState.availableCount} found)
                  </p>
                  <p className="truncate text-[11px] text-[#8E8E98]">
                    Vocal Songs/Demos &amp; Beats (Demos) from iCloud
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-xl bg-[#C8963E] px-2.5 py-1 text-[11px] font-bold text-[#0D0D0F]">
                Sync
              </span>
            </button>
          )}

        {totalCount === 0 && !localSyncState.isSyncing ? (
          <div className="mt-6 flex flex-col items-center rounded-3xl border border-[#F3EFE6]/[0.07] bg-[#17171B] px-6 py-10 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#B81D24]/15 text-[#B81D24] ring-1 ring-[#B81D24]/30">
              <Disc3 className="h-8 w-8" aria-hidden="true" />
            </div>
            <h2 className="mt-5 text-lg font-bold text-[#F3EFE6]">
              Your Vault is Empty
            </h2>
            <p className="mt-2 max-w-[28ch] text-sm leading-relaxed text-[#8E8E98]">
              Drop in your <code className="text-[#F3EFE6]">.mp3</code>,{' '}
              <code className="text-[#F3EFE6]">.wav</code>, or{' '}
              <code className="text-[#F3EFE6]">.m4a</code> demos. Everything stays
              offline on your device via IndexedDB.
            </p>
            <div className="mt-6 flex w-full flex-col gap-2.5">
              <button
                type="button"
                onClick={onNavigateUpload}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#B81D24] px-5 py-3.5 text-sm font-semibold text-[#F3EFE6] shadow-[0_8px_24px_rgba(184,29,36,0.35)] transition-transform active:scale-[0.98]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Import Audio Demos
              </button>
              <button
                type="button"
                onClick={onLoadSamples}
                disabled={isSeedingSamples}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#F3EFE6]/12 bg-[#0D0D0F] px-5 py-3 text-sm font-medium text-[#F3EFE6]/90 transition-colors hover:border-[#C8963E]/50 hover:text-[#F3EFE6] disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4 text-[#C8963E]" aria-hidden="true" />
                {isSeedingSamples ? 'Generating Sample Audio...' : 'Load 3 Playable Sample Demos'}
              </button>
            </div>
          </div>
        ) : rankedTracks.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-[#F3EFE6]/[0.07] bg-[#17171B] p-6 text-center">
            <p className="text-sm font-medium text-[#F3EFE6]">
              No demos match this filter.
            </p>
            <button
              type="button"
              onClick={() => {
                onTypeFilterChange('All');
                onStatusFilterChange('All');
                onSearchChange('');
              }}
              className="mt-3 rounded-xl bg-[#0D0D0F] px-4 py-2 text-xs font-semibold text-[#F3EFE6] border border-[#F3EFE6]/12"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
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
        )}
      </main>
    </div>
  );
}
