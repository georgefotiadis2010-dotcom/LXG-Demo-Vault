import type { Track, VibeTag } from '../types/track';

export interface ArtworkTheme {
  gradient: string;
  primary: string;
  secondary: string;
  badgeText: string;
}

const VIBE_PALETTES: Record<
  VibeTag,
  { primary: string; secondary: string; tertiary: string }
> = {
  'Melodic Pop-Rap': {
    primary: '#FA243C',
    secondary: '#AF52DE',
    tertiary: '#FF375F',
  },
  'Dark/Aggressive': {
    primary: '#D70015',
    secondary: '#58111A',
    tertiary: '#FF453A',
  },
  'Acoustic/Emotional': {
    primary: '#FF9F0A',
    secondary: '#5E5CE6',
    tertiary: '#BF5AF2',
  },
  Hype: {
    primary: '#FF2D55',
    secondary: '#FF9F0A',
    tertiary: '#FF375F',
  },
  'Beat Only': {
    primary: '#0A84FF',
    secondary: '#30D158',
    tertiary: '#5E5CE6',
  },
};

export function getTrackArtworkTheme(track: Track): ArtworkTheme {
  const palette =
    VIBE_PALETTES[track.vibeTag] ?? VIBE_PALETTES['Melodic Pop-Rap'];
  let hash = 0;
  for (let i = 0; i < track.id.length; i++) {
    hash = (hash * 31 + track.id.charCodeAt(i)) | 0;
  }
  const angle = 125 + (Math.abs(hash) % 60);

  return {
    gradient: `linear-gradient(${angle}deg, ${palette.primary} 0%, ${palette.secondary} 58%, ${palette.tertiary} 100%)`,
    primary: palette.primary,
    secondary: palette.secondary,
    badgeText:
      track.trackType ?? (track.vibeTag === 'Beat Only' ? 'Beat' : 'Vocal'),
  };
}
