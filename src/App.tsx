import { DownloadCloud, ListMusic, Upload } from 'lucide-react';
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
    icon: typeof ListMusic;
  }> = [
    { id: 'vault', label: 'Vault', icon: ListMusic },
    { id: 'upload', label: 'Upload', icon: Upload },
    { id: 'export', label: 'Export', icon: DownloadCloud },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#070709] text-[#F3EFE6]">
      {/* Mobile-first viewport shell (max-w-md centered on desktop, full-bleed on iPhone) */}
      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-md flex-col bg-[#0D0D0F] shadow-[0_0_80px_rgba(0,0,0,0.9)] sm:border-x sm:border-[#F3EFE6]/[0.06]">
        {isHydrating ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8">
            <div className="h-9 w-9 animate-spin rounded-full border-2 border-[#B81D24] border-t-transparent" />
            <p className="font-mono-tabular text-xs uppercase tracking-[0.2em] text-[#8E8E98]">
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

        {/* Fixed Bottom Dock: Mini-Player + 3-Tab Navigation */}
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-md">
          <div className="pointer-events-auto">
            {activePlayerTrack && (
              <MiniPlayer
                track={activePlayerTrack}
                isPlaying={player.isPlaying}
                currentTime={player.currentTime}
                duration={player.duration}
                onTogglePlay={() => void player.togglePlay()}
                onOpenSheet={() => setSheetTrackId(activePlayerTrack.id)}
              />
            )}

            <nav
              aria-label="Primary navigation"
              className="border-t border-[#F3EFE6]/[0.08] bg-[#0D0D0F]/95 px-2 pt-1.5 backdrop-blur-xl safe-bottom"
            >
              <div className="grid grid-cols-3 gap-1">
                {navItems.map(({ id, label, icon: Icon }) => {
                  const active = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveTab(id)}
                      aria-current={active ? 'page' : undefined}
                      className={`relative flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 transition-colors active:scale-95 ${
                        active
                          ? 'text-[#F3EFE6]'
                          : 'text-[#8E8E98] hover:text-[#F3EFE6]/80'
                      }`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute top-0 h-[2.5px] w-7 rounded-full bg-[#B81D24]"
                        />
                      )}
                      <Icon
                        className={`h-5 w-5 ${active ? 'text-[#B81D24]' : ''}`}
                        aria-hidden="true"
                      />
                      <span className="text-[11px] font-semibold tracking-wide">
                        {label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </nav>
          </div>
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
    </div>
  );
}

export default App;
