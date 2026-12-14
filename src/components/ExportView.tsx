import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Database,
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
  const releaseReadyCount = tracks.filter(
    (t) => t.status === 'Release Ready'
  ).length;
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
    <div className="flex flex-col pb-8">
      {/* Apple Music Large Title Header */}
      <header className="sticky top-0 z-20 am-glass-heavy am-hairline-b px-4 pt-3 pb-3 safe-top sm:px-6 md:pt-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--am-text-secondary)]">
          Portability &amp; Archive
        </p>
        <h1 className="am-large-title mt-0.5 text-white">Export &amp; Sync</h1>
      </header>

      <div className="space-y-6 px-4 pt-5 sm:px-6">
        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-[14px] font-medium ${
              feedback.type === 'success'
                ? 'border-[#30D158]/30 bg-[#1C1C1E] text-white'
                : 'border-[#FA243C]/40 bg-[#FA243C]/12 text-white'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2
                className="h-5 w-5 shrink-0 text-[#30D158]"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                className="h-5 w-5 shrink-0 text-[#FA243C]"
                aria-hidden="true"
              />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Vault Overview */}
        <section>
          <h2 className="px-4 pb-1.5 text-[12px] font-semibold uppercase tracking-[0.05em] text-[var(--am-text-secondary)]">
            Vault Overview
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#1C1C1E] p-4 ring-1 ring-white/[0.06]">
              <span className="text-[12px] font-medium text-[var(--am-text-secondary)]">
                Total Demos
              </span>
              <p className="tabular-nums mt-1 text-[28px] font-bold tracking-tight text-white">
                {tracks.length}
              </p>
              <p className="mt-0.5 text-[12px] text-[var(--am-text-tertiary)]">
                {ratedCount} rated
              </p>
            </div>

            <div className="rounded-2xl bg-[#1C1C1E] p-4 ring-1 ring-white/[0.06]">
              <span className="text-[12px] font-medium text-[var(--am-text-secondary)]">
                Top Score
              </span>
              <p className="tabular-nums mt-1 text-[28px] font-bold tracking-tight text-[#FFD60A]">
                {formatScore(topScore)}
              </p>
              <p className="mt-0.5 text-[12px] text-[#30D158]">
                {releaseReadyCount} Release Ready
              </p>
            </div>

            <div className="col-span-2 flex items-center justify-between rounded-2xl bg-[#1C1C1E] px-4 py-3.5 ring-1 ring-white/[0.06]">
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2C2C2E] text-[var(--am-text-secondary)]">
                  <HardDrive className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[14px] font-semibold text-white">
                    Local IndexedDB Audio Storage
                  </p>
                  <p className="tabular-nums text-[12px] text-[var(--am-text-secondary)]">
                    {formatBytes(storageUsage?.used || totalAudioBytes)} stored
                    offline
                    {storageUsage?.quota
                      ? ` · ${formatBytes(storageUsage.quota)} device quota`
                      : ''}
                  </p>
                </div>
              </div>
              <Database
                className="h-4 w-4 shrink-0 text-[#30D158]"
                aria-hidden="true"
              />
            </div>
          </div>
        </section>

        {/* Export Actions — Grouped Inset Card */}
        <section>
          <h2 className="px-4 pb-1.5 text-[12px] font-semibold uppercase tracking-[0.05em] text-[var(--am-text-secondary)]">
            Export
          </h2>
          <div className="overflow-hidden rounded-2xl bg-[#1C1C1E] ring-1 ring-white/[0.06]">
            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={() => {
                exportTracksToCsv(rankedTracks);
                setFeedback({
                  type: 'success',
                  message:
                    'Exported ranked leaderboard to CSV (Google Sheets ready).',
                });
              }}
              className="flex w-full items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3.5 text-left transition-colors hover:bg-white/[0.04] active:bg-white/[0.08] disabled:pointer-events-none disabled:opacity-40"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#30D158]/20 text-[#30D158]">
                  <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[15px] font-medium text-white">
                    Export CSV for Google Sheets
                  </p>
                  <p className="text-[12px] text-[var(--am-text-secondary)]">
                    Rankings, G/A ratings, BPM, key, status &amp; notes
                  </p>
                </div>
              </div>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-[var(--am-text-tertiary)]"
                aria-hidden="true"
              />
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
              className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.04] active:bg-white/[0.08] disabled:pointer-events-none disabled:opacity-40"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FF9F0A]/20 text-[#FF9F0A]">
                  <FileJson className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[15px] font-medium text-white">
                    Download JSON Backup
                  </p>
                  <p className="text-[12px] text-[var(--am-text-secondary)]">
                    Full ratings, notes &amp; metadata snapshot
                  </p>
                </div>
              </div>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-[var(--am-text-tertiary)]"
                aria-hidden="true"
              />
            </button>
          </div>
        </section>

        {/* Restore & Sync — Grouped Inset Card */}
        <section>
          <h2 className="px-4 pb-1.5 text-[12px] font-semibold uppercase tracking-[0.05em] text-[var(--am-text-secondary)]">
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

          <div className="overflow-hidden rounded-2xl bg-[#1C1C1E] ring-1 ring-white/[0.06]">
            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.04] active:bg-white/[0.08]"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0A84FF]/20 text-[#0A84FF]">
                  <Upload className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[15px] font-medium text-white">
                    Restore JSON Metadata Backup
                  </p>
                  <p className="text-[12px] text-[var(--am-text-secondary)]">
                    Merges ratings &amp; notes into matching tracks
                  </p>
                </div>
              </div>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-[var(--am-text-tertiary)]"
                aria-hidden="true"
              />
            </button>
          </div>
        </section>

        {/* Danger Zone — iOS Grouped Destructive Row */}
        <section className="pt-1">
          <div className="overflow-hidden rounded-2xl bg-[#1C1C1E] ring-1 ring-white/[0.06]">
            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={() => confirmDialogRef.current?.showModal()}
              className="flex w-full items-center justify-center gap-2 px-4 py-3.5 text-[15px] font-medium text-[#FA243C] transition-colors hover:bg-[#FA243C]/10 active:bg-[#FA243C]/15 disabled:pointer-events-none disabled:opacity-35"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Wipe All Local Vault Data
            </button>
          </div>
        </section>
      </div>

      {/* Native <dialog> Apple-style Alert */}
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
        <div className="w-full max-w-[320px] overflow-hidden rounded-2xl border border-white/[0.12] bg-[#1C1C1E]/95 text-center shadow-2xl backdrop-blur-2xl">
          <div className="px-5 pt-5 pb-4">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FA243C]/15 text-[#FA243C]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1
              id={confirmTitleId}
              className="mt-3 text-[17px] font-semibold text-white"
            >
              Wipe LXG Demo Vault?
            </h1>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--am-text-secondary)]">
              This permanently deletes all {tracks.length} demos, audio blobs,
              ratings, and notes stored on this device. Export a JSON backup
              first if needed.
            </p>
          </div>
          <form
            method="dialog"
            className="grid grid-cols-2 border-t border-white/[0.1]"
          >
            <button
              value="cancel"
              autoFocus
              className="border-r border-white/[0.1] py-3 text-[15px] font-medium text-white/80 transition-colors hover:bg-white/[0.06]"
            >
              Cancel
            </button>
            <button
              value="wipe"
              className="py-3 text-[15px] font-semibold text-[#FA243C] transition-colors hover:bg-[#FA243C]/10"
            >
              Wipe All
            </button>
          </form>
        </div>
      </dialog>
    </div>
  );
}
