import {
  Activity,
  ChevronDown,
  Clock,
  Disc3,
  MessageSquareText,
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
  SlidersHorizontal,
  Trash2,
  Volume1,
  Volume2,
  VolumeX,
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
import { getTrackArtworkTheme } from '../utils/artworkTheme';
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
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.06] p-3.5 backdrop-blur-md">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: accentColor }}
          />
          <label
            htmlFor={sliderId}
            className="text-xs font-semibold uppercase tracking-[0.12em] text-white/65"
          >
            {name}
          </label>
        </div>

        <div className="flex items-center gap-2">
          {value !== null && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="rounded-md px-1.5 py-0.5 text-[11px] font-medium text-white/55 transition-colors hover:bg-white/10 hover:text-white"
            >
              Clear
            </button>
          )}
          <span className="tabular-nums text-xl font-bold text-white">
            {formatScore(value)}
          </span>
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => step(-0.5)}
          aria-label={`Decrease ${name} rating by 0.5`}
          className="am-press flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-black/35 text-white transition-colors hover:border-white/25"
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
          className="am-scrubber flex-1"
          aria-label={`${name} rating from 0 to 10`}
        />

        <button
          type="button"
          onClick={() => step(0.5)}
          aria-label={`Increase ${name} rating by 0.5`}
          className="am-press flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-black/35 text-white transition-colors hover:border-white/25"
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
  const notesSectionRef = useRef<HTMLElement | null>(null);
  const ratingsSectionRef = useRef<HTMLElement | null>(null);
  const titleId = useId();

  const [noteInput, setNoteInput] = useState('');
  const [stampCurrentTime, setStampCurrentTime] = useState(true);
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
  const [confirmDeleteTrackId, setConfirmDeleteTrackId] = useState<string | null>(null);
  const [scrubberMode, setScrubberMode] = useState<'bar' | 'waveform'>('bar');
  const [volume, setVolume] = useState(0.85);
  const [prevVolume, setPrevVolume] = useState(0.85);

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

  const artwork = track ? getTrackArtworkTheme(track) : null;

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

  const toggleMute = () => {
    if (volume > 0) {
      setPrevVolume(volume);
      setVolume(0);
    } else {
      setVolume(prevVolume > 0 ? prevVolume : 0.85);
    }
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
      {track && artwork && (
        <div className="animate-sheet-up relative flex h-[96dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border border-white/[0.12] bg-[#121214] shadow-[0_-24px_80px_rgba(0,0,0,0.85)] md:my-auto md:h-[90dvh] md:max-w-xl md:rounded-[28px]">
          {/* Dynamic Ambient Color Backdrop derived from track cover/accent */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <div
              className={`absolute -top-24 -left-16 h-80 w-80 rounded-full blur-[110px] transition-opacity duration-700 ${
                isPlayingThis ? 'opacity-45' : 'opacity-28'
              }`}
              style={{ backgroundColor: artwork.primary }}
            />
            <div
              className={`absolute top-28 -right-20 h-80 w-80 rounded-full blur-[120px] transition-opacity duration-700 ${
                isPlayingThis ? 'opacity-40' : 'opacity-22'
              }`}
              style={{ backgroundColor: artwork.secondary }}
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-[#0E0E10]/70 to-[#0A0A0C]/95" />
          </div>

          {/* Top Grabber Pill + Dismiss / Context Header */}
          <div className="relative z-10 shrink-0 px-5 pt-3 pb-2">
            <div className="mx-auto mb-3 h-[5px] w-9 rounded-full bg-white/30" />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                aria-label="Close Now Playing sheet"
                className="am-press flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white/90 backdrop-blur-md transition-colors hover:bg-white/20"
              >
                <ChevronDown className="h-5 w-5" aria-hidden="true" />
              </button>

              <div className="flex items-center gap-2">
                {rank !== null && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 tabular-nums text-[11px] font-semibold ${
                      rank <= 3 && track.combinedScore !== null
                        ? 'border border-[#FFD60A]/40 bg-[#FFD60A]/15 text-[#FFD60A]'
                        : 'border border-white/10 bg-white/10 text-white/75'
                    }`}
                  >
                    #{rank}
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
                className={`am-press flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md transition-colors ${
                  isEditingMeta
                    ? 'bg-[#FA243C] text-white'
                    : 'bg-white/10 text-white/85 hover:bg-white/20'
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
          <div className="vault-scroll relative z-10 flex-1 overflow-y-auto px-6 pb-10 safe-bottom">
            {/* Large Centered Square Artwork (scales up when playing, down when paused) */}
            <div className="mt-2 flex justify-center">
              <div
                className={`relative aspect-square w-full max-w-[280px] overflow-hidden rounded-[20px] ring-1 ring-white/15 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] sm:max-w-[300px] ${
                  isPlayingThis
                    ? 'scale-100 shadow-[0_28px_70px_rgba(0,0,0,0.72)]'
                    : 'scale-[0.88] shadow-[0_12px_32px_rgba(0,0,0,0.48)]'
                }`}
                style={{ background: artwork.gradient }}
              >
                {/* Subtle Apple Music Specular Sheen */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-tr from-black/35 via-transparent to-white/20"
                />

                {/* Center Artwork Emblem */}
                <div className="relative flex h-full w-full flex-col items-center justify-center p-6 text-center">
                  <Disc3
                    className={`h-20 w-20 text-white/85 drop-shadow-[0_6px_18px_rgba(0,0,0,0.35)] transition-transform duration-700 ${
                      isPlayingThis ? 'scale-105' : 'scale-100 opacity-80'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="mt-3 rounded-full bg-black/25 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/90 backdrop-blur-md">
                    {artwork.badgeText} · {track.vibeTag}
                  </span>
                </div>

                {/* Live Score Pill in Artwork Corner */}
                {track.combinedScore !== null && (
                  <div className="absolute right-3 bottom-3 flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 backdrop-blur-md ring-1 ring-white/15">
                    <span className="text-[10px] font-medium uppercase tracking-wider text-white/70">
                      Score
                    </span>
                    <span className="tabular-nums text-xs font-bold text-white">
                      {formatScore(track.combinedScore)}
                    </span>
                  </div>
                )}

                {/* Playing Equalizer Badge in Top Left */}
                {isPlayingThis && (
                  <div className="absolute top-3 left-3 flex items-center justify-center rounded-full bg-black/40 p-2 backdrop-blur-md ring-1 ring-white/15">
                    <span className="am-eq-bars text-white" aria-hidden="true">
                      <span className="am-eq-bar-1" />
                      <span className="am-eq-bar-2" />
                      <span className="am-eq-bar-3" />
                      <span className="am-eq-bar-4" />
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Track Title, Subtitle & Action Buttons */}
            <div className="mt-6 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h1
                  id={titleId}
                  className="truncate text-[22px] font-bold leading-tight tracking-tight text-white"
                >
                  {track.title}
                </h1>
                <p className="mt-1 truncate text-[15px] font-medium text-white/65">
                  {track.vibeTag}
                  {track.bpm ? ` · ${track.bpm} BPM` : ''}
                  {track.musicalKey ? ` · ${track.musicalKey}` : ''}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() =>
                    setScrubberMode((m) => (m === 'bar' ? 'waveform' : 'bar'))
                  }
                  aria-label={
                    scrubberMode === 'bar'
                      ? 'Switch to waveform scrubber'
                      : 'Switch to bar scrubber'
                  }
                  title={scrubberMode === 'bar' ? 'Show waveform' : 'Show bar scrubber'}
                  className={`am-press flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                    scrubberMode === 'waveform'
                      ? 'bg-white text-black'
                      : 'bg-white/12 text-white/80 hover:bg-white/20'
                  }`}
                >
                  <Activity className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Scrubber (Thin Apple Music Bar + Waveform Toggle) */}
            <div className="mt-4">
              <WaveformScrubber
                peaks={track.waveformPeaks}
                currentTime={effectiveTime}
                duration={effectiveDuration}
                isPlaying={isPlayingThis}
                onSeek={handleSeek}
                mode={scrubberMode}
              />
            </div>

            {isThisTrackLoaded && player.error && (
              <p className="mt-2 rounded-xl border border-[#FA243C]/40 bg-[#FA243C]/15 px-3 py-2 text-xs text-white">
                {player.error}
              </p>
            )}

            {/* Large Crisp Apple Music Transport Controls */}
            <div className="mt-5 flex items-center justify-center gap-4 sm:gap-6">
              <button
                type="button"
                onClick={onPrevTrack}
                disabled={!hasMultipleTracks}
                aria-label="Previous track"
                className="am-press flex h-11 w-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 disabled:opacity-30"
              >
                <SkipBack className="h-7 w-7 fill-current" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => player.skip(-10)}
                disabled={!isThisTrackLoaded}
                aria-label="Rewind 10 seconds"
                className="am-press flex h-10 w-10 items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30"
              >
                <RotateCcw className="h-5 w-5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={handlePlayButton}
                aria-label={isPlayingThis ? 'Pause' : 'Play'}
                className="am-press flex h-[68px] w-[68px] items-center justify-center rounded-full bg-white/[0.12] text-white backdrop-blur-md transition-colors hover:bg-white/[0.2]"
              >
                {isPlayingThis ? (
                  <Pause className="h-8 w-8 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="h-8 w-8 translate-x-[2px] fill-current" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => player.skip(10)}
                disabled={!isThisTrackLoaded}
                aria-label="Forward 10 seconds"
                className="am-press flex h-10 w-10 items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30"
              >
                <RotateCw className="h-5 w-5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onNextTrack}
                disabled={!hasMultipleTracks}
                aria-label="Next track"
                className="am-press flex h-11 w-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 disabled:opacity-30"
              >
                <SkipForward className="h-7 w-7 fill-current" aria-hidden="true" />
              </button>
            </div>

            {/* Volume Slider with Speaker Icons */}
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={volume === 0 ? 'Unmute' : 'Mute'}
                className="text-white/55 transition-colors hover:text-white"
              >
                {volume === 0 ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume1 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                aria-label="Volume"
                style={
                  {
                    '--progress': `${volume * 100}%`,
                    '--slider-accent': 'rgba(255, 255, 255, 0.85)',
                  } as React.CSSProperties
                }
                className="am-scrubber flex-1"
              />

              <button
                type="button"
                onClick={() => setVolume(1)}
                aria-label="Max volume"
                className="text-white/55 transition-colors hover:text-white"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Bottom Utility Row (Notes, Playback Speed, Ratings & Metadata) */}
            <div className="mt-5 flex items-center justify-around border-b border-white/[0.08] pb-5">
              <button
                type="button"
                onClick={() =>
                  notesSectionRef.current?.scrollIntoView({ behavior: 'smooth' })
                }
                aria-label={`Jump to production notes (${track.notes.length})`}
                className="am-press relative flex h-10 items-center gap-1.5 rounded-full px-3 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
              >
                <MessageSquareText className="h-[18px] w-[18px]" aria-hidden="true" />
                <span className="text-xs font-medium">Notes</span>
                {track.notes.length > 0 && (
                  <span className="tabular-nums rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    {track.notes.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={player.togglePlaybackRate}
                aria-label={`Playback speed ${player.playbackRate}x. Tap to toggle.`}
                className={`am-press flex h-9 min-w-[54px] items-center justify-center rounded-full px-3 tabular-nums text-xs font-bold transition-colors ${
                  player.playbackRate === 1.25
                    ? 'bg-[#FA243C] text-white'
                    : 'bg-white/10 text-white/80 hover:bg-white/15 hover:text-white'
                }`}
              >
                {player.playbackRate}x
              </button>

              <button
                type="button"
                onClick={() =>
                  ratingsSectionRef.current?.scrollIntoView({ behavior: 'smooth' })
                }
                aria-label="Jump to ratings and status"
                className="am-press flex h-10 items-center gap-1.5 rounded-full px-3 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
              >
                <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
                <span className="text-xs font-medium">Rate</span>
              </button>
            </div>

            {/* Inline Metadata Editor (when toggled) */}
            {isEditingMeta && (
              <section className="mt-5 space-y-3 rounded-2xl border border-white/12 bg-white/[0.06] p-4 backdrop-blur-md">
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-white/60">
                  Edit Demo Details
                </h2>

                <div>
                  <label className="block text-[11px] text-white/60">Title</label>
                  <input
                    type="text"
                    value={track.title}
                    onChange={(e) =>
                      void onUpdateTrack({ ...track, title: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-white/12 bg-black/45 px-3 py-2 text-sm text-white focus:border-[#FA243C] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-white/60">BPM</label>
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
                      className="mt-1 w-full rounded-xl border border-white/12 bg-black/45 px-3 py-2 tabular-nums text-sm text-white focus:border-[#FA243C] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-white/60">Musical Key</label>
                    <select
                      value={track.musicalKey}
                      onChange={(e) =>
                        void onUpdateTrack({ ...track, musicalKey: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-white/12 bg-black/45 px-3 py-2 text-sm text-white focus:border-[#FA243C] focus:outline-none"
                    >
                      {MUSICAL_KEYS.map((k) => (
                        <option key={k || 'none'} value={k} className="bg-[#1C1C1E]">
                          {k || '—'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-white/60">Type</label>
                    <select
                      value={track.trackType ?? (track.vibeTag === 'Beat Only' ? 'Beat' : 'Vocal')}
                      onChange={(e) =>
                        void onUpdateTrack({
                          ...track,
                          trackType: e.target.value as TrackType,
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-white/12 bg-black/45 px-3 py-2 text-sm text-white focus:border-[#FA243C] focus:outline-none"
                    >
                      <option value="Vocal" className="bg-[#1C1C1E]">Vocal</option>
                      <option value="Beat" className="bg-[#1C1C1E]">Beat</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-white/60">Vibe Tag</label>
                    <select
                      value={track.vibeTag}
                      onChange={(e) =>
                        void onUpdateTrack({
                          ...track,
                          vibeTag: e.target.value as VibeTag,
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-white/12 bg-black/45 px-3 py-2 text-sm text-white focus:border-[#FA243C] focus:outline-none"
                    >
                      {VIBE_TAGS.map((v) => (
                        <option key={v} value={v} className="bg-[#1C1C1E]">
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-white/60">Status</label>
                    <select
                      value={track.status}
                      onChange={(e) =>
                        void onUpdateTrack({
                          ...track,
                          status: e.target.value as TrackStatus,
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-white/12 bg-black/45 px-3 py-2 text-sm text-white focus:border-[#FA243C] focus:outline-none"
                    >
                      {TRACK_STATUSES.map((s) => (
                        <option key={s} value={s} className="bg-[#1C1C1E]">
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Delete Track Action */}
                <div className="border-t border-white/[0.08] pt-3">
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteTrackId(track.id)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#FA243C]/40 bg-[#FA243C]/15 py-2.5 text-xs font-semibold text-[#FF6961] transition-colors hover:bg-[#FA243C]/25"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete Demo from Vault
                    </button>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[#FF6961]">
                        Permanently remove audio &amp; notes?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTrackId(null)}
                          className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteTrack(track.id);
                            dialogRef.current?.close();
                          }}
                          className="rounded-lg bg-[#FA243C] px-3 py-1.5 text-xs font-semibold text-white"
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
            <section
              ref={ratingsSectionRef}
              className="mt-6 space-y-3"
              aria-label="Dual Ratings"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-white/60">
                  Dual Rating (0.5 Steps)
                </h2>
                <span className="tabular-nums text-[11px] font-medium text-white/50">
                  Combined: {formatScore(track.combinedScore)}
                </span>
              </div>

              <RatingControl
                name="George"
                value={track.georgeRating}
                accentColor="#FA243C"
                onChange={(v) => void handleRatingChange('george', v)}
              />

              <RatingControl
                name="Alexi"
                value={track.alexiRating}
                accentColor="#FFD60A"
                onChange={(v) => void handleRatingChange('alexi', v)}
              />
            </section>

            {/* Quick Status Switcher */}
            <section className="mt-6">
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-white/60">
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
                      className={`am-press rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        selected
                          ? 'bg-[#FA243C] font-semibold text-white'
                          : 'border border-white/10 bg-white/[0.06] text-white/65 hover:bg-white/12 hover:text-white'
                      }`}
                    >
                      {status}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Production & Lyric Notes */}
            <section ref={notesSectionRef} className="mt-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-white/60">
                  Production Notes ({track.notes.length})
                </h2>
                {isThisTrackLoaded && (
                  <button
                    type="button"
                    onClick={() => setStampCurrentTime((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 tabular-nums text-[11px] font-medium transition-colors ${
                      stampCurrentTime
                        ? 'bg-[#FA243C]/25 text-white ring-1 ring-[#FA243C]/50'
                        : 'bg-white/[0.06] text-white/60 ring-1 ring-white/10'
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
                  className="min-w-0 flex-1 rounded-xl border border-white/12 bg-white/[0.07] px-3.5 py-2.5 text-sm text-white placeholder-white/40 focus:border-[#FA243C] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!noteInput.trim()}
                  aria-label="Add production note"
                  className="am-press flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FA243C] text-white transition-opacity disabled:opacity-40"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>

              {track.notes.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {track.notes.map((note) => (
                    <li
                      key={note.id}
                      className="flex items-start justify-between gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.05] p-3"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {note.timestampSec !== null && (
                            <button
                              type="button"
                              onClick={() => void handleSeek(note.timestampSec!)}
                              className="inline-flex items-center gap-1 rounded-md bg-[#FA243C]/25 px-1.5 py-0.5 tabular-nums text-[11px] font-semibold text-white hover:bg-[#FA243C]/40"
                            >
                              {formatDuration(note.timestampSec)}
                            </button>
                          )}
                          <span className="text-[11px] text-white/45">
                            {new Date(note.createdAt).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                        </div>
                        <p className="text-sm leading-snug text-white/95">
                          {note.text}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleDeleteNote(note.id)}
                        aria-label="Delete note"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/45 transition-colors hover:bg-white/10 hover:text-[#FF6961]"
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
