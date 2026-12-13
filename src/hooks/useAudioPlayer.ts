import { useCallback, useEffect, useRef, useState } from 'react';
import { getTrackAudioBlob, saveTrackAudioBlob } from '../db/vaultDb';
import type { Track } from '../types/track';

export interface AudioPlayerState {
  activeTrackId: string | null;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  playbackRate: 1 | 1.25;
  error: string | null;
}

export interface AudioPlayerControls extends AudioPlayerState {
  playTrack: (track: Track) => Promise<void>;
  togglePlay: () => Promise<void>;
  seek: (seconds: number) => void;
  skip: (deltaSeconds: number) => void;
  togglePlaybackRate: () => void;
  stopAndClear: () => void;
}

export function useAudioPlayer(
  tracks: Track[],
  onNextTrack?: () => void,
  onPrevTrack?: () => void
): AudioPlayerControls {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const activeTrackRef = useRef<Track | null>(null);
  const onNextRef = useRef(onNextTrack);
  const onPrevRef = useRef(onPrevTrack);

  useEffect(() => {
    onNextRef.current = onNextTrack;
    onPrevRef.current = onPrevTrack;
  }, [onNextTrack, onPrevTrack]);

  const [state, setState] = useState<AudioPlayerState>({
    activeTrackId: null,
    isPlaying: false,
    isLoading: false,
    currentTime: 0,
    duration: 0,
    playbackRate: 1,
    error: null,
  });

  const revokeCurrentUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const syncMediaSessionPosition = useCallback((audio: HTMLAudioElement) => {
    if (!('mediaSession' in navigator) || !('setPositionState' in navigator.mediaSession)) {
      return;
    }
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      try {
        navigator.mediaSession.setPositionState({
          duration: audio.duration,
          playbackRate: audio.playbackRate || 1,
          position: Math.min(audio.duration, Math.max(0, audio.currentTime)),
        });
      } catch {
        // Ignore transient state errors on iOS Safari
      }
    }
  }, []);

  const updateMediaSessionMetadata = useCallback((track: Track) => {
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') {
      return;
    }
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: 'LXG Demo',
      album: `${track.status}${track.bpm ? ` · ${track.bpm} BPM` : ''}`,
      artwork: [
        { src: './icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: './icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      ],
    });
  }, []);

  // Keep MediaSession metadata fresh when track title/status is edited while playing
  useEffect(() => {
    if (!state.activeTrackId) return;
    const updated = tracks.find((t) => t.id === state.activeTrackId);
    if (updated) {
      activeTrackRef.current = updated;
      updateMediaSessionMetadata(updated);
    }
  }, [tracks, state.activeTrackId, updateMediaSessionMetadata]);

  // Create persistent HTML5 <audio> element once
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.setAttribute('playsinline', 'true');
    audioRef.current = audio;

    const handleTimeUpdate = () => {
      setState((prev) => ({
        ...prev,
        currentTime: audio.currentTime,
        duration: Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : prev.duration,
      }));
    };

    const handleLoadedMetadata = () => {
      setState((prev) => ({
        ...prev,
        duration: Number.isFinite(audio.duration) ? audio.duration : prev.duration,
        isLoading: false,
      }));
      syncMediaSessionPosition(audio);
    };

    const handlePlay = () => {
      setState((prev) => ({ ...prev, isPlaying: true, isLoading: false, error: null }));
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'playing';
      }
      syncMediaSessionPosition(audio);
    };

    const handlePause = () => {
      setState((prev) => ({ ...prev, isPlaying: false }));
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'paused';
      }
      syncMediaSessionPosition(audio);
    };

    const handleEnded = () => {
      setState((prev) => ({ ...prev, isPlaying: false, currentTime: 0 }));
      if (onNextRef.current) {
        onNextRef.current();
      }
    };

    const handleError = () => {
      setState((prev) => ({
        ...prev,
        isPlaying: false,
        isLoading: false,
        error: 'Unable to play this audio file on this browser.',
      }));
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      audio.src = '';
      revokeCurrentUrl();
    };
  }, [revokeCurrentUrl, syncMediaSessionPosition]);

  const seek = useCallback(
    (seconds: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      const maxDur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : state.duration;
      const target = Math.max(0, Math.min(maxDur || 0, seconds));
      audio.currentTime = target;
      setState((prev) => ({ ...prev, currentTime: target }));
      syncMediaSessionPosition(audio);
    },
    [state.duration, syncMediaSessionPosition]
  );

  const skip = useCallback(
    (deltaSeconds: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      seek(audio.currentTime + deltaSeconds);
    },
    [seek]
  );

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !audio.src) return;
    try {
      if (audio.paused) {
        await audio.play();
      } else {
        audio.pause();
      }
    } catch {
      setState((prev) => ({
        ...prev,
        isPlaying: false,
        error: 'Tap Play again to resume audio.',
      }));
    }
  }, []);

  const playTrack = useCallback(
    async (track: Track) => {
      const audio = audioRef.current;
      if (!audio) return;

      // If tapping the currently loaded track, toggle play/pause
      if (activeTrackRef.current?.id === track.id && audio.src) {
        await togglePlay();
        return;
      }

      setState((prev) => ({
        ...prev,
        activeTrackId: track.id,
        isLoading: true,
        currentTime: 0,
        duration: track.duration || 0,
        error: null,
      }));
      activeTrackRef.current = track;

      try {
        let blob = await getTrackAudioBlob(track.id);
        if (!blob && track.remoteUrl) {
          const res = await fetch(track.remoteUrl);
          if (res.ok) {
            blob = await res.blob();
            void saveTrackAudioBlob(track.id, blob).catch(() => {});
          }
        }

        if (!blob) {
          setState((prev) => ({
            ...prev,
            isLoading: false,
            isPlaying: false,
            error: 'No audio file attached (metadata-only entry from JSON restore).',
          }));
          return;
        }

        audio.pause();
        revokeCurrentUrl();
        const url = URL.createObjectURL(blob);
        objectUrlRef.current = url;

        audio.src = url;
        audio.playbackRate = state.playbackRate;
        audio.load();
        updateMediaSessionMetadata(track);

        await audio.play();
      } catch {
        setState((prev) => ({
          ...prev,
          isLoading: false,
          isPlaying: false,
          error: 'Could not start playback. Tap Play to retry.',
        }));
      }
    },
    [revokeCurrentUrl, state.playbackRate, togglePlay, updateMediaSessionMetadata]
  );

  const togglePlaybackRate = useCallback(() => {
    const audio = audioRef.current;
    setState((prev) => {
      const nextRate: 1 | 1.25 = prev.playbackRate === 1 ? 1.25 : 1;
      if (audio) {
        audio.playbackRate = nextRate;
        syncMediaSessionPosition(audio);
      }
      return { ...prev, playbackRate: nextRate };
    });
  }, [syncMediaSessionPosition]);

  const stopAndClear = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    revokeCurrentUrl();
    activeTrackRef.current = null;
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = 'none';
      navigator.mediaSession.metadata = null;
    }
    setState((prev) => ({
      ...prev,
      activeTrackId: null,
      isPlaying: false,
      isLoading: false,
      currentTime: 0,
      duration: 0,
      error: null,
    }));
  }, [revokeCurrentUrl]);

  // Register MediaSession action handlers for iOS Lock Screen & Control Center
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;

    const safeSet = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Ignore unsupported actions in specific browsers
      }
    };

    safeSet('play', () => {
      void audioRef.current?.play();
    });
    safeSet('pause', () => {
      audioRef.current?.pause();
    });
    safeSet('seekbackward', (details) => {
      skip(-(details.seekOffset ?? 10));
    });
    safeSet('seekforward', (details) => {
      skip(details.seekOffset ?? 10);
    });
    safeSet('seekto', (details) => {
      if (typeof details.seekTime === 'number') {
        seek(details.seekTime);
      }
    });
    safeSet('previoustrack', () => {
      onPrevRef.current?.();
    });
    safeSet('nexttrack', () => {
      onNextRef.current?.();
    });

    return () => {
      safeSet('play', null);
      safeSet('pause', null);
      safeSet('seekbackward', null);
      safeSet('seekforward', null);
      safeSet('seekto', null);
      safeSet('previoustrack', null);
      safeSet('nexttrack', null);
    };
  }, [seek, skip]);

  return {
    ...state,
    playTrack,
    togglePlay,
    seek,
    skip,
    togglePlaybackRate,
    stopAndClear,
  };
}
