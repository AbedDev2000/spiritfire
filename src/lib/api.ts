import { authFetch } from './firebase';
import type {
  AbsenceReportItem,
  Album,
  AttendanceRecord,
  BlogPost,
  CommunityMember,
  EventItem,
  ExecutiveMessageItem,
  ExecutiveReportItem,
  GalleryItem,
  InternalDoc,
  LeviteProfileSummary,
  LeviteResource,
  PromoterPlatformSnapshot,
  Rehearsal,
  ShopProduct,
  SongTrack,
  TeamMember,
  TrainingResource,
  VideoClip,
} from '../types';

export interface AuthUserProfile {
  uid: string;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  role: 'admin' | 'member' | string;
}

export interface BlogCommentItem {
  id: number;
  author: string;
  text: string;
  date: string;
}

export interface ContactInboxMessage {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}

export interface RankedTrackStat {
  rank: number;
  trackId: string;
  title: string;
  artist: string;
  album: string;
  coverImage: string;
  plays: number;
  lastPlayedAt: string | null;
}

export interface AdminAnalyticsPayload {
  currentYear: number;
  visits: {
    today: number;
    thisMonth: number;
    thisYear: number;
    total: number;
    dailySeries: Array<{ date: string; label: string; count: number }>;
    monthlySeries: Array<{ month: string; label: string; count: number }>;
    yearlySeries: Array<{ year: string; count: number }>;
    recentVisits: Array<{ id: number; path: string; visitedAt: string }>;
  };
  topTracks: {
    last3Months: RankedTrackStat[];
    last6Months: RankedTrackStat[];
    thisYear: RankedTrackStat[];
  };
}

export interface BootstrapPayload {
  tracks: SongTrack[];
  albums: Album[];
  videos: VideoClip[];
  galleryPhotos: GalleryItem[];
  teamMembers: TeamMember[];
  events: EventItem[];
  products: ShopProduct[];
  blogPosts: BlogPost[];
  blogComments: Record<string, BlogCommentItem[]>;
  rehearsals: Rehearsal[];
  internalDocs: InternalDoc[];
  trainingResources: TrainingResource[];
  members: CommunityMember[];
  attendances: AttendanceRecord[];
  platformViews: number;
  coverImage: string;
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || 'Une erreur est survenue.');
  }
  return data as T;
}

export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Impossible de lire le fichier.'));
      }
    };
    reader.onerror = () => reject(new Error('Erreur de lecture du fichier.'));
    reader.readAsDataURL(file);
  });
}

