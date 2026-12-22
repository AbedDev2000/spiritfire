export type NavTab = 
  | 'home'
  | 'music'
  | 'about'
  | 'levites'
  | 'gallery'
  | 'blog'
  | 'agenda'
  | 'shop'
  | 'member'
  | 'admin';

export interface SongTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  year: number;
  duration: string;
  durationSeconds?: number;
  coverImage: string;
  lyrics: string;
  audioUrl?: string;
  audioFileName?: string;
  audioFileSize?: string;
  isSingle?: boolean;
  youtubeUrl?: string;
  spotifyUrl?: string;
  appleMusicUrl?: string;
  publishedAt?: string;
}

export interface Album {
  id: string;
  title: string;
  year: number;
  type: 'Album Studio' | 'Album Live' | 'EP';
  coverImage: string;
  tracksCount: number;
  spotifyUrl?: string;
  youtubeUrl?: string;
}

export interface VideoClip {
  id: string;
  title: string;
  category: string;
  duration: string;
  views: string;
  thumbnail: string;
  videoUrl?: string;
  description: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: string;
  date: string;
  image: string;
  location: string;
  description?: string;
  uploadedAt?: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  bio: string;
  image: string;
  category: 'Direction' | 'Soliste' | 'Musiciens' | 'Technique';
}

export interface EventItem {
  id: string;
  day: string;
  month: string;
  date?: string;
  title: string;
  tag: 'Concert' | 'Prière' | 'Répétition' | 'Veillée';
  time: string;
  location: string;
  description: string;
  registeredCount: number;
  maxSeats: number;
  isRegistered?: boolean;
  image?: string;
  isNew?: boolean;
  isUpdated?: boolean;
  updateNote?: string;
}

export interface ShopProduct {
  id: string;
  title: string;
  subtitle: string;
  category: 'clothing' | 'accessory' | 'music';
  price: number;
  stock: number;
  description: string;
  image: string;
  isFeatured?: boolean;
  badge?: string;
  format?: 'Physical' | 'Digital' | 'Both';
  digitalPrice?: number;
}

export interface CartItem {
  product: ShopProduct;
  quantity: number;
  selectedFormat?: 'Physical' | 'Digital';
}

export interface BlogPost {
  id: string;
  title: string;
  category: 'Méditations' | 'Articles Spirituels' | 'Témoignages' | 'Nouvelles';
  excerpt: string;
  content: string;
  date: string;
  readTime: string;
  author: string;
  authorRole: string;
  image: string;
  views: number;
  likes: number;
  isFeatured?: boolean;
}

export const LEVITE_ROLES = [
  'Chantre',
  'Instrumentiste',
  'Coordo',
  'Chargé de matériel',
  'Ingé son',
  'Photographe',
  'Vidéaste',
  'Designer',
  'Community manager',
  'Chargé de communication',
  'Secrétaire',
  'Trésorière',
  'Caissière',
  'Chargé des relations publiques',
  'DT',
  'DA',
  'Président fondateur',
  'Promoteur',
] as const;

export type LeviteRole = typeof LEVITE_ROLES[number] | string;

export interface CommunityMember {
  id: string;
  name: string;
  firstName?: string;
  lastName?: string;
  email: string;
  password?: string;
  role: LeviteRole;
  pupitre?: string;
  section?: string;
  department: 'Louange' | 'Coordination' | 'Technique' | 'Pastorale' | 'Communication' | 'Administration' | string;
  avatar: string;
  phone?: string;
  activeSince: string;
  isOnline: boolean;
  status: 'Engagé' | 'Leader' | 'Membre' | 'En attente' | 'Suspendu';
  approvalStatus: 'approved' | 'pending' | 'rejected';
  registrationDate?: string;
  approvedAt?: string;
  approvedBy?: string;
  rejectionReason?: string;
  bio?: string;
}

export interface InternalDoc {
  id: string;
  title: string;
  category: string;
  description: string;
  fileSize: string;
  icon: string;
}

export interface Rehearsal {
  id: string;
  title: string;
  date: string;
  time: string;
  isMandatory: boolean;
  location: string;
  status: 'upcoming' | 'completed';
  type?: string;
  startTime?: string;
  endTime?: string;
}

export interface TrainingResource {
  id: string;
  title: string;
  type: 'video' | 'pdf' | 'audio';
  duration: string;
  description: string;
  moduleNumber?: number;
}

export type LeviteResourceType =
  | 'partition'
  | 'grille'
  | 'lyrics_composition'
  | 'lyrics_interpretation'
  | 'audio'
  | 'video'
  | 'youtube';

