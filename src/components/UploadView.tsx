import {
  CheckCircle2,
  ChevronsUpDown,
  FileAudio,
  FolderUp,
  Music2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  MUSICAL_KEYS,
  TRACK_STATUSES,
  VIBE_TAGS,
  type Track,
  type TrackStatus,
  type VibeTag,
} from '../types/track';
import {
  analyzeAudioFile,
  cleanFileNameToTitle,
  formatBytes,
  formatDuration,
} from '../utils/audioUtils';

interface StagedFile {
  id: string;
  file: File;
  title: string;
  duration: number;
  bpm: string;
  musicalKey: string;
  vibeTag: VibeTag;
  status: TrackStatus;
  waveformPeaks: number[];
}

interface UploadViewProps {
  onImportTracks: (items: Array<{ track: Track; blob: Blob }>) => Promise<void>;
  onCompleteNavigateVault: () => void;
}

export function UploadView({
  onImportTracks,
  onCompleteNavigateVault,
}: UploadViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [staged, setStaged] = useState<StagedFile[]>([]);
  const [defaultVibe, setDefaultVibe] = useState<VibeTag>('Melodic Pop-Rap');
  const [defaultStatus, setDefaultStatus] = useState<TrackStatus>('Raw Idea');
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const ingestFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => {
      const lower = f.name.toLowerCase();
      return (
        f.type.startsWith('audio/') ||
        /\.(mp3|wav|m4a|aac|ogg|flac|aiff|caf)$/i.test(lower)
      );
    });

    if (files.length === 0) return;

    setSuccessBanner(null);
    setIsAnalyzing(true);

    const parsed: StagedFile[] = [];
    for (const file of files) {
      const title = cleanFileNameToTitle(file.name);
      const { duration, waveformPeaks } = await analyzeAudioFile(file, title);

      // Try to extract BPM if present in filename (e.g. "Track_142bpm" or "142 BPM")
      const bpmMatch = file.name.match(/\b([6-9]\d|1\d\d|2[0-2]\d)\s*bpm\b/i);
      const detectedBpm = bpmMatch ? bpmMatch[1] : '';

      parsed.push({
        id: crypto.randomUUID(),
        file,
        title,
        duration,
        bpm: detectedBpm,
        musicalKey: '',
        vibeTag: defaultVibe,
        status: defaultStatus,
        waveformPeaks,
      });
    }

    setStaged((prev) => [...prev, ...parsed]);
    setIsAnalyzing(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void ingestFiles(e.dataTransfer.files);
    }
  };

  const handleCommitImport = async () => {
    if (staged.length === 0 || isImporting) return;
    setIsImporting(true);
    setImportProgress(0);

    try {
      const now = Date.now();
      const batch: Array<{ track: Track; blob: Blob }> = [];

      for (let i = 0; i < staged.length; i++) {
        const item = staged[i];
        const parsedBpm = item.bpm.trim() ? parseInt(item.bpm, 10) : null;
        const track: Track = {
          id: item.id,
          title: item.title.trim() || 'Untitled Demo',
          duration: item.duration,
          bpm: parsedBpm && !Number.isNaN(parsedBpm) ? parsedBpm : null,
          musicalKey: item.musicalKey,
          trackType: item.vibeTag === 'Beat Only' ? 'Beat' : 'Vocal',
          vibeTag: item.vibeTag,
          status: item.status,
          georgeRating: null,
          alexiRating: null,
          combinedScore: null,
          notes: [],
          waveformPeaks: item.waveformPeaks,
          fileName: item.file.name,
          fileSize: item.file.size,
          mimeType: item.file.type || 'audio/mpeg',
          hasAudio: true,
          createdAt: now + i,
        };
        batch.push({ track, blob: item.file });
        setImportProgress(Math.round(((i + 1) / staged.length) * 100));
      }

      await onImportTracks(batch);
      const count = batch.length;
      setStaged([]);
      setSuccessBanner(
        `Added ${count} ${count === 1 ? 'demo' : 'demos'} to your Vault.`
      );
    } finally {
      setIsImporting(false);
      setImportProgress(0);
    }
  };

  const updateStagedItem = (id: string, patch: Partial<StagedFile>) => {
    setStaged((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const removeStagedItem = (id: string) => {
    setStaged((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="flex flex-col pb-8">
      {/* Apple Music Large Title Header */}
      <header className="sticky top-0 z-20 am-glass-heavy am-hairline-b px-4 pt-3 pb-3 safe-top sm:px-6 md:pt-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--am-text-secondary)]">
              Local Library · IndexedDB
            </p>
            <h1 className="am-large-title mt-0.5 text-white">Add to Vault</h1>
          </div>
          {staged.length > 0 && (
            <span className="tabular-nums rounded-full bg-[#FA243C]/15 px-2.5 py-1 text-xs font-semibold text-[#FA243C]">
              {staged.length} queued
            </span>
          )}
        </div>
      </header>

      <div className="space-y-6 px-4 pt-5 sm:px-6">
        {/* Success Banner */}
        {successBanner && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#30D158]/30 bg-[#1C1C1E] px-4 py-3.5 shadow-lg">
            <div className="flex items-center gap-3">
              <CheckCircle2
                className="h-5 w-5 shrink-0 text-[#30D158]"
                aria-hidden="true"
              />
              <span className="text-[14px] font-medium text-white">
                {successBanner}
              </span>
            </div>
            <button
              type="button"
              onClick={onCompleteNavigateVault}
              className="am-press shrink-0 rounded-full bg-[#FA243C] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#FF375F]"
            >
              Open Library
            </button>
          </div>
        )}

        {/* Drag-and-Drop Zone */}
        <section aria-label="Audio file dropzone">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`am-spring relative flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-10 text-center backdrop-blur-xl ${
              isDragging
                ? 'scale-[0.99] border-[#FA243C] bg-[#FA243C]/12'
                : 'border-white/[0.16] bg-[#1C1C1E]/75 hover:border-white/[0.28]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
              onChange={(e) => {
                if (e.target.files) {
                  void ingestFiles(e.target.files);
                  e.target.value = '';
                }
              }}
              className="sr-only"
            />

            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FA243C]/15 text-[#FA243C] ring-1 ring-[#FA243C]/30">
              {isAnalyzing ? (
                <Music2 className="h-7 w-7 animate-pulse" aria-hidden="true" />
              ) : (
                <UploadCloud className="h-7 w-7" aria-hidden="true" />
              )}
            </div>

            <h2 className="am-headline mt-4 text-white">
              {isAnalyzing
                ? 'Analyzing Audio & Waveforms…'
                : 'Drop Audio Files or Browse'}
            </h2>
            <p className="mt-1.5 max-w-[34ch] text-[13px] leading-relaxed text-[var(--am-text-secondary)]">
              Multi-select <span className="font-medium text-white">MP3</span>,{' '}
              <span className="font-medium text-white">WAV</span>, or{' '}
              <span className="font-medium text-white">M4A</span> from Files or
              Finder. Titles, durations &amp; BPMs auto-fill.
            </p>

            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => fileInputRef.current?.click()}
              className="am-press mt-5 inline-flex items-center gap-2 rounded-full bg-[#FA243C] px-6 py-2.5 text-[14px] font-semibold text-white shadow-[0_6px_20px_rgba(250,36,60,0.35)] transition-colors hover:bg-[#FF375F] disabled:opacity-50"
            >
              <FolderUp className="h-4 w-4" aria-hidden="true" />
              Select Audio Files
            </button>
          </div>
        </section>

        {/* Batch Defaults — iOS/macOS Grouped Inset List */}
        <section>
          <h2 className="px-4 pb-1.5 text-[12px] font-semibold uppercase tracking-[0.05em] text-[var(--am-text-secondary)]">
            Import Defaults
          </h2>
          <div className="overflow-hidden rounded-2xl bg-[#1C1C1E] ring-1 ring-white/[0.06]">
            {/* Row 1: Vibe Tag */}
            <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-4 py-3">
              <label
                htmlFor="default-vibe"
                className="text-[15px] font-normal text-white"
              >
                Vibe Tag
              </label>
              <div className="relative flex items-center">
                <select
                  id="default-vibe"
                  value={defaultVibe}
                  onChange={(e) => setDefaultVibe(e.target.value as VibeTag)}
                  className="appearance-none bg-transparent pr-6 text-right text-[15px] font-medium text-[var(--am-text-secondary)] focus:text-white focus:outline-none"
                >
                  {VIBE_TAGS.map((v) => (
                    <option key={v} value={v} className="bg-[#1C1C1E] text-white">
                      {v}
                    </option>
                  ))}
                </select>
                <ChevronsUpDown
                  className="pointer-events-none absolute right-0 h-4 w-4 text-[var(--am-text-tertiary)]"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Row 2: Initial Status */}
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <label
                htmlFor="default-status"
                className="text-[15px] font-normal text-white"
              >
                Initial Status
              </label>
              <div className="relative flex items-center">
                <select
                  id="default-status"
                  value={defaultStatus}
                  onChange={(e) =>
                    setDefaultStatus(e.target.value as TrackStatus)
                  }
                  className="appearance-none bg-transparent pr-6 text-right text-[15px] font-medium text-[var(--am-text-secondary)] focus:text-white focus:outline-none"
                >
                  {TRACK_STATUSES.map((s) => (
                    <option key={s} value={s} className="bg-[#1C1C1E] text-white">
                      {s}
                    </option>
                  ))}
                </select>
                <ChevronsUpDown
                  className="pointer-events-none absolute right-0 h-4 w-4 text-[var(--am-text-tertiary)]"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>
          <p className="px-4 pt-1.5 text-[12px] text-[var(--am-text-tertiary)]">
            Applied automatically to newly added files below.
          </p>
        </section>

        {/* Staged Queue */}
        {staged.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between px-4">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.05em] text-[var(--am-text-secondary)]">
                Ready to Import ({staged.length})
              </h2>
              <button
                type="button"
                onClick={() => setStaged([])}
                className="text-[13px] font-medium text-[#FA243C] transition-colors hover:text-[#FF375F]"
              >
                Clear All
              </button>
            </div>

            <div className="overflow-hidden rounded-2xl bg-[#1C1C1E] ring-1 ring-white/[0.06]">
              {staged.map((item, idx) => (
                <div
                  key={item.id}
                  className={
                    idx > 0 ? 'border-t border-white/[0.08] p-4' : 'p-4'
                  }
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2C2C2E] text-[#FA243C]">
                      <FileAudio className="h-5 w-5" aria-hidden="true" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) =>
                            updateStagedItem(item.id, { title: e.target.value })
                          }
                          aria-label="Demo title"
                          className="min-w-0 flex-1 rounded-lg bg-[#2C2C2E]/80 px-3 py-1.5 text-[15px] font-semibold text-white placeholder:text-white/30 focus:bg-[#2C2C2E] focus:ring-1 focus:ring-[#FA243C] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => removeStagedItem(item.id)}
                          aria-label={`Remove ${item.title}`}
                          className="am-press flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--am-text-secondary)] transition-colors hover:bg-white/[0.08] hover:text-[#FA243C]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="tabular-nums flex flex-wrap items-center gap-2 text-[12px] text-[var(--am-text-secondary)]">
                        <span>{formatDuration(item.duration)}</span>
                        <span className="text-white/25">·</span>
                        <span>{formatBytes(item.file.size)}</span>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="number"
                          placeholder="BPM"
                          value={item.bpm}
                          onChange={(e) =>
                            updateStagedItem(item.id, { bpm: e.target.value })
                          }
                          aria-label="BPM"
                          className="tabular-nums rounded-lg bg-[#2C2C2E]/80 px-2.5 py-1.5 text-xs font-medium text-white placeholder:text-white/35 focus:bg-[#2C2C2E] focus:ring-1 focus:ring-[#FA243C] focus:outline-none"
                        />
                        <select
                          value={item.musicalKey}
                          onChange={(e) =>
                            updateStagedItem(item.id, {
                              musicalKey: e.target.value,
                            })
                          }
                          aria-label="Musical Key"
                          className="rounded-lg bg-[#2C2C2E]/80 px-2.5 py-1.5 text-xs font-medium text-white focus:bg-[#2C2C2E] focus:ring-1 focus:ring-[#FA243C] focus:outline-none"
                        >
                          {MUSICAL_KEYS.map((k) => (
                            <option
                              key={k || 'none'}
                              value={k}
                              className="bg-[#1C1C1E] text-white"
                            >
                              {k || 'Key'}
                            </option>
                          ))}
                        </select>
                        <select
                          value={item.status}
                          onChange={(e) =>
                            updateStagedItem(item.id, {
                              status: e.target.value as TrackStatus,
                            })
                          }
                          aria-label="Status"
                          className="rounded-lg bg-[#2C2C2E]/80 px-2.5 py-1.5 text-xs font-medium text-white focus:bg-[#2C2C2E] focus:ring-1 focus:ring-[#FA243C] focus:outline-none"
                        >
                          {TRACK_STATUSES.map((s) => (
                            <option
                              key={s}
                              value={s}
                              className="bg-[#1C1C1E] text-white"
                            >
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void handleCommitImport()}
              disabled={isImporting}
              className="am-press flex w-full items-center justify-center gap-2 rounded-2xl bg-[#FA243C] px-5 py-3.5 text-[15px] font-semibold text-white shadow-[0_10px_28px_rgba(250,36,60,0.35)] transition-colors hover:bg-[#FF375F] disabled:opacity-60"
            >
              {isImporting
                ? `Adding to Vault (${importProgress}%)…`
                : `Add ${staged.length} ${staged.length === 1 ? 'Demo' : 'Demos'} to Vault`}
            </button>
          </section>
        )}
      </div>
    </div>
  );
}
