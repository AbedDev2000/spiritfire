import React, { useMemo, useState } from 'react';
import { Calendar, Image as ImageIcon, MapPin, X } from 'lucide-react';
import type { GalleryItem } from '../types';
import { resolveImageUrl } from '../lib/mediaAssets';

interface GalleryViewProps {
  photos: GalleryItem[];
}

export const GalleryView: React.FC<GalleryViewProps> = ({ photos }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('Toutes');
  const [lightbox, setLightbox] = useState<GalleryItem | null>(null);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(photos.map((p) => p.category)));
    return ['Toutes', ...unique];
  }, [photos]);

  const filtered = useMemo(() => {
    if (selectedCategory === 'Toutes') return photos;
    return photos.filter((p) => p.category === selectedCategory);
  }, [photos, selectedCategory]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      <header className="max-w-2xl space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#c62828] dark:text-[#f2be22]">
          Archives Visuelles
        </p>
        <h1 className="font-headline text-3xl sm:text-4xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
          Galerie Spirit Fire
        </h1>
        <p className="text-base text-[#5c4f47] dark:text-[#b8aaa0]">
          Revivez nos soirées de louange, veillées d’adoration et répétitions de pupitres en images.
        </p>
      </header>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#e8dfd4] dark:border-[#241f1c] pb-4">
        {categories.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                active
                  ? 'bg-[#c62828] text-white'
                  : 'text-[#4f433b] dark:text-[#c7bab0] hover:bg-[#f0e8dd] dark:hover:bg-[#1f1a17]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#f3ede4] dark:bg-[#171412] p-14 text-center space-y-3">
          <ImageIcon className="w-9 h-9 mx-auto text-[#c62828] dark:text-[#f2be22]" />
          <p className="text-sm text-[#5c4f47] dark:text-[#a8988d]">
            Aucune photographie disponible dans cette catégorie.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((photo) => (
            <article
              key={photo.id}
              onClick={() => setLightbox(photo)}
              className="group cursor-pointer space-y-2.5"
            >
              <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#1a1614]">
                <img
                  src={resolveImageUrl(photo.image, 'concert')}
                  alt={photo.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <p className="text-xs font-semibold text-[#6e5f56] dark:text-[#a8988d]">
                {photo.category} · {photo.date}
              </p>
              <h3 className="font-headline text-base font-bold text-[#1f1916] dark:text-[#f7f2ec] group-hover:text-[#c62828] dark:group-hover:text-[#f2be22] transition-colors">
                {photo.title}
              </h3>
              <p className="text-xs text-[#6e5f56] dark:text-[#9c8d82] inline-flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                <span>{photo.location}</span>
              </p>
            </article>
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="max-w-4xl w-full bg-[#141110] rounded-2xl overflow-hidden shadow-2xl border border-[#2c2521]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-black">
              <img
                src={resolveImageUrl(lightbox.image, 'concert')}
                alt={lightbox.title}
                className="w-full max-h-[68vh] object-contain mx-auto"
              />
              <button
                onClick={() => setLightbox(null)}
                aria-label="Fermer l’image"
                className="absolute top-3 right-3 p-2 rounded-full bg-black/60 text-white hover:bg-black/80"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 text-white space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#f2be22]">
                {lightbox.category}
              </p>
              <h3 className="font-headline text-xl font-bold">{lightbox.title}</h3>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#c7bab0]">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> {lightbox.date}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {lightbox.location}
                </span>
              </div>
              {lightbox.description && (
                <p className="text-sm text-[#ddd2c8] pt-1 leading-relaxed">
                  {lightbox.description}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
