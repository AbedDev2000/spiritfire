import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Headphones,
  Loader2,
  Lock,
  LogIn,
  Music,
  PlaySquare,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  Video,
  X,
} from 'lucide-react';
import type {
  LeviteResource,
  LeviteResourceAudience,
  LeviteResourceMediaKind,
  LeviteResourceType,
} from '../types';
import { api, type AuthUserProfile } from '../lib/api';
import { sanitizeExternalUrl } from '../lib/mediaAssets';
import { ConfirmDeleteModal, inputCls, labelCls } from './admin/AdminShared';

interface LeviteLibrarySectionProps {
  authUser: AuthUserProfile | null;
  onSignIn: () => void;
  onNotify: (type: 'success' | 'error', title: string, message?: string) => void;
}

const RESOURCE_TYPE_META: Record<
  LeviteResourceType,
  {
    label: string;
    shortLabel: string;
    mediaKind: LeviteResourceMediaKind;
    accept: string;
    maxHint: string;
    category: 'scores' | 'lyrics' | 'audio' | 'video';
  }
> = {
  partition: {
    label: 'Partition (PDF)',
    shortLabel: 'Partition',
    mediaKind: 'pdf',
    accept: 'application/pdf,.pdf',
    maxHint: 'PDF (max 15 Mo)',
    category: 'scores',
  },
  grille: {
    label: "Grille d'accords (PDF)",
    shortLabel: 'Grille',
    mediaKind: 'pdf',
    accept: 'application/pdf,.pdf',
    maxHint: 'PDF (max 15 Mo)',
    category: 'scores',
  },
  lyrics_composition: {
    label: 'Paroles — Composition (PDF)',
    shortLabel: 'Paroles (Composition)',
    mediaKind: 'pdf',
    accept: 'application/pdf,.pdf',
    maxHint: 'PDF (max 15 Mo)',
    category: 'lyrics',
  },
  lyrics_interpretation: {
    label: 'Paroles — Interprétation (PDF)',
    shortLabel: 'Paroles (Interprétation)',
    mediaKind: 'pdf',
    accept: 'application/pdf,.pdf',
    maxHint: 'PDF (max 15 Mo)',
    category: 'lyrics',
  },
  audio: {
    label: 'Audio de travail / Démo',
    shortLabel: 'Audio',
    mediaKind: 'audio',
    accept: 'audio/*,.mp3,.wav,.m4a,.ogg,.aac,.flac',
    maxHint: 'MP3, WAV, M4A, OGG (max 15 Mo)',
    category: 'audio',
  },
  video: {
    label: 'Vidéo de répétition',
    shortLabel: 'Vidéo',
    mediaKind: 'video',
    accept: 'video/mp4,video/webm,video/quicktime,video/ogg,.mp4,.webm,.mov,.ogv',
    maxHint: 'MP4, WebM, MOV (max 25 Mo)',
    category: 'video',
  },
  youtube: {
    label: 'Lien YouTube',
    shortLabel: 'YouTube',
    mediaKind: 'youtube',
    accept: '',
    maxHint: 'https://youtube.com/... ou https://youtu.be/...',
    category: 'video',
  },
};

const AUDIENCE_LABELS: Record<LeviteResourceAudience, string> = {
  Tous: 'Tous les Lévites',
  Chantre: 'Chantres',
  Instrumentiste: 'Instrumentistes',
  Direction: 'Direction (Admin / DT / DA)',
};

type CategoryFilter = 'all' | 'scores' | 'lyrics' | 'audio' | 'video';

function getResourceIcon(type: LeviteResourceType) {
  switch (type) {
    case 'partition':
    case 'grille':
      return Music;
    case 'lyrics_composition':
    case 'lyrics_interpretation':
      return FileText;
    case 'audio':
      return Headphones;
    case 'video':
      return Video;
    case 'youtube':
      return PlaySquare;
  }
}

