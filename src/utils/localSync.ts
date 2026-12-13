import {
  deleteTracksBatch,
  getTrackAudioBlob,
  saveTrackAudioBlob,
  saveTracksMetadataBatch,
} from '../db/vaultDb';
import type { Track, TrackStatus, TrackType, VibeTag } from '../types/track';
import { cleanFileNameToTitle, generateFallbackPeaks } from './audioUtils';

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

function inferTrackType(item: LocalDemoDescriptor): TrackType {
  return item.root.startsWith('beats') ? 'Beat' : 'Vocal';
}

function inferVibeTag(item: LocalDemoDescriptor): VibeTag {
  if (item.root.startsWith('beats')) {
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

function buildRemoteUrl(relativePath: string): string {
  const encoded = relativePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  return `./demos/${encoded}`;
}

export async function fetchLocalDemoManifest(): Promise<LocalDemoManifest | null> {
  try {
    const res = await fetch('./demos/manifest.json', { cache: 'no-store' });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    return (await res.json()) as LocalDemoManifest;
  } catch {
    return null;
  }
}

/**
 * Seeds all bundled unreleased demos from ./demos/manifest.json into IndexedDB metadata immediately
 * so all 226 tracks appear instantaneously. Audio blobs stream & cache into IndexedDB on tap
 * (or in bulk when the user triggers offline caching).
 */
export async function seedManifestTracksToVault(
  existingTracks: Track[]
): Promise<{ added: number; removed: number; manifestCount: number }> {
  const manifest = await fetchLocalDemoManifest();
  if (!manifest || manifest.demos.length === 0) {
    return { added: 0, removed: 0, manifestCount: 0 };
  }

  const manifestByUrl = new Map(
    manifest.demos.map((d) => [buildRemoteUrl(d.relativePath), d])
  );

  // Prune previously auto-seeded remote tracks that are no longer in the manifest
  const toRemove = existingTracks
    .filter((t) => Boolean(t.remoteUrl) && !manifestByUrl.has(t.remoteUrl!))
    .map((t) => t.id);

  if (toRemove.length > 0) {
    await deleteTracksBatch(toRemove);
  }

  const remaining = existingTracks.filter((t) => !toRemove.includes(t.id));

  // Backfill trackType ('Vocal' | 'Beat') on already-seeded tracks if missing
  const toBackfill: Track[] = [];
  for (const track of remaining) {
    if (!track.trackType) {
      const descriptor = track.remoteUrl ? manifestByUrl.get(track.remoteUrl) : undefined;
      const inferredType: TrackType = descriptor
        ? inferTrackType(descriptor)
        : track.vibeTag === 'Beat Only'
        ? 'Beat'
        : 'Vocal';
      toBackfill.push({ ...track, trackType: inferredType });
    }
  }
  if (toBackfill.length > 0) {
    await saveTracksMetadataBatch(toBackfill);
  }

  const existingByFile = new Set(
    remaining
      .map((t) => t.fileName?.toLowerCase())
      .filter((name): name is string => Boolean(name))
  );

  const pending = manifest.demos.filter(
    (d) => !existingByFile.has(d.fileName.toLowerCase())
  );

  if (pending.length === 0) {
    return {
      added: 0,
      removed: toRemove.length + toBackfill.length,
      manifestCount: manifest.count,
    };
  }

  const newTracks: Track[] = pending.map((item) => {
    const title = cleanFileNameToTitle(item.fileName);
    return {
      id: crypto.randomUUID(),
      title,
      duration: 0,
      bpm: inferBpm(item.fileName),
      musicalKey: '',
      trackType: inferTrackType(item),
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
      waveformPeaks: generateFallbackPeaks(title),
      fileName: item.fileName,
      fileSize: item.size,
      mimeType: item.mimeType,
      remoteUrl: buildRemoteUrl(item.relativePath),
      hasAudio: false,
      createdAt: Math.round(item.mtimeMs) || Date.now(),
    };
  });

  await saveTracksMetadataBatch(newTracks);
  return { added: newTracks.length, removed: toRemove.length, manifestCount: manifest.count };
}

/**
 * Downloads & caches all uncached remote audio blobs into IndexedDB for full airplane-mode playback.
 */
export async function cacheAllDemosOffline(
  tracks: Track[],
  onProgress: (completed: number, total: number, currentTitle: string) => void
): Promise<number> {
  const remoteTracks = tracks.filter((t) => Boolean(t.remoteUrl));
  let cached = 0;

  for (let i = 0; i < remoteTracks.length; i++) {
    const track = remoteTracks[i];
    onProgress(i, remoteTracks.length, track.title);
    try {
      const existing = await getTrackAudioBlob(track.id);
      if (existing) {
        cached++;
        continue;
      }
      const res = await fetch(track.remoteUrl!);
      if (!res.ok) continue;
      const blob = await res.blob();
      await saveTrackAudioBlob(track.id, blob);
      cached++;
    } catch {
      // Continue caching remaining demos
    }
  }

  onProgress(remoteTracks.length, remoteTracks.length, 'Done');
  return cached;
}
