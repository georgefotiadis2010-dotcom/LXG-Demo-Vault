import { computeCombinedScore, type Track } from '../types/track';
import { analyzeAudioFile } from './audioUtils';

/**
 * Generates a short, musical 16-bit PCM WAV Blob (synthesized ambient chord + 808 pulse)
 * so users can immediately test playback, waveform scrubbing, and MediaSession without external files.
 */
function synthesizeDemoWav(
  chordFreqs: number[],
  bpm: number,
  durationSec = 16
): Blob {
  const sampleRate = 22050;
  const numSamples = sampleRate * durationSec;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  const beatDuration = 60 / bpm;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const beatIndex = Math.floor(t / beatDuration);
    const beatPhase = (t % beatDuration) / beatDuration;
    const barIndex = Math.floor(beatIndex / 4) % 4;

    // Slight root transposition every bar
    const barRatio = [1, 0.8909, 0.7937, 0.9438][barIndex];

    // Warm pad chords
    let pad = 0;
    for (let c = 0; c < chordFreqs.length; c++) {
      const f = chordFreqs[c] * barRatio;
      pad += Math.sin(2 * Math.PI * f * t) * (0.16 / chordFreqs.length);
      pad += Math.sin(2 * Math.PI * f * 2 * t) * (0.04 / chordFreqs.length);
    }

    // 808 kick-sub envelope on beats 0 and 2.5
    const subHit = beatIndex % 2 === 0 ? Math.exp(-beatPhase * 6.5) : 0;
    const subFreq = (chordFreqs[0] / 4) * barRatio + subHit * 32;
    const sub = Math.sin(2 * Math.PI * subFreq * t) * subHit * 0.42;

    // Crisp hi-hat tick on eighth notes
    const eighthPhase = ((t * 2) % beatDuration) / beatDuration;
    const hatEnv = Math.exp(-eighthPhase * 34);
    const noise = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const hat = noise * hatEnv * 0.08;

    // Gentle fade-in / fade-out
    const fade = Math.min(1, t * 2) * Math.min(1, (durationSec - t) * 2);
    const sample = Math.max(-0.95, Math.min(0.95, (pad + sub + hat) * fade));
    view.setInt16(44 + i * 2, Math.floor(sample * 32767), true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export async function createSampleDemos(): Promise<Array<{ track: Track; blob: Blob }>> {
  const now = Date.now();
  const specs: Array<{
    title: string;
    bpm: number;
    musicalKey: string;
    vibeTag: Track['vibeTag'];
    status: Track['status'];
    georgeRating: number | null;
    alexiRating: number | null;
    freqs: number[];
    notes: Array<{ text: string; timestampSec: number | null }>;
    offsetMs: number;
  }> = [
    {
      title: 'Midnight Velvet (Hook v3)',
      bpm: 138,
      musicalKey: 'F#m',
      vibeTag: 'Melodic Pop-Rap',
      status: 'Release Ready',
      georgeRating: 9.5,
      alexiRating: 9.0,
      freqs: [185.0, 220.0, 277.18, 329.63],
      notes: [
        { text: 'Alexi hook goes crazy after the drop', timestampSec: 4 },
        { text: 'Tuck 808 mud around 120Hz before master', timestampSec: 9 },
      ],
      offsetMs: 300000,
    },
    {
      title: 'Redline Concrete',
      bpm: 152,
      musicalKey: 'Cm',
      vibeTag: 'Dark/Aggressive',
      status: 'Waterfall Candidate',
      georgeRating: 8.5,
      alexiRating: 9.0,
      freqs: [130.81, 155.56, 196.0, 233.08],
      notes: [
        { text: 'Add distorted ad-lib layer on bar 5', timestampSec: 6 },
      ],
      offsetMs: 180000,
    },
    {
      title: 'Paper Planes at 3AM',
      bpm: 112,
      musicalKey: 'Am',
      vibeTag: 'Acoustic/Emotional',
      status: 'Needs Verse',
      georgeRating: 8.0,
      alexiRating: null,
      freqs: [220.0, 261.63, 329.63, 392.0],
      notes: [
        { text: 'Open 8 bars for second verse pocket', timestampSec: 8 },
      ],
      offsetMs: 60000,
    },
  ];

  const results: Array<{ track: Track; blob: Blob }> = [];

  for (const s of specs) {
    const blob = synthesizeDemoWav(s.freqs, s.bpm, 16);
    const { duration, waveformPeaks } = await analyzeAudioFile(blob, s.title);
    const track: Track = {
      id: crypto.randomUUID(),
      title: s.title,
      duration: duration || 16,
      bpm: s.bpm,
      musicalKey: s.musicalKey,
      vibeTag: s.vibeTag,
      status: s.status,
      georgeRating: s.georgeRating,
      alexiRating: s.alexiRating,
      combinedScore: computeCombinedScore(s.georgeRating, s.alexiRating),
      notes: s.notes.map((n, idx) => ({
        id: crypto.randomUUID(),
        text: n.text,
        timestampSec: n.timestampSec,
        createdAt: now - s.offsetMs + idx * 1000,
      })),
      waveformPeaks,
      fileName: `${s.title}.wav`,
      fileSize: blob.size,
      mimeType: 'audio/wav',
      hasAudio: true,
      createdAt: now - s.offsetMs,
    };
    results.push({ track, blob });
  }

  return results;
}
