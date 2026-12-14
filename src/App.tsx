import { Disc3, DownloadCloud, ListMusic, PlusCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExportView } from './components/ExportView';
import { MiniPlayer } from './components/MiniPlayer';
import { NowPlayingSheet } from './components/NowPlayingSheet';
import { UploadView } from './components/UploadView';
import { VaultView } from './components/VaultView';
import {
  clearVault,
  deleteTrack,
  getAllTracks,
  restoreTracksMetadata,
  saveTrackWithAudio,
  updateTrackMetadata,
} from './db/vaultDb';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import {
  computeCombinedScore,
  type AppTab,
  type SortMode,
  type Track,
  type TrackStatus,
  type TrackType,
} from './types/track';
import {
  cacheAllDemosOffline,
  seedManifestTracksToVault,
} from './utils/localSync';
import { createSampleDemos } from './utils/sampleDemos';

function compareNullableDesc(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return b - a;
}

export function App() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [isHydrating, setIsHydrating] = useState(true);
  const [isSeedingSamples, setIsSeedingSamples] = useState(false);
  const [localSyncState, setLocalSyncState] = useState({
    availableCount: 0,
    isSyncing: false,
    completed: 0,
    total: 0,
    currentTitle: '',
  });
  const syncStartedRef = useRef(false);

  const [activeTab, setActiveTab] = useState<AppTab>('vault');
  const [sortMode, setSortMode] = useState<SortMode>('combined');
  const [typeFilter, setTypeFilter] = useState<TrackType | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<TrackStatus | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sheetTrackId, setSheetTrackId] = useState<string | null>(null);

  const loadTracks = useCallback(async () => {
    const all = await getAllTracks();
    setTracks(all);
  }, []);

  const runLocalSync = useCallback(async (currentTracks: Track[]) => {
    if (syncStartedRef.current) return;
    syncStartedRef.current = true;
    setLocalSyncState((prev) => ({ ...prev, isSyncing: true }));
    try {
      await seedManifestTracksToVault(currentTracks);
      const seededTracks = await getAllTracks();
      setTracks(seededTracks);
      await cacheAllDemosOffline(seededTracks, (completed, total, currentTitle) => {
        setLocalSyncState((prev) => ({
          ...prev,
          isSyncing: completed < total,
          completed,
          total,
          currentTitle,
        }));
      });
      const finalTracks = await getAllTracks();
      setTracks(finalTracks);
    } finally {
      syncStartedRef.current = false;
      setLocalSyncState((prev) => ({ ...prev, isSyncing: false }));
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    getAllTracks()
      .then(async (all) => {
        if (cancelled) return;
        setTracks(all);
        setIsHydrating(false);

        const { added, removed, manifestCount } = await seedManifestTracksToVault(all);
        if (cancelled) return;
        setLocalSyncState((prev) => ({
          ...prev,
          availableCount: manifestCount,
        }));

        if (added > 0 || removed > 0) {
          const updated = await getAllTracks();
          if (!cancelled) setTracks(updated);
        }
      })
      .finally(() => {
        if (!cancelled) setIsHydrating(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Global combined ranking (used for CSV export and canonical ranks)
  const combinedRankedTracks = useMemo(() => {
    return [...tracks].sort((a, b) => {
      const scoreDiff = compareNullableDesc(a.combinedScore, b.combinedScore);
      if (scoreDiff !== 0) return scoreDiff;
      return b.createdAt - a.createdAt;
    });
  }, [tracks]);

  // Visible sorted & filtered leaderboard
  const visibleTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = tracks.filter((t) => {
      const resolvedType = t.trackType ?? (t.vibeTag === 'Beat Only' ? 'Beat' : 'Vocal');
      if (typeFilter !== 'All' && resolvedType !== typeFilter) return false;
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (!q) return true;
      const inNotes = t.notes.some((n) => n.text.toLowerCase().includes(q));
      return (
        t.title.toLowerCase().includes(q) ||
        t.musicalKey.toLowerCase().includes(q) ||
        t.vibeTag.toLowerCase().includes(q) ||
        resolvedType.toLowerCase().includes(q) ||
        t.status.toLowerCase().includes(q) ||
        inNotes
      );
    });

    return filtered.sort((a, b) => {
      if (sortMode === 'combined') {
        const diff = compareNullableDesc(a.combinedScore, b.combinedScore);
        return diff !== 0 ? diff : b.createdAt - a.createdAt;
      }
      if (sortMode === 'george') {
        const diff = compareNullableDesc(a.georgeRating, b.georgeRating);
        return diff !== 0 ? diff : compareNullableDesc(a.combinedScore, b.combinedScore);
      }
      if (sortMode === 'alexi') {
        const diff = compareNullableDesc(a.alexiRating, b.alexiRating);
        return diff !== 0 ? diff : compareNullableDesc(a.combinedScore, b.combinedScore);
      }
      return b.createdAt - a.createdAt;
    });
  }, [tracks, typeFilter, statusFilter, searchQuery, sortMode]);

  const queue = visibleTracks.length > 0 ? visibleTracks : combinedRankedTracks;

  const queueRef = useRef<Track[]>(queue);
  const sheetTrackIdRef = useRef<string | null>(sheetTrackId);
  const playTrackRef = useRef<((track: Track) => Promise<void>) | null>(null);
  const activeTrackIdRef = useRef<string | null>(null);

  const navigateQueue = useCallback((dir: 'next' | 'prev') => {
    const list = queueRef.current;
    if (list.length < 2) return;
    const currentId = sheetTrackIdRef.current ?? activeTrackIdRef.current;
    const idx = list.findIndex((t) => t.id === currentId);
    const nextIdx =
      dir === 'next'
        ? (idx + 1 + list.length) % list.length
        : (idx - 1 + list.length) % list.length;
    const nextTrack = list[nextIdx];
    if (nextTrack) {
      if (sheetTrackIdRef.current) setSheetTrackId(nextTrack.id);
      void playTrackRef.current?.(nextTrack);
    }
  }, []);

  const player = useAudioPlayer(
    tracks,
    () => navigateQueue('next'),
    () => navigateQueue('prev')
  );

  useEffect(() => {
    queueRef.current = queue;
    sheetTrackIdRef.current = sheetTrackId;
    playTrackRef.current = player.playTrack;
    activeTrackIdRef.current = player.activeTrackId;
  }, [queue, sheetTrackId, player.playTrack, player.activeTrackId]);

  const activePlayerTrack = useMemo(
    () => tracks.find((t) => t.id === player.activeTrackId) ?? null,
    [tracks, player.activeTrackId]
  );

  const sheetTrack = useMemo(
    () => tracks.find((t) => t.id === sheetTrackId) ?? null,
    [tracks, sheetTrackId]
  );

  const sheetRank = useMemo(() => {
    if (!sheetTrack) return null;
    const idx = visibleTracks.findIndex((t) => t.id === sheetTrack.id);
    if (idx !== -1) return idx + 1;
    const globalIdx = combinedRankedTracks.findIndex((t) => t.id === sheetTrack.id);
    return globalIdx !== -1 ? globalIdx + 1 : null;
  }, [sheetTrack, visibleTracks, combinedRankedTracks]);

  const handleUpdateTrack = useCallback(async (updated: Track) => {
    const normalized: Track = {
      ...updated,
      combinedScore: computeCombinedScore(
        updated.georgeRating,
        updated.alexiRating
      ),
    };
    setTracks((prev) =>
      prev.map((t) => (t.id === normalized.id ? normalized : t))
    );
    await updateTrackMetadata(normalized);
  }, []);

  const handleImportTracks = useCallback(
    async (items: Array<{ track: Track; blob: Blob }>) => {
      for (const { track, blob } of items) {
        await saveTrackWithAudio(track, blob);
      }
      await loadTracks();
    },
    [loadTracks]
  );

  const handleDeleteTrack = useCallback(
    async (trackId: string) => {
      if (player.activeTrackId === trackId) {
        player.stopAndClear();
      }
      if (sheetTrackId === trackId) {
        setSheetTrackId(null);
      }
      setTracks((prev) => prev.filter((t) => t.id !== trackId));
      await deleteTrack(trackId);
    },
    [player, sheetTrackId]
  );

  const handleLoadSamples = useCallback(async () => {
    setIsSeedingSamples(true);
    try {
      const samples = await createSampleDemos();
      await handleImportTracks(samples);
    } finally {
      setIsSeedingSamples(false);
    }
  }, [handleImportTracks]);

  const handleRestoreBackup = useCallback(
    async (imported: Track[]) => {
      const result = await restoreTracksMetadata(imported);
      await loadTracks();
      return result;
    },
    [loadTracks]
  );

  const handleClearVault = useCallback(async () => {
    player.stopAndClear();
    setSheetTrackId(null);
    await clearVault();
    setTracks([]);
  }, [player]);

  const navItems: Array<{
    id: AppTab;
    label: string;
    desktopLabel: string;
    icon: typeof ListMusic;
  }> = [
    { id: 'vault', label: 'Vault', desktopLabel: 'Library', icon: ListMusic },
    { id: 'upload', label: 'Add Demo', desktopLabel: 'Add Demo', icon: PlusCircle },
    { id: 'export', label: 'Export', desktopLabel: 'Export & Sync', icon: DownloadCloud },
  ];

  const releaseReadyCount = useMemo(
    () => tracks.filter((t) => t.status === 'Release Ready').length,
    [tracks]
  );

  return (
    <div className="flex min-h-[100dvh] flex-col bg-black text-white md:flex-row">
      {/* Desktop Apple Music Sidebar (md+) */}
      <aside
        aria-label="Sidebar navigation"
        className="hidden md:fixed md:inset-y-0 md:left-0 md:z-20 md:flex md:w-[240px] lg:w-[260px] md:flex-col md:border-r md:border-white/[0.08] md:bg-[#121214]/95 md:backdrop-blur-2xl"
      >
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-5 pt-6 pb-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#FA243C] to-[#FF375F] shadow-[0_4px_14px_rgba(250,36,60,0.35)]">
            <Disc3 className="h-5 w-5 text-white" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[15px] font-bold tracking-tight text-white">
              LXG Vault
            </div>
            <div className="text-[11px] font-medium text-[#98989D]">
              Demo Library
            </div>
          </div>
        </div>

        {/* Navigation Sections */}
        <div className="flex-1 overflow-y-auto px-3 py-2">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-white/40">
            Vault
          </p>
          <nav aria-label="Desktop navigation" className="space-y-1">
            {navItems.map(({ id, desktopLabel, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`am-press flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-left text-[14px] font-medium transition-colors ${
                    active
                      ? 'bg-white/[0.11] text-white'
                      : 'text-white/70 hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      active ? 'text-[#FA243C]' : 'text-[#FA243C]/80'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{desktopLabel}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer Summary */}
        <div className="p-4">
          <div className="rounded-xl border border-white/[0.06] bg-[#1C1C1E]/80 p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#98989D]">Total Demos</span>
              <span className="tabular-nums font-semibold text-white">
                {tracks.length}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs">
              <span className="text-[#98989D]">Release Ready</span>
              <span className="tabular-nums font-semibold text-[#30D158]">
                {releaseReadyCount}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex min-w-0 flex-1 flex-col md:pl-[240px] lg:pl-[260px]">
        <div
          className={`mx-auto flex w-full max-w-5xl flex-1 flex-col ${
            activePlayerTrack
              ? 'pb-36 md:pb-28'
              : 'pb-24 md:pb-10'
          }`}
        >
          {isHydrating ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#FA243C] border-t-transparent" />
              <p className="text-xs font-medium tracking-wide text-[#98989D]">
                Opening Vault...
              </p>
            </div>
          ) : activeTab === 'vault' ? (
            <VaultView
              rankedTracks={visibleTracks}
              totalCount={tracks.length}
              sortMode={sortMode}
              typeFilter={typeFilter}
              statusFilter={statusFilter}
              searchQuery={searchQuery}
              activeTrackId={player.activeTrackId}
              isPlaying={player.isPlaying}
              isSeedingSamples={isSeedingSamples}
              localSyncState={localSyncState}
              onSortChange={setSortMode}
              onTypeFilterChange={setTypeFilter}
              onStatusFilterChange={setStatusFilter}
              onSearchChange={setSearchQuery}
              onOpenSheet={(track) => setSheetTrackId(track.id)}
              onPlayToggle={(track) => void player.playTrack(track)}
              onNavigateUpload={() => setActiveTab('upload')}
              onLoadSamples={() => void handleLoadSamples()}
              onSyncLocalDemos={() => void runLocalSync(tracks)}
            />
          ) : activeTab === 'upload' ? (
            <UploadView
              onImportTracks={handleImportTracks}
              onCompleteNavigateVault={() => setActiveTab('vault')}
            />
          ) : (
            <ExportView
              tracks={tracks}
              rankedTracks={combinedRankedTracks}
              onRestoreBackup={handleRestoreBackup}
              onClearVault={handleClearVault}
            />
          )}
        </div>
      </main>

      {/* Floating MiniPlayer + Mobile Bottom Tab Bar */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 md:left-[240px] lg:left-[260px]">
        {activePlayerTrack && (
          <div className="pointer-events-auto mx-auto w-full max-w-3xl px-2.5 pb-2 md:px-6 md:pb-5">
            <MiniPlayer
              track={activePlayerTrack}
              isPlaying={player.isPlaying}
              currentTime={player.currentTime}
              duration={player.duration}
              onTogglePlay={() => void player.togglePlay()}
              onNextTrack={queue.length > 1 ? () => navigateQueue('next') : undefined}
              onOpenSheet={() => setSheetTrackId(activePlayerTrack.id)}
            />
          </div>
        )}

        <nav
          aria-label="Primary navigation"
          className="pointer-events-auto am-glass-bar px-2 pt-1.5 safe-bottom md:hidden"
        >
          <div className="mx-auto grid max-w-md grid-cols-3 gap-1">
            {navItems.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`am-press flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 transition-colors ${
                    active
                      ? 'text-[#FA243C]'
                      : 'text-[#98989D] hover:text-white/80'
                  }`}
                >
                  <Icon className="h-[22px] w-[22px]" aria-hidden="true" />
                  <span className="text-[10px] font-medium tracking-tight">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Full-Screen Now Playing & Rating Sheet */}
      <NowPlayingSheet
        track={sheetTrack}
        rank={sheetRank}
        player={player}
        onClose={() => setSheetTrackId(null)}
        onUpdateTrack={handleUpdateTrack}
        onDeleteTrack={handleDeleteTrack}
        onNextTrack={() => navigateQueue('next')}
        onPrevTrack={() => navigateQueue('prev')}
        hasMultipleTracks={queue.length > 1}
      />
    </div>
  );
}

export default App;
