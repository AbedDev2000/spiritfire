import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, Layout, Newspaper, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import type { BlogPost, GalleryItem } from '../../types';
import { api } from '../../lib/api';
import { resolveImageUrl } from '../../lib/mediaAssets';
import { ImageUploadField, inputCls, labelCls } from './AdminShared';

interface AdminContentTabProps {
  coverImage: string;
  onCoverImageUpdated: (url: string) => void;
  galleryPhotos: GalleryItem[];
  posts: BlogPost[];
  onPhotoAdded: (p: GalleryItem) => void;
  onPostAdded: (p: BlogPost) => void;
  onRequestDelete: (type: 'gallery' | 'post', id: string, title: string) => void;
  onNotify: (type: 'success' | 'error', title: string, message?: string) => void;
}

export const AdminContentTab: React.FC<AdminContentTabProps> = ({
  coverImage,
  onCoverImageUpdated,
  galleryPhotos,
  posts,
  onPhotoAdded,
  onPostAdded,
  onRequestDelete,
  onNotify,
}) => {
  // Home cover image form
  const [coverDraft, setCoverDraft] = useState(coverImage);
  const [savingCover, setSavingCover] = useState(false);

  useEffect(() => {
    setCoverDraft(coverImage);
  }, [coverImage]);

  const handleSaveCover = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = coverDraft.trim();
    if (!target) {
      onNotify('error', 'Image requise', 'Importez une image depuis votre PC ou collez une URL.');
      return;
    }
    setSavingCover(true);
    try {
      const res = await api.admin.updateCoverImage(target);
      onCoverImageUpdated(res.coverImage);
      onNotify('success', 'Couverture mise à jour', 'La nouvelle image s’affiche désormais sur la page d’accueil.');
    } catch (err) {
      onNotify('error', 'Erreur', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingCover(false);
    }
  };

  const handleResetCover = async () => {
    setSavingCover(true);
    try {
      const res = await api.admin.updateCoverImage('asset:hero');
      setCoverDraft(res.coverImage);
      onCoverImageUpdated(res.coverImage);
      onNotify('success', 'Couverture réinitialisée', 'L’image d’origine a été restaurée.');
    } catch (err) {
      onNotify('error', 'Erreur', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingCover(false);
    }
  };
  // Gallery form
  const [gTitle, setGTitle] = useState('');
  const [gCategory, setGCategory] = useState('Concert Live');
  const [gDate, setGDate] = useState(new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }));
  const [gLocation, setGLocation] = useState('Brazzaville');
  const [gImage, setGImage] = useState('');
  const [gDesc, setGDesc] = useState('');
  const [savingPhoto, setSavingPhoto] = useState(false);

  // News / Post form
  const [pTitle, setPTitle] = useState('');
  const [pCategory, setPCategory] = useState<BlogPost['category']>('Nouvelles');
  const [pExcerpt, setPExcerpt] = useState('');
  const [pContent, setPContent] = useState('');
  const [pImage, setPImage] = useState('asset:concert');
  const [pAuthor, setPAuthor] = useState('Direction Spirit Fire');
  const [pFeatured, setPFeatured] = useState(false);
  const [savingPost, setSavingPost] = useState(false);

  const handleAddPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gImage.trim()) {
      onNotify('error', 'Image requise', 'Importez une image depuis votre PC ou collez une URL.');
      return;
    }
    setSavingPhoto(true);
    try {
      const { photo } = await api.admin.createGalleryPhoto({
        title: gTitle,
        category: gCategory,
        date: gDate,
        location: gLocation,
        image: gImage,
        description: gDesc,
      });
      onPhotoAdded(photo);
      setGTitle('');
      setGImage('');
      setGDesc('');
      onNotify('success', 'Photo ajoutée à la galerie', photo.title);
    } catch (err) {
      onNotify('error', 'Erreur', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleAddPost = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPost(true);
    try {
      const { post } = await api.admin.createPost({
        title: pTitle,
        category: pCategory,
        excerpt: pExcerpt || pContent.slice(0, 180),
        content: pContent,
        image: pImage || 'asset:concert',
        author: pAuthor,
        isFeatured: pFeatured,
      });
      onPostAdded(post);
      setPTitle('');
      setPExcerpt('');
      setPContent('');
      setPFeatured(false);
      onNotify('success', 'Actualité publiée', post.title);
    } catch (err) {
      onNotify('error', 'Erreur', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingPost(false);
    }
  };

  return (
    <div className="space-y-12">
      {/* HOME COVER IMAGE */}
      <section className="space-y-5">
        <form
          onSubmit={handleSaveCover}
          className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
                <Layout className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
                <span>Image de la page de couverture</span>
              </h2>
              <p className="text-xs text-[#6e5f56] dark:text-[#a8988d] mt-1">
                Personnalisez la grande bannière affichée en haut de la page d’accueil.
              </p>
            </div>
          </div>

          <div className="relative aspect-[16/7] min-h-[180px] rounded-xl overflow-hidden bg-[#120f0d] border border-[#e6ddd2] dark:border-[#26201c]">
            <img
              src={resolveImageUrl(coverDraft || coverImage, 'hero')}
              alt="Aperçu de la page de couverture"
              className="absolute inset-0 w-full h-full object-cover object-center opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0d0a09]/90 via-[#0d0a09]/40 to-transparent" />
            <div className="relative z-10 h-full flex flex-col justify-end p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#f2be22]">
                COLLECTIF SPIRIT-FIRE
              </p>
              <p className="font-headline text-lg sm:text-xl font-bold text-white leading-snug mt-0.5">
                Aperçu de la page de couverture
              </p>
            </div>
          </div>

          <ImageUploadField
            label="Nouvelle image de couverture"
            value={coverDraft.startsWith('asset:') ? '' : coverDraft}
            onChange={setCoverDraft}
            onError={(m) => onNotify('error', 'Erreur image', m)}
            onSuccess={(m) => onNotify('success', 'Image prête', `${m} — cliquez sur « Enregistrer » pour appliquer.`)}
          />

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={savingCover || !coverDraft.trim() || coverDraft.trim() === coverImage}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white font-bold text-sm disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{savingCover ? 'Enregistrement...' : 'Enregistrer la couverture'}</span>
            </button>
            {coverImage !== 'asset:hero' && (
              <button
                type="button"
                onClick={handleResetCover}
                disabled={savingCover}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#d8ccc0] dark:border-[#302823] text-sm font-semibold text-[#3f342e] dark:text-[#d7ccc3] hover:bg-[#f0e8dd] dark:hover:bg-[#1f1a17] disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Réinitialiser par défaut</span>
              </button>
            )}
          </div>
        </form>
      </section>

      {/* GALLERY */}
      <section className="space-y-5">
        <form
          onSubmit={handleAddPhoto}
          className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 space-y-4"
        >
          <h2 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
            <span>Ajouter une image à la galerie</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className={labelCls}>Titre *</label>
              <input type="text" required value={gTitle} onChange={(e) => setGTitle(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Catégorie</label>
              <input type="text" value={gCategory} onChange={(e) => setGCategory(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Date</label>
              <input type="text" value={gDate} onChange={(e) => setGDate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Lieu</label>
              <input type="text" value={gLocation} onChange={(e) => setGLocation(e.target.value)} className={inputCls} />
            </div>
            <div className="sm:col-span-3">
              <ImageUploadField
                label="Photographie *"
                value={gImage}
                onChange={setGImage}
                onError={(m) => onNotify('error', 'Erreur image', m)}
                onSuccess={(m) => onNotify('success', 'Image importée', m)}
              />
            </div>
          </div>
          <input type="text" placeholder="Légende / description (optionnel)" value={gDesc} onChange={(e) => setGDesc(e.target.value)} className={inputCls} />
          <button
            type="submit"
            disabled={savingPhoto}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white font-bold text-sm disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>{savingPhoto ? 'Ajout...' : 'Ajouter à la galerie'}</span>
          </button>
        </form>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {galleryPhotos.map((p) => (
            <div
              key={p.id}
              className="group relative rounded-xl overflow-hidden bg-[#1a1614] border border-[#e6ddd2] dark:border-[#26201c]"
            >
              <img
                src={resolveImageUrl(p.image, 'concert')}
                alt={p.title}
                className="w-full aspect-[4/3] object-cover"
              />
              <div className="p-2.5 bg-white dark:bg-[#171412] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate text-[#1f1916] dark:text-[#f7f2ec]">{p.title}</p>
                  <p className="text-[11px] text-[#6e5f56] dark:text-[#9c8d82] truncate">{p.category}</p>
                </div>
                <button
                  onClick={() => onRequestDelete('gallery', p.id, p.title)}
                  className="p-1.5 rounded text-[#c62828] hover:bg-[#c62828]/10 shrink-0"
                  title="Supprimer définitivement"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* NEWS / ACTUALITES */}
      <section className="space-y-5">
        <form
          onSubmit={handleAddPost}
          className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 space-y-4"
        >
          <h2 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
            <Newspaper className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
            <span>Publier une actualité ou méditation</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className={labelCls}>Titre *</label>
              <input type="text" required value={pTitle} onChange={(e) => setPTitle(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Catégorie</label>
              <select value={pCategory} onChange={(e) => setPCategory(e.target.value as BlogPost['category'])} className={inputCls}>
                <option value="Nouvelles">Nouvelles</option>
                <option value="Méditations">Méditations</option>
                <option value="Articles Spirituels">Articles Spirituels</option>
                <option value="Témoignages">Témoignages</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Auteur</label>
              <input type="text" value={pAuthor} onChange={(e) => setPAuthor(e.target.value)} className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <ImageUploadField
                label="Image de couverture"
                value={pImage}
                onChange={setPImage}
                onError={(m) => onNotify('error', 'Erreur image', m)}
                onSuccess={(m) => onNotify('success', 'Image importée', m)}
              />
            </div>
          </div>
          <input type="text" placeholder="Résumé court (extrait)" value={pExcerpt} onChange={(e) => setPExcerpt(e.target.value)} className={inputCls} />
          <textarea rows={4} required placeholder="Contenu complet de l’actualité..." value={pContent} onChange={(e) => setPContent(e.target.value)} className={inputCls} />
          <label className="inline-flex items-center gap-2 text-sm text-[#3f342e] dark:text-[#d7ccc3]">
            <input type="checkbox" checked={pFeatured} onChange={(e) => setPFeatured(e.target.checked)} className="accent-[#c62828]" />
            <span>Mettre « À la Une »</span>
          </label>
          <div>
            <button
              type="submit"
              disabled={savingPost}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white font-bold text-sm disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>{savingPost ? 'Publication...' : 'Publier l’actualité'}</span>
            </button>
          </div>
        </form>

        <div className="divide-y divide-[#e8dfd4] dark:divide-[#241f1c] rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] overflow-hidden">
          {posts.map((post) => (
            <div key={post.id} className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={resolveImageUrl(post.image, 'concert')}
                  alt={post.title}
                  className="w-14 h-10 rounded-lg object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-headline text-sm font-bold text-[#1f1916] dark:text-[#f7f2ec] truncate">
                    {post.title}
                  </p>
                  <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">
                    {post.category} · {post.date} {post.isFeatured ? '· À la Une' : ''}
                  </p>
                </div>
              </div>
              <button
                onClick={() => onRequestDelete('post', post.id, post.title)}
                className="p-2 rounded-lg text-[#c62828] hover:bg-[#c62828]/10 shrink-0"
                title="Supprimer définitivement"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
