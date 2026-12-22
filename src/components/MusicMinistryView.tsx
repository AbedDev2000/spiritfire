import React, { useState } from 'react';
import { Disc3, ExternalLink, FileText, Music, Pause, Play, Video, X } from 'lucide-react';
import type { Album, SongTrack, VideoClip } from '../types';
import { resolveImageUrl, sanitizeExternalUrl } from '../lib/mediaAssets';

interface MusicMinistryViewProps {
  tracks: SongTrack[];
  albums: Album[];
  videos: VideoClip[];
  currentTrack: SongTrack | null;
  isPlaying: boolean;
  onPlayTrack: (track: SongTrack) => void;
  onOpenVideo: (video: VideoClip) => void;
}

export const MusicMinistryView: React.FC<MusicMinistryViewProps> = ({
  tracks,
  albums,
  videos,
  currentTrack,
  isPlaying,
  onPlayTrack,
  onOpenVideo,
}) => {
  const [lyricsTrack, setLyricsTrack] = useState<SongTrack | null>(null);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-16">
      <header className="max-w-2xl space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#c62828] dark:text-[#f2be22]">
          Ministère Musical
        </p>
        <h1 className="font-headline text-3xl sm:text-4xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
          Discographie & Chants Officiels
        </h1>
        <p className="text-base text-[#5c4f47] dark:text-[#b8aaa0] leading-relaxed">
          Écoutez directement les titres publiés par le groupe, découvrez les paroles ou poursuivez l’écoute sur YouTube et Spotify.
        </p>
      </header>

      {/* Published Tracks */}
      <section className="space-y-6">
        <div className="flex items-center justify-between border-b border-[#e8dfd4] dark:border-[#241f1c] pb-3">
          <h2 className="font-headline text-xl sm:text-2xl font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
            <Music className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
            <span>Chants publiés</span>
          </h2>
          <span className="text-sm text-[#6e5f56] dark:text-[#a8988d] tabular-nums">
            {tracks.length} {tracks.length > 1 ? 'titres' : 'titre'}
          </span>
        </div>

        {tracks.length === 0 ? (
          <div className="rounded-2xl bg-[#f3ede4] dark:bg-[#171412] p-12 text-center space-y-3">
            <Music className="w-10 h-10 mx-auto text-[#c62828] dark:text-[#f2be22]" />
            <h3 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
              Le répertoire est encore vide
            </h3>
            <p className="text-sm text-[#5c4f47] dark:text-[#a8988d] max-w-md mx-auto">
              Aucun chant prédéfini n’est chargé. Dès que l’administrateur importera un titre ou un lien de streaming depuis son espace, il sera immédiatement disponible ici.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#e8dfd4] dark:divide-[#241f1c]">
            {tracks.map((track, idx) => {
              const active = currentTrack?.id === track.id;
              const yt = sanitizeExternalUrl(track.youtubeUrl);
              const sp = sanitizeExternalUrl(track.spotifyUrl);
              const am = sanitizeExternalUrl(track.appleMusicUrl);
              return (
                <div
                  key={track.id}
                  className={`py-4 px-3 -mx-3 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                    active
                      ? 'bg-[#f4ebe0] dark:bg-[#1d1815]'
                      : 'hover:bg-[#f7f2ea] dark:hover:bg-[#171412]'
                  }`}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span className="hidden sm:block w-6 text-center text-xs font-bold text-[#7c6c62] dark:text-[#8f8075] tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <button
                      onClick={() => onPlayTrack(track)}
                      aria-label={`Lire ${track.title}`}
                      className="relative w-14 h-14 rounded-lg overflow-hidden shrink-0 bg-[#1a1614] group"
                    >
                      <img
                        src={resolveImageUrl(track.coverImage, 'album')}
                        alt={track.title}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute inset-0 bg-black/40 flex items-center justify-center text-white">
                        {active && isPlaying ? (
                          <Pause className="w-5 h-5" />
                        ) : (
                          <Play className="w-5 h-5 ml-0.5" />
                        )}
                      </span>
                    </button>
                    <div className="min-w-0">
                      <h3 className="font-headline text-base font-bold text-[#1f1916] dark:text-[#f7f2ec] truncate">
                        {track.title}
                      </h3>
                      <p className="text-xs text-[#6e5f56] dark:text-[#a8988d] mt-0.5 tabular-nums truncate">
                        {track.artist} · {track.album} · {track.year} · {track.duration}
                      </p>
                      {track.audioFileName && (
                        <p className="text-[11px] text-[#8a796e] dark:text-[#96877d] mt-0.5 truncate">
                          Audio haute qualité intégré ({track.audioFileSize || 'MP3'})
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    {track.lyrics && (
                      <button
                        onClick={() => setLyricsTrack(track)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#dfd4c6] dark:border-[#302823] text-xs font-semibold text-[#3f342e] dark:text-[#d7ccc3] hover:bg-white dark:hover:bg-[#221d19] transition-colors"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Paroles</span>
                      </button>
                    )}
                    {yt && (
                      <a
                        href={yt}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#c62828]/10 hover:bg-[#c62828]/20 text-[#c62828] dark:text-[#ff837f] text-xs font-bold transition-colors"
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
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1b7f46]/12 hover:bg-[#1b7f46]/22 text-[#166a3b] dark:text-[#4ade80] text-xs font-bold transition-colors"
                      >
                        <span>Spotify</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {am && (
                      <a
                        href={am}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1f1916]/10 dark:bg-white/10 text-[#1f1916] dark:text-white text-xs font-bold transition-colors"
                      >
                        <span>Apple Music</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Albums Grid */}
      {albums.length > 0 && (
        <section className="space-y-6">
          <div className="border-b border-[#e8dfd4] dark:border-[#241f1c] pb-3">
            <h2 className="font-headline text-xl sm:text-2xl font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
              <Disc3 className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
              <span>Albums & Projets</span>
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {albums.map((album) => {
              const yt = sanitizeExternalUrl(album.youtubeUrl);
              const sp = sanitizeExternalUrl(album.spotifyUrl);
              return (
                <article key={album.id} className="space-y-2.5">
                  <div className="aspect-square rounded-xl overflow-hidden bg-[#1a1614]">
                    <img
                      src={resolveImageUrl(album.coverImage, 'album')}
                      alt={album.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <h3 className="font-headline text-base font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                    {album.title}
                  </h3>
                  <p className="text-xs text-[#6e5f56] dark:text-[#a8988d] tabular-nums">
                    {album.type} · {album.year} · {album.tracksCount} titres
                  </p>
                  {(yt || sp) && (
                    <div className="flex items-center gap-3 text-xs font-semibold">
                      {yt && (
                        <a href={yt} target="_blank" rel="noopener noreferrer" className="text-[#c62828] dark:text-[#ff837f] hover:underline">
                          YouTube
                        </a>
                      )}
                      {sp && (
                        <a href={sp} target="_blank" rel="noopener noreferrer" className="text-[#166a3b] dark:text-[#4ade80] hover:underline">
                          Spotify
                        </a>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Videos Grid */}
      {videos.length > 0 && (
        <section className="space-y-6">
          <div className="border-b border-[#e8dfd4] dark:border-[#241f1c] pb-3">
            <h2 className="font-headline text-xl sm:text-2xl font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
              <Video className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
              <span>Captations & Sessions Live</span>
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {videos.map((video) => (
              <article
                key={video.id}
                onClick={() => onOpenVideo(video)}
                className="group cursor-pointer space-y-2.5"
              >
                <div className="relative aspect-video rounded-xl overflow-hidden bg-[#1a1614]">
                  <img
                    src={resolveImageUrl(video.thumbnail, 'concert')}
                    alt={video.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                    <span className="w-12 h-12 rounded-full bg-[#c62828] text-white flex items-center justify-center shadow-lg">
                      <Play className="w-5 h-5 ml-0.5" />
                    </span>
                  </div>
                </div>
                <p className="text-xs font-semibold text-[#6e5f56] dark:text-[#a8988d]">
                  {video.category} · {video.duration} · {video.views}
                </p>
                <h3 className="font-headline text-base font-bold text-[#1f1916] dark:text-[#f7f2ec] group-hover:text-[#c62828] dark:group-hover:text-[#f2be22] transition-colors">
                  {video.title}
                </h3>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Lyrics Modal */}
      {lyricsTrack && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLyricsTrack(null)}
        >
          <div
            className="max-w-lg w-full max-h-[85vh] overflow-y-auto bg-white dark:bg-[#191614] border border-[#e6ddd2] dark:border-[#2c2521] rounded-2xl p-6 sm:p-8 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#c62828] dark:text-[#f2be22]">
                  Paroles Officielles
                </p>
                <h3 className="font-headline text-2xl font-bold text-[#1f1916] dark:text-[#f7f2ec] mt-1">
                  {lyricsTrack.title}
                </h3>
                <p className="text-xs text-[#6e5f56] dark:text-[#a8988d] mt-1">
                  {lyricsTrack.artist} · {lyricsTrack.album}
                </p>
              </div>
              <button
                onClick={() => setLyricsTrack(null)}
                aria-label="Fermer"
                className="p-2 rounded-lg hover:bg-[#f4ede4] dark:hover:bg-[#241f1c] text-[#5c4f47] dark:text-[#c7bab0]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#2f2722] dark:text-[#e6dcd2]">
              {lyricsTrack.lyrics}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
