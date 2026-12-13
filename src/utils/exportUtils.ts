import type { Track, TrackNote, TrackStatus, VibeTag } from '../types/track';
import { TRACK_STATUSES, VIBE_TAGS, computeCombinedScore } from '../types/track';
import { formatDuration } from './audioUtils';

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getDateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function triggerDownload(content: string, fileName: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function exportTracksToCsv(rankedTracks: Track[]): void {
  const headers = [
    'Rank',
    'Title',
    'Type',
    'Combined Score',
    'George Rating',
    'Alexi Rating',
    'BPM',
    'Musical Key',
    'Vibe Tag',
    'Status',
    'Duration',
    'Notes',
    'Created At',
  ];

  const rows = rankedTracks.map((track, idx) => {
    const notesStr = track.notes
      .map((n) => {
        const ts = n.timestampSec !== null ? `[${formatDuration(n.timestampSec)}] ` : '';
        return `${ts}${n.text}`;
      })
      .join(' | ');

    return [
      idx + 1,
      track.title,
      track.trackType ?? (track.vibeTag === 'Beat Only' ? 'Beat' : 'Vocal'),
      track.combinedScore !== null ? track.combinedScore.toFixed(2) : '',
      track.georgeRating !== null ? track.georgeRating.toFixed(1) : '',
      track.alexiRating !== null ? track.alexiRating.toFixed(1) : '',
      track.bpm ?? '',
      track.musicalKey || '',
      track.vibeTag,
      track.status,
      formatDuration(track.duration),
      notesStr,
      new Date(track.createdAt).toISOString(),
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csv = [headers.join(','), ...rows].join('\r\n');
  triggerDownload(csv, `lxg-demo-vault-${getDateStamp()}.csv`, 'text/csv;charset=utf-8;');
}

export interface VaultBackupPayload {
  app: 'LXG Demo Vault';
  version: 1;
  exportedAt: string;
  trackCount: number;
  tracks: Track[];
}

export function exportTracksToJson(tracks: Track[]): void {
  const payload: VaultBackupPayload = {
    app: 'LXG Demo Vault',
    version: 1,
    exportedAt: new Date().toISOString(),
    trackCount: tracks.length,
    tracks,
  };
  triggerDownload(
    JSON.stringify(payload, null, 2),
    `lxg-demo-vault-backup-${getDateStamp()}.json`,
    'application/json;charset=utf-8;'
  );
}

export function parseBackupJson(rawText: string): Track[] {
  const parsed: unknown = JSON.parse(rawText);
  let list: unknown[] = [];

  if (Array.isArray(parsed)) {
    list = parsed;
  } else if (
    parsed &&
    typeof parsed === 'object' &&
    'tracks' in parsed &&
    Array.isArray((parsed as { tracks: unknown[] }).tracks)
  ) {
    list = (parsed as { tracks: unknown[] }).tracks;
  } else {
    throw new Error('Invalid LXG Demo Vault backup format.');
  }

  return list
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const vibe = VIBE_TAGS.includes(item.vibeTag as VibeTag)
        ? (item.vibeTag as VibeTag)
        : 'Melodic Pop-Rap';
      const status = TRACK_STATUSES.includes(item.status as TrackStatus)
        ? (item.status as TrackStatus)
        : 'Raw Idea';
      const georgeRating =
        typeof item.georgeRating === 'number' && !Number.isNaN(item.georgeRating)
          ? Math.max(0, Math.min(10, Math.round(item.georgeRating * 2) / 2))
          : null;
      const alexiRating =
        typeof item.alexiRating === 'number' && !Number.isNaN(item.alexiRating)
          ? Math.max(0, Math.min(10, Math.round(item.alexiRating * 2) / 2))
          : null;

      const rawNotes = Array.isArray(item.notes) ? item.notes : [];
      const notes: TrackNote[] = rawNotes
        .filter((n): n is Record<string, unknown> => Boolean(n && typeof n === 'object'))
        .map((n) => ({
          id: typeof n.id === 'string' ? n.id : crypto.randomUUID(),
          text: typeof n.text === 'string' ? n.text : '',
          timestampSec: typeof n.timestampSec === 'number' ? n.timestampSec : null,
          createdAt: typeof n.createdAt === 'number' ? n.createdAt : Date.now(),
        }))
        .filter((n) => n.text.trim().length > 0);

      return {
        id: typeof item.id === 'string' ? item.id : crypto.randomUUID(),
        title: typeof item.title === 'string' && item.title.trim() ? item.title.trim() : 'Untitled Demo',
        duration: typeof item.duration === 'number' ? item.duration : 0,
        bpm: typeof item.bpm === 'number' && !Number.isNaN(item.bpm) ? item.bpm : null,
        musicalKey: typeof item.musicalKey === 'string' ? item.musicalKey : '',
        vibeTag: vibe,
        status,
        georgeRating,
        alexiRating,
        combinedScore: computeCombinedScore(georgeRating, alexiRating),
        notes,
        waveformPeaks: Array.isArray(item.waveformPeaks)
          ? (item.waveformPeaks as number[])
          : [],
        fileName: typeof item.fileName === 'string' ? item.fileName : undefined,
        fileSize: typeof item.fileSize === 'number' ? item.fileSize : undefined,
        mimeType: typeof item.mimeType === 'string' ? item.mimeType : undefined,
        hasAudio: false,
        createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
      };
    });
}
