import React, { useCallback, useEffect, useState } from 'react';
import { Flame, Globe, Loader2, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type {
  Album,
  AttendanceRecord,
  BlogPost,
  CartItem,
  CommunityMember,
  EventItem,
  GalleryItem,
  InternalDoc,
  NavTab,
  Rehearsal,
  ShopProduct,
  SongTrack,
  TeamMember,
  TrainingResource,
  VideoClip,
} from './types';
import {
  auth,
  logOut,
  onAuthStateChanged,
  signInWithGoogle,
} from './lib/firebase';
import { api, type AuthUserProfile, type BlogCommentItem } from './lib/api';
import { LOGO_URL } from './lib/mediaAssets';
import { CONTACT_INFO } from './lib/contact';
import { formatFCFA } from './lib/format';
import { audioEngine } from './utils/audioPlayer';
import { useToast } from './context/ToastContext';
import { TopNavBar } from './components/TopNavBar';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { HomeView } from './components/HomeView';
import { MusicMinistryView } from './components/MusicMinistryView';
import { GalleryView } from './components/GalleryView';
import { BlogView } from './components/BlogView';
import { AgendaContactView } from './components/AgendaContactView';
import { ShopView } from './components/ShopView';
import { AboutTeamView } from './components/AboutTeamView';
import { LevitesVisionView } from './components/LevitesVisionView';
import { MemberView } from './components/MemberView';
import { AdminView } from './components/AdminView';
import { CartDrawer } from './components/CartDrawer';
import { BookingModal } from './components/BookingModal';
import { DonationModal } from './components/DonationModal';
import { VideoPlayerModal } from './components/VideoPlayerModal';

function getGuestKey(): string {
  try {
    const key = 'spiritfire_guest_key';
    let existing = localStorage.getItem(key);
    if (!existing) {
      existing = `guest-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return 'guest-anon';
  }
}

export default function App() {
  const toast = useToast();

  // Navigation & Theme (only UI theme preference uses localStorage)
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('spiritfire_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
    }
    try {
      localStorage.setItem('spiritfire_theme', theme);
    } catch {}
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  // Auth State (Firebase)
  const [authUser, setAuthUser] = useState<AuthUserProfile | null>(null);
  const [linkedMember, setLinkedMember] = useState<CommunityMember | null>(null);

  // PostgreSQL-backed Data State
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tracks, setTracks] = useState<SongTrack[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [videos, setVideos] = useState<VideoClip[]>([]);
  const [galleryPhotos, setGalleryPhotos] = useState<GalleryItem[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const [blogComments, setBlogComments] = useState<Record<string, BlogCommentItem[]>>({});
  const [rehearsals, setRehearsals] = useState<Rehearsal[]>([]);
  const [internalDocs, setInternalDocs] = useState<InternalDoc[]>([]);
  const [trainingResources, setTrainingResources] = useState<TrainingResource[]>([]);
  const [members, setMembers] = useState<CommunityMember[]>([]);
  const [attendances, setAttendances] = useState<AttendanceRecord[]>([]);
  const [platformViews, setPlatformViews] = useState<number>(0);
  const [coverImage, setCoverImage] = useState<string>('asset:hero');

  // Audio Player State
  const [currentTrack, setCurrentTrack] = useState<SongTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // Cart & Modals
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [donateOpen, setDonateOpen] = useState(false);
  const [activeVideo, setActiveVideo] = useState<VideoClip | null>(null);

  const hydrateFromServer = useCallback(async () => {
    try {
      setLoadError(null);
      const data = await api.fetchBootstrap();
      setTracks(data.tracks);
      setAlbums(data.albums);
      setVideos(data.videos);
      setGalleryPhotos(data.galleryPhotos);
      setTeamMembers(data.teamMembers);
      setEvents(data.events);
      setProducts(data.products);
      setBlogPosts(data.blogPosts);
      setBlogComments(data.blogComments);
      setRehearsals(data.rehearsals);
      setInternalDocs(data.internalDocs);
      setTrainingResources(data.trainingResources);
      setMembers(data.members);
      setAttendances(data.attendances);
      setPlatformViews(data.platformViews);
      setCoverImage(data.coverImage || 'asset:hero');
    } catch (err) {
      console.error('Bootstrap failed:', err);
      setLoadError(err instanceof Error ? err.message : 'Erreur de chargement.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Auth listener -> sync user profile & re-hydrate protected slices
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setAuthUser(null);
        setLinkedMember(null);
        await hydrateFromServer();
        return;
      }
      try {
        const me = await api.fetchMe();
        setAuthUser(me.user);
        setLinkedMember(me.member);
      } catch (err) {
        console.error('Auth sync error:', err);
      } finally {
        await hydrateFromServer();
      }
    });
    return () => unsubscribe();
  }, [hydrateFromServer]);

  // Record initial visit on load
  useEffect(() => {
    api
      .incrementView('home')
      .then((res) => setPlatformViews(res.platformViews))
      .catch(() => {});
  }, []);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      toast.success('Connexion réussie', 'Bienvenue sur Spirit Fire.');
    } catch (err) {
      toast.error('Connexion annulée', err instanceof Error ? err.message : undefined);
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setAuthUser(null);
    setLinkedMember(null);
    toast.info('Déconnecté', 'À très bientôt.');
  };

  const handleNotify = (type: 'success' | 'error', title: string, message?: string) => {
    if (type === 'success') toast.success(title, message);
    else toast.error(title, message);
  };

  // Audio playback
  const handlePlayTrack = (track: SongTrack) => {
    if (currentTrack?.id === track.id) {
      if (isPlaying) {
        audioEngine.stop();
        setIsPlaying(false);
      } else {
        audioEngine.start(track.audioUrl, () => setIsPlaying(false));
        setIsPlaying(true);
        api.recordTrackPlay(track.id);
      }
      return;
    }
    setCurrentTrack(track);
    audioEngine.start(track.audioUrl, () => handleNextTrack(track.id));
    setIsPlaying(true);
    api.recordTrackPlay(track.id);
  };

  const handleNextTrack = (fromId?: string) => {
    if (tracks.length === 0) return;
    const id = fromId || currentTrack?.id;
    const idx = tracks.findIndex((t) => t.id === id);
    const next = tracks[(idx + 1) % tracks.length];
    setCurrentTrack(next);
    audioEngine.start(next.audioUrl, () => handleNextTrack(next.id));
    setIsPlaying(true);
    api.recordTrackPlay(next.id);
  };

  const handlePrevTrack = () => {
    if (tracks.length === 0) return;
    const idx = tracks.findIndex((t) => t.id === currentTrack?.id);
    const prev = tracks[(idx - 1 + tracks.length) % tracks.length];
    setCurrentTrack(prev);
    audioEngine.start(prev.audioUrl, () => handleNextTrack(prev.id));
    setIsPlaying(true);
    api.recordTrackPlay(prev.id);
  };

  const handleClosePlayer = () => {
    audioEngine.stop();
    setIsPlaying(false);
    setCurrentTrack(null);
  };

  // Scroll to top when changing view & record visit event
  const handleSelectTab = (tab: NavTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (tab !== activeTab) {
      api
        .incrementView(tab)
        .then((res) => setPlatformViews(res.platformViews))
        .catch(() => {});
    }
  };

  // Public / Member Actions
  const handleToggleEventRegister = async (eventId: string) => {
    try {
      const { event } = await api.toggleEventRegistration(eventId, getGuestKey());
      setEvents((prev) => prev.map((e) => (e.id === event.id ? event : e)));
      toast.success(
        event.isRegistered ? 'Place réservée' : 'Réservation annulée',
        event.title
      );
    } catch (err) {
      toast.error('Impossible de réserver', err instanceof Error ? err.message : undefined);
    }
  };

  const handleSendMessage = async (payload: { name: string; email: string; subject: string; message: string }) => {
    try {
      await api.sendContactMessage(payload);
      toast.success('Message envoyé', 'La direction vous répondra rapidement.');
    } catch (err) {
      toast.error('Envoi impossible', err instanceof Error ? err.message : undefined);
      throw err;
    }
  };

  const handleLikePost = async (postId: string) => {
    try {
      const { post } = await api.likePost(postId);
      setBlogPosts((prev) => prev.map((p) => (p.id === post.id ? post : p)));
    } catch {
      toast.error('Action impossible');
    }
  };

  const handleViewPost = async (postId: string) => {
    try {
      const { post } = await api.viewPost(postId);
      setBlogPosts((prev) => prev.map((p) => (p.id === post.id ? post : p)));
    } catch {}
  };

  const handleAddComment = async (postId: string, author: string, text: string) => {
    try {
      const { comment } = await api.addComment(postId, author, text);
      setBlogComments((prev) => ({
        ...prev,
        [postId]: [comment, ...(prev[postId] || [])],
      }));
      toast.success('Commentaire publié');
    } catch (err) {
      toast.error('Erreur', err instanceof Error ? err.message : undefined);
    }
  };

  const handleAddToCart = (product: ShopProduct, format: 'Physical' | 'Digital') => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, quantity: Math.min(product.stock, i.quantity + 1) }
            : i
        );
      }
      return [...prev, { product, quantity: 1, selectedFormat: format }];
    });
    setCartOpen(true);
  };

  const handleCheckout = async (customerName: string, customerEmail: string) => {
    try {
      const res = await api.createOrder({
        customerName,
        customerEmail,
        items: cart.map((i) => ({
          productId: i.product.id,
          quantity: i.quantity,
          format: i.selectedFormat || 'Physical',
        })),
      });
      setProducts(res.products);
      setCart([]);
      toast.success('Commande confirmée', `Référence : ${res.orderId} (${formatFCFA(res.totalAmount)})`);
    } catch (err) {
      toast.error('Commande impossible', err instanceof Error ? err.message : undefined);
      throw err;
    }
  };

  const handleRegisterMember = async (payload: {
    name: string;
    email: string;
    role: string;
    pupitre?: string;
    department?: string;
    phone?: string;
    bio?: string;
  }) => {
    try {
      const { member } = await api.registerMember(payload);
      setMembers((prev) => [member, ...prev]);
      toast.success('Demande enregistrée', 'En attente de validation par la direction.');
    } catch (err) {
      toast.error('Inscription impossible', err instanceof Error ? err.message : undefined);
      throw err;
    }
  };

  const handleDeclareAttendance = async (rehearsal: Rehearsal) => {
    try {
      const { attendance } = await api.declareAttendance({
        activityId: rehearsal.id,
        activityTitle: rehearsal.title,
        activityType: 'rehearsal',
        date: rehearsal.date,
        time: rehearsal.time,
        location: rehearsal.location,
      });
      setAttendances((prev) => [attendance, ...prev]);
      toast.success('Présence déclarée', rehearsal.title);
    } catch (err) {
      toast.error('Impossible de déclarer', err instanceof Error ? err.message : undefined);
    }
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const pendingCount = members.filter((m) => m.approvalStatus === 'pending').length;

  return (
    <div className="min-h-screen flex flex-col bg-[#faf7f2] dark:bg-[#100e0d] text-[#1f1916] dark:text-[#f3ede6] transition-colors">
      <TopNavBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        theme={theme}
        onToggleTheme={toggleTheme}
        isAdmin={authUser?.role === 'admin'}
        pendingCount={pendingCount}
      />

      <main className={`flex-1 ${currentTrack ? 'pb-24' : ''}`}>
        {loading ? (
          <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-[#6e5f56] dark:text-[#a8988d]">
            <Loader2 className="w-7 h-7 animate-spin text-[#c62828] dark:text-[#f2be22]" />
            <p className="text-sm font-medium">Chargement de Spirit Fire...</p>
          </div>
        ) : loadError ? (
          <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
            <Flame className="w-9 h-9 mx-auto text-[#c62828]" />
            <h2 className="font-headline text-2xl font-bold">Connexion temporairement indisponible</h2>
            <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0]">{loadError}</p>
            <button
              onClick={hydrateFromServer}
              className="px-6 py-2.5 rounded-lg bg-[#c62828] text-white text-sm font-bold"
            >
              Réessayer
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'home' && (
              <HomeView
                coverImage={coverImage}
                tracks={tracks}
                events={events}
                posts={blogPosts}
                galleryPhotos={galleryPhotos}
                onNavigate={handleSelectTab}
                onPlayTrack={handlePlayTrack}
                onOpenBooking={() => setBookingOpen(true)}
                onOpenDonate={() => setDonateOpen(true)}
              />
            )}

            {activeTab === 'music' && (
              <MusicMinistryView
                tracks={tracks}
                albums={albums}
                videos={videos}
                currentTrack={currentTrack}
                isPlaying={isPlaying}
                onPlayTrack={handlePlayTrack}
                onOpenVideo={(v) => setActiveVideo(v)}
              />
            )}

            {activeTab === 'gallery' && <GalleryView photos={galleryPhotos} />}

            {activeTab === 'blog' && (
              <BlogView
                posts={blogPosts}
                commentsMap={blogComments}
                onLikePost={handleLikePost}
                onViewPost={handleViewPost}
                onAddComment={handleAddComment}
              />
            )}

            {activeTab === 'agenda' && (
              <AgendaContactView
                events={events}
                onToggleRegister={handleToggleEventRegister}
                onSendMessage={handleSendMessage}
              />
            )}

            {activeTab === 'shop' && (
              <ShopView products={products} onAddToCart={handleAddToCart} />
            )}

            {activeTab === 'about' && (
              <AboutTeamView
                teamMembers={teamMembers}
                communityMembers={members}
                onJoinClick={() => handleSelectTab('levites')}
              />
            )}

            {activeTab === 'levites' && (
              <LevitesVisionView onRegisterMember={handleRegisterMember} />
            )}

            {activeTab === 'member' && (
              <MemberView
                authUser={authUser}
                linkedMember={linkedMember}
                rehearsals={rehearsals}
                docs={internalDocs}
                resources={trainingResources}
                attendances={attendances}
                onSignIn={handleSignIn}
                onSignOut={handleSignOut}
                onRegisterMember={handleRegisterMember}
                onAuthSynced={async () => {
                  try {
                    const me = await api.fetchMe();
                    setAuthUser(me.user);
                    setLinkedMember(me.member);
                  } catch {}
                  await hydrateFromServer();
                }}
                onDeclareAttendance={handleDeclareAttendance}
                onNotify={handleNotify}
              />
            )}

            {activeTab === 'admin' && (
              <AdminView
                authUser={authUser}
                onSignIn={handleSignIn}
                onSignOut={handleSignOut}
                tracks={tracks}
                albums={albums}
                videos={videos}
                galleryPhotos={galleryPhotos}
                posts={blogPosts}
                events={events}
                products={products}
                members={members}
                attendances={attendances}
                platformViews={platformViews}
                coverImage={coverImage}
                onCoverImageUpdated={setCoverImage}
                onTrackAdded={(t) => setTracks((prev) => [t, ...prev])}
                onTrackDeleted={(id) => {
                  setTracks((prev) => prev.filter((t) => t.id !== id));
                  if (currentTrack?.id === id) handleClosePlayer();
                }}
                onAlbumAdded={(a) => setAlbums((prev) => [a, ...prev])}
                onAlbumDeleted={(id) => setAlbums((prev) => prev.filter((a) => a.id !== id))}
                onVideoAdded={(v) => setVideos((prev) => [v, ...prev])}
                onVideoDeleted={(id) => setVideos((prev) => prev.filter((v) => v.id !== id))}
                onPhotoAdded={(p) => setGalleryPhotos((prev) => [p, ...prev])}
                onPhotoDeleted={(id) => setGalleryPhotos((prev) => prev.filter((p) => p.id !== id))}
                onPostAdded={(p) => setBlogPosts((prev) => [p, ...prev])}
                onPostDeleted={(id) => setBlogPosts((prev) => prev.filter((p) => p.id !== id))}
                onEventAdded={(e) => setEvents((prev) => [e, ...prev])}
                onEventDeleted={(id) => setEvents((prev) => prev.filter((e) => e.id !== id))}
                onProductAdded={(p) => setProducts((prev) => [p, ...prev])}
                onProductUpdated={(p) => setProducts((prev) => prev.map((x) => (x.id === p.id ? p : x)))}
                onProductDeleted={(id) => setProducts((prev) => prev.filter((p) => p.id !== id))}
                onMemberUpdated={(m) => setMembers((prev) => prev.map((x) => (x.id === m.id ? m : x)))}
                onMemberDeleted={(id) => {
                  setMembers((prev) => prev.filter((m) => m.id !== id));
                  setAttendances((prev) => prev.filter((a) => a.memberId !== id));
                }}
                onAttendanceUpdated={(a) => setAttendances((prev) => prev.map((x) => (x.id === a.id ? a : x)))}
                onAttendanceDeleted={(id) => setAttendances((prev) => prev.filter((a) => a.id !== id))}
                onNotify={handleNotify}
              />
            )}
          </>
        )}
      </main>

      {/* Editorial Footer */}
      <footer className="border-t border-[#e8dfd4] dark:border-[#241f1c] bg-[#f3ede4] dark:bg-[#13100f] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <img src={LOGO_URL} alt="Spirit Fire" className="w-7 h-7 object-contain" />
              <span className="font-headline text-sm font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                COLLECTIF SPIRIT-FIRE — Ministère musical gospel
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-[#5c4f47] dark:text-[#a8988d]">
              <button onClick={() => handleSelectTab('about')} className="hover:text-[#c62828] dark:hover:text-[#f2be22]">À propos</button>
              <button onClick={() => handleSelectTab('levites')} className="hover:text-[#c62828] dark:hover:text-[#f2be22]">Vision Lévites</button>
              <button onClick={() => handleSelectTab('shop')} className="hover:text-[#c62828] dark:hover:text-[#f2be22]">Boutique</button>
              <button onClick={() => setBookingOpen(true)} className="hover:text-[#c62828] dark:hover:text-[#f2be22]">Inviter le groupe</button>
              <button onClick={() => setDonateOpen(true)} className="hover:text-[#c62828] dark:hover:text-[#f2be22]">Soutenir</button>
            </div>
          </div>

          <div className="pt-5 border-t border-[#e2d8cb] dark:border-[#241f1c] flex flex-wrap items-center justify-center sm:justify-between gap-x-6 gap-y-2.5 text-xs text-[#5c4f47] dark:text-[#a8988d]">
            <a href={CONTACT_INFO.emailHref} className="inline-flex items-center gap-1.5 hover:text-[#c62828] dark:hover:text-[#f2be22]">
              <Mail className="w-3.5 h-3.5" />
              <span>{CONTACT_INFO.email}</span>
            </a>
            <a href={CONTACT_INFO.phoneHref} className="inline-flex items-center gap-1.5 hover:text-[#c62828] dark:hover:text-[#f2be22]">
              <Phone className="w-3.5 h-3.5" />
              <span>Tél : {CONTACT_INFO.phone}</span>
            </a>
            <a
              href={CONTACT_INFO.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-[#c62828] dark:hover:text-[#f2be22]"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp : {CONTACT_INFO.whatsapp}</span>
            </a>
            <a
              href={CONTACT_INFO.facebookHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-[#c62828] dark:hover:text-[#f2be22]"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Facebook : {CONTACT_INFO.facebook}</span>
            </a>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              <span>{CONTACT_INFO.location}</span>
            </span>
          </div>
        </div>
      </footer>

      <AudioPlayerBar
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        onTogglePlay={() => {
          if (!currentTrack) return;
          if (isPlaying) {
            audioEngine.stop();
            setIsPlaying(false);
          } else {
            audioEngine.start(currentTrack.audioUrl, () => handleNextTrack(currentTrack.id));
            setIsPlaying(true);
          }
        }}
        onNext={() => handleNextTrack()}
        onPrev={handlePrevTrack}
        onClose={handleClosePlayer}
      />

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={(productId, delta) =>
          setCart((prev) =>
            prev
              .map((i) =>
                i.product.id === productId
                  ? { ...i, quantity: Math.max(1, Math.min(i.product.stock, i.quantity + delta)) }
                  : i
              )
          )
        }
        onRemove={(productId) => setCart((prev) => prev.filter((i) => i.product.id !== productId))}
        onCheckout={handleCheckout}
      />

      <BookingModal
        isOpen={bookingOpen}
        onClose={() => setBookingOpen(false)}
        onSubmitBooking={handleSendMessage}
      />

      <DonationModal
        isOpen={donateOpen}
        onClose={() => setDonateOpen(false)}
        onConfirmDonation={(amount) =>
          toast.success('Merci pour votre générosité', `Promesse de don de ${formatFCFA(amount)} enregistrée.`)
        }
      />

      <VideoPlayerModal video={activeVideo} onClose={() => setActiveVideo(null)} />
    </div>
  );
}
