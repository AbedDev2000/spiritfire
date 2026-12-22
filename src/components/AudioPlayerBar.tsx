import React, { useEffect, useState } from 'react';
import { ExternalLink, Pause, Play, SkipBack, SkipForward, Volume2, X } from 'lucide-react';
import type { SongTrack } from '../types';
import { audioEngine } from '../utils/audioPlayer';
import { resolveImageUrl, sanitizeExternalUrl } from '../lib/mediaAssets';

interface AudioPlayerBarProps {
  currentTrack: SongTrack | null;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onClose: () => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const AudioPlayerBar: React.FC<AudioPlayerBarProps> = ({
  currentTrack,
  isPlaying,
  onTogglePlay,
  onNext,
  onPrev,
  onClose,
}) => {
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const audio = audioEngine.getAudioElement();
    if (!audio) return;

    const onTime = () => setCurrentTime(audio.currentTime || 0);
    const onMeta = () => setDuration(audio.duration || 0);

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
    };
  }, [currentTrack]);

  if (!currentTrack) return null;

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const yt = sanitizeExternalUrl(currentTrack.youtubeUrl);
  const sp = sanitizeExternalUrl(currentTrack.spotifyUrl);

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioEngine.getAudioElement();
    const val = Number(e.target.value);
    if (audio && duration > 0) {
      audio.currentTime = (val / 100) * duration;
      setCurrentTime(audio.currentTime);
    }
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#171412]/95 backdrop-blur-md border-t border-[#e5dbd0] dark:border-[#2d2622] shadow-[0_-8px_30px_rgba(0,0,0,0.12)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between gap-4 py-2">
        {/* Track Info */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <img
            src={resolveImageUrl(currentTrack.coverImage, 'album')}
            alt={currentTrack.title}
            className="w-11 h-11 rounded-lg object-cover shrink-0 border border-[#e5dbd0] dark:border-[#2f2824]"
          />
          <div className="min-w-0">
            <p className="font-headline text-sm font-bold text-[#1f1916] dark:text-[#f7f2ec] truncate">
              {currentTrack.title}
            </p>
            <p className="text-xs text-[#6e5f56] dark:text-[#a8988d] truncate">
              {currentTrack.artist} · {currentTrack.album}
            </p>
          </div>
        </div>

        {/* Transport Controls + Progress */}
        <div className="flex flex-col items-center gap-1 flex-1 max-w-md">
          <div className="flex items-center gap-3">
            <button
              onClick={onPrev}
              aria-label="Chant précédent"
              className="p-1.5 text-[#5a4c44] dark:text-[#c7bab0] hover:text-[#1f1916] dark:hover:text-white"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Lecture'}
              className="w-9 h-9 rounded-full bg-[#c62828] hover:bg-[#ad1f1f] text-white inline-flex items-center justify-center transition-colors"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
            <button
              onClick={onNext}
              aria-label="Chant suivant"
              className="p-1.5 text-[#5a4c44] dark:text-[#c7bab0] hover:text-[#1f1916] dark:hover:text-white"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>
          {duration > 0 && (
            <div className="hidden sm:flex items-center gap-2 w-full">
              <span className="text-[11px] text-[#6e5f56] dark:text-[#9c8d82] tabular-nums w-9 text-right">
                {formatTime(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={progress}
                onChange={handleSeek}
                className="flex-1 accent-[#c62828] h-1 cursor-pointer"
                aria-label="Position de lecture"
              />
              <span className="text-[11px] text-[#6e5f56] dark:text-[#9c8d82] tabular-nums w-9">
                {formatTime(duration)}
              </span>
            </div>
          )}
        </div>

        {/* External Streaming Links + Close */}
        <div className="flex items-center justify-end gap-2 flex-1">
          {yt && (
            <a
              href={yt}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold text-[#c62828] dark:text-[#ff7570] hover:bg-[#f4e8e6] dark:hover:bg-[#2a1d1c] transition-colors"
            >
              <span>YouTube</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          {sp && (
            <a
              href={sp}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold text-[#1b7f46] dark:text-[#4ade80] hover:bg-[#e8f5ee] dark:hover:bg-[#16271d] transition-colors"
            >
              <span>Spotify</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          <Volume2 className="hidden lg:block w-4 h-4 text-[#7c6c62] dark:text-[#8f8075]" />
          <button
            onClick={onClose}
            aria-label="Fermer le lecteur"
            className="p-1.5 text-[#6e5f56] dark:text-[#9c8d82] hover:text-[#1f1916] dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
