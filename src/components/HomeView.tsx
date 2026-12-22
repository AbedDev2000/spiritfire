import React from 'react';
import {
  ArrowRight,
  Calendar,
  ExternalLink,
  Heart,
  MapPin,
  Music,
  Play,
} from 'lucide-react';
import type { BlogPost, EventItem, GalleryItem, NavTab, SongTrack } from '../types';
import { resolveImageUrl, sanitizeExternalUrl } from '../lib/mediaAssets';

interface HomeViewProps {
  coverImage?: string;
  tracks: SongTrack[];
  events: EventItem[];
  posts: BlogPost[];
  galleryPhotos: GalleryItem[];
  onNavigate: (tab: NavTab) => void;
  onPlayTrack: (track: SongTrack) => void;
  onOpenBooking: () => void;
  onOpenDonate: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  coverImage,
  tracks,
  events,
  posts,
  galleryPhotos,
  onNavigate,
  onPlayTrack,
  onOpenBooking,
  onOpenDonate,
}) => {
  const latestTracks = tracks.slice(0, 4);
  const nextEvents = events.slice(0, 3);
  const featuredPosts = posts.slice(0, 3);
  const previewPhotos = galleryPhotos.slice(0, 4);

  return (
    <div className="space-y-20 sm:space-y-24 pb-20">
      {/* Editorial Full-Bleed Sanctuary Hero */}
      <section className="relative min-h-[72vh] flex items-end overflow-hidden bg-[#120f0d]">
        <img
          src={resolveImageUrl(coverImage, 'hero')}
          alt="Sanctuaire de louange Spirit Fire"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0d0a09] via-[#0d0a09]/55 to-transparent" />

        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-28 pb-14 sm:pb-20">
          <div className="max-w-3xl space-y-5">
            <div className="space-y-1">
              <p className="text-xs sm:text-sm font-bold uppercase tracking-[0.2em] text-[#f2be22]">
                COLLECTIF SPIRIT-FIRE
              </p>
              <p className="text-sm sm:text-base font-medium text-[#e7ddd4]/90">
                Ministère musical gospel
              </p>
            </div>
            <h1 className="font-headline text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.12] text-white">
              Allumer une flamme de louange qui transforme les vies.
            </h1>
            <p className="text-base sm:text-lg text-[#e7ddd4] leading-relaxed max-w-2xl">
              Spirit Fire rassemble chantres, musiciens et adorateurs autour d’une seule vision : porter la présence de Dieu par le chant, l’excellence musicale et la communion fraternelle.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => onNavigate('music')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white font-bold text-sm transition-colors"
              >
                <Music className="w-4 h-4" />
                <span>Écouter la musique</span>
              </button>
              <button
                onClick={onOpenBooking}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-white/12 hover:bg-white/20 text-white border border-white/25 backdrop-blur-sm font-semibold text-sm transition-colors"
              >
                <span>Inviter le ministère</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Latest Published Songs (Strictly Empty Until Admin Adds) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#e8dfd4] dark:border-[#241f1c] pb-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#c62828] dark:text-[#f2be22]">
              Répertoire Officiel
            </p>
            <h2 className="font-headline text-2xl sm:text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec] mt-1">
              Derniers chants publiés
            </h2>
          </div>
          <button
            onClick={() => onNavigate('music')}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#c62828] dark:text-[#f2be22] hover:underline"
          >
            <span>Voir toute la discographie</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {latestTracks.length === 0 ? (
          <div className="py-12 px-6 rounded-2xl bg-[#f3ede4] dark:bg-[#171412] text-center space-y-3">
            <Music className="w-8 h-8 mx-auto text-[#c62828] dark:text-[#f2be22]" />
            <h3 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec]">
              Aucun chant publié pour le moment
            </h3>
            <p className="text-sm text-[#5c4f47] dark:text-[#a8988d] max-w-md mx-auto">
              Les compositions de Spirit Fire apparaîtront ici dès qu’elles auront été importées ou publiées depuis l’espace d’administration.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {latestTracks.map((track) => {
              const yt = sanitizeExternalUrl(track.youtubeUrl);
              const sp = sanitizeExternalUrl(track.spotifyUrl);
              return (
                <article key={track.id} className="group flex flex-col">
                  <div className="relative aspect-square rounded-xl overflow-hidden bg-[#1a1614] mb-3">
                    <img
                      src={resolveImageUrl(track.coverImage, 'album')}
                      alt={track.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <button
                      onClick={() => onPlayTrack(track)}
                      aria-label={`Écouter ${track.title}`}
                      className="absolute bottom-3 right-3 w-11 h-11 rounded-full bg-[#c62828] hover:bg-[#ad1f1f] text-white inline-flex items-center justify-center shadow-lg transition-transform hover:scale-105"
                    >
                      <Play className="w-4 h-4 ml-0.5" />
                    </button>
                  </div>
                  <h3 className="font-headline text-base font-bold text-[#1f1916] dark:text-[#f7f2ec] truncate">
                    {track.title}
                  </h3>
                  <p className="text-xs text-[#6e5f56] dark:text-[#a8988d] mt-1 tabular-nums">
                    {track.album} · {track.year} · {track.duration}
                  </p>
                  {(yt || sp) && (
                    <div className="flex items-center gap-3 mt-2 text-xs font-semibold">
                      {yt && (
                        <a
                          href={yt}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#c62828] dark:text-[#ff7b76] hover:underline"
                        >
                          YouTube <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {sp && (
                        <a
                          href={sp}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#1b7f46] dark:text-[#4ade80] hover:underline"
                        >
                          Spotify <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Upcoming Events Split Editorial */}
      <section className="bg-[#f3ede4] dark:bg-[#151210] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#c62828] dark:text-[#f2be22]">
                Agenda & Rassemblements
              </p>
              <h2 className="font-headline text-2xl sm:text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec] mt-1">
                Prochains rendez-vous
              </h2>
            </div>
            <button
              onClick={() => onNavigate('agenda')}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#c62828] dark:text-[#f2be22] hover:underline"
            >
              <span>Consulter l’agenda complet</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {nextEvents.length === 0 ? (
            <p className="text-sm text-[#5c4f47] dark:text-[#a8988d]">
              Aucun événement programmé actuellement.
            </p>
          ) : (
            <div className="divide-y divide-[#dfd4c6] dark:divide-[#28221e]">
              {nextEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="py-6 flex flex-col md:flex-row md:items-center justify-between gap-5"
                >
                  <div className="flex items-start gap-5">
                    <div className="w-16 shrink-0 text-center">
                      <div className="font-headline text-2xl font-bold text-[#c62828] dark:text-[#f2be22] tabular-nums leading-none">
                        {ev.day}
                      </div>
                      <div className="text-xs font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#a8988d] mt-1">
                        {ev.month}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#6e5f56] dark:text-[#a8988d]">
                        {ev.tag} · {ev.time}
                      </p>
                      <h3 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                        {ev.title}
                      </h3>
                      <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span>{ev.location}</span>
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => onNavigate('agenda')}
                    className="self-start md:self-center inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#c8bbb0] dark:border-[#362e29] text-sm font-semibold text-[#1f1916] dark:text-[#f3ede6] hover:bg-white dark:hover:bg-[#1f1a17] transition-colors shrink-0"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>Réserver</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Latest News & Actualités */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#e8dfd4] dark:border-[#241f1c] pb-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#c62828] dark:text-[#f2be22]">
              Journal du Ministère
            </p>
            <h2 className="font-headline text-2xl sm:text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec] mt-1">
              Actualités & Méditations
            </h2>
          </div>
          <button
            onClick={() => onNavigate('blog')}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#c62828] dark:text-[#f2be22] hover:underline"
          >
            <span>Lire tous les articles</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {featuredPosts.map((post) => (
            <article
              key={post.id}
              onClick={() => onNavigate('blog')}
              className="group cursor-pointer space-y-3"
            >
              <div className="aspect-[16/10] rounded-xl overflow-hidden bg-[#1a1614]">
                <img
                  src={resolveImageUrl(post.image, 'concert')}
                  alt={post.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <p className="text-xs font-semibold text-[#6e5f56] dark:text-[#a8988d]">
                {post.category} · {post.date}
              </p>
              <h3 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec] group-hover:text-[#c62828] dark:group-hover:text-[#f2be22] transition-colors leading-snug">
                {post.title}
              </h3>
              <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] line-clamp-2 leading-relaxed">
                {post.excerpt}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Gallery Preview Strip */}
      {previewPhotos.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#c62828] dark:text-[#f2be22]">
                Archives Visuelles
              </p>
              <h2 className="font-headline text-2xl sm:text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec] mt-1">
                Instants capturés
              </h2>
            </div>
            <button
              onClick={() => onNavigate('gallery')}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#c62828] dark:text-[#f2be22] hover:underline"
            >
              <span>Ouvrir la galerie</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {previewPhotos.map((photo) => (
              <button
                key={photo.id}
                onClick={() => onNavigate('gallery')}
                className="group relative aspect-[4/3] rounded-xl overflow-hidden bg-[#181513] text-left"
              >
                <img
                  src={resolveImageUrl(photo.image, 'concert')}
                  alt={photo.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent flex items-end p-3">
                  <p className="text-xs font-semibold text-white truncate">{photo.title}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Support Ministry Callout */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-[#1a1512] text-white px-6 sm:px-12 py-12 text-center space-y-5">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#f2be22]">
            Soutenir la Vision
          </p>
          <h2 className="font-headline text-2xl sm:text-3xl font-bold max-w-2xl mx-auto">
            Contribuez à la diffusion de l’Évangile par la louange et les œuvres solidaires.
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={onOpenDonate}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white font-bold text-sm transition-colors"
            >
              <Heart className="w-4 h-4" />
              <span>Faire un don</span>
            </button>
            <button
              onClick={() => onNavigate('levites')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold text-sm transition-colors"
            >
              <span>Rejoindre les Lévites</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
