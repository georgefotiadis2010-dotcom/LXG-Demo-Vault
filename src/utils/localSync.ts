import { saveTrackWithAudio } from '../db/vaultDb';
import type { Track, TrackStatus, VibeTag } from '../types/track';
import { analyzeAudioFile, cleanFileNameToTitle } from './audioUtils';

export interface LocalDemoDescriptor {
  relativePath: string;
  root: 'vocals' | 'beats';
  fileName: string;
  category: string;
  size: number;
  mtimeMs: number;
  mimeType: string;
}

export interface LocalDemoManifest {
  count: number;
  demos: LocalDemoDescriptor[];
}

function inferVibeTag(item: LocalDemoDescriptor): VibeTag {
  if (item.root === 'beats') {
    return 'Beat Only';
  }
  const lower = `${item.category} ${item.fileName}`.toLowerCase();
  if (lower.includes('acoustic') || lower.includes('tears') || lower.includes('sad')) {
    return 'Acoustic/Emotional';
  }
  if (lower.includes('dark') || lower.includes('machine gun') || lower.includes('bad lands')) {
    return 'Dark/Aggressive';
  }
  if (lower.includes('swag') || lower.includes('hype') || lower.includes('fame')) {
    return 'Hype';
  }
  return 'Melodic Pop-Rap';
}

function inferStatus(item: LocalDemoDescriptor): TrackStatus {
  const lower = item.fileName.toLowerCase();
  if (lower.includes('open verse')) return 'Needs Verse';
  if (lower.includes('master') || lower.includes('mix')) return 'Needs Mix';
  return 'Raw Idea';
}

function inferBpm(fileName: string): number | null {
  const match = fileName.match(/\b([6-9]\d|1\d\d|2[0-2]\d)\s*bpm\b/i);
  if (!match) return null;
  const parsed = parseInt(match[1], 10);
  return Number.isNaN(parsed) ? null : parsed;
}

export async function fetchLocalDemoManifest(): Promise<LocalDemoManifest | null> {
  try {
    const res = await fetch('/api/local-demos');
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    return (await res.json()) as LocalDemoManifest;
  } catch {
    return null;
  }
}

export async function syncLocalDemosToVault(
  existingTracks: Track[],
  onProgress: (completed: number, total: number, currentTitle: string) => void
): Promise<{ imported: number; skipped: number }> {
  const manifest = await fetchLocalDemoManifest();
  if (!manifest || manifest.demos.length === 0) {
    return { imported: 0, skipped: 0 };
  }

  const existingByFile = new Set(
    existingTracks
      .map((t) => t.fileName?.toLowerCase())
      .filter((name): name is string => Boolean(name))
  );

  const pending = manifest.demos.filter(
    (d) => !existingByFile.has(d.fileName.toLowerCase())
  );

  if (pending.length === 0) {
    return { imported: 0, skipped: manifest.demos.length };
  }

  let imported = 0;
  for (let i = 0; i < pending.length; i++) {
    const item = pending[i];
    const title = cleanFileNameToTitle(item.fileName);
    onProgress(i, pending.length, title);

    try {
      const fileRes = await fetch(
        `/api/local-demos/file?path=${encodeURIComponent(item.relativePath)}`
      );
      if (!fileRes.ok) continue;

      const blob = await fileRes.blob();
      // Skip AudioContext waveform decoding during bulk 200+ track sync for speed & stability
      const { duration, waveformPeaks } = await analyzeAudioFile(blob, title, false);

      const track: Track = {
        id: crypto.randomUUID(),
        title,
        duration,
        bpm: inferBpm(item.fileName),
        musicalKey: '',
        vibeTag: inferVibeTag(item),
        status: inferStatus(item),
        georgeRating: null,
        alexiRating: null,
        combinedScore: null,
        notes: [
          {
            id: crypto.randomUUID(),
            text: `Source: ${item.root === 'vocals' ? 'Vocal Songs/Demos' : `Beats (Demos) / ${item.category}`}`,
            timestampSec: null,
            createdAt: Date.now(),
          },
        ],
        waveformPeaks,
        fileName: item.fileName,
        fileSize: blob.size || item.size,
        mimeType: item.mimeType,
        hasAudio: true,
        createdAt: Math.round(item.mtimeMs) || Date.now(),
      };

      await saveTrackWithAudio(track, blob);
      imported++;
    } catch {
      // Continue syncing remaining demos if an individual file fails
    }
  }

  onProgress(pending.length, pending.length, 'Done');
  return {
    imported,
    skipped: manifest.demos.length - pending.length,
  };
}
