import {
  AlertTriangle,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  HardDrive,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { Track } from '../types/track';
import { formatBytes, formatScore } from '../utils/audioUtils';
import {
  exportTracksToCsv,
  exportTracksToJson,
  parseBackupJson,
} from '../utils/exportUtils';

interface ExportViewProps {
  tracks: Track[];
  rankedTracks: Track[];
  onRestoreBackup: (tracks: Track[]) => Promise<{ updated: number; added: number }>;
  onClearVault: () => Promise<void>;
}

export function ExportView({
  tracks,
  rankedTracks,
  onRestoreBackup,
  onClearVault,
}: ExportViewProps) {
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const confirmDialogRef = useRef<HTMLDialogElement | null>(null);
  const confirmTitleId = useId();

  const [storageUsage, setStorageUsage] = useState<{
    used: number;
    quota: number;
  } | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      navigator.storage
        .estimate()
        .then((est) => {
          setStorageUsage({
            used: est.usage ?? 0,
            quota: est.quota ?? 0,
          });
        })
        .catch(() => {});
    }
  }, [tracks.length]);

  const ratedCount = tracks.filter((t) => t.combinedScore !== null).length;
  const releaseReadyCount = tracks.filter((t) => t.status === 'Release Ready').length;
  const topScore = rankedTracks[0]?.combinedScore ?? null;
  const totalAudioBytes = tracks.reduce((acc, t) => acc + (t.fileSize ?? 0), 0);

  const handleRestoreFile = async (file: File) => {
    setFeedback(null);
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      const { updated, added } = await onRestoreBackup(parsed);
      setFeedback({
        type: 'success',
        message: `Backup restored: ${updated} updated, ${added} metadata-only tracks added.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Could not parse JSON backup file.',
      });
    }
  };

  return (
    <div className="flex flex-col pb-44">
      <header className="sticky top-0 z-20 border-b border-[#F3EFE6]/[0.06] bg-[#0D0D0F]/92 px-4 pb-3 pt-2 backdrop-blur-xl safe-top">
        <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8E8E98]">
          PORTABILITY &amp; ARCHIVE
        </span>
        <h1 className="mt-0.5 text-[22px] font-bold tracking-tight text-[#F3EFE6]">
          Export &amp; Backup
        </h1>
      </header>

      <main className="space-y-4 px-4 pt-4">
        {feedback && (
          <div
            className={`rounded-2xl border px-4 py-3 text-sm font-medium ${
              feedback.type === 'success'
                ? 'border-[#5B7A6A]/50 bg-[#5B7A6A]/18 text-[#F3EFE6]'
                : 'border-[#B81D24]/50 bg-[#B81D24]/18 text-[#F3EFE6]'
            }`}
          >
            {feedback.message}
          </div>
        )}

        {/* Vault Telemetry */}
        <section className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border border-[#F3EFE6]/[0.07] bg-[#17171B] p-4">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8E8E98]">
              Total Demos
            </span>
            <p className="mt-1 font-mono-tabular text-2xl font-bold text-[#F3EFE6]">
              {tracks.length}
            </p>
            <p className="mt-0.5 text-[11px] text-[#8E8E98]">
              {ratedCount} rated
            </p>
          </div>

          <div className="rounded-2xl border border-[#F3EFE6]/[0.07] bg-[#17171B] p-4">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8E8E98]">
              Top Score
            </span>
            <p className="mt-1 font-mono-tabular text-2xl font-bold text-[#C8963E]">
              {formatScore(topScore)}
            </p>
            <p className="mt-0.5 text-[11px] text-[#9BC2AE]">
              {releaseReadyCount} Release Ready
            </p>
          </div>

          <div className="col-span-2 flex items-center justify-between rounded-2xl border border-[#F3EFE6]/[0.07] bg-[#17171B] px-4 py-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0D0D0F] text-[#8E8E98]">
                <HardDrive className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#F3EFE6]">
                  Local IndexedDB Audio Storage
                </p>
                <p className="font-mono-tabular text-[11px] text-[#8E8E98]">
                  {formatBytes(storageUsage?.used || totalAudioBytes)} stored offline
                  {storageUsage?.quota
                    ? ` · ${formatBytes(storageUsage.quota)} device quota`
                    : ''}
                </p>
              </div>
            </div>
            <Database className="h-4 w-4 text-[#5B7A6A]" aria-hidden="true" />
          </div>
        </section>

        {/* Export Actions */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8E8E98]">
            One-Tap Exports
          </h2>

          <button
            type="button"
            disabled={tracks.length === 0}
            onClick={() => {
              exportTracksToCsv(rankedTracks);
              setFeedback({
                type: 'success',
                message: 'Exported ranked leaderboard to CSV (Google Sheets ready).',
              });
            }}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#F3EFE6]/10 bg-[#17171B] p-4 text-left transition-all hover:border-[#5B7A6A]/60 active:scale-[0.985] disabled:opacity-45"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#5B7A6A]/20 text-[#9BC2AE]">
                <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#F3EFE6]">
                  Export CSV for Google Sheets
                </p>
                <p className="text-xs text-[#8E8E98]">
                  Rankings, G/A ratings, BPM, key, status &amp; notes
                </p>
              </div>
            </div>
            <Download className="h-4 w-4 shrink-0 text-[#8E8E98]" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={tracks.length === 0}
            onClick={() => {
              exportTracksToJson(tracks);
              setFeedback({
                type: 'success',
                message: 'Downloaded full JSON metadata backup.',
              });
            }}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#F3EFE6]/10 bg-[#17171B] p-4 text-left transition-all hover:border-[#C8963E]/60 active:scale-[0.985] disabled:opacity-45"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#C8963E]/18 text-[#E3B766]">
                <FileJson className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#F3EFE6]">
                  Download JSON Backup
                </p>
                <p className="text-xs text-[#8E8E98]">
                  Full ratings, notes &amp; metadata snapshot
                </p>
              </div>
            </div>
            <Download className="h-4 w-4 shrink-0 text-[#8E8E98]" aria-hidden="true" />
          </button>
        </section>

        {/* Restore Backup */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8E8E98]">
            Restore &amp; Sync
          </h2>

          <input
            ref={restoreInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                void handleRestoreFile(file);
                e.target.value = '';
              }
            }}
            className="sr-only"
          />

          <button
            type="button"
            onClick={() => restoreInputRef.current?.click()}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#F3EFE6]/10 bg-[#17171B] p-4 text-left transition-all hover:border-[#F3EFE6]/25 active:scale-[0.985]"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0D0D0F] text-[#F3EFE6]">
                <Upload className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#F3EFE6]">
                  Restore JSON Metadata Backup
                </p>
                <p className="text-xs text-[#8E8E98]">
                  Merges ratings &amp; notes into matching tracks
                </p>
              </div>
            </div>
          </button>
        </section>

        {/* Danger Zone */}
        <section className="pt-2">
          <button
            type="button"
            disabled={tracks.length === 0}
            onClick={() => confirmDialogRef.current?.showModal()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#B81D24]/30 bg-[#B81D24]/10 py-3.5 text-xs font-semibold text-[#E87A80] transition-colors hover:bg-[#B81D24]/20 disabled:opacity-35"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Wipe All Local Vault Data
          </button>
        </section>
      </main>

      {/* Native <dialog> Confirmation */}
      <dialog
        ref={confirmDialogRef}
        aria-labelledby={confirmTitleId}
        onClose={() => {
          const dialog = confirmDialogRef.current;
          if (!dialog) return;
          const choice = dialog.returnValue;
          dialog.returnValue = '';
          if (choice === 'wipe') {
            void onClearVault().then(() => {
              setFeedback({
                type: 'success',
                message: 'All local demos and audio blobs were cleared.',
              });
            });
          }
        }}
        className="confirm-dialog"
      >
        <div className="w-full max-w-sm rounded-3xl border border-[#F3EFE6]/12 bg-[#17171B] p-5 shadow-2xl">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#B81D24]/20 text-[#B81D24]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 id={confirmTitleId} className="mt-4 text-lg font-bold text-[#F3EFE6]">
            Wipe LXG Demo Vault?
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#8E8E98]">
            This permanently deletes all {tracks.length} demos, audio blobs, ratings,
            and notes stored on this device. Export a JSON backup first if needed.
          </p>
          <form method="dialog" className="mt-5 flex justify-end gap-2">
            <button
              value="cancel"
              autoFocus
              className="rounded-xl border border-[#F3EFE6]/12 bg-[#0D0D0F] px-4 py-2.5 text-xs font-semibold text-[#F3EFE6]"
            >
              Cancel
            </button>
            <button
              value="wipe"
              className="rounded-xl bg-[#B81D24] px-4 py-2.5 text-xs font-bold text-[#F3EFE6]"
            >
              Wipe Everything
            </button>
          </form>
        </div>
      </dialog>
    </div>
  );
}
