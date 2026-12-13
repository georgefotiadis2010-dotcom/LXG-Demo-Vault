import { CheckCircle2, FileAudio, FolderUp, Trash2, UploadCloud } from 'lucide-react';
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
      setSuccessBanner(`Imported ${count} ${count === 1 ? 'demo' : 'demos'} into IndexedDB.`);
    } finally {
      setIsImporting(false);
      setImportProgress(0);
    }
  };

  const updateStagedItem = (id: string, patch: Partial<StagedFile>) => {
    setStaged((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeStagedItem = (id: string) => {
    setStaged((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="flex flex-col pb-44">
      <header className="sticky top-0 z-20 border-b border-[#F3EFE6]/[0.06] bg-[#0D0D0F]/92 px-4 pb-3 pt-2 backdrop-blur-xl safe-top">
        <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8E8E98]">
          BATCH INGEST · INDEXEDDB
        </span>
        <h1 className="mt-0.5 text-[22px] font-bold tracking-tight text-[#F3EFE6]">
          Upload Demos
        </h1>
      </header>

      <main className="space-y-4 px-4 pt-4">
        {successBanner && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#5B7A6A]/50 bg-[#5B7A6A]/18 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[#9BC2AE]" aria-hidden="true" />
              <span className="text-sm font-medium text-[#F3EFE6]">{successBanner}</span>
            </div>
            <button
              type="button"
              onClick={onCompleteNavigateVault}
              className="shrink-0 rounded-xl bg-[#F3EFE6] px-3 py-1.5 text-xs font-bold text-[#0D0D0F]"
            >
              Open Vault
            </button>
          </div>
        )}

        {/* Batch Defaults */}
        <section className="rounded-2xl border border-[#F3EFE6]/[0.07] bg-[#17171B] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8E8E98]">
            Batch Defaults (Applied to New Files)
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="default-vibe" className="block text-[11px] text-[#8E8E98]">
                Vibe Tag
              </label>
              <select
                id="default-vibe"
                value={defaultVibe}
                onChange={(e) => setDefaultVibe(e.target.value as VibeTag)}
                className="mt-1 w-full rounded-xl border border-[#F3EFE6]/12 bg-[#0D0D0F] px-3 py-2 text-xs font-medium text-[#F3EFE6] focus:border-[#B81D24] focus:outline-none"
              >
                {VIBE_TAGS.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="default-status" className="block text-[11px] text-[#8E8E98]">
                Status
              </label>
              <select
                id="default-status"
                value={defaultStatus}
                onChange={(e) => setDefaultStatus(e.target.value as TrackStatus)}
                className="mt-1 w-full rounded-xl border border-[#F3EFE6]/12 bg-[#0D0D0F] px-3 py-2 text-xs font-medium text-[#F3EFE6] focus:border-[#B81D24] focus:outline-none"
              >
                {TRACK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Dropzone & iOS Multi-Select Picker */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`relative flex flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-9 text-center transition-all ${
            isDragging
              ? 'border-[#B81D24] bg-[#B81D24]/12 scale-[0.99]'
              : 'border-[#F3EFE6]/14 bg-[#17171B] hover:border-[#F3EFE6]/28'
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

          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#B81D24]/15 text-[#B81D24] ring-1 ring-[#B81D24]/30">
            <UploadCloud className="h-7 w-7" aria-hidden="true" />
          </div>

          <h2 className="mt-4 text-base font-bold text-[#F3EFE6]">
            {isAnalyzing ? 'Reading audio & waveforms...' : 'Drop audio files or browse'}
          </h2>
          <p className="mt-1.5 max-w-[30ch] text-xs leading-relaxed text-[#8E8E98]">
            Multi-select <strong className="text-[#F3EFE6]">.mp3</strong>,{' '}
            <strong className="text-[#F3EFE6]">.wav</strong>, or{' '}
            <strong className="text-[#F3EFE6]">.m4a</strong> from iOS Files or desktop.
            Titles &amp; durations auto-fill.
          </p>

          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => fileInputRef.current?.click()}
            className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-[#F3EFE6] px-5 py-3 text-sm font-bold text-[#0D0D0F] transition-transform active:scale-95 disabled:opacity-50"
          >
            <FolderUp className="h-4 w-4" aria-hidden="true" />
            Select Audio Files
          </button>
        </div>

        {/* Staged Queue */}
        {staged.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8E8E98]">
                Ready to Import ({staged.length})
              </h2>
              <button
                type="button"
                onClick={() => setStaged([])}
                className="text-xs font-medium text-[#8E8E98] hover:text-[#E87A80]"
              >
                Clear Queue
              </button>
            </div>

            <div className="space-y-2.5">
              {staged.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#F3EFE6]/[0.08] bg-[#17171B] p-3.5"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0D0D0F] text-[#C8963E]">
                      <FileAudio className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) =>
                            updateStagedItem(item.id, { title: e.target.value })
                          }
                          aria-label="Demo title"
                          className="min-w-0 flex-1 rounded-lg border border-[#F3EFE6]/10 bg-[#0D0D0F] px-2.5 py-1.5 text-sm font-semibold text-[#F3EFE6] focus:border-[#B81D24] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => removeStagedItem(item.id)}
                          aria-label={`Remove ${item.title}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#8E8E98] hover:bg-[#0D0D0F] hover:text-[#E87A80]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular text-[#8E8E98]">
                        <span>{formatDuration(item.duration)}</span>
                        <span>·</span>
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
                          className="rounded-lg border border-[#F3EFE6]/10 bg-[#0D0D0F] px-2 py-1.5 font-mono-tabular text-xs text-[#F3EFE6] placeholder-[#8E8E98]/60 focus:border-[#B81D24] focus:outline-none"
                        />
                        <select
                          value={item.musicalKey}
                          onChange={(e) =>
                            updateStagedItem(item.id, { musicalKey: e.target.value })
                          }
                          aria-label="Musical Key"
                          className="rounded-lg border border-[#F3EFE6]/10 bg-[#0D0D0F] px-2 py-1.5 text-xs text-[#F3EFE6] focus:border-[#B81D24] focus:outline-none"
                        >
                          {MUSICAL_KEYS.map((k) => (
                            <option key={k || 'none'} value={k}>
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
                          className="rounded-lg border border-[#F3EFE6]/10 bg-[#0D0D0F] px-2 py-1.5 text-xs text-[#F3EFE6] focus:border-[#B81D24] focus:outline-none"
                        >
                          {TRACK_STATUSES.map((s) => (
                            <option key={s} value={s}>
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
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#B81D24] px-5 py-4 text-sm font-bold text-[#F3EFE6] shadow-[0_10px_28px_rgba(184,29,36,0.4)] transition-transform active:scale-[0.98] disabled:opacity-60"
            >
              {isImporting
                ? `Saving to Vault (${importProgress}%)...`
                : `Import ${staged.length} ${staged.length === 1 ? 'Demo' : 'Demos'} to Vault`}
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
