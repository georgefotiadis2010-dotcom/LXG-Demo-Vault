import { computeCombinedScore, type Track } from '../types/track';

const DB_NAME = 'lxg-demo-vault-db';
const DB_VERSION = 1;
const STORE_TRACKS = 'tracks';
const STORE_AUDIO = 'audioBlobs';

interface AudioBlobRecord {
  id: string;
  blob: Blob;
  mimeType: string;
  fileSize: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openVaultDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_TRACKS)) {
        const trackStore = db.createObjectStore(STORE_TRACKS, { keyPath: 'id' });
        trackStore.createIndex('createdAt', 'createdAt', { unique: false });
        trackStore.createIndex('combinedScore', 'combinedScore', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_AUDIO)) {
        db.createObjectStore(STORE_AUDIO, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open IndexedDB'));
    };
  });

  return dbPromise;
}

function reqToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export async function getAllTracks(): Promise<Track[]> {
  const db = await openVaultDB();
  const tx = db.transaction(STORE_TRACKS, 'readonly');
  const store = tx.objectStore(STORE_TRACKS);
  const tracks = await reqToPromise(store.getAll() as IDBRequest<Track[]>);
  return tracks.map((t) => ({
    ...t,
    combinedScore: computeCombinedScore(t.georgeRating, t.alexiRating),
  }));
}

export async function saveTrackWithAudio(track: Track, audioBlob: Blob): Promise<void> {
  const db = await openVaultDB();
  const tx = db.transaction([STORE_TRACKS, STORE_AUDIO], 'readwrite');
  const normalized: Track = {
    ...track,
    combinedScore: computeCombinedScore(track.georgeRating, track.alexiRating),
    hasAudio: true,
    fileSize: audioBlob.size,
    mimeType: audioBlob.type || track.mimeType || 'audio/mpeg',
  };

  tx.objectStore(STORE_TRACKS).put(normalized);
  const blobRecord: AudioBlobRecord = {
    id: track.id,
    blob: audioBlob,
    mimeType: normalized.mimeType ?? 'audio/mpeg',
    fileSize: audioBlob.size,
  };
  tx.objectStore(STORE_AUDIO).put(blobRecord);
  await txDone(tx);
}

export async function updateTrackMetadata(track: Track): Promise<void> {
  const db = await openVaultDB();
  const tx = db.transaction(STORE_TRACKS, 'readwrite');
  const normalized: Track = {
    ...track,
    combinedScore: computeCombinedScore(track.georgeRating, track.alexiRating),
  };
  tx.objectStore(STORE_TRACKS).put(normalized);
  await txDone(tx);
}

export async function saveTracksMetadataBatch(tracks: Track[]): Promise<void> {
  if (tracks.length === 0) return;
  const db = await openVaultDB();
  const tx = db.transaction(STORE_TRACKS, 'readwrite');
  const store = tx.objectStore(STORE_TRACKS);
  for (const track of tracks) {
    store.put({
      ...track,
      combinedScore: computeCombinedScore(track.georgeRating, track.alexiRating),
    });
  }
  await txDone(tx);
}

export async function saveTrackAudioBlob(id: string, blob: Blob): Promise<void> {
  const db = await openVaultDB();
  const tx = db.transaction([STORE_TRACKS, STORE_AUDIO], 'readwrite');
  const record: AudioBlobRecord = {
    id,
    blob,
    mimeType: blob.type || 'audio/mpeg',
    fileSize: blob.size,
  };
  tx.objectStore(STORE_AUDIO).put(record);
  const trackReq = tx.objectStore(STORE_TRACKS).get(id) as IDBRequest<Track | undefined>;
  trackReq.onsuccess = () => {
    const existing = trackReq.result;
    if (existing) {
      tx.objectStore(STORE_TRACKS).put({
        ...existing,
        hasAudio: true,
        fileSize: blob.size,
        mimeType: blob.type || existing.mimeType,
      });
    }
  };
  await txDone(tx);
}

export async function getTrackAudioBlob(id: string): Promise<Blob | null> {
  const db = await openVaultDB();
  const tx = db.transaction(STORE_AUDIO, 'readonly');
  const record = await reqToPromise(
    tx.objectStore(STORE_AUDIO).get(id) as IDBRequest<AudioBlobRecord | undefined>
  );
  return record?.blob ?? null;
}

export async function deleteTrack(id: string): Promise<void> {
  const db = await openVaultDB();
  const tx = db.transaction([STORE_TRACKS, STORE_AUDIO], 'readwrite');
  tx.objectStore(STORE_TRACKS).delete(id);
  tx.objectStore(STORE_AUDIO).delete(id);
  await txDone(tx);
}

export async function deleteTracksBatch(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await openVaultDB();
  const tx = db.transaction([STORE_TRACKS, STORE_AUDIO], 'readwrite');
  const trackStore = tx.objectStore(STORE_TRACKS);
  const audioStore = tx.objectStore(STORE_AUDIO);
  for (const id of ids) {
    trackStore.delete(id);
    audioStore.delete(id);
  }
  await txDone(tx);
}

export async function clearVault(): Promise<void> {
  const db = await openVaultDB();
  const tx = db.transaction([STORE_TRACKS, STORE_AUDIO], 'readwrite');
  tx.objectStore(STORE_TRACKS).clear();
  tx.objectStore(STORE_AUDIO).clear();
  await txDone(tx);
}

export async function restoreTracksMetadata(
  importedTracks: Track[]
): Promise<{ updated: number; added: number }> {
  const db = await openVaultDB();
  const existing = await getAllTracks();
  const byId = new Map(existing.map((t) => [t.id, t]));
  const byTitle = new Map(existing.map((t) => [t.title.toLowerCase(), t]));

  const tx = db.transaction(STORE_TRACKS, 'readwrite');
  const store = tx.objectStore(STORE_TRACKS);

  let updated = 0;
  let added = 0;

  for (const incoming of importedTracks) {
    const match = byId.get(incoming.id) ?? byTitle.get(incoming.title.toLowerCase());
    if (match) {
      const merged: Track = {
        ...match,
        title: incoming.title || match.title,
        bpm: incoming.bpm ?? match.bpm,
        musicalKey: incoming.musicalKey ?? match.musicalKey,
        vibeTag: incoming.vibeTag || match.vibeTag,
        status: incoming.status || match.status,
        georgeRating: incoming.georgeRating ?? match.georgeRating,
        alexiRating: incoming.alexiRating ?? match.alexiRating,
        combinedScore: computeCombinedScore(
          incoming.georgeRating ?? match.georgeRating,
          incoming.alexiRating ?? match.alexiRating
        ),
        notes: Array.isArray(incoming.notes) && incoming.notes.length > 0 ? incoming.notes : match.notes,
      };
      store.put(merged);
      updated++;
    } else {
      const fresh: Track = {
        ...incoming,
        id: incoming.id || crypto.randomUUID(),
        combinedScore: computeCombinedScore(incoming.georgeRating, incoming.alexiRating),
        hasAudio: false,
        waveformPeaks:
          Array.isArray(incoming.waveformPeaks) && incoming.waveformPeaks.length > 0
            ? incoming.waveformPeaks
            : Array.from({ length: 64 }, (_, i) => 0.25 + ((Math.sin(i * 0.7) + 1) / 2) * 0.6),
      };
      store.put(fresh);
      added++;
    }
  }

  await txDone(tx);
  return { updated, added };
}
