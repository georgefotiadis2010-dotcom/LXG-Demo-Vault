import {
  ChevronDown,
  Clock,
  Minus,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Send,
  SkipBack,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { AudioPlayerControls } from '../hooks/useAudioPlayer';
import {
  MUSICAL_KEYS,
  TRACK_STATUSES,
  VIBE_TAGS,
  clampRating,
  type Track,
  type TrackNote,
  type TrackStatus,
  type TrackType,
  type VibeTag,
} from '../types/track';
import { formatDuration, formatScore } from '../utils/audioUtils';
import { StatusBadge } from './StatusBadge';
import { WaveformScrubber } from './WaveformScrubber';

interface NowPlayingSheetProps {
  track: Track | null;
  rank: number | null;
  player: AudioPlayerControls;
  onClose: () => void;
  onUpdateTrack: (updated: Track) => Promise<void>;
  onDeleteTrack: (trackId: string) => Promise<void>;
  onNextTrack: () => void;
  onPrevTrack: () => void;
  hasMultipleTracks: boolean;
}

interface RatingControlProps {
  name: string;
  value: number | null;
  accentColor: string;
  onChange: (next: number | null) => void;
}

function RatingControl({ name, value, accentColor, onChange }: RatingControlProps) {
  const sliderId = useId();
  const numericVal = value ?? 0;

  const step = (delta: number) => {
    if (value === null) {
      onChange(delta > 0 ? 7.5 : 5.0);
      return;
    }
    onChange(clampRating(value + delta));
  };

  return (
    <div className="rounded-2xl border border-[#F3EFE6]/[0.07] bg-[#17171B] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: accentColor }}
          />
          <label
            htmlFor={sliderId}
            className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8E8E98]"
          >
            {name}
          </label>
        </div>

        <div className="flex items-center gap-2">
          {value !== null && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="rounded-md px-1.5 py-0.5 text-[10px] font-medium text-[#8E8E98] hover:bg-[#F3EFE6]/8 hover:text-[#F3EFE6]"
            >
              Clear
            </button>
          )}
          <span className="font-mono-tabular text-xl font-bold text-[#F3EFE6]">
            {formatScore(value)}
          </span>
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => step(-0.5)}
          aria-label={`Decrease ${name} rating by 0.5`}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F3EFE6]/10 bg-[#0D0D0F] text-[#F3EFE6] transition-transform active:scale-90 hover:border-[#F3EFE6]/25"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>

        <input
          id={sliderId}
          type="range"
          min={0}
          max={10}
          step={0.5}
          value={numericVal}
          onChange={(e) => onChange(clampRating(parseFloat(e.target.value)))}
          style={
            {
              '--slider-accent': accentColor,
              '--progress': `${(numericVal / 10) * 100}%`,
            } as React.CSSProperties
          }
          className="lxg-slider flex-1"
          aria-label={`${name} rating from 0 to 10`}
        />

        <button
          type="button"
          onClick={() => step(0.5)}
          aria-label={`Increase ${name} rating by 0.5`}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F3EFE6]/10 bg-[#0D0D0F] text-[#F3EFE6] transition-transform active:scale-90 hover:border-[#F3EFE6]/25"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function NowPlayingSheet({
  track,
  rank,
  player,
  onClose,
  onUpdateTrack,
  onDeleteTrack,
  onNextTrack,
  onPrevTrack,
  hasMultipleTracks,
}: NowPlayingSheetProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  const [noteInput, setNoteInput] = useState('');
  const [stampCurrentTime, setStampCurrentTime] = useState(true);
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
  const [confirmDeleteTrackId, setConfirmDeleteTrackId] = useState<string | null>(null);

  const isEditingMeta = track !== null && editingTrackId === track.id;
  const confirmDelete = track !== null && confirmDeleteTrackId === track.id;

  // Sync native <dialog> modal open/close state
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (track) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [track]);

  // Fallback light-dismiss for Safari (which lacks closedby="any")
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutsideContent = (e: PointerEvent) => {
      const sheet = dialog.firstElementChild;
      if (!sheet) return false;
      const r = sheet.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutsideContent(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutsideContent(e)) {
        dialog.close();
      }
    };

    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const isThisTrackLoaded = track !== null && player.activeTrackId === track.id;
  const isPlayingThis = isThisTrackLoaded && player.isPlaying;
  const effectiveTime = isThisTrackLoaded ? player.currentTime : 0;
  const effectiveDuration =
    isThisTrackLoaded && player.duration > 0
      ? player.duration
      : track?.duration ?? 0;

  const handlePlayButton = async () => {
    if (!track) return;
    if (isThisTrackLoaded) {
      await player.togglePlay();
    } else {
      await player.playTrack(track);
    }
  };

  const handleSeek = async (seconds: number) => {
    if (!track) return;
    if (!isThisTrackLoaded) {
      await player.playTrack(track);
    }
    player.seek(seconds);
  };

  const handleRatingChange = async (
    who: 'george' | 'alexi',
    next: number | null
  ) => {
    if (!track) return;
    const updated: Track = {
      ...track,
      georgeRating: who === 'george' ? next : track.georgeRating,
      alexiRating: who === 'alexi' ? next : track.alexiRating,
    };
    await onUpdateTrack(updated);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!track) return;
    const trimmed = noteInput.trim();
    if (!trimmed) return;

    const newNote: TrackNote = {
      id: crypto.randomUUID(),
      text: trimmed,
      timestampSec:
        stampCurrentTime && isThisTrackLoaded && effectiveTime > 0
          ? Math.floor(effectiveTime)
          : null,
      createdAt: Date.now(),
    };

    await onUpdateTrack({
      ...track,
      notes: [newNote, ...track.notes],
    });
    setNoteInput('');
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!track) return;
    await onUpdateTrack({
      ...track,
      notes: track.notes.filter((n) => n.id !== noteId),
    });
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) {
          dialogRef.current.returnValue = '';
        }
        onClose();
      }}
      className="sheet-dialog"
    >
      {track && (
        <div className="animate-sheet-up flex h-[96dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] border-t border-x border-[#F3EFE6]/10 bg-[#0D0D0F] shadow-[0_-24px_60px_rgba(0,0,0,0.85)]">
          {/* Drag Handle + Top Bar */}
          <div className="shrink-0 px-4 pt-3 pb-2">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#F3EFE6]/20" />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                aria-label="Close Now Playing sheet"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#17171B] text-[#F3EFE6] border border-[#F3EFE6]/8 transition-transform active:scale-90"
              >
                <ChevronDown className="h-5 w-5" aria-hidden="true" />
              </button>

              <div className="flex items-center gap-2">
                {rank !== null && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono-tabular text-xs font-bold ${
                      rank <= 3 && track.combinedScore !== null
                        ? 'bg-[#C8963E]/20 text-[#E3B766] border border-[#C8963E]/40'
                        : 'bg-[#17171B] text-[#8E8E98] border border-[#F3EFE6]/10'
                    }`}
                  >
                    RANK #{rank}
                  </span>
                )}
                <StatusBadge status={track.status} compact />
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingTrackId((prev) => (prev === track.id ? null : track.id));
                  setConfirmDeleteTrackId(null);
                }}
                aria-label={isEditingMeta ? 'Done editing track info' : 'Edit track metadata'}
                className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
                  isEditingMeta
                    ? 'border-[#B81D24] bg-[#B81D24]/20 text-[#F3EFE6]'
                    : 'border-[#F3EFE6]/8 bg-[#17171B] text-[#8E8E98] hover:text-[#F3EFE6]'
                }`}
              >
                {isEditingMeta ? (
                  <X className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="vault-scroll flex-1 overflow-y-auto px-5 pb-10 safe-bottom">
            {/* Editorial Title + Combined Score Hero */}
            <div className="relative mt-2 overflow-hidden rounded-3xl border border-[#F3EFE6]/[0.07] bg-[#17171B] p-5">
              {/* Subtle kinetic blood-red aura when playing */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -top-20 -right-20 h-48 w-48 rounded-full bg-[#B81D24] blur-[70px] transition-opacity duration-500 ${
                  isPlayingThis ? 'opacity-30' : 'opacity-10'
                }`}
              />

              <div className="relative flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide ${
                        (track.trackType ?? (track.vibeTag === 'Beat Only' ? 'Beat' : 'Vocal')) === 'Beat'
                          ? 'border-[#C8963E]/40 bg-[#C8963E]/15 text-[#E3B766]'
                          : 'border-[#B81D24]/40 bg-[#B81D24]/15 text-[#F2A3A7]'
                      }`}
                    >
                      {track.trackType ?? (track.vibeTag === 'Beat Only' ? 'Beat' : 'Vocal')}
                    </span>
                    <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8E8E98]">
                      {track.vibeTag}
                    </p>
                  </div>
                  <h1
                    id={titleId}
                    className="mt-1 text-2xl font-bold leading-tight tracking-tight text-[#F3EFE6]"
                  >
                    {track.title}
                  </h1>
                  <p className="mt-1.5 font-mono-tabular text-xs text-[#8E8E98]">
                    {track.bpm ? `${track.bpm} BPM` : 'No BPM'}
                    {track.musicalKey ? ` · ${track.musicalKey}` : ''}
                    {effectiveDuration > 0 ? ` · ${formatDuration(effectiveDuration)}` : ''}
                  </p>
                </div>

                {/* Live Combined Score Badge */}
                <div className="flex flex-col items-center rounded-2xl border border-[#C8963E]/30 bg-[#0D0D0F]/90 px-3.5 py-2 shrink-0">
                  <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#8E8E98]">
                    Score
                  </span>
                  <span className="font-mono-tabular text-2xl font-bold text-[#C8963E]">
                    {formatScore(track.combinedScore)}
                  </span>
                </div>
              </div>

              {/* Waveform Scrubber */}
              <div className="relative mt-5">
                <WaveformScrubber
                  peaks={track.waveformPeaks}
                  currentTime={effectiveTime}
                  duration={effectiveDuration}
                  isPlaying={isPlayingThis}
                  onSeek={handleSeek}
                />
              </div>

              {isThisTrackLoaded && player.error && (
                <p className="mt-2 rounded-xl border border-[#B81D24]/40 bg-[#B81D24]/15 px-3 py-2 text-xs text-[#F3EFE6]">
                  {player.error}
                </p>
              )}

              {/* Kinetic Playback Controls */}
              <div className="relative mt-4 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={player.togglePlaybackRate}
                  aria-label={`Playback speed ${player.playbackRate}x. Tap to toggle.`}
                  className={`flex h-10 min-w-[48px] items-center justify-center rounded-xl border px-2 font-mono-tabular text-xs font-bold transition-colors active:scale-95 ${
                    player.playbackRate === 1.25
                      ? 'border-[#C8963E]/60 bg-[#C8963E]/20 text-[#E3B766]'
                      : 'border-[#F3EFE6]/10 bg-[#0D0D0F] text-[#8E8E98] hover:text-[#F3EFE6]'
                  }`}
                >
                  {player.playbackRate}x
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onPrevTrack}
                    disabled={!hasMultipleTracks}
                    aria-label="Previous track"
                    className="flex h-10 w-10 items-center justify-center rounded-full text-[#8E8E98] hover:text-[#F3EFE6] disabled:opacity-30 active:scale-90"
                  >
                    <SkipBack className="h-5 w-5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => player.skip(-10)}
                    disabled={!isThisTrackLoaded}
                    aria-label="Rewind 10 seconds"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-[#F3EFE6]/10 bg-[#0D0D0F] text-[#F3EFE6] transition-transform active:scale-90 disabled:opacity-35"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={handlePlayButton}
                    aria-label={isPlayingThis ? 'Pause' : 'Play'}
                    className="flex h-16 w-16 items-center justify-center rounded-full bg-[#B81D24] text-[#F3EFE6] shadow-[0_10px_28px_rgba(184,29,36,0.5)] transition-transform active:scale-92 hover:bg-[#D62830]"
                  >
                    {isPlayingThis ? (
                      <Pause className="h-7 w-7 fill-current" aria-hidden="true" />
                    ) : (
                      <Play className="h-7 w-7 translate-x-[2px] fill-current" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => player.skip(10)}
                    disabled={!isThisTrackLoaded}
                    aria-label="Forward 10 seconds"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-[#F3EFE6]/10 bg-[#0D0D0F] text-[#F3EFE6] transition-transform active:scale-90 disabled:opacity-35"
                  >
                    <RotateCw className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={onNextTrack}
                    disabled={!hasMultipleTracks}
                    aria-label="Next track"
                    className="flex h-10 w-10 items-center justify-center rounded-full text-[#8E8E98] hover:text-[#F3EFE6] disabled:opacity-30 active:scale-90"
                  >
                    <SkipForward className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>

                {/* Spacer to balance speed pill */}
                <div className="min-w-[48px]" aria-hidden="true" />
              </div>
            </div>

            {/* Inline Metadata Editor (when toggled) */}
            {isEditingMeta && (
              <section className="mt-4 space-y-3 rounded-2xl border border-[#F3EFE6]/12 bg-[#17171B] p-4">
                <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8E8E98]">
                  Edit Demo Details
                </h2>

                <div>
                  <label className="block text-[11px] text-[#8E8E98]">Title</label>
                  <input
                    type="text"
                    value={track.title}
                    onChange={(e) =>
                      void onUpdateTrack({ ...track, title: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-[#F3EFE6]/12 bg-[#0D0D0F] px-3 py-2 text-sm text-[#F3EFE6] focus:border-[#B81D24] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-[#8E8E98]">BPM</label>
                    <input
                      type="number"
                      min={40}
                      max={260}
                      placeholder="140"
                      value={track.bpm ?? ''}
                      onChange={(e) => {
                        const val = e.target.value.trim();
                        void onUpdateTrack({
                          ...track,
                          bpm: val === '' ? null : Math.max(0, parseInt(val, 10) || 0),
                        });
                      }}
                      className="mt-1 w-full rounded-xl border border-[#F3EFE6]/12 bg-[#0D0D0F] px-3 py-2 font-mono-tabular text-sm text-[#F3EFE6] focus:border-[#B81D24] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#8E8E98]">Musical Key</label>
                    <select
                      value={track.musicalKey}
                      onChange={(e) =>
                        void onUpdateTrack({ ...track, musicalKey: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-[#F3EFE6]/12 bg-[#0D0D0F] px-3 py-2 text-sm text-[#F3EFE6] focus:border-[#B81D24] focus:outline-none"
                    >
                      {MUSICAL_KEYS.map((k) => (
                        <option key={k || 'none'} value={k}>
                          {k || '—'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-[#8E8E98]">Type</label>
                    <select
                      value={track.trackType ?? (track.vibeTag === 'Beat Only' ? 'Beat' : 'Vocal')}
                      onChange={(e) =>
                        void onUpdateTrack({
                          ...track,
                          trackType: e.target.value as TrackType,
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-[#F3EFE6]/12 bg-[#0D0D0F] px-3 py-2 text-sm text-[#F3EFE6] focus:border-[#B81D24] focus:outline-none"
                    >
                      <option value="Vocal">Vocal</option>
                      <option value="Beat">Beat</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#8E8E98]">Vibe Tag</label>
                    <select
                      value={track.vibeTag}
                      onChange={(e) =>
                        void onUpdateTrack({
                          ...track,
                          vibeTag: e.target.value as VibeTag,
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-[#F3EFE6]/12 bg-[#0D0D0F] px-3 py-2 text-sm text-[#F3EFE6] focus:border-[#B81D24] focus:outline-none"
                    >
                      {VIBE_TAGS.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#8E8E98]">Status</label>
                    <select
                      value={track.status}
                      onChange={(e) =>
                        void onUpdateTrack({
                          ...track,
                          status: e.target.value as TrackStatus,
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-[#F3EFE6]/12 bg-[#0D0D0F] px-3 py-2 text-sm text-[#F3EFE6] focus:border-[#B81D24] focus:outline-none"
                    >
                      {TRACK_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Delete Track Action */}
                <div className="border-t border-[#F3EFE6]/[0.07] pt-3">
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteTrackId(track.id)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#B81D24]/35 bg-[#B81D24]/10 py-2.5 text-xs font-semibold text-[#E87A80] hover:bg-[#B81D24]/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete Demo from Vault
                    </button>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[#E87A80]">
                        Permanently remove audio &amp; notes?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTrackId(null)}
                          className="rounded-lg bg-[#0D0D0F] px-3 py-1.5 text-xs font-medium text-[#F3EFE6]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteTrack(track.id);
                            dialogRef.current?.close();
                          }}
                          className="rounded-lg bg-[#B81D24] px-3 py-1.5 text-xs font-semibold text-[#F3EFE6]"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Dual Rating Panel */}
            <section className="mt-5 space-y-3" aria-label="Dual Ratings">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8E8E98]">
                  Dual Rating (0.5 Steps)
                </h2>
                <span className="font-mono-tabular text-[11px] text-[#8E8E98]">
                  Live Leaderboard Sync
                </span>
              </div>

              <RatingControl
                name="George"
                value={track.georgeRating}
                accentColor="#B81D24"
                onChange={(v) => void handleRatingChange('george', v)}
              />

              <RatingControl
                name="Alexi"
                value={track.alexiRating}
                accentColor="#C8963E"
                onChange={(v) => void handleRatingChange('alexi', v)}
              />
            </section>

            {/* Quick Status Switcher */}
            <section className="mt-5">
              <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8E8E98]">
                Track Status
              </h2>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {TRACK_STATUSES.map((status) => {
                  const selected = track.status === status;
                  return (
                    <button
                      key={status}
                      type="button"
                      onClick={() => void onUpdateTrack({ ...track, status })}
                      className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-all active:scale-95 ${
                        selected
                          ? status === 'Release Ready'
                            ? 'bg-[#5B7A6A] text-[#0D0D0F] font-semibold'
                            : status === 'Waterfall Candidate'
                            ? 'bg-[#C8963E] text-[#0D0D0F] font-semibold'
                            : 'bg-[#F3EFE6] text-[#0D0D0F] font-semibold'
                          : 'border border-[#F3EFE6]/10 bg-[#17171B] text-[#8E8E98] hover:text-[#F3EFE6]'
                      }`}
                    >
                      {status}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Production & Lyric Notes */}
            <section className="mt-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8E8E98]">
                  Production Notes ({track.notes.length})
                </h2>
                {isThisTrackLoaded && (
                  <button
                    type="button"
                    onClick={() => setStampCurrentTime((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-mono-tabular text-[11px] transition-colors ${
                      stampCurrentTime
                        ? 'bg-[#B81D24]/20 text-[#F3EFE6] border border-[#B81D24]/45'
                        : 'bg-[#17171B] text-[#8E8E98] border border-[#F3EFE6]/10'
                    }`}
                  >
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    Stamp @ {formatDuration(effectiveTime)}
                  </button>
                )}
              </div>

              <form onSubmit={handleAddNote} className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder='e.g. "Fix 808 mud at 0:45"'
                  className="min-w-0 flex-1 rounded-xl border border-[#F3EFE6]/12 bg-[#17171B] px-3.5 py-2.5 text-sm text-[#F3EFE6] placeholder-[#8E8E98] focus:border-[#B81D24] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!noteInput.trim()}
                  aria-label="Add production note"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#B81D24] text-[#F3EFE6] transition-transform active:scale-90 disabled:opacity-40"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>

              {track.notes.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {track.notes.map((note) => (
                    <li
                      key={note.id}
                      className="flex items-start justify-between gap-2.5 rounded-xl border border-[#F3EFE6]/[0.07] bg-[#17171B] p-3"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {note.timestampSec !== null && (
                            <button
                              type="button"
                              onClick={() => void handleSeek(note.timestampSec!)}
                              className="inline-flex items-center gap-1 rounded-md bg-[#B81D24]/20 px-1.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-[#F3EFE6] hover:bg-[#B81D24]/35"
                            >
                              {formatDuration(note.timestampSec)}
                            </button>
                          )}
                          <span className="text-[10px] text-[#8E8E98]">
                            {new Date(note.createdAt).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                        </div>
                        <p className="text-sm leading-snug text-[#F3EFE6]/95">
                          {note.text}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleDeleteNote(note.id)}
                        aria-label="Delete note"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#8E8E98] hover:bg-[#0D0D0F] hover:text-[#E87A80]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </dialog>
  );
}