export type LeviteResourceMediaKind = 'pdf' | 'audio' | 'video' | 'youtube';
export type LeviteResourceAudience = 'Tous' | 'Chantre' | 'Instrumentiste' | 'Direction';

export interface LeviteResource {
  id: string;
  title: string;
  resourceType: LeviteResourceType;
  mediaKind: LeviteResourceMediaKind;
  targetAudience: LeviteResourceAudience;
  songKey?: string | null;
  description: string;
  fileUrl?: string | null;
  streamUrl?: string | null;
  downloadUrl?: string | null;
  youtubeEmbedUrl?: string | null;
  mediaId?: string | null;
  fileName?: string | null;
  fileSize?: string | null;
  uploadedByName: string;
  uploadedByRole: string;
  createdAt: string;
}

export interface AbsenceReportItem {
  id: string;
  memberId: string;
  memberName: string;
  memberRole: string;
  memberSection: string;
  activityTitle: string;
  absenceDate: string;
  reason: string;
  proofMediaId?: string | null;
  proofFileName?: string | null;
  proofFileSize?: string | null;
  proofUrl?: string | null;
  proofDownloadUrl?: string | null;
  status: 'pending' | 'approved' | 'rejected';
  coordinatorNote?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface ExecutiveReportItem {
  id: string;
  title: string;
  periodType: 'trimestriel' | 'annuel';
  periodLabel: string;
  year: number;
  eventsSummary: string;
  organizationStatus: string;
  progressSummary: string;
  attachmentMediaId?: string | null;
  attachmentFileName?: string | null;
  attachmentFileSize?: string | null;
  attachmentUrl?: string | null;
  attachmentDownloadUrl?: string | null;
  authorName: string;
  authorRole: string;
  status: 'submitted' | 'reviewed';
  promoterFeedback?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface ExecutiveMessageItem {
  id: number;
  senderUid?: string | null;
  senderName: string;
  senderRole: string;
  senderAvatar: string;
  content: string;
  attachmentMediaId?: string | null;
  attachmentFileName?: string | null;
  attachmentMimeType?: string | null;
  attachmentFileSize?: string | null;
  attachmentUrl?: string | null;
  attachmentDownloadUrl?: string | null;
  createdAt: string;
}

export interface LeviteProfileSummary {
  member: CommunityMember;
  presentCount: number;
  pendingPresentCount: number;
  absenceCount: number;
  justifiedAbsenceCount: number;
  pendingAbsenceCount: number;
  isCoordinator: boolean;
  isPromoter: boolean;
  isExecutiveMember: boolean;
}

export interface PromoterPlatformSnapshot {
  visits: {
    total: number;
    today: number;
    thisMonth: number;
    thisYear: number;
  };
  members: {
    total: number;
    approved: number;
    pending: number;
    rejected: number;
  };
  activities: {
    eventsCount: number;
    rehearsalsCount: number;
    attendancesApproved: number;
    attendancesPending: number;
    absencesTotal: number;
    absencesPending: number;
    reportsTotal: number;
    reportsPendingReview: number;
  };
  platformContent: {
    tracks: number;
    albums: number;
    videos: number;
    galleryPhotos: number;
    blogPosts: number;
    leviteResources: number;
    products: number;
    ordersCount: number;
    revenueFcfa: number;
    contactMessagesCount: number;
  };
  recentEvents: Array<{
    id: string;
    title: string;
    date: string;
    tag: string;
    location: string;
    registeredCount: number;
    maxSeats: number;
  }>;
  recentRehearsals: Array<{
    id: string;
    title: string;
    date: string;
    time: string;
    location: string;
    isMandatory: boolean;
  }>;
  recentOrders: Array<{
    id: string;
    customerName: string;
    totalAmount: number;
    status: string;
    createdAt: string;
  }>;
  recentContacts: Array<{
    id: number;
    name: string;
    email: string;
    subject: string;
    message: string;
    createdAt: string;
  }>;
  memberDirectory: Array<{
    id: string;
    name: string;
    role: string;
    section: string;
    approvalStatus: 'approved' | 'pending' | 'rejected';
    presentCount: number;
    absenceCount: number;
  }>;
}

export type AttendanceStatus = 'pending' | 'approved' | 'rejected';

export interface AttendanceRecord {
  id: string;
  activityId: string;
  activityTitle: string;
  activityType: 'rehearsal' | 'event';
  date: string;
  time: string;
  location: string;
  memberId: string;
  memberName: string;
  memberEmail?: string;
  memberRole: string;
  memberPupitre?: string;
  memberAvatar?: string;
  status: AttendanceStatus;
  declaredAt: string;
  validatedAt?: string;
  validatedBy?: string;
  note?: string;
  adminNote?: string;
}
