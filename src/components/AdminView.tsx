import React, { useEffect, useState } from 'react';
import { LogIn, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import type {
  Album,
  AttendanceRecord,
  BlogPost,
  CommunityMember,
  EventItem,
  GalleryItem,
  ShopProduct,
  SongTrack,
  VideoClip,
} from '../types';
import { api, type AuthUserProfile, type ContactInboxMessage } from '../lib/api';
import { AdminMusicTab } from './admin/AdminMusicTab';
import { AdminContentTab } from './admin/AdminContentTab';
import { AdminMinistryTab } from './admin/AdminMinistryTab';
import { AdminStatsTab } from './admin/AdminStatsTab';
import { ConfirmDeleteModal } from './admin/AdminShared';

type AdminSection = 'stats' | 'music' | 'content' | 'ministry';
type DeleteTargetType =
  | 'track'
  | 'album'
  | 'video'
  | 'gallery'
  | 'post'
  | 'event'
  | 'product'
  | 'member'
  | 'attendance'
  | 'message';

interface AdminViewProps {
  authUser: AuthUserProfile | null;
  onSignIn: () => void;
  onSignOut: () => void;
  tracks: SongTrack[];
  albums: Album[];
  videos: VideoClip[];
  galleryPhotos: GalleryItem[];
  posts: BlogPost[];
  events: EventItem[];
  products: ShopProduct[];
  members: CommunityMember[];
  attendances: AttendanceRecord[];
  platformViews: number;
  coverImage: string;
  onCoverImageUpdated: (url: string) => void;
  onTrackAdded: (t: SongTrack) => void;
  onTrackDeleted: (id: string) => void;
  onAlbumAdded: (a: Album) => void;
  onAlbumDeleted: (id: string) => void;
  onVideoAdded: (v: VideoClip) => void;
  onVideoDeleted: (id: string) => void;
  onPhotoAdded: (p: GalleryItem) => void;
  onPhotoDeleted: (id: string) => void;
  onPostAdded: (p: BlogPost) => void;
  onPostDeleted: (id: string) => void;
  onEventAdded: (e: EventItem) => void;
  onEventDeleted: (id: string) => void;
  onProductAdded: (p: ShopProduct) => void;
  onProductUpdated: (p: ShopProduct) => void;
  onProductDeleted: (id: string) => void;
  onMemberUpdated: (m: CommunityMember) => void;
  onMemberDeleted: (id: string) => void;
  onAttendanceUpdated: (a: AttendanceRecord) => void;
  onAttendanceDeleted: (id: string) => void;
  onNotify: (type: 'success' | 'error', title: string, message?: string) => void;
}

export const AdminView: React.FC<AdminViewProps> = ({
  authUser,
  onSignIn,
  onSignOut,
  tracks,
  albums,
  videos,
  galleryPhotos,
  posts,
  events,
  products,
  members,
  attendances,
  platformViews,
  coverImage,
  onCoverImageUpdated,
  onTrackAdded,
  onTrackDeleted,
  onAlbumAdded,
  onAlbumDeleted,
  onVideoAdded,
  onVideoDeleted,
  onPhotoAdded,
  onPhotoDeleted,
  onPostAdded,
  onPostDeleted,
  onEventAdded,
  onEventDeleted,
  onProductAdded,
  onProductUpdated,
  onProductDeleted,
  onMemberUpdated,
  onMemberDeleted,
  onAttendanceUpdated,
  onAttendanceDeleted,
  onNotify,
}) => {
  const [section, setSection] = useState<AdminSection>('music');
  const [messages, setMessages] = useState<ContactInboxMessage[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<{
    type: DeleteTargetType;
    id: string;
    title: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isAdmin = authUser?.role === 'admin';

  useEffect(() => {
    if (!isAdmin) return;
    api.admin
      .fetchMessages()
      .then((res) => setMessages(res.messages))
      .catch(() => {});
  }, [isAdmin]);

  if (!authUser) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#c62828]/12 text-[#c62828] dark:text-[#f2be22] flex items-center justify-center">
          <ShieldCheck className="w-7 h-7" />
        </div>
        <h1 className="font-headline text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
          Administration Spirit Fire
        </h1>
        <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] leading-relaxed">
          Connectez-vous avec votre compte Google administrateur pour publier des chants, gérer la galerie, les actualités et supprimer définitivement des éléments.
        </p>
        <button
          onClick={onSignIn}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white font-bold text-sm"
        >
          <LogIn className="w-4 h-4" />
          <span>Se connecter avec Google</span>
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#c62828]/12 text-[#c62828] flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="font-headline text-2xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
          Accès réservé
        </h1>
        <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0]">
          Le compte <strong>{authUser.email}</strong> ne dispose pas des droits d’administration du ministère.
        </p>
        <button
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#d8ccc0] dark:border-[#302823] text-sm font-semibold"
        >
          <LogOut className="w-4 h-4" />
          <span>Changer de compte</span>
        </button>
      </div>
    );
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const { type, id, title } = deleteTarget;
      switch (type) {
        case 'track':
          await api.admin.deleteTrack(id);
          onTrackDeleted(id);
          break;
        case 'album':
          await api.admin.deleteAlbum(id);
          onAlbumDeleted(id);
          break;
        case 'video':
          await api.admin.deleteVideo(id);
          onVideoDeleted(id);
          break;
        case 'gallery':
          await api.admin.deleteGalleryPhoto(id);
          onPhotoDeleted(id);
          break;
        case 'post':
          await api.admin.deletePost(id);
          onPostDeleted(id);
          break;
        case 'event':
          await api.admin.deleteEvent(id);
          onEventDeleted(id);
          break;
        case 'product':
          await api.admin.deleteProduct(id);
          onProductDeleted(id);
          break;
        case 'member':
          await api.admin.deleteMember(id);
          onMemberDeleted(id);
          break;
        case 'attendance':
          await api.admin.deleteAttendance(id);
          onAttendanceDeleted(id);
          break;
        case 'message':
          await api.admin.deleteMessage(Number(id));
          setMessages((prev) => prev.filter((m) => String(m.id) !== id));
          break;
      }
      onNotify('success', 'Suppression définitive', `"${title}" a été retiré de la base.`);
      setDeleteTarget(null);
    } catch (err) {
      onNotify('error', 'Suppression impossible', err instanceof Error ? err.message : undefined);
    } finally {
      setDeleting(false);
    }
  };

  const pendingMembers = members.filter((m) => m.approvalStatus === 'pending').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#e8dfd4] dark:border-[#241f1c] pb-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#c62828] dark:text-[#f2be22]">
            Administration
          </p>
          <h1 className="font-headline text-3xl font-bold text-[#1f1916] dark:text-[#f7f2ec] mt-1">
            Gestion du Ministère
          </h1>
          <p className="text-xs text-[#6e5f56] dark:text-[#a8988d] mt-1">
            Connecté en tant que {authUser.email}
          </p>
        </div>
        <button
          onClick={onSignOut}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#d8ccc0] dark:border-[#302823] text-xs font-semibold hover:bg-[#f0e8dd] dark:hover:bg-[#1f1a17]"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Déconnexion</span>
        </button>
      </header>

      {/* Clean KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="p-4 rounded-xl bg-[#f3ede4] dark:bg-[#171412]">
          <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">Chants publiés</p>
          <p className="font-headline text-2xl font-bold mt-1">{tracks.length}</p>
        </div>
        <div className="p-4 rounded-xl bg-[#f3ede4] dark:bg-[#171412]">
          <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">Photos & Actualités</p>
          <p className="font-headline text-2xl font-bold mt-1">{galleryPhotos.length + posts.length}</p>
        </div>
        <div className="p-4 rounded-xl bg-[#f3ede4] dark:bg-[#171412]">
          <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">Membres en attente</p>
          <p className="font-headline text-2xl font-bold mt-1 text-[#c62828] dark:text-[#f2be22]">{pendingMembers}</p>
        </div>
        <div className="p-4 rounded-xl bg-[#f3ede4] dark:bg-[#171412]">
          <p className="text-xs text-[#6e5f56] dark:text-[#a8988d]">Visites globales</p>
          <p className="font-headline text-2xl font-bold mt-1">{platformViews}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#e8dfd4] dark:border-[#241f1c] pb-3">
        {[
          { id: 'stats', label: 'Statistiques' },
          { id: 'music', label: 'Chants & Musique' },
          { id: 'content', label: 'Couverture, Galerie & Actualités' },
          { id: 'ministry', label: 'Événements, Membres & Boutique' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSection(tab.id as AdminSection)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              section === tab.id
                ? 'bg-[#c62828] text-white'
                : 'text-[#4f433b] dark:text-[#c7bab0] hover:bg-[#f0e8dd] dark:hover:bg-[#1f1a17]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {section === 'stats' && <AdminStatsTab />}

      {section === 'music' && (
        <AdminMusicTab
          tracks={tracks}
          albums={albums}
          videos={videos}
          onTrackAdded={onTrackAdded}
          onAlbumAdded={onAlbumAdded}
          onVideoAdded={onVideoAdded}
          onRequestDelete={(type, id, title) => setDeleteTarget({ type, id, title })}
          onNotify={onNotify}
        />
      )}

      {section === 'content' && (
        <AdminContentTab
          coverImage={coverImage}
          onCoverImageUpdated={onCoverImageUpdated}
          galleryPhotos={galleryPhotos}
          posts={posts}
          onPhotoAdded={onPhotoAdded}
          onPostAdded={onPostAdded}
          onRequestDelete={(type, id, title) => setDeleteTarget({ type, id, title })}
          onNotify={onNotify}
        />
      )}

      {section === 'ministry' && (
        <AdminMinistryTab
          events={events}
          products={products}
          members={members}
          attendances={attendances}
          messages={messages}
          onEventAdded={onEventAdded}
          onProductAdded={onProductAdded}
          onProductStockUpdated={onProductUpdated}
          onMemberUpdated={onMemberUpdated}
          onAttendanceUpdated={onAttendanceUpdated}
          onRequestDelete={(type, id, title) => setDeleteTarget({ type, id, title })}
          onNotify={onNotify}
        />
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Supprimer définitivement ?"
        description={
          deleteTarget
            ? `« ${deleteTarget.title} » sera effacé de manière définitive et ne réapparaîtra plus après actualisation.`
            : ''
        }
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