export const api = {
  async fetchBootstrap(): Promise<BootstrapPayload> {
    const res = await authFetch('/api/bootstrap');
    return parseJson<BootstrapPayload>(res);
  },

  async fetchMe(): Promise<{ user: AuthUserProfile; member: CommunityMember | null }> {
    const res = await authFetch('/api/me');
    return parseJson(res);
  },

  async uploadMedia(file: File): Promise<{
    id: string;
    url: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    sizeLabel: string;
  }> {
    const dataBase64 = await fileToBase64(file);
    const res = await authFetch('/api/media', {
      method: 'POST',
      body: JSON.stringify({
        fileName: file.name,
        mimeType: file.type || (file.name.endsWith('.mp3') ? 'audio/mpeg' : 'application/octet-stream'),
        dataBase64,
      }),
    });
    return parseJson(res);
  },

  async uploadLeviteMedia(file: File): Promise<{
    id: string;
    url: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    sizeLabel: string;
  }> {
    const lower = file.name.toLowerCase();
    const fallbackMime = lower.endsWith('.pdf')
      ? 'application/pdf'
      : lower.endsWith('.mp3')
        ? 'audio/mpeg'
        : lower.endsWith('.wav')
          ? 'audio/wav'
          : lower.endsWith('.m4a')
            ? 'audio/x-m4a'
            : lower.endsWith('.mp4')
              ? 'video/mp4'
              : lower.endsWith('.webm')
                ? 'video/webm'
                : lower.endsWith('.mov')
                  ? 'video/quicktime'
                  : 'application/octet-stream';
    const dataBase64 = await fileToBase64(file);
    const res = await authFetch('/api/media', {
      method: 'POST',
      body: JSON.stringify({
        fileName: file.name,
        mimeType: file.type || fallbackMime,
        dataBase64,
        purpose: 'levite',
      }),
    });
    return parseJson(res);
  },

  async uploadPrivateFile(
    file: File,
    purpose: 'absence_proof' | 'executive'
  ): Promise<{
    id: string;
    url: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    sizeLabel: string;
  }> {
    const lower = file.name.toLowerCase();
    const fallbackMime = lower.endsWith('.pdf')
      ? 'application/pdf'
      : lower.endsWith('.png')
        ? 'image/png'
        : lower.endsWith('.webp')
          ? 'image/webp'
          : lower.endsWith('.jpg') || lower.endsWith('.jpeg')
            ? 'image/jpeg'
            : lower.endsWith('.mp3')
              ? 'audio/mpeg'
              : lower.endsWith('.wav')
                ? 'audio/wav'
                : lower.endsWith('.mp4')
                  ? 'video/mp4'
                  : 'application/octet-stream';
    const dataBase64 = await fileToBase64(file);
    const res = await authFetch('/api/media', {
      method: 'POST',
      body: JSON.stringify({
        fileName: file.name,
        mimeType: file.type || fallbackMime,
        dataBase64,
        purpose,
      }),
    });
    return parseJson(res);
  },

  async incrementView(path: string = 'home'): Promise<{ platformViews: number }> {
    const res = await fetch('/api/metrics/view', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path }),
    });
    return parseJson(res);
  },

  async recordTrackPlay(trackId: string): Promise<void> {
    await fetch(`/api/tracks/${encodeURIComponent(trackId)}/play`, { method: 'POST' }).catch(() => {});
  },

  async sendContactMessage(payload: { name: string; email: string; subject: string; message: string }) {
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseJson<{ success: boolean }>(res);
  },

  async toggleEventRegistration(eventId: string, guestKey: string): Promise<{ event: EventItem }> {
    const res = await authFetch(`/api/events/${encodeURIComponent(eventId)}/register`, {
      method: 'POST',
      body: JSON.stringify({ guestKey }),
    });
    return parseJson(res);
  },

  async likePost(postId: string): Promise<{ post: BlogPost }> {
    const res = await fetch(`/api/posts/${encodeURIComponent(postId)}/like`, { method: 'POST' });
    return parseJson(res);
  },

  async viewPost(postId: string): Promise<{ post: BlogPost }> {
    const res = await fetch(`/api/posts/${encodeURIComponent(postId)}/view`, { method: 'POST' });
    return parseJson(res);
  },

  async addComment(postId: string, author: string, text: string): Promise<{ comment: BlogCommentItem }> {
    const res = await authFetch(`/api/posts/${encodeURIComponent(postId)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ author, text }),
    });
    return parseJson(res);
  },

  async createOrder(payload: {
    customerName?: string;
    customerEmail?: string;
    items: Array<{ productId: string; quantity: number; format: 'Physical' | 'Digital' }>;
  }): Promise<{ orderId: string; totalAmount: number; products: ShopProduct[] }> {
    const res = await authFetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async registerMember(payload: {
    name: string;
    email: string;
    role: string;
    pupitre?: string;
    department?: string;
    phone?: string;
    bio?: string;
  }): Promise<{ member: CommunityMember }> {
    const res = await authFetch('/api/members/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async declareAttendance(payload: {
    activityId: string;
    activityTitle: string;
    activityType: 'rehearsal' | 'event';
    date: string;
    time: string;
    location: string;
    note?: string;
  }): Promise<{ attendance: AttendanceRecord }> {
    const res = await authFetch('/api/attendances', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  // Levite library endpoints (Admin, DT, DA manage; approved Levites read/download)
  levite: {
    async fetchResources(): Promise<{
      canManage: boolean;
      isApproved: boolean;
      memberRole: string | null;
      resources: LeviteResource[];
    }> {
      const res = await authFetch('/api/levite/resources');
      return parseJson(res);
    },
    async createResource(payload: Record<string, unknown>): Promise<{ resource: LeviteResource }> {
      const res = await authFetch('/api/levite/resources', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return parseJson(res);
    },
    async deleteResource(id: string): Promise<{ deletedId: string }> {
      const res = await authFetch(`/api/levite/resources/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      return parseJson(res);
    },
    async fetchProfile(): Promise<{
      profile: LeviteProfileSummary | null;
      isCoordinator: boolean;
      isPromoter: boolean;
      isExecutiveMember: boolean;
    }> {
      const res = await authFetch('/api/levite/profile');
      return parseJson(res);
    },
    async updateProfile(payload: Record<string, unknown>): Promise<{ member: CommunityMember }> {
      const res = await authFetch('/api/levite/profile', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      return parseJson(res);
    },
    async fetchAbsences(): Promise<{ canReview: boolean; absences: AbsenceReportItem[] }> {
      const res = await authFetch('/api/levite/absences');
      return parseJson(res);
    },
    async createAbsence(payload: Record<string, unknown>): Promise<{ absence: AbsenceReportItem }> {
      const res = await authFetch('/api/levite/absences', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return parseJson(res);
    },
    async reviewAbsence(
      id: string,
      status: 'approved' | 'rejected' | 'pending',
      coordinatorNote?: string
    ): Promise<{ absence: AbsenceReportItem }> {
      const res = await authFetch(`/api/levite/absences/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, coordinatorNote }),
      });
      return parseJson(res);
    },
    async deleteAbsence(id: string): Promise<{ deletedId: string }> {
      const res = await authFetch(`/api/levite/absences/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      return parseJson(res);
    },
  },

  // Executive Bureau (Promoteur/Admin, Coordo, DT, DA, Trésorière, Caissière, Communication)
  executive: {
    async fetchOverview(): Promise<{
      permissions: {
        isExecutiveMember: boolean;
        isCoordinator: boolean;
        isPromoter: boolean;
        isPromoterOnly: boolean;
        isAdmin: boolean;
        canWriteReports: boolean;
        canReviewReports: boolean;
        canReviewAbsences: boolean;
        canApproveMembers: boolean;
        roleLabel: string;
      };
      bureauMembers: Array<{ id: string; name: string; role: string; avatar: string }>;
      membersToReview: CommunityMember[];
      platformSnapshot: PromoterPlatformSnapshot | null;
      reports: ExecutiveReportItem[];
      messages: ExecutiveMessageItem[];
      absences: AbsenceReportItem[];
    }> {
      const res = await authFetch('/api/executive/overview');
      return parseJson(res);
    },
    async updateMemberStatus(
      id: string,
      approvalStatus: 'approved' | 'pending' | 'rejected',
      rejectionReason?: string
    ): Promise<{ member: CommunityMember }> {
      const res = await authFetch(`/api/executive/members/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ approvalStatus, rejectionReason }),
      });
      return parseJson(res);
    },
    async createReport(payload: Record<string, unknown>): Promise<{ report: ExecutiveReportItem }> {
      const res = await authFetch('/api/executive/reports', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return parseJson(res);
    },
    async reviewReport(
      id: string,
      status: 'submitted' | 'reviewed',
      promoterFeedback?: string
    ): Promise<{ report: ExecutiveReportItem }> {
      const res = await authFetch(`/api/executive/reports/${encodeURIComponent(id)}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ status, promoterFeedback }),
      });
      return parseJson(res);
    },
    async deleteReport(id: string): Promise<{ deletedId: string }> {
      const res = await authFetch(`/api/executive/reports/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      return parseJson(res);
    },
    async sendMessage(payload: Record<string, unknown>): Promise<{ message: ExecutiveMessageItem }> {
      const res = await authFetch('/api/executive/messages', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return parseJson(res);
    },
    async deleteMessage(id: number): Promise<{ deletedId: number }> {
      const res = await authFetch(`/api/executive/messages/${id}`, {
        method: 'DELETE',
      });
      return parseJson(res);
    },
  },

  // Admin endpoints
  admin: {
    async createTrack(payload: Record<string, unknown>): Promise<{ track: SongTrack }> {
      const res = await authFetch('/api/admin/tracks', { method: 'POST', body: JSON.stringify(payload) });
      return parseJson(res);
    },
    async deleteTrack(id: string): Promise<{ deletedId: string }> {
      const res = await authFetch(`/api/admin/tracks/${encodeURIComponent(id)}`, { method: 'DELETE' });
      return parseJson(res);
    },
    async createAlbum(payload: Record<string, unknown>): Promise<{ album: Album }> {
      const res = await authFetch('/api/admin/albums', { method: 'POST', body: JSON.stringify(payload) });
      return parseJson(res);
    },
    async deleteAlbum(id: string): Promise<{ deletedId: string }> {
      const res = await authFetch(`/api/admin/albums/${encodeURIComponent(id)}`, { method: 'DELETE' });
      return parseJson(res);
    },
    async createVideo(payload: Record<string, unknown>): Promise<{ video: VideoClip }> {
      const res = await authFetch('/api/admin/videos', { method: 'POST', body: JSON.stringify(payload) });
      return parseJson(res);
    },
    async deleteVideo(id: string): Promise<{ deletedId: string }> {
      const res = await authFetch(`/api/admin/videos/${encodeURIComponent(id)}`, { method: 'DELETE' });
      return parseJson(res);
    },
    async createGalleryPhoto(payload: Record<string, unknown>): Promise<{ photo: GalleryItem }> {
      const res = await authFetch('/api/admin/gallery', { method: 'POST', body: JSON.stringify(payload) });
      return parseJson(res);
    },
    async deleteGalleryPhoto(id: string): Promise<{ deletedId: string }> {
      const res = await authFetch(`/api/admin/gallery/${encodeURIComponent(id)}`, { method: 'DELETE' });
      return parseJson(res);
    },
    async createPost(payload: Record<string, unknown>): Promise<{ post: BlogPost }> {
      const res = await authFetch('/api/admin/posts', { method: 'POST', body: JSON.stringify(payload) });
      return parseJson(res);
    },
    async updatePost(id: string, payload: Record<string, unknown>): Promise<{ post: BlogPost }> {
      const res = await authFetch(`/api/admin/posts/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) });
      return parseJson(res);
    },
    async deletePost(id: string): Promise<{ deletedId: string }> {
      const res = await authFetch(`/api/admin/posts/${encodeURIComponent(id)}`, { method: 'DELETE' });
      return parseJson(res);
    },
    async createEvent(payload: Record<string, unknown>): Promise<{ event: EventItem }> {
      const res = await authFetch('/api/admin/events', { method: 'POST', body: JSON.stringify(payload) });
      return parseJson(res);
    },
    async deleteEvent(id: string): Promise<{ deletedId: string }> {
      const res = await authFetch(`/api/admin/events/${encodeURIComponent(id)}`, { method: 'DELETE' });
      return parseJson(res);
    },
    async createProduct(payload: Record<string, unknown>): Promise<{ product: ShopProduct }> {
      const res = await authFetch('/api/admin/products', { method: 'POST', body: JSON.stringify(payload) });
      return parseJson(res);
    },
    async updateProductStock(id: string, stock: number): Promise<{ product: ShopProduct }> {
      const res = await authFetch(`/api/admin/products/${encodeURIComponent(id)}/stock`, {
        method: 'PATCH',
        body: JSON.stringify({ stock }),
      });
      return parseJson(res);
    },
    async deleteProduct(id: string): Promise<{ deletedId: string }> {
      const res = await authFetch(`/api/admin/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
      return parseJson(res);
    },
    async createMember(payload: Record<string, unknown>): Promise<{ member: CommunityMember }> {
      const res = await authFetch('/api/admin/members', { method: 'POST', body: JSON.stringify(payload) });
      return parseJson(res);
    },
    async fetchAnalytics(): Promise<AdminAnalyticsPayload> {
      const res = await authFetch('/api/admin/analytics');
      return parseJson(res);
    },
    async updateCoverImage(coverImage: string): Promise<{ coverImage: string }> {
      const res = await authFetch('/api/admin/settings/cover', {
        method: 'PUT',
        body: JSON.stringify({ coverImage }),
      });
      return parseJson(res);
    },
    async updateMemberStatus(
      id: string,
      approvalStatus: 'approved' | 'pending' | 'rejected',
      rejectionReason?: string
    ): Promise<{ member: CommunityMember }> {
      const res = await authFetch(`/api/admin/members/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ approvalStatus, rejectionReason }),
      });
      return parseJson(res);
    },
    async deleteMember(id: string): Promise<{ deletedId: string }> {
      const res = await authFetch(`/api/admin/members/${encodeURIComponent(id)}`, { method: 'DELETE' });
      return parseJson(res);
    },
    async updateAttendance(
      id: string,
      status: 'approved' | 'rejected' | 'pending',
      adminNote?: string
    ): Promise<{ attendance: AttendanceRecord }> {
      const res = await authFetch(`/api/admin/attendances/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, adminNote }),
      });
      return parseJson(res);
    },
    async deleteAttendance(id: string): Promise<{ deletedId: string }> {
      const res = await authFetch(`/api/admin/attendances/${encodeURIComponent(id)}`, { method: 'DELETE' });
      return parseJson(res);
    },
    async createRehearsal(payload: Record<string, unknown>): Promise<{ rehearsal: Rehearsal }> {
      const res = await authFetch('/api/admin/rehearsals', { method: 'POST', body: JSON.stringify(payload) });
      return parseJson(res);
    },
    async deleteRehearsal(id: string): Promise<{ deletedId: string }> {
      const res = await authFetch(`/api/admin/rehearsals/${encodeURIComponent(id)}`, { method: 'DELETE' });
      return parseJson(res);
    },
    async createTeamMember(payload: Record<string, unknown>): Promise<{ teamMember: TeamMember }> {
      const res = await authFetch('/api/admin/team', { method: 'POST', body: JSON.stringify(payload) });
      return parseJson(res);
    },
    async deleteTeamMember(id: string): Promise<{ deletedId: string }> {
      const res = await authFetch(`/api/admin/team/${encodeURIComponent(id)}`, { method: 'DELETE' });
      return parseJson(res);
    },
    async fetchMessages(): Promise<{ messages: ContactInboxMessage[] }> {
      const res = await authFetch('/api/admin/messages');
      return parseJson(res);
    },
    async deleteMessage(id: number): Promise<{ deletedId: number }> {
      const res = await authFetch(`/api/admin/messages/${id}`, { method: 'DELETE' });
      return parseJson(res);
    },
  },
};
