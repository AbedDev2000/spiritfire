import React from 'react';
import { ExternalLink, X } from 'lucide-react';
import type { VideoClip } from '../types';
import { resolveImageUrl, sanitizeExternalUrl } from '../lib/mediaAssets';

interface VideoPlayerModalProps {
  video: VideoClip | null;
  onClose: () => void;
}

export const VideoPlayerModal: React.FC<VideoPlayerModalProps> = ({ video, onClose }) => {
  if (!video) return null;

  const safeUrl = sanitizeExternalUrl(video.videoUrl);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="max-w-3xl w-full bg-[#141110] border border-[#2c2521] rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-video bg-black">
          <img
            src={resolveImageUrl(video.thumbnail, 'concert')}
            alt={video.title}
            className="w-full h-full object-cover opacity-80"
          />
          <button
            onClick={onClose}
            aria-label="Fermer"
            className="absolute top-3 right-3 p-2 rounded-full bg-black/60 text-white hover:bg-black/80"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 text-white space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-[#f2be22]">
            {video.category} · {video.duration} · {video.views}
          </p>
          <h2 className="font-headline text-2xl font-bold">{video.title}</h2>
          <p className="text-sm text-[#d6cabf] leading-relaxed">{video.description}</p>
          {safeUrl && (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-sm font-bold"
            >
              <span>Regarder la vidéo complète</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
