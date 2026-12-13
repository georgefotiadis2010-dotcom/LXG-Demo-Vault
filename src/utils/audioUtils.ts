export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const totalSec = Math.floor(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatScore(score: number | null): string {
  if (score === null || Number.isNaN(score)) return '—';
  // Show 1 decimal cleanly (e.g. 9.0, 9.5, 9.25 -> 9.3 or 9.25? 1 decimal is editorial & crisp)
  return score.toFixed(1);
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${mb.toFixed(1)} MB`;
}

export function cleanFileNameToTitle(fileName: string): string {
  return fileName
    .replace(/\.[^/.]+$/, '') // strip extension
    .replace(/[_-]+/g, ' ')   // replace underscores/hyphens with spaces
    .replace(/\s+/g, ' ')
    .trim() || 'Untitled Demo';
}

export function generateFallbackPeaks(seed: string, barCount = 64): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const peaks: number[] = [];
  for (let i = 0; i < barCount; i++) {
    hash = Math.imul(hash ^ (i * 374761393), 668265263);
    const norm = ((hash >>> 0) % 1000) / 1000;
    // Envelope so intro/outro taper slightly like a real track
    const pos = i / (barCount - 1);
    const env = Math.sin(pos * Math.PI) * 0.35 + 0.65;
    peaks.push(Math.max(0.14, Math.min(1, (0.2 + norm * 0.8) * env)));
  }
  return peaks;
}

/**
 * Extracts duration (seconds) and 64-bar waveform peaks from an audio File/Blob.
 * Uses HTMLAudioElement for fast duration + Web Audio API decodeAudioData for real waveform peaks
 * (capped to files <= 25MB to protect iOS Safari RAM during bulk imports).
 */
export async function analyzeAudioFile(
  file: Blob,
  seedName: string,
  decodePeaks = true
): Promise<{ duration: number; waveformPeaks: number[] }> {
  const duration = await readAudioDuration(file);

  // Decode real peaks for files <= 25MB when requested; bulk sync uses fast deterministic peaks
  if (decodePeaks && file.size <= 25 * 1024 * 1024 && typeof AudioContext !== 'undefined') {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const ctx = new AudioContext();
      try {
        const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
        const channel = audioBuffer.getChannelData(0);
        const barCount = 64;
        const blockSize = Math.max(1, Math.floor(channel.length / barCount));
        const rawPeaks: number[] = [];
        let maxPeak = 0.001;

        for (let i = 0; i < barCount; i++) {
          const start = i * blockSize;
          const end = Math.min(channel.length, start + blockSize);
          let sumSq = 0;
          const step = Math.max(1, Math.floor((end - start) / 256));
          let count = 0;
          for (let j = start; j < end; j += step) {
            const v = channel[j];
            sumSq += v * v;
            count++;
          }
          const rms = Math.sqrt(sumSq / Math.max(1, count));
          rawPeaks.push(rms);
          if (rms > maxPeak) maxPeak = rms;
        }

        const waveformPeaks = rawPeaks.map((p) =>
          Math.max(0.14, Math.min(1, p / maxPeak))
        );
        return {
          duration: duration > 0 ? duration : audioBuffer.duration,
          waveformPeaks,
        };
      } finally {
        await ctx.close().catch(() => {});
      }
    } catch {
      // Fall back gracefully if codec decode fails in AudioContext
    }
  }

  return {
    duration,
    waveformPeaks: generateFallbackPeaks(seedName),
  };
}

function readAudioDuration(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = 'metadata';

    const cleanup = () => {
      audio.onloadedmetadata = null;
      audio.onerror = null;
      URL.revokeObjectURL(url);
    };

    const timeout = window.setTimeout(() => {
      cleanup();
      resolve(0);
    }, 5000);

    audio.onloadedmetadata = () => {
      window.clearTimeout(timeout);
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      cleanup();
      resolve(dur);
    };

    audio.onerror = () => {
      window.clearTimeout(timeout);
      cleanup();
      resolve(0);
    };

    audio.src = url;
  });
}