export const LeviteLibrarySection: React.FC<LeviteLibrarySectionProps> = ({
  authUser,
  onSignIn,
  onNotify,
}) => {
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [isApproved, setIsApproved] = useState(false);
  const [memberRole, setMemberRole] = useState<string | null>(null);
  const [resources, setResources] = useState<LeviteResource[]>([]);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [audienceFilter, setAudienceFilter] = useState<'all' | LeviteResourceAudience>('all');
  const [search, setSearch] = useState('');

  // Manager upload form
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [resourceType, setResourceType] = useState<LeviteResourceType>('partition');
  const [targetAudience, setTargetAudience] = useState<LeviteResourceAudience>('Tous');
  const [songKey, setSongKey] = useState('');
  const [description, setDescription] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [uploadedFile, setUploadedFile] = useState<{
    id: string;
    url: string;
    fileName: string;
    sizeLabel: string;
  } | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Viewer modal & delete confirmation
  const [activeViewer, setActiveViewer] = useState<LeviteResource | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LeviteResource | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadLibrary = useCallback(async () => {
    if (!authUser) {
      setResources([]);
      setCanManage(false);
      setIsApproved(false);
      setMemberRole(null);
      setLoadError(null);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.levite.fetchResources();
      setCanManage(data.canManage);
      setIsApproved(data.isApproved);
      setMemberRole(data.memberRole);
      setResources(data.resources);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Erreur de chargement de la bibliothèque.');
    } finally {
      setLoading(false);
    }
  }, [authUser]);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const currentTypeMeta = RESOURCE_TYPE_META[resourceType];

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const uploaded = await api.uploadLeviteMedia(file);
      setUploadedFile({
        id: uploaded.id,
        url: uploaded.url,
        fileName: uploaded.fileName,
        sizeLabel: uploaded.sizeLabel,
      });
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
      }
      onNotify('success', 'Fichier importé', `${uploaded.fileName} (${uploaded.sizeLabel})`);
    } catch (err) {
      onNotify('error', 'Import impossible', err instanceof Error ? err.message : undefined);
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const resetForm = () => {
    setTitle('');
    setSongKey('');
    setDescription('');
    setYoutubeUrl('');
    setUploadedFile(null);
    setTargetAudience('Tous');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const isYoutube = currentTypeMeta.mediaKind === 'youtube';
    if (isYoutube && !youtubeUrl.trim()) {
      onNotify('error', 'Lien requis', 'Veuillez coller un lien YouTube valide.');
      return;
    }
    if (!isYoutube && !uploadedFile) {
      onNotify('error', 'Fichier requis', 'Importez d’abord le document PDF, audio ou vidéo.');
      return;
    }
    setSaving(true);
    try {
      const { resource } = await api.levite.createResource({
        title: title.trim(),
        resourceType,
        mediaKind: currentTypeMeta.mediaKind,
        targetAudience,
        songKey: songKey.trim() || null,
        description: description.trim(),
        fileUrl: isYoutube ? youtubeUrl.trim() : uploadedFile?.url,
        mediaId: isYoutube ? null : uploadedFile?.id,
        fileName: isYoutube ? null : uploadedFile?.fileName,
        fileSize: isYoutube ? null : uploadedFile?.sizeLabel,
      });
      setResources((prev) => [resource, ...prev]);
      resetForm();
      setShowForm(false);
      onNotify('success', 'Ressource ajoutée', `"${resource.title}" est disponible dans l’Espace Lévite.`);
    } catch (err) {
      onNotify('error', 'Ajout impossible', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.levite.deleteResource(deleteTarget.id);
      setResources((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      if (activeViewer?.id === deleteTarget.id) setActiveViewer(null);
      onNotify('success', 'Ressource supprimée', `"${deleteTarget.title}" a été retiré définitivement.`);
      setDeleteTarget(null);
    } catch (err) {
      onNotify('error', 'Suppression impossible', err instanceof Error ? err.message : undefined);
    } finally {
      setDeleting(false);
    }
  };

  const filteredResources = useMemo(() => {
    const q = search.trim().toLowerCase();
    return resources.filter((r) => {
      const meta = RESOURCE_TYPE_META[r.resourceType];
      if (categoryFilter !== 'all' && meta?.category !== categoryFilter) return false;
      if (audienceFilter !== 'all' && r.targetAudience !== audienceFilter) return false;
      if (q) {
        const hay = `${r.title} ${r.description} ${r.songKey || ''} ${r.uploadedByName} ${r.fileName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [resources, categoryFilter, audienceFilter, search]);

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#e8dfd4] dark:border-[#241f1c] pb-4">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#c62828] dark:text-[#f2be22]">
            Bibliothèque de travail
          </p>
          <h2 className="font-headline text-2xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
            Partitions, Grilles, Paroles, Audio & Vidéo
          </h2>
          <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">
            {canManage
              ? `Droits de gestion actifs (${memberRole || 'Direction'}) — vous pouvez ajouter et supprimer les fichiers.`
              : memberRole
                ? `Accès lecture & téléchargement (${memberRole}).`
                : 'Réservé aux membres validés du Collectif Spirit-Fire (Admin, DT, DA, Chantres, Instrumentistes).'}
          </p>
        </div>

        {canManage && (
          <button
            onClick={() => setShowForm((v) => !v)}
            className="self-start sm:self-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-sm font-bold transition-colors"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showForm ? 'Fermer le formulaire' : 'Ajouter une ressource'}</span>
          </button>
        )}
      </div>

      {/* Unauthenticated state */}
      {!authUser && (
        <div className="rounded-2xl bg-[#f3ede4] dark:bg-[#171412] p-10 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[#c62828]/10 dark:bg-[#f2be22]/15 text-[#c62828] dark:text-[#f2be22] flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
            Contenu réservé aux Lévites
          </h3>
          <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] max-w-md mx-auto">
            Connectez-vous avec votre compte Google approuvé pour lire et télécharger les partitions, grilles d’accords, paroles, fichiers audio, vidéos et liens YouTube.
          </p>
          <button
            onClick={onSignIn}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-sm font-bold"
          >
            <LogIn className="w-4 h-4" />
            <span>Se connecter avec Google</span>
          </button>
        </div>
      )}

      {/* Loading */}
      {authUser && loading && (
        <div className="py-12 flex flex-col items-center justify-center gap-2 text-[#6e5f56] dark:text-[#a8988d]">
          <Loader2 className="w-6 h-6 animate-spin text-[#c62828] dark:text-[#f2be22]" />
          <p className="text-sm">Chargement de la bibliothèque...</p>
        </div>
      )}

      {/* Error */}
      {authUser && !loading && loadError && (
        <div className="rounded-xl bg-[#c62828]/10 border border-[#c62828]/25 p-5 text-sm text-[#c62828] dark:text-[#ff8a80] flex items-center justify-between gap-4">
          <span>{loadError}</span>
          <button onClick={loadLibrary} className="font-bold underline shrink-0">
            Réessayer
          </button>
        </div>
      )}

      {/* Signed in but awaiting approval */}
      {authUser && !loading && !loadError && !isApproved && (
        <div className="rounded-2xl bg-[#f3ede4] dark:bg-[#171412] p-8 text-center space-y-3">
          <Lock className="w-7 h-7 mx-auto text-[#c62828] dark:text-[#f2be22]" />
          <h3 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec]">
            Accès en attente de validation
          </h3>
          <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] max-w-lg mx-auto">
            Votre compte <strong>{authUser.email}</strong> n’est pas encore validé comme Lévite actif. Dès validation de votre rôle (Chantre, Instrumentiste, DT ou DA) par l’administrateur, vous pourrez consulter et télécharger tous les documents ici.
          </p>
        </div>
      )}

      {/* Approved member content */}
      {authUser && !loading && !loadError && isApproved && (
        <div className="space-y-6">
          {/* Add Resource Form (Admin, DT, DA only) */}
          {canManage && showForm && (
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 space-y-4"
            >
              <h3 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                Ajouter un document ou média
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className={labelCls}>Titre *</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ex: Alléluia (Partition complète)"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Type *</label>
                  <select
                    value={resourceType}
                    onChange={(e) => {
                      const next = e.target.value as LeviteResourceType;
                      const prevKind = RESOURCE_TYPE_META[resourceType].mediaKind;
                      const nextKind = RESOURCE_TYPE_META[next].mediaKind;
                      setResourceType(next);
                      if (prevKind !== nextKind) {
                        setUploadedFile(null);
                        setYoutubeUrl('');
                      }
                    }}
                    className={inputCls}
                  >
                    <option value="partition">Partition (PDF)</option>
                    <option value="grille">Grille d’accords (PDF)</option>
                    <option value="lyrics_composition">Paroles — Composition (PDF)</option>
                    <option value="lyrics_interpretation">Paroles — Interprétation (PDF)</option>
                    <option value="audio">Audio de travail (MP3/WAV)</option>
                    <option value="video">Vidéo de répétition (MP4/WebM)</option>
                    <option value="youtube">Lien YouTube</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Destinataires</label>
                  <select
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value as LeviteResourceAudience)}
                    className={inputCls}
                  >
                    <option value="Tous">Tous les Lévites</option>
                    <option value="Chantre">Chantres uniquement</option>
                    <option value="Instrumentiste">Instrumentistes uniquement</option>
                    <option value="Direction">Direction (Admin / DT / DA)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>Tonalité / Tempo (optionnel)</label>
                  <input
                    type="text"
                    value={songKey}
                    onChange={(e) => setSongKey(e.target.value)}
                    placeholder="Ex: Sol majeur · 74 BPM"
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>
                    {currentTypeMeta.mediaKind === 'youtube' ? 'Lien YouTube *' : `Fichier * (${currentTypeMeta.maxHint})`}
                  </label>
                  {currentTypeMeta.mediaKind === 'youtube' ? (
                    <input
                      type="url"
                      required
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className={inputCls}
                    />
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept={currentTypeMeta.accept}
                        onChange={handleFileChange}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingFile}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1f1916] dark:bg-[#2a2420] text-white text-xs font-bold hover:opacity-90 disabled:opacity-60"
                      >
                        {uploadingFile ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Upload className="w-4 h-4" />
                        )}
                        <span>{uploadingFile ? 'Import en cours...' : 'Importer depuis mon appareil'}</span>
                      </button>
                      {uploadedFile && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1b7f46] dark:text-[#4ade80]">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span className="truncate max-w-[260px]">
                            {uploadedFile.fileName} ({uploadedFile.sizeLabel})
                          </span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className={labelCls}>Consignes / Description (optionnel)</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Précisions pour les chantres ou instrumentistes (structure, couplets, nuances...)"
                  className={inputCls}
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={saving || uploadingFile}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-sm font-bold disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  <span>{saving ? 'Publication...' : 'Publier dans l’Espace Lévite'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setShowForm(false);
                  }}
                  className="px-4 py-2.5 rounded-lg border border-[#d8ccc0] dark:border-[#302823] text-sm font-semibold"
                >
                  Annuler
                </button>
              </div>
            </form>
          )}

          {/* Filters */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'all', label: 'Tout' },
                  { id: 'scores', label: 'Partitions & Grilles' },
                  { id: 'lyrics', label: 'Paroles' },
                  { id: 'audio', label: 'Audio' },
                  { id: 'video', label: 'Vidéo & YouTube' },
                ] as Array<{ id: CategoryFilter; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
                    categoryFilter === tab.id
                      ? 'bg-[#c62828] text-white'
                      : 'bg-[#f3ede4] dark:bg-[#171412] text-[#4f433b] dark:text-[#c7bab0] hover:bg-[#e7ddd0] dark:hover:bg-[#221d1a]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              {canManage && (
                <select
                  value={audienceFilter}
                  onChange={(e) => setAudienceFilter(e.target.value as 'all' | LeviteResourceAudience)}
                  className="px-3 py-2 rounded-lg bg-[#faf7f2] dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-xs font-semibold"
                >
                  <option value="all">Tous les publics</option>
                  <option value="Tous">Tous les Lévites</option>
                  <option value="Chantre">Chantres</option>
                  <option value="Instrumentiste">Instrumentistes</option>
                  <option value="Direction">Direction</option>
                </select>
              )}
              <div className="relative">
                <Search className="w-4 h-4 text-[#6e5f56] dark:text-[#9c8d82] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher un chant..."
                  className="w-full sm:w-56 pl-9 pr-3 py-2 rounded-lg bg-[#faf7f2] dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-xs focus:outline-none focus:border-[#c62828]"
                />
              </div>
            </div>
          </div>

          {/* List */}
          {filteredResources.length === 0 ? (
            <div className="rounded-2xl bg-[#f3ede4] dark:bg-[#171412] p-10 text-center space-y-2">
              <FileText className="w-7 h-7 mx-auto text-[#c62828] dark:text-[#f2be22]" />
              <p className="text-sm font-semibold text-[#1f1916] dark:text-[#f7f2ec]">
                Aucune ressource disponible pour ce filtre.
              </p>
              <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">
                {canManage
                  ? 'Cliquez sur « Ajouter une ressource » pour partager une partition, des paroles, un audio, une vidéo ou un lien YouTube.'
                  : 'Les prochains supports ajoutés par l’administration, le DT ou le DA apparaîtront ici.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredResources.map((item) => {
                const meta = RESOURCE_TYPE_META[item.resourceType];
                const Icon = getResourceIcon(item.resourceType);
                const isYoutube = item.mediaKind === 'youtube';
                const safeExternal = sanitizeExternalUrl(item.fileUrl);
                const viewLabel =
                  item.mediaKind === 'pdf'
                    ? 'Lire'
                    : item.mediaKind === 'audio'
                      ? 'Écouter'
                      : 'Regarder';

                return (
                  <article
                    key={item.id}
                    className="p-5 rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="w-11 h-11 rounded-xl bg-[#c62828]/10 dark:bg-[#f2be22]/15 text-[#c62828] dark:text-[#f2be22] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-bold uppercase tracking-wider text-[#c62828] dark:text-[#f2be22]">
                          <span>{meta?.shortLabel || item.resourceType}</span>
                          <span className="text-[#8a7a70]">·</span>
                          <span className="inline-flex items-center gap-1 text-[#6e5f56] dark:text-[#a8988d] normal-case tracking-normal font-semibold">
                            <Users className="w-3 h-3" />
                            {AUDIENCE_LABELS[item.targetAudience] || item.targetAudience}
                          </span>
                          {item.songKey && (
                            <>
                              <span className="text-[#8a7a70]">·</span>
                              <span className="text-[#5c4f47] dark:text-[#cfc3b8] normal-case tracking-normal font-semibold">
                                {item.songKey}
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="font-headline text-base font-bold text-[#1f1916] dark:text-[#f7f2ec] break-words">
                          {item.title}
                        </h3>
                        {item.description && (
                          <p className="text-xs text-[#5c4f47] dark:text-[#b8aaa0] leading-relaxed">
                            {item.description}
                          </p>
                        )}
                        <p className="text-[11px] text-[#7a6b61] dark:text-[#9c8d82] pt-1">
                          Par {item.uploadedByName} ({item.uploadedByRole})
                          {item.fileSize ? ` · ${item.fileSize}` : ''}
                          {' · '}
                          {new Date(item.createdAt).toLocaleDateString('fr-FR', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#eee6dc] dark:border-[#241f1c]">
                      <button
                        onClick={() => setActiveViewer(item)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-xs font-bold transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{viewLabel}</span>
                      </button>

                      {!isYoutube && item.downloadUrl && (
                        <a
                          href={item.downloadUrl}
                          download={item.fileName || undefined}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#f3ede4] dark:bg-[#241f1c] hover:bg-[#e7ddd0] dark:hover:bg-[#302823] text-[#1f1916] dark:text-[#f3ede6] text-xs font-bold transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Télécharger</span>
                        </a>
                      )}

                      {isYoutube && safeExternal && (
                        <a
                          href={safeExternal}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#f3ede4] dark:bg-[#241f1c] hover:bg-[#e7ddd0] dark:hover:bg-[#302823] text-[#1f1916] dark:text-[#f3ede6] text-xs font-bold transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Ouvrir sur YouTube</span>
                        </a>
                      )}

                      {canManage && (
                        <button
                          onClick={() => setDeleteTarget(item)}
                          title="Supprimer définitivement"
                          className="ml-auto p-2 rounded-lg text-[#c62828] hover:bg-[#c62828]/10 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Reader / Player Modal */}
      {activeViewer && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveViewer(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[90vh] bg-white dark:bg-[#191614] border border-[#e6ddd2] dark:border-[#2c2521] rounded-2xl overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 p-5 border-b border-[#e8dfd4] dark:border-[#241f1c]">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#c62828] dark:text-[#f2be22]">
                  {RESOURCE_TYPE_META[activeViewer.resourceType]?.label}
                  {activeViewer.songKey ? ` · ${activeViewer.songKey}` : ''}
                </p>
                <h3 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec] truncate">
                  {activeViewer.title}
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {activeViewer.mediaKind !== 'youtube' && activeViewer.downloadUrl && (
                  <a
                    href={activeViewer.downloadUrl}
                    download={activeViewer.fileName || undefined}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-xs font-bold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Télécharger</span>
                  </a>
                )}
                <button
                  onClick={() => setActiveViewer(null)}
                  className="p-2 rounded-lg hover:bg-[#f2ebe1] dark:hover:bg-[#241f1c]"
                  aria-label="Fermer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-5 bg-[#faf7f2] dark:bg-[#100e0d]">
              {activeViewer.mediaKind === 'pdf' && activeViewer.streamUrl && (
                <div className="space-y-3">
                  <iframe
                    src={activeViewer.streamUrl}
                    title={activeViewer.title}
                    className="w-full h-[65vh] rounded-xl bg-white border border-[#e6ddd2] dark:border-[#2c2521]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6e5f56] dark:text-[#a8988d]">
                    <span>Si l’aperçu PDF ne s’affiche pas sur votre appareil mobile, utilisez les boutons de lecture directe.</span>
                    <a
                      href={activeViewer.streamUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-[#c62828] dark:text-[#f2be22] hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Ouvrir en plein écran</span>
                    </a>
                  </div>
                </div>
              )}

              {activeViewer.mediaKind === 'audio' && activeViewer.streamUrl && (
                <div className="py-10 flex flex-col items-center gap-5">
                  <div className="w-16 h-16 rounded-2xl bg-[#c62828]/12 dark:bg-[#f2be22]/15 text-[#c62828] dark:text-[#f2be22] flex items-center justify-center">
                    <Headphones className="w-8 h-8" />
                  </div>
                  <audio
                    controls
                    src={activeViewer.streamUrl}
                    className="w-full max-w-xl"
                  />
                  {activeViewer.description && (
                    <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] max-w-xl text-center">
                      {activeViewer.description}
                    </p>
                  )}
                </div>
              )}

              {activeViewer.mediaKind === 'video' && activeViewer.streamUrl && (
                <div className="space-y-3">
                  <video
                    controls
                    src={activeViewer.streamUrl}
                    className="w-full max-h-[65vh] rounded-xl bg-black"
                  />
                  {activeViewer.description && (
                    <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0]">
                      {activeViewer.description}
                    </p>
                  )}
                </div>
              )}

              {activeViewer.mediaKind === 'youtube' && activeViewer.youtubeEmbedUrl && (
                <div className="space-y-3">
                  <div className="aspect-video rounded-xl overflow-hidden bg-black">
                    <iframe
                      src={activeViewer.youtubeEmbedUrl}
                      title={activeViewer.title}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                  {activeViewer.description && (
                    <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0]">
                      {activeViewer.description}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Supprimer cette ressource ?"
        description={
          deleteTarget
            ? `« ${deleteTarget.title} » sera effacé définitivement de l’Espace Lévite et de la base de données.`
            : ''
        }
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </section>
  );
};
