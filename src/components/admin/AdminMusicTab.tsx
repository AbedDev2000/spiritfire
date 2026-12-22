import React, { useRef, useState } from 'react';
import { Disc3, ExternalLink, Music, Plus, Trash2, Upload } from 'lucide-react';
import type { Album, SongTrack, VideoClip } from '../../types';
import { api } from '../../lib/api';
import { resolveImageUrl, sanitizeExternalUrl } from '../../lib/mediaAssets';
import { ImageUploadField, inputCls, labelCls } from './AdminShared';

interface AdminMusicTabProps {
  tracks: SongTrack[];
  albums: Album[];
  videos: VideoClip[];
  onTrackAdded: (t: SongTrack) => void;
  onAlbumAdded: (a: Album) => void;
  onVideoAdded: (v: VideoClip) => void;
  onRequestDelete: (type: 'track' | 'album' | 'video', id: string, title: string) => void;
  onNotify: (type: 'success' | 'error', title: string, message?: string) => void;
}

export const AdminMusicTab: React.FC<AdminMusicTabProps> = ({
  tracks,
  albums,
  videos,
  onTrackAdded,
  onAlbumAdded,
  onVideoAdded,
  onRequestDelete,
  onNotify,
}) => {
  const audioInputRef = useRef<HTMLInputElement>(null);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [savingTrack, setSavingTrack] = useState(false);

  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('Spirit Fire');
  const [album, setAlbum] = useState('Single');
  const [year, setYear] = useState(new Date().getFullYear());
  const [duration, setDuration] = useState('4:00');
  const [coverImage, setCoverImage] = useState('asset:album');
  const [lyrics, setLyrics] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [audioMediaId, setAudioMediaId] = useState('');
  const [audioFileName, setAudioFileName] = useState('');
  const [audioFileSize, setAudioFileSize] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [spotifyUrl, setSpotifyUrl] = useState('');
  const [appleMusicUrl, setAppleMusicUrl] = useState('');

  // Quick album form
  const [albTitle, setAlbTitle] = useState('');
  const [albYear, setAlbYear] = useState(new Date().getFullYear());
  const [albType, setAlbType] = useState<'Album Studio' | 'Album Live' | 'EP'>('Album Studio');
  const [albCover, setAlbCover] = useState('asset:album');

  // Quick video form
  const [vidTitle, setVidTitle] = useState('');
  const [vidCategory, setVidCategory] = useState('Concert Live');
  const [vidDuration, setVidDuration] = useState('5:00');
  const [vidUrl, setVidUrl] = useState('');

  const handleAudioFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAudio(true);
    try {
      const uploaded = await api.uploadMedia(file);
      setAudioUrl(uploaded.url);
      setAudioMediaId(uploaded.id);
      setAudioFileName(uploaded.fileName);
      setAudioFileSize(uploaded.sizeLabel);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '));
      }
      onNotify('success', 'Fichier audio importé', `${uploaded.fileName} (${uploaded.sizeLabel})`);
    } catch (err) {
      onNotify('error', 'Échec d’import audio', err instanceof Error ? err.message : undefined);
    } finally {
      setUploadingAudio(false);
      if (audioInputRef.current) audioInputRef.current.value = '';
    }
  };

  const handlePublishTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTrack(true);
    try {
      const { track } = await api.admin.createTrack({
        title,
        artist,
        album,
        year,
        duration,
        coverImage: coverImage || 'asset:album',
        lyrics,
        audioUrl: audioUrl || null,
        audioMediaId: audioMediaId || null,
        audioFileName: audioFileName || null,
        audioFileSize: audioFileSize || null,
        youtubeUrl: youtubeUrl || null,
        spotifyUrl: spotifyUrl || null,
        appleMusicUrl: appleMusicUrl || null,
        isSingle: album.toLowerCase() === 'single',
      });
      onTrackAdded(track);
      setTitle('');
      setLyrics('');
      setAudioUrl('');
      setAudioMediaId('');
      setAudioFileName('');
      setAudioFileSize('');
      setYoutubeUrl('');
      setSpotifyUrl('');
      setAppleMusicUrl('');
      onNotify('success', 'Chant publié', `"${track.title}" est enregistré dans la base.`);
    } catch (err) {
      onNotify('error', 'Publication impossible', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingTrack(false);
    }
  };

  const handleAddAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { album: created } = await api.admin.createAlbum({
        title: albTitle,
        year: albYear,
        type: albType,
        coverImage: albCover || 'asset:album',
        tracksCount: 0,
      });
      onAlbumAdded(created);
      setAlbTitle('');
      onNotify('success', 'Album ajouté', created.title);
    } catch (err) {
      onNotify('error', 'Erreur', err instanceof Error ? err.message : undefined);
    }
  };

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { video } = await api.admin.createVideo({
        title: vidTitle,
        category: vidCategory,
        duration: vidDuration,
        thumbnail: 'asset:concert',
        videoUrl: vidUrl || null,
      });
      onVideoAdded(video);
      setVidTitle('');
      setVidUrl('');
      onNotify('success', 'Vidéo ajoutée', video.title);
    } catch (err) {
      onNotify('error', 'Erreur', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-10">
      {/* Publish / Import Song Form */}
      <form
        onSubmit={handlePublishTrack}
        className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
              <Music className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
              <span>Publier ou importer un chant</span>
            </h2>
            <p className="text-xs text-[#6e5f56] dark:text-[#a8988d] mt-1">
              Importez un fichier audio depuis votre ordinateur et/ou ajoutez vos liens YouTube, Spotify et Apple Music.
            </p>
          </div>
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,audio/x-m4a,audio/aac,audio/flac"
            onChange={handleAudioFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => audioInputRef.current?.click()}
            disabled={uploadingAudio}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1f1916] dark:bg-[#f2be22] text-white dark:text-[#151210] text-xs font-bold whitespace-nowrap hover:opacity-90 disabled:opacity-60"
          >
            <Upload className="w-4 h-4" />
            <span>{uploadingAudio ? 'Importation en cours...' : 'Importer un audio (PC)'}</span>
          </button>
        </div>

        {audioFileName && (
          <div className="px-4 py-2.5 rounded-lg bg-[#e8f5ee] dark:bg-[#15291e] text-[#14532d] dark:text-[#86efac] text-xs font-semibold flex items-center justify-between">
            <span>Audio prêt : {audioFileName} ({audioFileSize})</span>
            <button
              type="button"
              onClick={() => {
                setAudioUrl('');
                setAudioMediaId('');
                setAudioFileName('');
                setAudioFileSize('');
              }}
              className="underline"
            >
              Retirer
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="sm:col-span-2">
            <label className={labelCls}>Titre du chant *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="Ex: Feu de l’Esprit"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Artiste / Groupe</label>
            <input type="text" value={artist} onChange={(e) => setArtist(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Album / Projet</label>
            <input type="text" value={album} onChange={(e) => setAlbum(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Année</label>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Durée</label>
            <input type="text" value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="4:30" className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <ImageUploadField
              label="Pochette du chant"
              value={coverImage}
              onChange={setCoverImage}
              onError={(m) => onNotify('error', 'Erreur image', m)}
              onSuccess={(m) => onNotify('success', 'Pochette importée', m)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Lien YouTube</label>
            <input
              type="url"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://youtube.com/watch?v=..."
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Lien Spotify</label>
            <input
              type="url"
              value={spotifyUrl}
              onChange={(e) => setSpotifyUrl(e.target.value)}
              placeholder="https://open.spotify.com/track/..."
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Lien Apple Music</label>
            <input
              type="url"
              value={appleMusicUrl}
              onChange={(e) => setAppleMusicUrl(e.target.value)}
              placeholder="https://music.apple.com/..."
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Paroles (optionnel)</label>
          <textarea
            rows={4}
            value={lyrics}
            onChange={(e) => setLyrics(e.target.value)}
            placeholder="Couplet 1..."
            className={inputCls}
          />
        </div>

        <button
          type="submit"
          disabled={savingTrack}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white font-bold text-sm disabled:opacity-60"
        >
          <Plus className="w-4 h-4" />
          <span>{savingTrack ? 'Publication...' : 'Publier le chant'}</span>
        </button>
      </form>

      {/* Published Tracks List */}
      <section className="space-y-4">
        <h3 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec]">
          Chants publiés ({tracks.length})
        </h3>
        {tracks.length === 0 ? (
          <p className="text-sm text-[#6e5f56] dark:text-[#a8988d] py-6">
            Aucun chant publié. Ajoutez votre premier chant ci-dessus.
          </p>
        ) : (
          <div className="divide-y divide-[#e8dfd4] dark:divide-[#241f1c] rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] overflow-hidden">
            {tracks.map((t) => {
              const yt = sanitizeExternalUrl(t.youtubeUrl);
              const sp = sanitizeExternalUrl(t.spotifyUrl);
              return (
                <div key={t.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={resolveImageUrl(t.coverImage, 'album')}
                      alt={t.title}
                      className="w-12 h-12 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-headline text-sm font-bold text-[#1f1916] dark:text-[#f7f2ec] truncate">
                        {t.title}
                      </p>
                      <p className="text-xs text-[#6e5f56] dark:text-[#a8988d] truncate">
                        {t.artist} · {t.album} · {t.year}
                        {t.audioFileName ? ' · Audio intégré' : ''}
                      </p>
                      <div className="flex items-center gap-3 text-[11px] font-semibold mt-0.5">
                        {yt && (
                          <a href={yt} target="_blank" rel="noopener noreferrer" className="text-[#c62828] inline-flex items-center gap-0.5">
                            YouTube <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                        {sp && (
                          <a href={sp} target="_blank" rel="noopener noreferrer" className="text-[#166a3b] dark:text-[#4ade80] inline-flex items-center gap-0.5">
                            Spotify <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => onRequestDelete('track', t.id, t.title)}
                    className="p-2 rounded-lg text-[#c62828] hover:bg-[#c62828]/10 transition-colors shrink-0"
                    title="Supprimer définitivement"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Albums & Videos compact row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-5 space-y-4">
          <h3 className="font-headline text-lg font-bold inline-flex items-center gap-2">
            <Disc3 className="w-4.5 h-4.5 text-[#c62828] dark:text-[#f2be22]" />
            <span>Albums ({albums.length})</span>
          </h3>
          <form onSubmit={handleAddAlbum} className="space-y-3">
            <input type="text" required placeholder="Titre de l’album" value={albTitle} onChange={(e) => setAlbTitle(e.target.value)} className={inputCls} />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" value={albYear} onChange={(e) => setAlbYear(Number(e.target.value))} className={inputCls} />
              <select value={albType} onChange={(e) => setAlbType(e.target.value as 'Album Studio' | 'Album Live' | 'EP')} className={inputCls}>
                <option value="Album Studio">Album Studio</option>
                <option value="Album Live">Album Live</option>
                <option value="EP">EP</option>
              </select>
            </div>
            <ImageUploadField label="Pochette" value={albCover} onChange={setAlbCover} onError={(m) => onNotify('error', 'Erreur', m)} onSuccess={(m) => onNotify('success', 'Importée', m)} />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#1f1916] dark:bg-[#f2be22] text-white dark:text-[#151210] text-xs font-bold">
              Ajouter l’album
            </button>
          </form>
          <div className="divide-y divide-[#e8dfd4] dark:divide-[#241f1c]">
            {albums.map((a) => (
              <div key={a.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                <span className="truncate font-medium">{a.title} ({a.year})</span>
                <button onClick={() => onRequestDelete('album', a.id, a.title)} className="text-[#c62828] p-1">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c] p-5 space-y-4">
          <h3 className="font-headline text-lg font-bold">Vidéos ({videos.length})</h3>
          <form onSubmit={handleAddVideo} className="space-y-3">
            <input type="text" required placeholder="Titre de la vidéo" value={vidTitle} onChange={(e) => setVidTitle(e.target.value)} className={inputCls} />
            <div className="grid grid-cols-2 gap-2">
              <input type="text" placeholder="Catégorie" value={vidCategory} onChange={(e) => setVidCategory(e.target.value)} className={inputCls} />
              <input type="text" placeholder="Durée" value={vidDuration} onChange={(e) => setVidDuration(e.target.value)} className={inputCls} />
            </div>
            <input type="url" placeholder="Lien YouTube / Vimeo" value={vidUrl} onChange={(e) => setVidUrl(e.target.value)} className={inputCls} />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#1f1916] dark:bg-[#f2be22] text-white dark:text-[#151210] text-xs font-bold">
              Ajouter la vidéo
            </button>
          </form>
          <div className="divide-y divide-[#e8dfd4] dark:divide-[#241f1c]">
            {videos.map((v) => (
              <div key={v.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                <span className="truncate font-medium">{v.title}</span>
                <button onClick={() => onRequestDelete('video', v.id, v.title)} className="text-[#c62828] p-1">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
