import heroImg from '../assets/images/hero_worship_sanctuary_1797888171472.jpg';
import albumImg from '../assets/images/album_cover_allegresse_1797888171587.jpg';
import concertImg from '../assets/images/concert_live_crowd_1797888172194.jpg';
import acousticImg from '../assets/images/prayer_acoustic_session_1797888172377.jpg';
import rehearsalImg from '../assets/images/choir_rehearsal_harmony_1797888173884.jpg';

const ASSET_MAP: Record<string, string> = {
  'asset:hero': heroImg,
  'asset:album': albumImg,
  'asset:concert': concertImg,
  'asset:acoustic': acousticImg,
  'asset:rehearsal': rehearsalImg,
};

export const LOCAL_ASSETS = {
  hero: heroImg,
  album: albumImg,
  concert: concertImg,
  acoustic: acousticImg,
  rehearsal: rehearsalImg,
};

export const LOGO_URL = '/assets/aistudio/logo_transparent.png';

/**
 * Resolves database asset tokens (`asset:hero`, etc.), `/api/media/*`,
 * or safe `http(s):` URLs into renderable image URLs.
 * Blocks unsafe schemes (`javascript:`, `vbscript:`, etc.).
 */
export function resolveImageUrl(value?: string | null, fallbackKey: keyof typeof LOCAL_ASSETS = 'concert'): string {
  const fallback = LOCAL_ASSETS[fallbackKey];
  if (!value) return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;

  if (ASSET_MAP[trimmed]) return ASSET_MAP[trimmed];
  if (trimmed.startsWith('/api/media/') || trimmed.startsWith('/assets/')) return trimmed;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

/**
 * Validates external clickable links (YouTube, Spotify, Apple Music, etc.)
 * to prevent unsafe URI schemes.
 */
export function sanitizeExternalUrl(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/api/media/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

export function getInitials(name?: string | null): string {
  if (!name) return 'SF';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
