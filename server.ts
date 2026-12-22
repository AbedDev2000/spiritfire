import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';
import { desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  absenceReports,
  albums,
  attendances,
  blogComments,
  blogPosts,
  communityMembers,
  contactMessages,
  eventRegistrations,
  events,
  executiveMessages,
  executiveReports,
  galleryPhotos,
  internalDocs,
  leviteResources,
  mediaFiles,
  orderItems,
  orders,
  rehearsals,
  shopProducts,
  siteMetrics,
  siteSettings,
  teamMembers,
  trackPlays,
  tracks,
  trainingResources,
  videos,
  visitEvents,
} from './src/db/schema.ts';
import { ensureInitialSeedOnce } from './src/db/bootstrap.ts';
import { optionalAuth, requireAdmin, requireAuth, type AuthRequest } from './src/middleware/auth.ts';

dotenv.config();

const app = express();
app.set('trust proxy', 1);

// Default strict JSON parser for regular API routes
const jsonSmall = express.json({ limit: '2mb' });
// Larger parser only for authenticated media upload endpoint (up to 25MB raw video base64-encoded)
const jsonMedia = express.json({ limit: '36mb' });

app.use((req, res, next) => {
  if (req.path === '/api/media' && req.method === 'POST') {
    jsonMedia(req, res, next);
  } else {
    jsonSmall(req, res, next);
  }
});

// Safe URL helper: allow only http(s), relative /api/media/*, /assets/*, or asset:* tokens
function sanitizeUrl(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('asset:') ||
    trimmed.startsWith('/api/media/') ||
    trimmed.startsWith('/assets/')
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
}

function extractMediaId(url?: string | null): string | null {
  if (!url) return null;
  const match = /^\/api\/media\/([a-zA-Z0-9_-]+)$/.exec(url.trim());
  return match ? match[1] : null;
}

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const ALLOWED_AUDIO_MIME = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/mp4',
  'audio/aac',
  'audio/flac',
  'audio/webm',
  'audio/x-m4a',
]);

const ALLOWED_PDF_MIME = new Set(['application/pdf']);
const ALLOWED_VIDEO_MIME = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
]);

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_AUDIO_BYTES = 15 * 1024 * 1024;
const MAX_PDF_BYTES = 15 * 1024 * 1024;
const MAX_VIDEO_BYTES = 25 * 1024 * 1024;

// Runtime HMAC secret for short-lived signed Levite media URLs (PDF/audio/video streaming & download)
const LEVITE_TOKEN_SECRET =
  process.env['MEDIA_TOKEN_SECRET'] ||
  process.env['SESSION_SECRET'] ||
  crypto.randomBytes(32).toString('hex');

function createScopedLeviteToken(resourceId: string, uid: string): string {
  const exp = Math.floor(Date.now() / 1000) + 60 * 60; // 1 hour
  const uidEnc = Buffer.from(uid, 'utf8').toString('base64url');
  const payload = `${resourceId}.${uidEnc}.${exp}`;
  const sig = crypto
    .createHmac('sha256', LEVITE_TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  return `${uidEnc}.${exp}.${sig}`;
}

function parseAndVerifyScopedLeviteToken(token: string, resourceId: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [uidEnc, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return null;
  const payload = `${resourceId}.${uidEnc}.${expStr}`;
  const expected = crypto
    .createHmac('sha256', LEVITE_TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    return Buffer.from(uidEnc, 'base64url').toString('utf8');
  } catch {
    return null;
  }
}

function extractYoutubeEmbedUrl(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    let videoId: string | null = null;
    if (host === 'youtu.be') {
      videoId = parsed.pathname.slice(1).split('/')[0] || null;
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (parsed.pathname === '/watch') {
        videoId = parsed.searchParams.get('v');
      } else if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/')[2] || null;
      } else if (parsed.pathname.startsWith('/shorts/') || parsed.pathname.startsWith('/live/')) {
        videoId = parsed.pathname.split('/')[2] || null;
      }
    }
    if (!videoId || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) return null;
    return `https://www.youtube-nocookie.com/embed/${videoId}`;
  } catch {
    return null;
  }
}

function normalizeRoleToken(role?: string | null): string {
  return (role || '').trim().toLowerCase();
}

async function resolveLeviteAccess(
  dbUser: { uid: string; email: string; role: string },
  emailVerified = false
) {
  const isAdmin = dbUser.role === 'admin';
  const byUid = await db
    .select()
    .from(communityMembers)
    .where(eq(communityMembers.userUid, dbUser.uid))
    .limit(1);

  let member = byUid[0] || null;
  if (!member && dbUser.email && emailVerified) {
    const byEmail = await db
      .select()
      .from(communityMembers)
      .where(eq(communityMembers.email, dbUser.email.toLowerCase().trim()))
      .limit(1);
    if (byEmail[0] && (!byEmail[0].userUid || byEmail[0].userUid === dbUser.uid)) {
      member = byEmail[0];
      if (!byEmail[0].userUid) {
        await db
          .update(communityMembers)
          .set({ userUid: dbUser.uid })
          .where(eq(communityMembers.id, byEmail[0].id));
      }
    }
  }

  const isApproved = Boolean(isAdmin || member?.approvalStatus === 'approved');
  const normRole = normalizeRoleToken(member?.role);
  const isManager = Boolean(
    isAdmin || (member?.approvalStatus === 'approved' && (normRole === 'dt' || normRole === 'da'))
  );
  const isCoordinator = Boolean(
    isAdmin ||
      (member?.approvalStatus === 'approved' &&
        (normRole === 'coordo' || normRole.includes('coordonnat')))
  );
  const isPromoter = Boolean(
    isAdmin ||
      (member?.approvalStatus === 'approved' &&
        (normRole === 'promoteur' ||
          normRole.includes('président fondateur') ||
          normRole.includes('president fondateur')))
  );
  const isExecutiveMember = Boolean(
    isAdmin ||
      isManager ||
      isCoordinator ||
      isPromoter ||
      (member?.approvalStatus === 'approved' &&
        (normRole.includes('trésor') ||
          normRole.includes('tresor') ||
          normRole.includes('caiss') ||
          normRole.includes('communication')))
  );
  const effectiveRole = isAdmin ? 'Admin' : member?.role || null;
  const isChantre = normRole.includes('chantre');
  const isInstrumentiste = normRole.includes('instrument') || normRole.includes('music');

  return {
    isAdmin,
    member,
    memberRole: effectiveRole,
    isApproved,
    isManager,
    isCoordinator,
    isPromoter,
    isExecutiveMember,
    canSeeAudience(audience: string): boolean {
      if (isManager || isCoordinator || isPromoter) return true;
      if (!isApproved) return false;
      if (audience === 'Tous') return true;
      if (audience === 'Chantre' && isChantre) return true;
      if (audience === 'Instrumentiste' && isInstrumentiste) return true;
      return false;
    },
  };
}

function sendStoredMedia(
  req: Request,
  res: Response,
  file: { mimeType: string; fileName: string; dataBase64: string },
  opts: { forceDownload: boolean; privateCache: boolean }
) {
  const buffer = Buffer.from(file.dataBase64, 'base64');
  const totalLength = buffer.length;
  const safeFileName = (file.fileName || 'fichier').replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 140);

  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader(
    'Cache-Control',
    opts.privateCache ? 'private, max-age=300' : 'public, max-age=31536000, immutable'
  );
  if (opts.forceDownload) {
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
  } else {
    res.setHeader('Content-Disposition', `inline; filename="${safeFileName}"`);
  }

  const rangeHeader = req.headers.range;
  if (!opts.forceDownload && rangeHeader && (file.mimeType.startsWith('audio/') || file.mimeType.startsWith('video/'))) {
    const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
    if (match) {
      const start = parseInt(match[1], 10);
      const end = match[2] ? Math.min(parseInt(match[2], 10), totalLength - 1) : totalLength - 1;
      if (start >= 0 && start <= end && end < totalLength) {
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${totalLength}`);
        res.setHeader('Content-Length', end - start + 1);
        res.end(buffer.subarray(start, end + 1));
        return;
      }
    }
  }

  res.setHeader('Content-Length', totalLength);
  res.end(buffer);
}

// Validation schemas
const mediaUploadSchema = z.object({
  fileName: z.string().min(1).max(180),
  mimeType: z.string().min(3).max(80),
  dataBase64: z.string().min(1),
  purpose: z.enum(['public', 'levite', 'absence_proof', 'executive']).optional().default('public'),
});

const leviteResourceCreateSchema = z.object({
  title: z.string().trim().min(1).max(180),
  resourceType: z.enum([
    'partition',
    'grille',
    'lyrics_composition',
    'lyrics_interpretation',
    'audio',
    'video',
    'youtube',
  ]),
  mediaKind: z.enum(['pdf', 'audio', 'video', 'youtube']),
  targetAudience: z.enum(['Tous', 'Chantre', 'Instrumentiste', 'Direction']).default('Tous'),
  songKey: z.string().trim().max(80).optional().nullable(),
  description: z.string().trim().max(1500).optional().default(''),
  fileUrl: z.string().max(1000).optional().nullable(),
  mediaId: z.string().max(120).optional().nullable(),
  fileName: z.string().max(200).optional().nullable(),
  fileSize: z.string().max(40).optional().nullable(),
});

const trackCreateSchema = z.object({
  title: z.string().trim().min(1).max(180),
  artist: z.string().trim().min(1).max(140).default('Spirit Fire'),
  album: z.string().trim().min(1).max(140).default('Single'),
  year: z.coerce.number().int().min(1990).max(2100).default(new Date().getFullYear()),
  duration: z.string().trim().min(1).max(20).default('4:00'),
  durationSeconds: z.coerce.number().int().min(1).max(7200).optional(),
  coverImage: z.string().max(1000).optional().default('asset:album'),
  lyrics: z.string().max(20000).optional().default(''),
  audioUrl: z.string().max(1000).optional().nullable(),
  audioMediaId: z.string().max(120).optional().nullable(),
  audioFileName: z.string().max(200).optional().nullable(),
  audioFileSize: z.string().max(40).optional().nullable(),
  isSingle: z.boolean().optional().default(true),
  youtubeUrl: z.string().max(1000).optional().nullable(),
  spotifyUrl: z.string().max(1000).optional().nullable(),
  appleMusicUrl: z.string().max(1000).optional().nullable(),
});

const albumCreateSchema = z.object({
  title: z.string().trim().min(1).max(180),
  year: z.coerce.number().int().min(1990).max(2100),
  type: z.enum(['Album Studio', 'Album Live', 'EP']).default('Album Studio'),
  coverImage: z.string().max(1000).optional().default('asset:album'),
  tracksCount: z.coerce.number().int().min(0).max(200).default(0),
  spotifyUrl: z.string().max(1000).optional().nullable(),
  youtubeUrl: z.string().max(1000).optional().nullable(),
});

const videoCreateSchema = z.object({
  title: z.string().trim().min(1).max(180),
  category: z.string().trim().min(1).max(80).default('Concert Live'),
  duration: z.string().trim().min(1).max(20).default('5:00'),
  views: z.string().trim().max(40).optional().default('0 vue'),
  thumbnail: z.string().max(1000).optional().default('asset:concert'),
  videoUrl: z.string().max(1000).optional().nullable(),
  description: z.string().max(2000).optional().default(''),
});

const galleryCreateSchema = z.object({
  title: z.string().trim().min(1).max(180),
  category: z.string().trim().min(1).max(80).default('Concert Live'),
  date: z.string().trim().min(1).max(60),
  image: z.string().min(1).max(1000),
  location: z.string().trim().min(1).max(180),
  description: z.string().max(1500).optional().default(''),
});

const postCreateSchema = z.object({
  title: z.string().trim().min(1).max(220),
  category: z.enum(['Méditations', 'Articles Spirituels', 'Témoignages', 'Nouvelles']).default('Nouvelles'),
  excerpt: z.string().trim().max(600).optional().default(''),
  content: z.string().trim().min(1).max(30000),
  date: z.string().trim().min(1).max(60).optional(),
  readTime: z.string().trim().max(40).optional().default('3 min de lecture'),
  author: z.string().trim().min(1).max(120).default('Direction Spirit Fire'),
  authorRole: z.string().trim().max(120).optional().default('Ministère Spirit Fire'),
  image: z.string().max(1000).optional().default('asset:concert'),
  isFeatured: z.boolean().optional().default(false),
});

const eventCreateSchema = z.object({
  day: z.string().trim().min(1).max(10),
  month: z.string().trim().min(1).max(20),
  date: z.string().trim().max(30).optional().nullable(),
  title: z.string().trim().min(1).max(180),
  tag: z.enum(['Concert', 'Prière', 'Répétition', 'Veillée']).default('Concert'),
  time: z.string().trim().min(1).max(40),
  location: z.string().trim().min(1).max(200),
  description: z.string().max(2500).optional().default(''),
  maxSeats: z.coerce.number().int().min(1).max(50000).default(150),
  registeredCount: z.coerce.number().int().min(0).max(50000).optional().default(0),
  image: z.string().max(1000).optional().nullable(),
  isNew: z.boolean().optional().default(true),
  isUpdated: z.boolean().optional().default(false),
  updateNote: z.string().max(300).optional().nullable(),
});

const productCreateSchema = z.object({
  title: z.string().trim().min(1).max(180),
  subtitle: z.string().trim().max(240).optional().default(''),
  category: z.enum(['clothing', 'accessory', 'music']).default('clothing'),
  price: z.coerce.number().min(0).max(10000000),
  stock: z.coerce.number().int().min(0).max(100000).default(10),
  description: z.string().max(2500).optional().default(''),
  image: z.string().max(1000).optional().default('asset:hero'),
  isFeatured: z.boolean().optional().default(false),
  badge: z.string().max(60).optional().nullable(),
  format: z.enum(['Physical', 'Digital', 'Both']).optional().default('Physical'),
  digitalPrice: z.coerce.number().min(0).max(10000000).optional().nullable(),
});

const memberCreateSchema = z.object({
  name: z.string().trim().min(2).max(140),
  email: z.string().trim().email().max(180),
  role: z.string().trim().min(1).max(80).default('Chantre'),
  pupitre: z.string().trim().max(100).optional().default(''),
  department: z.string().trim().max(80).optional().default('Louange'),
  phone: z.string().trim().max(40).optional().nullable(),
  bio: z.string().max(1000).optional().nullable(),
  avatar: z.string().max(1000).optional().default(''),
});

const teamCreateSchema = z.object({
  name: z.string().trim().min(2).max(140),
  role: z.string().trim().min(1).max(120),
  bio: z.string().max(1000).optional().default(''),
  image: z.string().max(1000).optional().default(''),
  category: z.enum(['Direction', 'Soliste', 'Musiciens', 'Technique']).default('Direction'),
});

const rehearsalCreateSchema = z.object({
  title: z.string().trim().min(1).max(180),
  date: z.string().trim().min(1).max(60),
  time: z.string().trim().min(1).max(60),
  location: z.string().trim().min(1).max(180),
  isMandatory: z.boolean().optional().default(false),
  status: z.enum(['upcoming', 'completed']).optional().default('upcoming'),
});

const attendanceCreateSchema = z.object({
  activityId: z.string().trim().min(1).max(120),
  activityTitle: z.string().trim().min(1).max(200),
  activityType: z.enum(['rehearsal', 'event']).default('rehearsal'),
  date: z.string().trim().min(1).max(60),
  time: z.string().trim().min(1).max(60),
  location: z.string().trim().min(1).max(180),
  memberId: z.string().trim().min(1).max(120).optional(),
  note: z.string().max(500).optional().nullable(),
});

const contactSchema = z.object({
  name: z.string().trim().min(2).max(140),
  email: z.string().trim().email().max(180),
  subject: z.string().trim().min(2).max(180),
  message: z.string().trim().min(5).max(4000),
});

const orderSchema = z.object({
  customerName: z.string().trim().min(2).max(140).optional(),
  customerEmail: z.string().trim().email().max(180).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1).max(120),
        quantity: z.coerce.number().int().min(1).max(50),
        format: z.enum(['Physical', 'Digital']).default('Physical'),
      })
    )
    .min(1)
    .max(50),
});

function formatBytesLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// Health endpoint (no DB probe on startup)
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Current authenticated user sync
app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const dbUser = req.dbUser!;
    const memberRows = await db
      .select()
      .from(communityMembers)
      .where(eq(communityMembers.userUid, dbUser.uid))
      .limit(1);

    let linkedMember = memberRows[0] || null;
    if (!linkedMember && dbUser.email && req.user?.email_verified === true) {
      const byEmail = await db
        .select()
        .from(communityMembers)
        .where(eq(communityMembers.email, dbUser.email))
        .limit(1);
      if (byEmail[0] && (!byEmail[0].userUid || byEmail[0].userUid === dbUser.uid)) {
        linkedMember = byEmail[0];
        if (!byEmail[0].userUid) {
          await db
            .update(communityMembers)
            .set({ userUid: dbUser.uid })
            .where(eq(communityMembers.id, byEmail[0].id));
        }
      }
    }

    res.json({
      user: {
        uid: dbUser.uid,
        email: dbUser.email,
        displayName: dbUser.displayName,
        photoUrl: dbUser.photoUrl,
        role: dbUser.role,
      },
      member: linkedMember,
    });
  } catch (error) {
    console.error('Failed to load /api/me:', error);
    res.status(500).json({ error: 'Impossible de charger votre profil.' });
  }
});

// Unified bootstrap endpoint for initial React hydration
app.get('/api/bootstrap', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureInitialSeedOnce();

    const isAdmin = req.dbUser?.role === 'admin';
    const uid = req.dbUser?.uid || null;

    const [
      trackRows,
      albumRows,
      videoRows,
      galleryRows,
      teamRows,
      eventRows,
      productRows,
      postRows,
      commentRows,
      rehearsalRows,
      docRows,
      trainingRows,
      metricRows,
      coverSettingRows,
      memberRows,
      attendanceRows,
      userRegistrations,
    ] = await Promise.all([
      db.select().from(tracks).orderBy(desc(tracks.createdAt)),
      db.select().from(albums).orderBy(desc(albums.year), desc(albums.createdAt)),
      db.select().from(videos).orderBy(desc(videos.createdAt)),
      db.select().from(galleryPhotos).orderBy(desc(galleryPhotos.createdAt)),
      db.select().from(teamMembers).orderBy(desc(teamMembers.createdAt)),
      db.select().from(events).orderBy(desc(events.createdAt)),
      db.select().from(shopProducts).orderBy(desc(shopProducts.createdAt)),
      db.select().from(blogPosts).orderBy(desc(blogPosts.createdAt)),
      db.select().from(blogComments).orderBy(desc(blogComments.createdAt)),
      db.select().from(rehearsals).orderBy(desc(rehearsals.createdAt)),
      db.select().from(internalDocs).orderBy(desc(internalDocs.createdAt)),
      db.select().from(trainingResources).orderBy(desc(trainingResources.createdAt)),
      db.select().from(siteMetrics).where(eq(siteMetrics.key, 'platform_views')),
      db.select().from(siteSettings).where(eq(siteSettings.key, 'cover_image')),
      db.select().from(communityMembers).orderBy(desc(communityMembers.createdAt)),
      db.select().from(attendances).orderBy(desc(attendances.createdAt)),
      uid
        ? db.select().from(eventRegistrations).where(eq(eventRegistrations.userUid, uid))
        : Promise.resolve([]),
    ]);

    const registeredSet = new Set(userRegistrations.map((r) => r.eventId));

    // Group blog comments by postId
    const commentsMap: Record<string, Array<{ id: number; author: string; text: string; date: string }>> = {};
    for (const c of commentRows) {
      if (!commentsMap[c.postId]) commentsMap[c.postId] = [];
      commentsMap[c.postId].push({
        id: c.id,
        author: c.author,
        text: c.text,
        date: c.createdAt.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }),
      });
    }

    // Protect PII: only return email/phone to admin or the member's own UID
    const safeMembers = memberRows.map((m) => {
      const isSelf = Boolean(uid && m.userUid === uid);
      if (isAdmin || isSelf) {
        return m;
      }
      if (m.approvalStatus !== 'approved') return null;
      return {
        ...m,
        email: '',
        phone: undefined,
        rejectionReason: undefined,
      };
    }).filter(Boolean);

    const safeAttendances = isAdmin
      ? attendanceRows
      : uid
        ? attendanceRows.filter((a) => {
            const owner = memberRows.find((m) => m.id === a.memberId);
            return owner?.userUid === uid;
          })
        : [];

    res.json({
      tracks: trackRows,
      albums: albumRows,
      videos: videoRows,
      galleryPhotos: galleryRows,
      teamMembers: teamRows,
      events: eventRows.map((e) => ({
        ...e,
        isRegistered: registeredSet.has(e.id),
      })),
      products: productRows,
      blogPosts: postRows,
      blogComments: commentsMap,
      rehearsals: rehearsalRows,
      internalDocs: docRows,
      trainingResources: trainingRows,
      members: safeMembers,
      attendances: safeAttendances,
      platformViews: metricRows[0]?.value ?? 0,
      coverImage: coverSettingRows[0]?.value ?? 'asset:hero',
    });
  } catch (error) {
    console.error('Bootstrap error:', error);
    res.status(500).json({ error: 'Impossible de charger les données de la plateforme.' });
  }
});

// Upload media (image, audio, or private Levite PDF/audio/video) stored persistently in PostgreSQL
app.post('/api/media', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = mediaUploadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Fichier invalide ou données manquantes.' });
      return;
    }

    const { fileName, mimeType, dataBase64, purpose } = parsed.data;
    const normalizedMime = mimeType.toLowerCase().split(';')[0].trim();
    const isImage = ALLOWED_IMAGE_MIME.has(normalizedMime);
    const isAudio = ALLOWED_AUDIO_MIME.has(normalizedMime);
    const isPdf = ALLOWED_PDF_MIME.has(normalizedMime);
    const isVideo = ALLOWED_VIDEO_MIME.has(normalizedMime);
    const isLeviteUpload = purpose === 'levite';
    const isAbsenceProofUpload = purpose === 'absence_proof';
    const isExecutiveUpload = purpose === 'executive';
    const isPrivateUpload = isLeviteUpload || isAbsenceProofUpload || isExecutiveUpload;

    if (isLeviteUpload) {
      const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
      if (!access.isManager) {
        res.status(403).json({
          error: 'Seuls l’administrateur, le DT et le DA peuvent ajouter des fichiers dans l’Espace Lévite.',
        });
        return;
      }
      if (!isPdf && !isAudio && !isVideo) {
        res.status(400).json({
          error: 'Format non autorisé. Utilisez un PDF, un fichier audio (MP3, WAV, OGG, M4A) ou une vidéo (MP4, WebM, MOV).',
        });
        return;
      }
    } else if (isAbsenceProofUpload) {
      const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
      if (!access.isApproved) {
        res.status(403).json({
          error: 'Seuls les membres approuvés peuvent joindre un justificatif d’absence.',
        });
        return;
      }
      if (!isPdf && !isImage) {
        res.status(400).json({
          error: 'Le justificatif doit être une image (JPG, PNG, WebP) ou un document PDF.',
        });
        return;
      }
    } else if (isExecutiveUpload) {
      const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
      if (!access.isExecutiveMember) {
        res.status(403).json({
          error: 'Envoi de fichier réservé aux membres du Bureau Exécutif.',
        });
        return;
      }
      if (!isPdf && !isImage && !isAudio && !isVideo) {
        res.status(400).json({
          error: 'Format non autorisé. Utilisez un PDF, une image, un audio ou une vidéo.',
        });
        return;
      }
    } else {
      const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
      if (!access.isApproved) {
        res.status(403).json({
          error: 'Votre compte doit être approuvé par l’administrateur ou le coordonnateur avant d’importer un fichier.',
        });
        return;
      }
      if (!isImage && !isAudio) {
        res.status(400).json({
          error: 'Format non autorisé. Utilisez une image (JPG, PNG, WebP) ou un audio (MP3, WAV, OGG, M4A).',
        });
        return;
      }
    }

    const cleanBase64 = dataBase64.includes(',') ? dataBase64.split(',')[1] : dataBase64;
    const buffer = Buffer.from(cleanBase64, 'base64');

    if (buffer.length === 0) {
      res.status(400).json({ error: 'Le fichier envoyé est vide.' });
      return;
    }

    if (!isPrivateUpload && isAudio && req.dbUser?.role !== 'admin') {
      res.status(403).json({ error: 'Seul l’administrateur peut importer des chants audio.' });
      return;
    }

    if (isPdf && buffer.subarray(0, 4).toString('ascii') !== '%PDF') {
      res.status(400).json({ error: 'Le fichier PDF envoyé est invalide ou corrompu.' });
      return;
    }

    if (isImage && buffer.length > MAX_IMAGE_BYTES) {
      res.status(413).json({ error: 'Image trop volumineuse (maximum 5 Mo).' });
      return;
    }
    if (isPdf && buffer.length > MAX_PDF_BYTES) {
      res.status(413).json({ error: 'Document PDF trop volumineux (maximum 15 Mo).' });
      return;
    }
    if (isAudio && buffer.length > MAX_AUDIO_BYTES) {
      res.status(413).json({ error: 'Fichier audio trop volumineux (maximum 15 Mo).' });
      return;
    }
    if (isVideo && buffer.length > MAX_VIDEO_BYTES) {
      res.status(413).json({ error: 'Fichier vidéo trop volumineux (maximum 25 Mo).' });
      return;
    }

    const prefix = isPdf ? 'pdf' : isVideo ? 'vid' : isAudio ? 'aud' : 'img';
    const id = makeId(prefix);
    const safeName = fileName.replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 140);

    await db.insert(mediaFiles).values({
      id,
      mimeType: normalizedMime,
      fileName: safeName,
      sizeBytes: buffer.length,
      dataBase64: cleanBase64,
      isPrivate: isPrivateUpload,
      createdByUid: req.dbUser!.uid,
    });

    res.status(201).json({
      id,
      url: `/api/media/${id}`,
      fileName: safeName,
      mimeType: normalizedMime,
      sizeBytes: buffer.length,
      sizeLabel: formatBytesLabel(buffer.length),
    });
  } catch (error) {
    console.error('Media upload failed:', error);
    res.status(500).json({ error: 'Erreur lors de l’enregistrement du fichier.' });
  }
});

// Stream public stored media from PostgreSQL (private Levite files MUST use /api/levite/resources/:id/file)
app.get('/api/media/:id', async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
      res.status(400).json({ error: 'Identifiant média invalide.' });
      return;
    }

    const rows = await db
      .select()
      .from(mediaFiles)
      .where(eq(mediaFiles.id, id))
      .limit(1);

    if (!rows[0]) {
      res.status(404).json({ error: 'Fichier introuvable.' });
      return;
    }

    if (rows[0].isPrivate) {
      res.status(403).json({ error: 'Accès réservé aux membres autorisés de l’Espace Lévite.' });
      return;
    }

    sendStoredMedia(req, res, rows[0], {
      forceDownload: req.query.download === '1',
      privateCache: false,
    });
  } catch (error) {
    console.error('Failed to stream media:', error);
    res.status(500).json({ error: 'Erreur lors de la lecture du fichier.' });
  }
});

// =========================================================================
// LEVITE LIBRARY (Admin, DT, DA upload/delete; approved members read/download)
// =========================================================================
app.get('/api/levite/resources', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
    if (!access.isApproved) {
      res.json({
        canManage: false,
        isApproved: false,
        memberRole: access.memberRole,
        resources: [],
      });
      return;
    }

    const rows = await db
      .select()
      .from(leviteResources)
      .orderBy(desc(leviteResources.createdAt));

    const visible = rows.filter((r) => access.canSeeAudience(r.targetAudience));
    const formatted = visible.map((r) => {
      const isYoutube = r.mediaKind === 'youtube';
      const token = r.mediaId ? createScopedLeviteToken(r.id, req.dbUser!.uid) : null;
      const streamUrl = token
        ? `/api/levite/resources/${encodeURIComponent(r.id)}/file?token=${encodeURIComponent(token)}`
        : sanitizeUrl(r.fileUrl);
      const downloadUrl = token
        ? `/api/levite/resources/${encodeURIComponent(r.id)}/file?token=${encodeURIComponent(token)}&download=1`
        : isYoutube
          ? null
          : sanitizeUrl(r.fileUrl);

      return {
        id: r.id,
        title: r.title,
        resourceType: r.resourceType,
        mediaKind: r.mediaKind,
        targetAudience: r.targetAudience,
        songKey: r.songKey,
        description: r.description,
        fileUrl: r.fileUrl,
        streamUrl,
        downloadUrl,
        youtubeEmbedUrl: isYoutube ? extractYoutubeEmbedUrl(r.fileUrl) : null,
        mediaId: r.mediaId,
        fileName: r.fileName,
        fileSize: r.fileSize,
        uploadedByName: r.uploadedByName,
        uploadedByRole: r.uploadedByRole,
        createdAt: r.createdAt.toISOString(),
      };
    });

    res.json({
      canManage: access.isManager,
      isApproved: access.isApproved,
      memberRole: access.memberRole,
      resources: formatted,
    });
  } catch (error) {
    console.error('Failed to load levite resources:', error);
    res.status(500).json({ error: 'Impossible de charger la bibliothèque des Lévites.' });
  }
});

app.post('/api/levite/resources', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
    if (!access.isManager) {
      res.status(403).json({
        error: 'Seuls l’administrateur, le DT et le DA peuvent ajouter des documents dans l’Espace Lévite.',
      });
      return;
    }

    const parsed = leviteResourceCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Informations du document invalides.' });
      return;
    }

    const d = parsed.data;
    const isYoutube = d.mediaKind === 'youtube';
    let cleanFileUrl: string | null = null;
    let verifiedMediaId: string | null = null;

    if (isYoutube) {
      const embed = extractYoutubeEmbedUrl(d.fileUrl);
      if (!embed) {
        res.status(400).json({ error: 'Lien YouTube invalide. Collez une adresse YouTube complète.' });
        return;
      }
      cleanFileUrl = sanitizeUrl(d.fileUrl);
    } else if (d.mediaId) {
      const mediaRow = await db
        .select({ id: mediaFiles.id, fileName: mediaFiles.fileName, sizeBytes: mediaFiles.sizeBytes })
        .from(mediaFiles)
        .where(eq(mediaFiles.id, d.mediaId))
        .limit(1);
      if (!mediaRow[0]) {
        res.status(400).json({ error: 'Fichier importé introuvable.' });
        return;
      }
      verifiedMediaId = mediaRow[0].id;
      cleanFileUrl = `/api/media/${mediaRow[0].id}`;
    } else {
      cleanFileUrl = sanitizeUrl(d.fileUrl);
      if (!cleanFileUrl) {
        res.status(400).json({ error: 'Veuillez importer un fichier ou fournir un lien valide.' });
        return;
      }
    }

    const uploaderName = access.member?.name || req.dbUser!.displayName || req.dbUser!.email;
    const uploaderRole = access.isAdmin ? 'Admin' : access.member?.role || 'Direction';

    const [created] = await db
      .insert(leviteResources)
      .values({
        id: makeId('lev'),
        title: d.title,
        resourceType: d.resourceType,
        mediaKind: d.mediaKind,
        targetAudience: d.targetAudience,
        songKey: d.songKey || null,
        description: d.description,
        fileUrl: cleanFileUrl,
        mediaId: verifiedMediaId,
        fileName: d.fileName || null,
        fileSize: d.fileSize || null,
        uploadedByUid: req.dbUser!.uid,
        uploadedByName: uploaderName,
        uploadedByRole: uploaderRole,
      })
      .returning();

    const token = created.mediaId ? createScopedLeviteToken(created.id, req.dbUser!.uid) : null;
    res.status(201).json({
      resource: {
        ...created,
        streamUrl: token
          ? `/api/levite/resources/${encodeURIComponent(created.id)}/file?token=${encodeURIComponent(token)}`
          : cleanFileUrl,
        downloadUrl: token
          ? `/api/levite/resources/${encodeURIComponent(created.id)}/file?token=${encodeURIComponent(token)}&download=1`
          : isYoutube
            ? null
            : cleanFileUrl,
        youtubeEmbedUrl: isYoutube ? extractYoutubeEmbedUrl(created.fileUrl) : null,
        createdAt: created.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error('Failed to create levite resource:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer cette ressource.' });
  }
});

app.delete('/api/levite/resources/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
    if (!access.isManager) {
      res.status(403).json({
        error: 'Seuls l’administrateur, le DT et le DA peuvent supprimer des ressources de l’Espace Lévite.',
      });
      return;
    }

    const [deleted] = await db
      .delete(leviteResources)
      .where(eq(leviteResources.id, req.params.id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: 'Ressource introuvable.' });
      return;
    }

    const mediaId = deleted.mediaId || extractMediaId(deleted.fileUrl);
    if (mediaId) {
      await db.delete(mediaFiles).where(eq(mediaFiles.id, mediaId));
    }

    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('Failed to delete levite resource:', error);
    res.status(500).json({ error: 'Impossible de supprimer définitivement cette ressource.' });
  }
});

// Stream or download a private Levite file (PDF, audio, video) for authorized members
app.get('/api/levite/resources/:id/file', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const resourceId = req.params.id;
    const rows = await db
      .select()
      .from(leviteResources)
      .where(eq(leviteResources.id, resourceId))
      .limit(1);

    if (!rows[0] || !rows[0].mediaId) {
      res.status(404).json({ error: 'Fichier introuvable.' });
      return;
    }

    const resource = rows[0];
    let authorized = false;

    const queryToken = typeof req.query.token === 'string' ? req.query.token : null;
    if (queryToken) {
      const uid = parseAndVerifyScopedLeviteToken(queryToken, resourceId);
      if (uid) {
        authorized = true;
      }
    }

    if (!authorized && req.dbUser) {
      const access = await resolveLeviteAccess(req.dbUser, req.user?.email_verified === true);
      authorized = access.canSeeAudience(resource.targetAudience);
    }

    if (!authorized) {
      res.status(403).json({ error: 'Accès non autorisé ou lien expiré. Actualisez l’Espace Lévite.' });
      return;
    }

    const fileRows = await db
      .select()
      .from(mediaFiles)
      .where(eq(mediaFiles.id, resource.mediaId))
      .limit(1);

    if (!fileRows[0]) {
      res.status(404).json({ error: 'Contenu média introuvable.' });
      return;
    }

    sendStoredMedia(req, res, fileRows[0], {
      forceDownload: req.query.download === '1',
      privateCache: true,
    });
  } catch (error) {
    console.error('Failed to stream levite resource file:', error);
    res.status(500).json({ error: 'Erreur lors de l’ouverture du fichier.' });
  }
});

// =========================================================================
// LEVITE PROFILE (full info + attendance/absence counts + self edit)
// =========================================================================
app.get('/api/levite/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
    if (!access.isApproved) {
      res.status(403).json({
        error: 'Votre compte doit être approuvé par l’administrateur ou le coordonnateur avant d’accéder à votre espace.',
      });
      return;
    }
    if (!access.member) {
      res.json({
        profile: null,
        isCoordinator: access.isCoordinator,
        isPromoter: access.isPromoter,
        isExecutiveMember: access.isExecutiveMember,
      });
      return;
    }

    const [attRows, absRows] = await Promise.all([
      db.select().from(attendances).where(eq(attendances.memberId, access.member.id)),
      db.select().from(absenceReports).where(eq(absenceReports.memberId, access.member.id)),
    ]);

    const presentCount = attRows.filter((a) => a.status === 'approved').length;
    const pendingPresentCount = attRows.filter((a) => a.status === 'pending').length;
    const rejectedAttCount = attRows.filter((a) => a.status === 'rejected').length;
    const justifiedAbsenceCount = absRows.filter((a) => a.status === 'approved').length;
    const pendingAbsenceCount = absRows.filter((a) => a.status === 'pending').length;
    const absenceCount = absRows.length + rejectedAttCount;

    res.json({
      profile: {
        member: access.member,
        presentCount,
        pendingPresentCount,
        absenceCount,
        justifiedAbsenceCount,
        pendingAbsenceCount,
        isCoordinator: access.isCoordinator,
        isPromoter: access.isPromoter,
        isExecutiveMember: access.isExecutiveMember,
      },
      isCoordinator: access.isCoordinator,
      isPromoter: access.isPromoter,
      isExecutiveMember: access.isExecutiveMember,
    });
  } catch (error) {
    console.error('Failed to fetch levite profile:', error);
    res.status(500).json({ error: 'Impossible de charger votre profil Lévite.' });
  }
});

app.put('/api/levite/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
    if (!access.isApproved) {
      res.status(403).json({
        error: 'Votre compte doit être approuvé par l’administrateur ou le coordonnateur avant de modifier votre profil.',
      });
      return;
    }
    if (!access.member) {
      res.status(404).json({ error: 'Aucun profil Lévite associé à votre compte.' });
      return;
    }

    const schema = z.object({
      firstName: z.string().trim().max(100).optional(),
      lastName: z.string().trim().max(100).optional(),
      section: z.string().trim().max(100).optional(),
      pupitre: z.string().trim().max(120).optional(),
      phone: z.string().trim().max(40).optional().nullable(),
      bio: z.string().trim().max(1000).optional().nullable(),
      avatar: z.string().max(1000).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Informations du profil invalides.' });
      return;
    }

    const d = parsed.data;
    const nextFirstName = d.firstName !== undefined ? d.firstName : access.member.firstName;
    const nextLastName = d.lastName !== undefined ? d.lastName : access.member.lastName;
    const combinedName = `${nextFirstName} ${nextLastName}`.trim();
    const nextAvatar = d.avatar !== undefined ? sanitizeUrl(d.avatar) || '' : access.member.avatar;

    const [updated] = await db
      .update(communityMembers)
      .set({
        firstName: nextFirstName,
        lastName: nextLastName,
        name: combinedName || access.member.name,
        section: d.section !== undefined ? d.section : access.member.section,
        pupitre: d.pupitre !== undefined ? d.pupitre : access.member.pupitre,
        phone: d.phone !== undefined ? d.phone : access.member.phone,
        bio: d.bio !== undefined ? d.bio : access.member.bio,
        avatar: nextAvatar,
      })
      .where(eq(communityMembers.id, access.member.id))
      .returning();

    // Permanently remove replaced custom avatar image if changed
    const oldAvatarId = extractMediaId(access.member.avatar);
    const newAvatarId = extractMediaId(nextAvatar);
    if (oldAvatarId && oldAvatarId !== newAvatarId) {
      await db.delete(mediaFiles).where(eq(mediaFiles.id, oldAvatarId));
    }

    res.json({ member: updated });
  } catch (error) {
    console.error('Failed to update levite profile:', error);
    res.status(500).json({ error: 'Impossible de mettre à jour votre profil.' });
  }
});

// =========================================================================
// ABSENCE REPORTS (Member submits with reason/proof -> Coordinator reviews)
// =========================================================================
function formatAbsenceRow(r: typeof absenceReports.$inferSelect, viewerUid: string) {
  const token = r.proofMediaId ? createScopedLeviteToken(`abs_${r.id}`, viewerUid) : null;
  return {
    id: r.id,
    memberId: r.memberId,
    memberName: r.memberName,
    memberRole: r.memberRole,
    memberSection: r.memberSection,
    activityTitle: r.activityTitle,
    absenceDate: r.absenceDate,
    reason: r.reason,
    proofMediaId: r.proofMediaId,
    proofFileName: r.proofFileName,
    proofFileSize: r.proofFileSize,
    proofUrl: token ? `/api/levite/absences/${encodeURIComponent(r.id)}/proof?token=${encodeURIComponent(token)}` : null,
    proofDownloadUrl: token ? `/api/levite/absences/${encodeURIComponent(r.id)}/proof?token=${encodeURIComponent(token)}&download=1` : null,
    status: r.status,
    coordinatorNote: r.coordinatorNote,
    reviewedBy: r.reviewedBy,
    reviewedAt: r.reviewedAt,
    createdAt: r.createdAt.toISOString(),
  };
}

app.get('/api/levite/absences', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
    if (!access.isApproved) {
      res.status(403).json({
        error: 'Votre compte doit être approuvé par l’administrateur ou le coordonnateur pour consulter vos absences.',
      });
      return;
    }

    const canReview = access.isCoordinator || access.isPromoter || access.isAdmin;
    const rows = canReview
      ? await db.select().from(absenceReports).orderBy(desc(absenceReports.createdAt))
      : access.member
        ? await db
            .select()
            .from(absenceReports)
            .where(eq(absenceReports.memberId, access.member.id))
            .orderBy(desc(absenceReports.createdAt))
        : [];

    res.json({
      canReview,
      absences: rows.map((r) => formatAbsenceRow(r, req.dbUser!.uid)),
    });
  } catch (error) {
    console.error('Failed to list absences:', error);
    res.status(500).json({ error: 'Impossible de charger les signalements d’absence.' });
  }
});

app.post('/api/levite/absences', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
    if (!access.member || !access.isApproved) {
      res.status(403).json({ error: 'Votre compte doit être validé comme Lévite pour signaler une absence.' });
      return;
    }

    const schema = z.object({
      activityTitle: z.string().trim().min(2).max(180),
      absenceDate: z.string().trim().min(2).max(60),
      reason: z.string().trim().min(4).max(1500),
      proofMediaId: z.string().max(120).optional().nullable(),
      proofFileName: z.string().max(200).optional().nullable(),
      proofFileSize: z.string().max(40).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Veuillez renseigner l’activité, la date et le motif d’absence.' });
      return;
    }

    const d = parsed.data;
    let verifiedProofId: string | null = null;
    if (d.proofMediaId) {
      const mRow = await db.select({ id: mediaFiles.id }).from(mediaFiles).where(eq(mediaFiles.id, d.proofMediaId)).limit(1);
      if (mRow[0]) verifiedProofId = mRow[0].id;
    }

    const [created] = await db
      .insert(absenceReports)
      .values({
        id: makeId('abs'),
        memberId: access.member.id,
        memberName: access.member.name,
        memberRole: access.member.role,
        memberSection: access.member.section || access.member.department || '',
        activityTitle: d.activityTitle,
        absenceDate: d.absenceDate,
        reason: d.reason,
        proofMediaId: verifiedProofId,
        proofFileName: d.proofFileName || null,
        proofFileSize: d.proofFileSize || null,
        status: 'pending',
      })
      .returning();

    res.status(201).json({ absence: formatAbsenceRow(created, req.dbUser!.uid) });
  } catch (error) {
    console.error('Failed to create absence report:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer le signalement d’absence.' });
  }
});

app.patch('/api/levite/absences/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
    if (!access.isCoordinator && !access.isPromoter && !access.isAdmin) {
      res.status(403).json({ error: 'Action réservée au Coordonnateur et au Promoteur/Administrateur.' });
      return;
    }

    const schema = z.object({
      status: z.enum(['approved', 'rejected', 'pending']),
      coordinatorNote: z.string().trim().max(800).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Statut invalide.' });
      return;
    }

    const [updated] = await db
      .update(absenceReports)
      .set({
        status: parsed.data.status,
        coordinatorNote: parsed.data.coordinatorNote ?? null,
        reviewedBy: access.member?.name || req.dbUser!.displayName || req.dbUser!.email,
        reviewedAt: new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }),
      })
      .where(eq(absenceReports.id, req.params.id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Signalement introuvable.' });
      return;
    }
    res.json({ absence: formatAbsenceRow(updated, req.dbUser!.uid) });
  } catch (error) {
    console.error('Failed to update absence report:', error);
    res.status(500).json({ error: 'Impossible de mettre à jour ce signalement.' });
  }
});

app.delete('/api/levite/absences/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
    const existing = await db.select().from(absenceReports).where(eq(absenceReports.id, req.params.id)).limit(1);
    if (!existing[0]) {
      res.status(404).json({ error: 'Signalement introuvable.' });
      return;
    }

    const isReviewer = access.isCoordinator || access.isPromoter || access.isAdmin;
    const isOwnerPending = access.member?.id === existing[0].memberId && existing[0].status === 'pending';
    if (!isReviewer && !isOwnerPending) {
      res.status(403).json({ error: 'Vous ne pouvez pas supprimer ce signalement.' });
      return;
    }

    const [deleted] = await db.delete(absenceReports).where(eq(absenceReports.id, req.params.id)).returning();
    if (deleted?.proofMediaId) {
      await db.delete(mediaFiles).where(eq(mediaFiles.id, deleted.proofMediaId));
    }
    res.json({ deletedId: req.params.id });
  } catch (error) {
    console.error('Failed to delete absence report:', error);
    res.status(500).json({ error: 'Impossible de supprimer ce signalement.' });
  }
});

app.get('/api/levite/absences/:id/proof', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(absenceReports).where(eq(absenceReports.id, req.params.id)).limit(1);
    if (!rows[0] || !rows[0].proofMediaId) {
      res.status(404).json({ error: 'Justificatif introuvable.' });
      return;
    }

    let authorized = false;
    const qToken = typeof req.query.token === 'string' ? req.query.token : null;
    if (qToken && parseAndVerifyScopedLeviteToken(qToken, `abs_${rows[0].id}`)) {
      authorized = true;
    }
    if (!authorized && req.dbUser) {
      const access = await resolveLeviteAccess(req.dbUser, req.user?.email_verified === true);
      authorized =
        access.isCoordinator ||
        access.isPromoter ||
        access.isAdmin ||
        access.member?.id === rows[0].memberId;
    }
    if (!authorized) {
      res.status(403).json({ error: 'Accès non autorisé.' });
      return;
    }

    const fRows = await db.select().from(mediaFiles).where(eq(mediaFiles.id, rows[0].proofMediaId)).limit(1);
    if (!fRows[0]) {
      res.status(404).json({ error: 'Fichier introuvable.' });
      return;
    }
    sendStoredMedia(req, res, fRows[0], { forceDownload: req.query.download === '1', privateCache: true });
  } catch (error) {
    console.error('Failed to stream absence proof:', error);
    res.status(500).json({ error: 'Erreur lors de la lecture du justificatif.' });
  }
});

// =========================================================================
// EXECUTIVE BUREAU (Admin/Promoteur, Coordo, DT, DA, Trésorière, Caissière, Comm.)
// =========================================================================
function formatExecReport(r: typeof executiveReports.$inferSelect, viewerUid: string) {
  const token = r.attachmentMediaId ? createScopedLeviteToken(`rep_${r.id}`, viewerUid) : null;
  return {
    id: r.id,
    title: r.title,
    periodType: r.periodType,
    periodLabel: r.periodLabel,
    year: r.year,
    eventsSummary: r.eventsSummary,
    organizationStatus: r.organizationStatus,
    progressSummary: r.progressSummary,
    attachmentMediaId: r.attachmentMediaId,
    attachmentFileName: r.attachmentFileName,
    attachmentFileSize: r.attachmentFileSize,
    attachmentUrl: token ? `/api/executive/reports/${encodeURIComponent(r.id)}/file?token=${encodeURIComponent(token)}` : null,
    attachmentDownloadUrl: token ? `/api/executive/reports/${encodeURIComponent(r.id)}/file?token=${encodeURIComponent(token)}&download=1` : null,
    authorName: r.authorName,
    authorRole: r.authorRole,
    status: r.status,
    promoterFeedback: r.promoterFeedback,
    reviewedBy: r.reviewedBy,
    reviewedAt: r.reviewedAt,
    createdAt: r.createdAt.toISOString(),
  };
}

function formatExecMessage(m: typeof executiveMessages.$inferSelect, viewerUid: string) {
  const token = m.attachmentMediaId ? createScopedLeviteToken(`msg_${m.id}`, viewerUid) : null;
  return {
    id: m.id,
    senderUid: m.senderUid,
    senderName: m.senderName,
    senderRole: m.senderRole,
    senderAvatar: m.senderAvatar,
    content: m.content,
    attachmentMediaId: m.attachmentMediaId,
    attachmentFileName: m.attachmentFileName,
    attachmentMimeType: m.attachmentMimeType,
    attachmentFileSize: m.attachmentFileSize,
    attachmentUrl: token ? `/api/executive/messages/${m.id}/file?token=${encodeURIComponent(token)}` : null,
    attachmentDownloadUrl: token ? `/api/executive/messages/${m.id}/file?token=${encodeURIComponent(token)}&download=1` : null,
    createdAt: m.createdAt.toISOString(),
  };
}

app.get('/api/executive/overview', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
    if (!access.isExecutiveMember) {
      res.status(403).json({
        error: 'Espace réservé au Bureau Exécutif (Promoteur, Coordonnateur, DT, DA, Trésorière, Caissière, Chargé de communication).',
      });
      return;
    }

    const canApproveMembers = access.isAdmin || access.isCoordinator;
    const [reportRows, messageRows, absenceRows, memberRows] = await Promise.all([
      db.select().from(executiveReports).orderBy(desc(executiveReports.createdAt)),
      db.select().from(executiveMessages).orderBy(desc(executiveMessages.createdAt)).limit(100),
      access.isCoordinator || access.isPromoter || access.isAdmin
        ? db.select().from(absenceReports).orderBy(desc(absenceReports.createdAt))
        : Promise.resolve([]),
      db.select().from(communityMembers).orderBy(desc(communityMembers.createdAt)),
    ]);

    const bureauMembers = memberRows
      .filter((m) => {
        if (m.approvalStatus !== 'approved') return false;
        const nr = normalizeRoleToken(m.role);
        return (
          nr === 'dt' ||
          nr === 'da' ||
          nr === 'coordo' ||
          nr.includes('coordonnat') ||
          nr === 'promoteur' ||
          nr.includes('président fondateur') ||
          nr.includes('president fondateur') ||
          nr.includes('trésor') ||
          nr.includes('tresor') ||
          nr.includes('caiss') ||
          nr.includes('communication')
        );
      })
      .map((m) => ({
        id: m.id,
        name: m.name,
        role: m.role,
        avatar: m.avatar,
      }));

    const membersToReview = canApproveMembers ? memberRows : [];

    const canSeePlatformSnapshot = access.isPromoter || access.isAdmin;
    let platformSnapshot = null;

    if (canSeePlatformSnapshot) {
      const now = new Date();
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const startOfYear = new Date(now.getFullYear(), 0, 1);

      const [
        metricRow,
        visitsTodayRows,
        visitsMonthRows,
        visitsYearRows,
        trackRows,
        albumRows,
        videoRows,
        galleryRows,
        postRows,
        leviteResRows,
        productRows,
        orderRows,
        eventRows,
        rehearsalRows,
        attendanceRows,
        contactRows,
      ] = await Promise.all([
        db.select().from(siteMetrics).where(eq(siteMetrics.key, 'platform_views')).limit(1),
        db.select({ count: sql<number>`count(*)::int` }).from(visitEvents).where(gte(visitEvents.visitedAt, startOfDay)),
        db.select({ count: sql<number>`count(*)::int` }).from(visitEvents).where(gte(visitEvents.visitedAt, startOfMonth)),
        db.select({ count: sql<number>`count(*)::int` }).from(visitEvents).where(gte(visitEvents.visitedAt, startOfYear)),
        db.select({ id: tracks.id }).from(tracks),
        db.select({ id: albums.id }).from(albums),
        db.select({ id: videos.id }).from(videos),
        db.select({ id: galleryPhotos.id }).from(galleryPhotos),
        db.select({ id: blogPosts.id }).from(blogPosts),
        db.select({ id: leviteResources.id }).from(leviteResources),
        db.select({ id: shopProducts.id }).from(shopProducts),
        db.select().from(orders).orderBy(desc(orders.createdAt)),
        db.select().from(events).orderBy(desc(events.createdAt)),
        db.select().from(rehearsals).orderBy(desc(rehearsals.createdAt)),
        db.select().from(attendances),
        db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt)),
      ]);

      const approvedByMember = new Map<string, number>();
      const rejectedByMember = new Map<string, number>();
      let attendancesApproved = 0;
      let attendancesPending = 0;
      for (const att of attendanceRows) {
        if (att.status === 'approved') {
          attendancesApproved += 1;
          approvedByMember.set(att.memberId, (approvedByMember.get(att.memberId) || 0) + 1);
        } else if (att.status === 'pending') {
          attendancesPending += 1;
        } else if (att.status === 'rejected') {
          rejectedByMember.set(att.memberId, (rejectedByMember.get(att.memberId) || 0) + 1);
        }
      }

      const absenceByMember = new Map<string, number>();
      let absencesPending = 0;
      for (const ab of absenceRows) {
        absenceByMember.set(ab.memberId, (absenceByMember.get(ab.memberId) || 0) + 1);
        if (ab.status === 'pending') absencesPending += 1;
      }

      const totalRevenue = orderRows.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);

      platformSnapshot = {
        visits: {
          total: metricRow[0]?.value || 0,
          today: visitsTodayRows[0]?.count || 0,
          thisMonth: visitsMonthRows[0]?.count || 0,
          thisYear: visitsYearRows[0]?.count || 0,
        },
        members: {
          total: memberRows.length,
          approved: memberRows.filter((m) => m.approvalStatus === 'approved').length,
          pending: memberRows.filter((m) => m.approvalStatus === 'pending').length,
          rejected: memberRows.filter((m) => m.approvalStatus === 'rejected').length,
        },
        activities: {
          eventsCount: eventRows.length,
          rehearsalsCount: rehearsalRows.length,
          attendancesApproved,
          attendancesPending,
          absencesTotal: absenceRows.length,
          absencesPending,
          reportsTotal: reportRows.length,
          reportsPendingReview: reportRows.filter((r) => r.status === 'submitted').length,
        },
        platformContent: {
          tracks: trackRows.length,
          albums: albumRows.length,
          videos: videoRows.length,
          galleryPhotos: galleryRows.length,
          blogPosts: postRows.length,
          leviteResources: leviteResRows.length,
          products: productRows.length,
          ordersCount: orderRows.length,
          revenueFcfa: Math.round(totalRevenue),
          contactMessagesCount: contactRows.length,
        },
        recentEvents: eventRows.slice(0, 8).map((ev) => ({
          id: ev.id,
          title: ev.title,
          date: ev.date || `${ev.day} ${ev.month}`,
          tag: ev.tag,
          location: ev.location,
          registeredCount: ev.registeredCount,
          maxSeats: ev.maxSeats,
        })),
        recentRehearsals: rehearsalRows.slice(0, 8).map((rh) => ({
          id: rh.id,
          title: rh.title,
          date: rh.date,
          time: rh.time,
          location: rh.location,
          isMandatory: rh.isMandatory,
        })),
        recentOrders: orderRows.slice(0, 8).map((ord) => ({
          id: ord.id,
          customerName: ord.customerName || ord.customerEmail || 'Client',
          totalAmount: Math.round(Number(ord.totalAmount || 0)),
          status: ord.status,
          createdAt: ord.createdAt.toISOString(),
        })),
        recentContacts: contactRows.slice(0, 8).map((c) => ({
          id: c.id,
          name: c.name,
          email: c.email,
          subject: c.subject,
          message: c.message,
          createdAt: c.createdAt.toISOString(),
        })),
        memberDirectory: memberRows.map((m) => ({
          id: m.id,
          name: m.name,
          role: m.role,
          section: m.section || m.department || '',
          approvalStatus: m.approvalStatus as 'approved' | 'pending' | 'rejected',
          presentCount: approvedByMember.get(m.id) || 0,
          absenceCount: (absenceByMember.get(m.id) || 0) + (rejectedByMember.get(m.id) || 0),
        })),
      };
    }

    res.json({
      permissions: {
        isExecutiveMember: true,
        isCoordinator: access.isCoordinator,
        isPromoter: access.isPromoter,
        isPromoterOnly: access.isPromoter && !access.isAdmin,
        isAdmin: access.isAdmin,
        canWriteReports: access.isCoordinator || access.isPromoter || access.isAdmin,
        canReviewReports: access.isPromoter || access.isAdmin,
        canReviewAbsences: access.isCoordinator || access.isPromoter || access.isAdmin,
        canApproveMembers,
        roleLabel: access.memberRole || 'Bureau',
      },
      bureauMembers,
      membersToReview,
      platformSnapshot,
      reports: reportRows.map((r) => formatExecReport(r, req.dbUser!.uid)),
      messages: messageRows.reverse().map((m) => formatExecMessage(m, req.dbUser!.uid)),
      absences: absenceRows.map((a) => formatAbsenceRow(a, req.dbUser!.uid)),
    });
  } catch (error) {
    console.error('Failed to load executive overview:', error);
    res.status(500).json({ error: 'Impossible de charger l’espace Bureau Exécutif.' });
  }
});

// Coordinator or Admin approves/rejects new member registrations
app.patch('/api/executive/members/:id/status', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
    if (!access.isAdmin && !access.isCoordinator) {
      res.status(403).json({
        error: 'Seul l’administrateur ou le coordonnateur peut approuver ou refuser un nouveau membre.',
      });
      return;
    }

    const schema = z.object({
      approvalStatus: z.enum(['approved', 'pending', 'rejected']),
      rejectionReason: z.string().trim().max(400).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Statut invalide.' });
      return;
    }

    const existingRows = await db
      .select()
      .from(communityMembers)
      .where(eq(communityMembers.id, req.params.id))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) {
      res.status(404).json({ error: 'Membre introuvable.' });
      return;
    }

    const targetRoleNorm = normalizeRoleToken(existing.role);
    const isHighPrivilegeRole =
      targetRoleNorm === 'promoteur' ||
      targetRoleNorm.includes('président fondateur') ||
      targetRoleNorm.includes('president fondateur');
    if (isHighPrivilegeRole && !access.isAdmin) {
      res.status(403).json({
        error: 'Seul l’administrateur peut valider ou modifier le statut d’un Promoteur ou Président fondateur.',
      });
      return;
    }

    const reviewerName = access.member?.name || req.dbUser?.displayName || req.dbUser?.email || 'Coordonnateur';
    const patch: Record<string, unknown> = {
      approvalStatus: parsed.data.approvalStatus,
    };
    if (parsed.data.approvalStatus === 'approved') {
      patch.status = 'Engagé';
      patch.activeSince =
        existing.activeSince && existing.activeSince !== 'En attente de validation'
          ? existing.activeSince
          : new Date().getFullYear().toString();
      patch.approvedAt = new Date().toISOString().slice(0, 10);
      patch.approvedBy = reviewerName;
      patch.rejectionReason = null;
    } else if (parsed.data.approvalStatus === 'rejected') {
      patch.status = 'Suspendu';
      patch.rejectionReason = parsed.data.rejectionReason || 'Demande non retenue par la coordination.';
    } else {
      patch.status = 'En attente';
      patch.activeSince = 'En attente de validation';
      patch.rejectionReason = null;
    }

    const [updated] = await db
      .update(communityMembers)
      .set(patch)
      .where(eq(communityMembers.id, req.params.id))
      .returning();

    res.json({ member: updated });
  } catch (error) {
    console.error('Executive member approval error:', error);
    res.status(500).json({ error: 'Impossible de mettre à jour le statut de ce membre.' });
  }
});

app.post('/api/executive/reports', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
    if (!access.isCoordinator && !access.isPromoter && !access.isAdmin) {
      res.status(403).json({ error: 'La rédaction des rapports est réservée au Coordonnateur et au Promoteur/Administrateur.' });
      return;
    }

    const schema = z.object({
      title: z.string().trim().min(3).max(200),
      periodType: z.enum(['trimestriel', 'annuel']),
      periodLabel: z.string().trim().min(2).max(60),
      year: z.coerce.number().int().min(2020).max(2100).default(new Date().getFullYear()),
      eventsSummary: z.string().trim().max(6000).optional().default(''),
      organizationStatus: z.string().trim().max(6000).optional().default(''),
      progressSummary: z.string().trim().max(6000).optional().default(''),
      attachmentMediaId: z.string().max(120).optional().nullable(),
      attachmentFileName: z.string().max(200).optional().nullable(),
      attachmentFileSize: z.string().max(40).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Informations du rapport invalides.' });
      return;
    }

    const d = parsed.data;
    let verifiedMediaId: string | null = null;
    if (d.attachmentMediaId) {
      const mRow = await db.select({ id: mediaFiles.id }).from(mediaFiles).where(eq(mediaFiles.id, d.attachmentMediaId)).limit(1);
      if (mRow[0]) verifiedMediaId = mRow[0].id;
    }

    const [created] = await db
      .insert(executiveReports)
      .values({
        id: makeId('rep'),
        title: d.title,
        periodType: d.periodType,
        periodLabel: d.periodLabel,
        year: d.year,
        eventsSummary: d.eventsSummary,
        organizationStatus: d.organizationStatus,
        progressSummary: d.progressSummary,
        attachmentMediaId: verifiedMediaId,
        attachmentFileName: d.attachmentFileName || null,
        attachmentFileSize: d.attachmentFileSize || null,
        authorUid: req.dbUser!.uid,
        authorName: access.member?.name || req.dbUser!.displayName || req.dbUser!.email,
        authorRole: access.isAdmin ? 'Admin / Promoteur' : access.member?.role || 'Coordo',
        status: 'submitted',
      })
      .returning();

    res.status(201).json({ report: formatExecReport(created, req.dbUser!.uid) });
  } catch (error) {
    console.error('Failed to create executive report:', error);
    res.status(500).json({ error: 'Impossible de soumettre ce rapport.' });
  }
});

app.patch('/api/executive/reports/:id/review', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
    if (!access.isPromoter && !access.isAdmin) {
      res.status(403).json({ error: 'Seul le Promoteur ou l’Administrateur peut valider un rapport.' });
      return;
    }
    const schema = z.object({
      status: z.enum(['submitted', 'reviewed']).default('reviewed'),
      promoterFeedback: z.string().trim().max(2000).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Données invalides.' });
      return;
    }

    const [updated] = await db
      .update(executiveReports)
      .set({
        status: parsed.data.status,
        promoterFeedback: parsed.data.promoterFeedback ?? null,
        reviewedBy: access.member?.name || req.dbUser!.displayName || req.dbUser!.email,
        reviewedAt: new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }),
      })
      .where(eq(executiveReports.id, req.params.id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Rapport introuvable.' });
      return;
    }
    res.json({ report: formatExecReport(updated, req.dbUser!.uid) });
  } catch (error) {
    console.error('Failed to review executive report:', error);
    res.status(500).json({ error: 'Impossible de valider ce rapport.' });
  }
});

app.delete('/api/executive/reports/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
    if (!access.isCoordinator && !access.isPromoter && !access.isAdmin) {
      res.status(403).json({ error: 'Suppression réservée au Coordonnateur et au Promoteur/Administrateur.' });
      return;
    }
    const [deleted] = await db.delete(executiveReports).where(eq(executiveReports.id, req.params.id)).returning();
    if (!deleted) {
      res.status(404).json({ error: 'Rapport introuvable.' });
      return;
    }
    if (deleted.attachmentMediaId) {
      await db.delete(mediaFiles).where(eq(mediaFiles.id, deleted.attachmentMediaId));
    }
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('Failed to delete executive report:', error);
    res.status(500).json({ error: 'Impossible de supprimer ce rapport.' });
  }
});

app.get('/api/executive/reports/:id/file', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(executiveReports).where(eq(executiveReports.id, req.params.id)).limit(1);
    if (!rows[0] || !rows[0].attachmentMediaId) {
      res.status(404).json({ error: 'Pièce jointe introuvable.' });
      return;
    }
    let authorized = false;
    const qToken = typeof req.query.token === 'string' ? req.query.token : null;
    if (qToken && parseAndVerifyScopedLeviteToken(qToken, `rep_${rows[0].id}`)) authorized = true;
    if (!authorized && req.dbUser) {
      const access = await resolveLeviteAccess(req.dbUser, req.user?.email_verified === true);
      authorized = access.isExecutiveMember;
    }
    if (!authorized) {
      res.status(403).json({ error: 'Accès non autorisé.' });
      return;
    }
    const fRows = await db.select().from(mediaFiles).where(eq(mediaFiles.id, rows[0].attachmentMediaId)).limit(1);
    if (!fRows[0]) {
      res.status(404).json({ error: 'Fichier introuvable.' });
      return;
    }
    sendStoredMedia(req, res, fRows[0], { forceDownload: req.query.download === '1', privateCache: true });
  } catch (error) {
    console.error('Failed to stream executive report file:', error);
    res.status(500).json({ error: 'Erreur lors de la lecture du fichier.' });
  }
});

app.post('/api/executive/messages', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
    if (!access.isExecutiveMember) {
      res.status(403).json({ error: 'Messagerie réservée au Bureau Exécutif.' });
      return;
    }
    const schema = z.object({
      content: z.string().trim().max(4000).optional().default(''),
      attachmentMediaId: z.string().max(120).optional().nullable(),
      attachmentFileName: z.string().max(200).optional().nullable(),
      attachmentMimeType: z.string().max(100).optional().nullable(),
      attachmentFileSize: z.string().max(40).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success || (!parsed.data.content && !parsed.data.attachmentMediaId)) {
      res.status(400).json({ error: 'Veuillez écrire un message ou joindre un fichier.' });
      return;
    }

    const d = parsed.data;
    let verifiedMediaId: string | null = null;
    if (d.attachmentMediaId) {
      const mRow = await db.select({ id: mediaFiles.id }).from(mediaFiles).where(eq(mediaFiles.id, d.attachmentMediaId)).limit(1);
      if (mRow[0]) verifiedMediaId = mRow[0].id;
    }

    const [created] = await db
      .insert(executiveMessages)
      .values({
        senderUid: req.dbUser!.uid,
        senderName: access.member?.name || req.dbUser!.displayName || req.dbUser!.email,
        senderRole: access.isAdmin ? 'Admin / Promoteur' : access.member?.role || 'Bureau',
        senderAvatar: access.member?.avatar || req.dbUser!.photoUrl || '',
        content: d.content,
        attachmentMediaId: verifiedMediaId,
        attachmentFileName: d.attachmentFileName || null,
        attachmentMimeType: d.attachmentMimeType || null,
        attachmentFileSize: d.attachmentFileSize || null,
      })
      .returning();

    res.status(201).json({ message: formatExecMessage(created, req.dbUser!.uid) });
  } catch (error) {
    console.error('Failed to send executive message:', error);
    res.status(500).json({ error: 'Impossible d’envoyer ce message.' });
  }
});

app.delete('/api/executive/messages/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    const access = await resolveLeviteAccess(req.dbUser!, req.user?.email_verified === true);
    if (!access.isExecutiveMember) {
      res.status(403).json({ error: 'Accès refusé.' });
      return;
    }
    const existing = await db.select().from(executiveMessages).where(eq(executiveMessages.id, id)).limit(1);
    if (!existing[0]) {
      res.status(404).json({ error: 'Message introuvable.' });
      return;
    }
    if (!access.isAdmin && !access.isPromoter && existing[0].senderUid !== req.dbUser!.uid) {
      res.status(403).json({ error: 'Seul l’auteur ou le Promoteur/Administrateur peut supprimer ce message.' });
      return;
    }
    const [deleted] = await db.delete(executiveMessages).where(eq(executiveMessages.id, id)).returning();
    if (deleted?.attachmentMediaId) {
      await db.delete(mediaFiles).where(eq(mediaFiles.id, deleted.attachmentMediaId));
    }
    res.json({ deletedId: id });
  } catch (error) {
    console.error('Failed to delete executive message:', error);
    res.status(500).json({ error: 'Impossible de supprimer ce message.' });
  }
});

app.get('/api/executive/messages/:id/file', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    const rows = await db.select().from(executiveMessages).where(eq(executiveMessages.id, id)).limit(1);
    if (!rows[0] || !rows[0].attachmentMediaId) {
      res.status(404).json({ error: 'Fichier introuvable.' });
      return;
    }
    let authorized = false;
    const qToken = typeof req.query.token === 'string' ? req.query.token : null;
    if (qToken && parseAndVerifyScopedLeviteToken(qToken, `msg_${rows[0].id}`)) authorized = true;
    if (!authorized && req.dbUser) {
      const access = await resolveLeviteAccess(req.dbUser, req.user?.email_verified === true);
      authorized = access.isExecutiveMember;
    }
    if (!authorized) {
      res.status(403).json({ error: 'Accès non autorisé.' });
      return;
    }
    const fRows = await db.select().from(mediaFiles).where(eq(mediaFiles.id, rows[0].attachmentMediaId)).limit(1);
    if (!fRows[0]) {
      res.status(404).json({ error: 'Contenu introuvable.' });
      return;
    }
    sendStoredMedia(req, res, fRows[0], { forceDownload: req.query.download === '1', privateCache: true });
  } catch (error) {
    console.error('Failed to stream executive message file:', error);
    res.status(500).json({ error: 'Erreur lors de la lecture du fichier.' });
  }
});

const ALLOWED_VISIT_PATHS = new Set([
  'home',
  'music',
  'gallery',
  'blog',
  'agenda',
  'about',
  'levites',
  'shop',
  'member',
  'admin',
]);

// Record a visit event and increment platform view counter
app.post('/api/metrics/view', async (req: Request, res: Response) => {
  try {
    const rawPath = typeof req.body?.path === 'string' ? req.body.path.trim().toLowerCase() : 'home';
    const safePath = ALLOWED_VISIT_PATHS.has(rawPath) ? rawPath : 'home';

    const updated = await db.transaction(async (tx) => {
      await tx.insert(visitEvents).values({ path: safePath });
      return tx
        .insert(siteMetrics)
        .values({ key: 'platform_views', value: 1, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: siteMetrics.key,
          set: {
            value: sql`${siteMetrics.value} + 1`,
            updatedAt: new Date(),
          },
        })
        .returning();
    });

    res.json({ platformViews: updated[0]?.value ?? 1 });
  } catch (error) {
    console.error('Failed to increment views:', error);
    res.status(500).json({ error: 'Erreur interne.' });
  }
});

// Record a real song listen event
app.post('/api/tracks/:id/play', async (req: Request, res: Response) => {
  try {
    const trackId = req.params.id;
    const found = await db
      .select({ id: tracks.id })
      .from(tracks)
      .where(eq(tracks.id, trackId))
      .limit(1);

    if (!found[0]) {
      res.status(404).json({ error: 'Chant introuvable.' });
      return;
    }

    await db.insert(trackPlays).values({ trackId });
    res.status(201).json({ recorded: true });
  } catch (error) {
    console.error('Failed to record track play:', error);
    res.status(500).json({ error: 'Erreur interne.' });
  }
});

// Admin-only analytics: daily/monthly/yearly visits and ranked top tracks (3M, 6M, Year)
app.get('/api/admin/analytics', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    const start14Days = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13);
    const start12Months = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    const start3Months = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    const start6Months = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);

    const [
      allVisits,
      recentVisitsRows,
      dailyRows,
      monthlyRows,
      yearlyRows,
      top3Rows,
      top6Rows,
      topYearRows,
    ] = await Promise.all([
      db
        .select({
          total: sql<number>`COUNT(*)::int`,
          today: sql<number>`COUNT(*) FILTER (WHERE ${visitEvents.visitedAt} >= ${startOfToday.toISOString()}::timestamp)::int`,
          thisMonth: sql<number>`COUNT(*) FILTER (WHERE ${visitEvents.visitedAt} >= ${startOfMonth.toISOString()}::timestamp)::int`,
          thisYear: sql<number>`COUNT(*) FILTER (WHERE ${visitEvents.visitedAt} >= ${startOfYear.toISOString()}::timestamp)::int`,
        })
        .from(visitEvents),
      db
        .select({
          id: visitEvents.id,
          path: visitEvents.path,
          visitedAt: visitEvents.visitedAt,
        })
        .from(visitEvents)
        .orderBy(desc(visitEvents.visitedAt))
        .limit(25),
      db
        .select({
          dayKey: sql<string>`TO_CHAR(${visitEvents.visitedAt}, 'YYYY-MM-DD')`,
          count: sql<number>`COUNT(*)::int`,
        })
        .from(visitEvents)
        .where(gte(visitEvents.visitedAt, start14Days))
        .groupBy(sql`TO_CHAR(${visitEvents.visitedAt}, 'YYYY-MM-DD')`),
      db
        .select({
          monthKey: sql<string>`TO_CHAR(${visitEvents.visitedAt}, 'YYYY-MM')`,
          count: sql<number>`COUNT(*)::int`,
        })
        .from(visitEvents)
        .where(gte(visitEvents.visitedAt, start12Months))
        .groupBy(sql`TO_CHAR(${visitEvents.visitedAt}, 'YYYY-MM')`),
      db
        .select({
          yearKey: sql<string>`TO_CHAR(${visitEvents.visitedAt}, 'YYYY')`,
          count: sql<number>`COUNT(*)::int`,
        })
        .from(visitEvents)
        .groupBy(sql`TO_CHAR(${visitEvents.visitedAt}, 'YYYY')`)
        .orderBy(sql`TO_CHAR(${visitEvents.visitedAt}, 'YYYY') ASC`),
      db
        .select({
          trackId: tracks.id,
          title: tracks.title,
          artist: tracks.artist,
          album: tracks.album,
          coverImage: tracks.coverImage,
          plays: sql<number>`COUNT(${trackPlays.id})::int`,
          lastPlayedAt: sql<string>`MAX(${trackPlays.playedAt})::text`,
        })
        .from(trackPlays)
        .innerJoin(tracks, eq(trackPlays.trackId, tracks.id))
        .where(gte(trackPlays.playedAt, start3Months))
        .groupBy(tracks.id, tracks.title, tracks.artist, tracks.album, tracks.coverImage)
        .orderBy(desc(sql`COUNT(${trackPlays.id})`))
        .limit(20),
      db
        .select({
          trackId: tracks.id,
          title: tracks.title,
          artist: tracks.artist,
          album: tracks.album,
          coverImage: tracks.coverImage,
          plays: sql<number>`COUNT(${trackPlays.id})::int`,
          lastPlayedAt: sql<string>`MAX(${trackPlays.playedAt})::text`,
        })
        .from(trackPlays)
        .innerJoin(tracks, eq(trackPlays.trackId, tracks.id))
        .where(gte(trackPlays.playedAt, start6Months))
        .groupBy(tracks.id, tracks.title, tracks.artist, tracks.album, tracks.coverImage)
        .orderBy(desc(sql`COUNT(${trackPlays.id})`))
        .limit(20),
      db
        .select({
          trackId: tracks.id,
          title: tracks.title,
          artist: tracks.artist,
          album: tracks.album,
          coverImage: tracks.coverImage,
          plays: sql<number>`COUNT(${trackPlays.id})::int`,
          lastPlayedAt: sql<string>`MAX(${trackPlays.playedAt})::text`,
        })
        .from(trackPlays)
        .innerJoin(tracks, eq(trackPlays.trackId, tracks.id))
        .where(gte(trackPlays.playedAt, startOfYear))
        .groupBy(tracks.id, tracks.title, tracks.artist, tracks.album, tracks.coverImage)
        .orderBy(desc(sql`COUNT(${trackPlays.id})`))
        .limit(20),
    ]);

    const dailyMap = new Map(dailyRows.map((r) => [r.dayKey, Number(r.count)]));
    const dailySeries = Array.from({ length: 14 }, (_, idx) => {
      const d = new Date(start14Days.getFullYear(), start14Days.getMonth(), start14Days.getDate() + idx);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      return {
        date: key,
        label: d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }),
        count: dailyMap.get(key) ?? 0,
      };
    });

    const monthlyMap = new Map(monthlyRows.map((r) => [r.monthKey, Number(r.count)]));
    const monthlySeries = Array.from({ length: 12 }, (_, idx) => {
      const d = new Date(start12Months.getFullYear(), start12Months.getMonth() + idx, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      return {
        month: key,
        label: d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }),
        count: monthlyMap.get(key) ?? 0,
      };
    });

    const currentYearStr = String(now.getFullYear());
    const yearlySeries =
      yearlyRows.length > 0
        ? yearlyRows.map((r) => ({ year: r.yearKey, count: Number(r.count) }))
        : [{ year: currentYearStr, count: 0 }];

    const addRank = <T extends { plays: number }>(rows: T[]) =>
      rows.map((row, idx) => ({ ...row, rank: idx + 1, plays: Number(row.plays) }));

    res.json({
      currentYear: now.getFullYear(),
      visits: {
        today: Number(allVisits[0]?.today ?? 0),
        thisMonth: Number(allVisits[0]?.thisMonth ?? 0),
        thisYear: Number(allVisits[0]?.thisYear ?? 0),
        total: Number(allVisits[0]?.total ?? 0),
        dailySeries,
        monthlySeries,
        yearlySeries,
        recentVisits: recentVisitsRows.map((v) => ({
          id: v.id,
          path: v.path,
          visitedAt: v.visitedAt.toISOString(),
        })),
      },
      topTracks: {
        last3Months: addRank(top3Rows),
        last6Months: addRank(top6Rows),
        thisYear: addRank(topYearRows),
      },
    });
  } catch (error) {
    console.error('Failed to compute admin analytics:', error);
    res.status(500).json({ error: 'Impossible de calculer les statistiques.' });
  }
});

// Public contact form
app.post('/api/contact', async (req: Request, res: Response) => {
  try {
    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Veuillez remplir tous les champs du message correctement.' });
      return;
    }

    await db.insert(contactMessages).values(parsed.data);
    res.status(201).json({ success: true });
  } catch (error) {
    console.error('Failed to save contact message:', error);
    res.status(500).json({ error: 'Impossible d’envoyer le message pour le moment.' });
  }
});

// Event registration toggle
app.post('/api/events/:id/register', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const eventId = req.params.id;
    const registrantKey = req.dbUser?.uid || (typeof req.body?.guestKey === 'string' ? req.body.guestKey.slice(0, 80) : null);

    const existingEvent = await db
      .select()
      .from(events)
      .where(eq(events.id, eventId))
      .limit(1);

    if (!existingEvent[0]) {
      res.status(404).json({ error: 'Événement introuvable.' });
      return;
    }

    if (registrantKey) {
      const existingReg = await db
        .select()
        .from(eventRegistrations)
        .where(
          sql`${eventRegistrations.eventId} = ${eventId} AND ${eventRegistrations.userUid} = ${registrantKey}`
        )
        .limit(1);

      if (existingReg[0]) {
        await db.transaction(async (tx) => {
          await tx.delete(eventRegistrations).where(eq(eventRegistrations.id, existingReg[0].id));
          await tx
            .update(events)
            .set({ registeredCount: sql`GREATEST(0, ${events.registeredCount} - 1)` })
            .where(eq(events.id, eventId));
        });
        const [updated] = await db.select().from(events).where(eq(events.id, eventId));
        res.json({ event: { ...updated, isRegistered: false } });
        return;
      }

      if (existingEvent[0].registeredCount >= existingEvent[0].maxSeats) {
        res.status(409).json({ error: 'Cet événement est complet.' });
        return;
      }

      await db.transaction(async (tx) => {
        await tx
          .insert(eventRegistrations)
          .values({ eventId, userUid: registrantKey })
          .onConflictDoNothing();
        await tx
          .update(events)
          .set({ registeredCount: sql`${events.registeredCount} + 1` })
          .where(eq(events.id, eventId));
      });
      const [updated] = await db.select().from(events).where(eq(events.id, eventId));
      res.json({ event: { ...updated, isRegistered: true } });
      return;
    }

    res.status(400).json({ error: 'Identifiant de participant requis.' });
  } catch (error) {
    console.error('Event registration error:', error);
    res.status(500).json({ error: 'Erreur lors de la réservation.' });
  }
});

// Blog likes & comments
app.post('/api/posts/:id/like', async (req: Request, res: Response) => {
  try {
    const postId = req.params.id;
    const updated = await db
      .update(blogPosts)
      .set({ likes: sql`${blogPosts.likes} + 1` })
      .where(eq(blogPosts.id, postId))
      .returning();

    if (!updated[0]) {
      res.status(404).json({ error: 'Publication introuvable.' });
      return;
    }
    res.json({ post: updated[0] });
  } catch (error) {
    console.error('Post like error:', error);
    res.status(500).json({ error: 'Erreur lors de l’ajout du j’aime.' });
  }
});

app.post('/api/posts/:id/view', async (req: Request, res: Response) => {
  try {
    const postId = req.params.id;
    const updated = await db
      .update(blogPosts)
      .set({ views: sql`${blogPosts.views} + 1` })
      .where(eq(blogPosts.id, postId))
      .returning();

    if (!updated[0]) {
      res.status(404).json({ error: 'Publication introuvable.' });
      return;
    }
    res.json({ post: updated[0] });
  } catch (error) {
    console.error('Post view error:', error);
    res.status(500).json({ error: 'Erreur interne.' });
  }
});

app.post('/api/posts/:id/comments', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const postId = req.params.id;
    const schema = z.object({
      author: z.string().trim().min(2).max(100),
      text: z.string().trim().min(2).max(1500),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Veuillez saisir un nom et un commentaire valides.' });
      return;
    }

    const exists = await db.select().from(blogPosts).where(eq(blogPosts.id, postId)).limit(1);
    if (!exists[0]) {
      res.status(404).json({ error: 'Publication introuvable.' });
      return;
    }

    const [created] = await db
      .insert(blogComments)
      .values({
        postId,
        author: parsed.data.author,
        userUid: req.dbUser?.uid ?? null,
        text: parsed.data.text,
      })
      .returning();

    res.status(201).json({
      comment: {
        id: created.id,
        author: created.author,
        text: created.text,
        date: created.createdAt.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }),
      },
    });
  } catch (error) {
    console.error('Comment creation error:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer le commentaire.' });
  }
});

// Cart checkout with atomic stock decrement
app.post('/api/orders', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = orderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Commande invalide.' });
      return;
    }

    const productIds = [...new Set(parsed.data.items.map((i) => i.productId))];
    const dbProducts = await db
      .select()
      .from(shopProducts)
      .where(inArray(shopProducts.id, productIds));

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));
    let total = 0;

    const lineItems: Array<{
      productId: string;
      productTitle: string;
      format: 'Physical' | 'Digital';
      quantity: number;
      unitPrice: number;
    }> = [];

    for (const item of parsed.data.items) {
      const product = productMap.get(item.productId);
      if (!product) {
        res.status(404).json({ error: 'Un article du panier n’est plus disponible.' });
        return;
      }
      if (item.format === 'Physical' && product.stock < item.quantity) {
        res.status(409).json({ error: `Stock insuffisant pour "${product.title}".` });
        return;
      }
      const unitPrice =
        item.format === 'Digital' && product.digitalPrice != null
          ? product.digitalPrice
          : product.price;
      total += unitPrice * item.quantity;
      lineItems.push({
        productId: product.id,
        productTitle: product.title,
        format: item.format,
        quantity: item.quantity,
        unitPrice,
      });
    }

    const orderId = makeId('ord');
    await db.transaction(async (tx) => {
      await tx.insert(orders).values({
        id: orderId,
        userUid: req.dbUser?.uid ?? null,
        customerEmail: parsed.data.customerEmail || req.dbUser?.email || null,
        customerName: parsed.data.customerName || req.dbUser?.displayName || null,
        totalAmount: Math.round(total * 100) / 100,
        status: 'confirmed',
      });

      for (const li of lineItems) {
        await tx.insert(orderItems).values({
          orderId,
          ...li,
        });
        if (li.format === 'Physical') {
          await tx
            .update(shopProducts)
            .set({ stock: sql`GREATEST(0, ${shopProducts.stock} - ${li.quantity})` })
            .where(eq(shopProducts.id, li.productId));
        }
      }
    });

    const updatedProducts = await db.select().from(shopProducts).orderBy(desc(shopProducts.createdAt));
    res.status(201).json({ orderId, totalAmount: total, products: updatedProducts });
  } catch (error) {
    console.error('Order creation error:', error);
    res.status(500).json({ error: 'Impossible de finaliser la commande.' });
  }
});

// Member registration (pending admin approval)
app.post('/api/members/register', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = memberCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Informations d’inscription invalides.' });
      return;
    }

    const emailNormalized = (req.dbUser?.email || parsed.data.email).toLowerCase().trim();
    const existing = await db
      .select()
      .from(communityMembers)
      .where(eq(communityMembers.email, emailNormalized))
      .limit(1);

    if (existing[0]) {
      res.status(409).json({ error: 'Un compte membre existe déjà avec cet e-mail.' });
      return;
    }

    const [created] = await db
      .insert(communityMembers)
      .values({
        id: makeId('mem'),
        userUid: req.dbUser?.uid ?? null,
        name: parsed.data.name,
        email: emailNormalized,
        role: parsed.data.role,
        pupitre: parsed.data.pupitre,
        department: parsed.data.department,
        phone: parsed.data.phone ?? null,
        bio: parsed.data.bio ?? null,
        avatar: sanitizeUrl(parsed.data.avatar) || '',
        activeSince: 'En attente de validation',
        isOnline: true,
        status: 'En attente',
        approvalStatus: 'pending',
        registrationDate: new Date().toISOString().slice(0, 10),
      })
      .returning();

    res.status(201).json({ member: created });
  } catch (error) {
    console.error('Member registration error:', error);
    res.status(500).json({ error: 'Impossible de soumettre la demande d’adhésion.' });
  }
});

// Authenticated member declares attendance
app.post('/api/attendances', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = attendanceCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Données de présence invalides.' });
      return;
    }

    const uid = req.dbUser!.uid;
    const isAdmin = req.dbUser!.role === 'admin';
    let targetMember = null;

    if (parsed.data.memberId && isAdmin) {
      const rows = await db
        .select()
        .from(communityMembers)
        .where(eq(communityMembers.id, parsed.data.memberId))
        .limit(1);
      targetMember = rows[0] || null;
    } else {
      const rows = await db
        .select()
        .from(communityMembers)
        .where(eq(communityMembers.userUid, uid))
        .limit(1);
      targetMember = rows[0] || null;
    }

    if (!targetMember) {
      res.status(400).json({ error: 'Aucun profil Lévite associé à votre compte.' });
      return;
    }

    if (!isAdmin && targetMember.approvalStatus !== 'approved') {
      res.status(403).json({
        error: 'Votre compte doit être approuvé par l’administrateur ou le coordonnateur avant de déclarer votre présence.',
      });
      return;
    }

    const [created] = await db
      .insert(attendances)
      .values({
        id: makeId('att'),
        activityId: parsed.data.activityId,
        activityTitle: parsed.data.activityTitle,
        activityType: parsed.data.activityType,
        date: parsed.data.date,
        time: parsed.data.time,
        location: parsed.data.location,
        memberId: targetMember.id,
        memberName: targetMember.name,
        memberEmail: targetMember.email,
        memberRole: targetMember.role,
        memberPupitre: targetMember.pupitre,
        memberAvatar: targetMember.avatar,
        status: 'pending',
        declaredAt: new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }),
        note: parsed.data.note ?? null,
      })
      .returning();

    res.status(201).json({ attendance: created });
  } catch (error) {
    console.error('Attendance creation error:', error);
    res.status(500).json({ error: 'Impossible de déclarer la présence.' });
  }
});

// =========================================================================
// ADMIN ENDPOINTS (Server-side RBAC: requireAdmin)
// All DELETE routes perform REAL permanent PostgreSQL deletions
// =========================================================================

// TRACKS (no predefined songs — admin publishes/imports/deletes permanently)
app.post('/api/admin/tracks', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = trackCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Informations du chant invalides.' });
      return;
    }
    const d = parsed.data;
    const cleanAudioUrl = sanitizeUrl(d.audioUrl);
    const derivedMediaId = d.audioMediaId || extractMediaId(cleanAudioUrl);

    const [created] = await db
      .insert(tracks)
      .values({
        id: makeId('trk'),
        title: d.title,
        artist: d.artist,
        album: d.album,
        year: d.year,
        duration: d.duration,
        durationSeconds: d.durationSeconds ?? 240,
        coverImage: sanitizeUrl(d.coverImage) || 'asset:album',
        lyrics: d.lyrics,
        audioUrl: cleanAudioUrl,
        audioMediaId: derivedMediaId,
        audioFileName: d.audioFileName ?? null,
        audioFileSize: d.audioFileSize ?? null,
        isSingle: d.isSingle,
        youtubeUrl: sanitizeUrl(d.youtubeUrl),
        spotifyUrl: sanitizeUrl(d.spotifyUrl),
        appleMusicUrl: sanitizeUrl(d.appleMusicUrl),
        publishedAt: new Date().toISOString().slice(0, 10),
      })
      .returning();

    res.status(201).json({ track: created });
  } catch (error) {
    console.error('Track create error:', error);
    res.status(500).json({ error: 'Impossible de publier ce chant.' });
  }
});

app.put('/api/admin/tracks/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = trackCreateSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Données invalides.' });
      return;
    }
    const d = parsed.data;
    const patch: Record<string, unknown> = {};
    if (d.title !== undefined) patch.title = d.title;
    if (d.artist !== undefined) patch.artist = d.artist;
    if (d.album !== undefined) patch.album = d.album;
    if (d.year !== undefined) patch.year = d.year;
    if (d.duration !== undefined) patch.duration = d.duration;
    if (d.durationSeconds !== undefined) patch.durationSeconds = d.durationSeconds;
    if (d.coverImage !== undefined) patch.coverImage = sanitizeUrl(d.coverImage) || 'asset:album';
    if (d.lyrics !== undefined) patch.lyrics = d.lyrics;
    if (d.audioUrl !== undefined) patch.audioUrl = sanitizeUrl(d.audioUrl);
    if (d.audioMediaId !== undefined) patch.audioMediaId = d.audioMediaId;
    if (d.audioFileName !== undefined) patch.audioFileName = d.audioFileName;
    if (d.audioFileSize !== undefined) patch.audioFileSize = d.audioFileSize;
    if (d.isSingle !== undefined) patch.isSingle = d.isSingle;
    if (d.youtubeUrl !== undefined) patch.youtubeUrl = sanitizeUrl(d.youtubeUrl);
    if (d.spotifyUrl !== undefined) patch.spotifyUrl = sanitizeUrl(d.spotifyUrl);
    if (d.appleMusicUrl !== undefined) patch.appleMusicUrl = sanitizeUrl(d.appleMusicUrl);

    const [updated] = await db
      .update(tracks)
      .set(patch)
      .where(eq(tracks.id, req.params.id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Chant introuvable.' });
      return;
    }
    res.json({ track: updated });
  } catch (error) {
    console.error('Track update error:', error);
    res.status(500).json({ error: 'Impossible de mettre à jour ce chant.' });
  }
});

app.delete('/api/admin/tracks/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const [deleted] = await db
      .delete(tracks)
      .where(eq(tracks.id, req.params.id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: 'Chant introuvable.' });
      return;
    }

    // Permanently remove attached uploaded media rows
    const mediaIdsToDelete = [
      deleted.audioMediaId,
      extractMediaId(deleted.coverImage),
    ].filter((v): v is string => Boolean(v));

    if (mediaIdsToDelete.length > 0) {
      await db.delete(mediaFiles).where(inArray(mediaFiles.id, mediaIdsToDelete));
    }

    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('Track delete error:', error);
    res.status(500).json({ error: 'Impossible de supprimer définitivement ce chant.' });
  }
});

// ALBUMS
app.post('/api/admin/albums', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = albumCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Informations de l’album invalides.' });
      return;
    }
    const d = parsed.data;
    const [created] = await db
      .insert(albums)
      .values({
        id: makeId('alb'),
        title: d.title,
        year: d.year,
        type: d.type,
        coverImage: sanitizeUrl(d.coverImage) || 'asset:album',
        tracksCount: d.tracksCount,
        spotifyUrl: sanitizeUrl(d.spotifyUrl),
        youtubeUrl: sanitizeUrl(d.youtubeUrl),
      })
      .returning();

    res.status(201).json({ album: created });
  } catch (error) {
    console.error('Album create error:', error);
    res.status(500).json({ error: 'Impossible d’ajouter cet album.' });
  }
});

app.delete('/api/admin/albums/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const [deleted] = await db.delete(albums).where(eq(albums.id, req.params.id)).returning();
    if (!deleted) {
      res.status(404).json({ error: 'Album introuvable.' });
      return;
    }
    const mediaId = extractMediaId(deleted.coverImage);
    if (mediaId) await db.delete(mediaFiles).where(eq(mediaFiles.id, mediaId));
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('Album delete error:', error);
    res.status(500).json({ error: 'Impossible de supprimer cet album.' });
  }
});

// VIDEOS
app.post('/api/admin/videos', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = videoCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Données vidéo invalides.' });
      return;
    }
    const d = parsed.data;
    const [created] = await db
      .insert(videos)
      .values({
        id: makeId('vid'),
        title: d.title,
        category: d.category,
        duration: d.duration,
        views: d.views,
        thumbnail: sanitizeUrl(d.thumbnail) || 'asset:concert',
        videoUrl: sanitizeUrl(d.videoUrl),
        description: d.description,
      })
      .returning();

    res.status(201).json({ video: created });
  } catch (error) {
    console.error('Video create error:', error);
    res.status(500).json({ error: 'Impossible d’ajouter la vidéo.' });
  }
});

app.delete('/api/admin/videos/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const [deleted] = await db.delete(videos).where(eq(videos.id, req.params.id)).returning();
    if (!deleted) {
      res.status(404).json({ error: 'Vidéo introuvable.' });
      return;
    }
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('Video delete error:', error);
    res.status(500).json({ error: 'Impossible de supprimer cette vidéo.' });
  }
});

// GALLERY PHOTOS
app.post('/api/admin/gallery', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = galleryCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Informations photo invalides.' });
      return;
    }
    const d = parsed.data;
    const safeImage = sanitizeUrl(d.image);
    if (!safeImage) {
      res.status(400).json({ error: 'Lien d’image invalide.' });
      return;
    }

    const [created] = await db
      .insert(galleryPhotos)
      .values({
        id: makeId('gal'),
        title: d.title,
        category: d.category,
        date: d.date,
        image: safeImage,
        location: d.location,
        description: d.description,
        uploadedAt: new Date().toISOString().slice(0, 10),
      })
      .returning();

    res.status(201).json({ photo: created });
  } catch (error) {
    console.error('Gallery create error:', error);
    res.status(500).json({ error: 'Impossible d’ajouter la photo.' });
  }
});

app.delete('/api/admin/gallery/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const [deleted] = await db
      .delete(galleryPhotos)
      .where(eq(galleryPhotos.id, req.params.id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: 'Photo introuvable.' });
      return;
    }
    const mediaId = extractMediaId(deleted.image);
    if (mediaId) await db.delete(mediaFiles).where(eq(mediaFiles.id, mediaId));
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('Gallery delete error:', error);
    res.status(500).json({ error: 'Impossible de supprimer cette photo.' });
  }
});

// BLOG POSTS & ACTUALITÉS
app.post('/api/admin/posts', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = postCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Informations de l’article invalides.' });
      return;
    }
    const d = parsed.data;
    const formattedDate =
      d.date ||
      new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });

    const [created] = await db
      .insert(blogPosts)
      .values({
        id: makeId('post'),
        title: d.title,
        category: d.category,
        excerpt: d.excerpt || d.content.slice(0, 180),
        content: d.content,
        date: formattedDate,
        readTime: d.readTime,
        author: d.author,
        authorRole: d.authorRole,
        image: sanitizeUrl(d.image) || 'asset:concert',
        views: 0,
        likes: 0,
        isFeatured: d.isFeatured,
      })
      .returning();

    res.status(201).json({ post: created });
  } catch (error) {
    console.error('Post create error:', error);
    res.status(500).json({ error: 'Impossible de publier cette actualité.' });
  }
});

app.put('/api/admin/posts/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = postCreateSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Données invalides.' });
      return;
    }
    const d = parsed.data;
    const patch: Record<string, unknown> = {};
    if (d.title !== undefined) patch.title = d.title;
    if (d.category !== undefined) patch.category = d.category;
    if (d.excerpt !== undefined) patch.excerpt = d.excerpt;
    if (d.content !== undefined) patch.content = d.content;
    if (d.date !== undefined) patch.date = d.date;
    if (d.readTime !== undefined) patch.readTime = d.readTime;
    if (d.author !== undefined) patch.author = d.author;
    if (d.authorRole !== undefined) patch.authorRole = d.authorRole;
    if (d.image !== undefined) patch.image = sanitizeUrl(d.image) || 'asset:concert';
    if (d.isFeatured !== undefined) patch.isFeatured = d.isFeatured;

    const [updated] = await db
      .update(blogPosts)
      .set(patch)
      .where(eq(blogPosts.id, req.params.id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Publication introuvable.' });
      return;
    }
    res.json({ post: updated });
  } catch (error) {
    console.error('Post update error:', error);
    res.status(500).json({ error: 'Impossible de modifier cette actualité.' });
  }
});

app.delete('/api/admin/posts/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const [deleted] = await db
      .delete(blogPosts)
      .where(eq(blogPosts.id, req.params.id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: 'Publication introuvable.' });
      return;
    }
    const mediaId = extractMediaId(deleted.image);
    if (mediaId) await db.delete(mediaFiles).where(eq(mediaFiles.id, mediaId));
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('Post delete error:', error);
    res.status(500).json({ error: 'Impossible de supprimer cette publication.' });
  }
});

// EVENTS
app.post('/api/admin/events', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = eventCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Informations de l’événement invalides.' });
      return;
    }
    const d = parsed.data;
    const [created] = await db
      .insert(events)
      .values({
        id: makeId('evt'),
        day: d.day,
        month: d.month,
        date: d.date ?? null,
        title: d.title,
        tag: d.tag,
        time: d.time,
        location: d.location,
        description: d.description,
        registeredCount: d.registeredCount,
        maxSeats: d.maxSeats,
        image: sanitizeUrl(d.image) || 'asset:concert',
        isNew: d.isNew,
        isUpdated: d.isUpdated,
        updateNote: d.updateNote ?? null,
      })
      .returning();

    res.status(201).json({ event: created });
  } catch (error) {
    console.error('Event create error:', error);
    res.status(500).json({ error: 'Impossible de créer cet événement.' });
  }
});

app.put('/api/admin/events/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = eventCreateSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Données invalides.' });
      return;
    }
    const d = parsed.data;
    const patch: Record<string, unknown> = { isUpdated: true };
    if (d.day !== undefined) patch.day = d.day;
    if (d.month !== undefined) patch.month = d.month;
    if (d.date !== undefined) patch.date = d.date;
    if (d.title !== undefined) patch.title = d.title;
    if (d.tag !== undefined) patch.tag = d.tag;
    if (d.time !== undefined) patch.time = d.time;
    if (d.location !== undefined) patch.location = d.location;
    if (d.description !== undefined) patch.description = d.description;
    if (d.maxSeats !== undefined) patch.maxSeats = d.maxSeats;
    if (d.image !== undefined) patch.image = sanitizeUrl(d.image) || 'asset:concert';
    if (d.updateNote !== undefined) patch.updateNote = d.updateNote;

    const [updated] = await db
      .update(events)
      .set(patch)
      .where(eq(events.id, req.params.id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Événement introuvable.' });
      return;
    }
    res.json({ event: updated });
  } catch (error) {
    console.error('Event update error:', error);
    res.status(500).json({ error: 'Impossible de modifier cet événement.' });
  }
});

app.delete('/api/admin/events/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const [deleted] = await db
      .delete(events)
      .where(eq(events.id, req.params.id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: 'Événement introuvable.' });
      return;
    }
    const mediaId = extractMediaId(deleted.image);
    if (mediaId) await db.delete(mediaFiles).where(eq(mediaFiles.id, mediaId));
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('Event delete error:', error);
    res.status(500).json({ error: 'Impossible de supprimer cet événement.' });
  }
});

// SHOP PRODUCTS
app.post('/api/admin/products', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = productCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Informations produit invalides.' });
      return;
    }
    const d = parsed.data;
    const [created] = await db
      .insert(shopProducts)
      .values({
        id: makeId('prod'),
        title: d.title,
        subtitle: d.subtitle,
        category: d.category,
        price: d.price,
        stock: d.stock,
        description: d.description,
        image: sanitizeUrl(d.image) || 'asset:hero',
        isFeatured: d.isFeatured,
        badge: d.badge ?? null,
        format: d.format,
        digitalPrice: d.digitalPrice ?? null,
      })
      .returning();

    res.status(201).json({ product: created });
  } catch (error) {
    console.error('Product create error:', error);
    res.status(500).json({ error: 'Impossible d’ajouter cet article.' });
  }
});

app.patch('/api/admin/products/:id/stock', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({ stock: z.coerce.number().int().min(0).max(100000) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Quantité de stock invalide.' });
      return;
    }
    const [updated] = await db
      .update(shopProducts)
      .set({ stock: parsed.data.stock })
      .where(eq(shopProducts.id, req.params.id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Produit introuvable.' });
      return;
    }
    res.json({ product: updated });
  } catch (error) {
    console.error('Stock update error:', error);
    res.status(500).json({ error: 'Impossible de mettre à jour le stock.' });
  }
});

app.delete('/api/admin/products/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const [deleted] = await db
      .delete(shopProducts)
      .where(eq(shopProducts.id, req.params.id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: 'Produit introuvable.' });
      return;
    }
    const mediaId = extractMediaId(deleted.image);
    if (mediaId) await db.delete(mediaFiles).where(eq(mediaFiles.id, mediaId));
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('Product delete error:', error);
    res.status(500).json({ error: 'Impossible de supprimer ce produit.' });
  }
});

// COMMUNITY MEMBERS
app.post('/api/admin/members', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = memberCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Informations membre invalides.' });
      return;
    }
    const [created] = await db
      .insert(communityMembers)
      .values({
        id: makeId('mem'),
        name: parsed.data.name,
        email: parsed.data.email.toLowerCase().trim(),
        role: parsed.data.role,
        pupitre: parsed.data.pupitre,
        department: parsed.data.department,
        phone: parsed.data.phone ?? null,
        bio: parsed.data.bio ?? null,
        avatar: sanitizeUrl(parsed.data.avatar) || '',
        activeSince: 'Actif',
        isOnline: false,
        status: 'Engagé',
        approvalStatus: 'approved',
        registrationDate: new Date().toISOString().slice(0, 10),
        approvedAt: new Date().toISOString().slice(0, 10),
        approvedBy: req.dbUser?.displayName || req.dbUser?.email || 'Admin',
      })
      .returning();

    res.status(201).json({ member: created });
  } catch (error) {
    console.error('Admin member create error:', error);
    res.status(500).json({ error: 'Impossible d’ajouter ce membre.' });
  }
});

app.patch('/api/admin/members/:id/status', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      approvalStatus: z.enum(['approved', 'pending', 'rejected']),
      rejectionReason: z.string().max(400).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Statut invalide.' });
      return;
    }

    const patch: Record<string, unknown> = {
      approvalStatus: parsed.data.approvalStatus,
    };
    if (parsed.data.approvalStatus === 'approved') {
      patch.status = 'Engagé';
      patch.activeSince = 'Membre approuvé';
      patch.approvedAt = new Date().toISOString().slice(0, 10);
      patch.approvedBy = req.dbUser?.displayName || req.dbUser?.email || 'Admin';
      patch.rejectionReason = null;
    } else if (parsed.data.approvalStatus === 'rejected') {
      patch.status = 'Suspendu';
      patch.rejectionReason = parsed.data.rejectionReason ?? 'Non retenu par la direction.';
    } else {
      patch.status = 'En attente';
    }

    const [updated] = await db
      .update(communityMembers)
      .set(patch)
      .where(eq(communityMembers.id, req.params.id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Membre introuvable.' });
      return;
    }
    res.json({ member: updated });
  } catch (error) {
    console.error('Member status update error:', error);
    res.status(500).json({ error: 'Impossible de mettre à jour le statut.' });
  }
});

app.delete('/api/admin/members/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const [deleted] = await db
      .delete(communityMembers)
      .where(eq(communityMembers.id, req.params.id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: 'Membre introuvable.' });
      return;
    }
    // Attendances cascade automatically via FK ON DELETE CASCADE
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('Member delete error:', error);
    res.status(500).json({ error: 'Impossible de supprimer ce membre.' });
  }
});

// ATTENDANCES
app.patch('/api/admin/attendances/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      status: z.enum(['approved', 'rejected', 'pending']),
      adminNote: z.string().max(400).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Statut de présence invalide.' });
      return;
    }

    const [updated] = await db
      .update(attendances)
      .set({
        status: parsed.data.status,
        adminNote: parsed.data.adminNote ?? null,
        validatedAt: new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }),
        validatedBy: req.dbUser?.displayName || req.dbUser?.email || 'Admin',
      })
      .where(eq(attendances.id, req.params.id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Présence introuvable.' });
      return;
    }
    res.json({ attendance: updated });
  } catch (error) {
    console.error('Attendance update error:', error);
    res.status(500).json({ error: 'Impossible de valider cette présence.' });
  }
});

app.delete('/api/admin/attendances/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const [deleted] = await db
      .delete(attendances)
      .where(eq(attendances.id, req.params.id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: 'Présence introuvable.' });
      return;
    }
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('Attendance delete error:', error);
    res.status(500).json({ error: 'Impossible de supprimer cette présence.' });
  }
});

// TEAM
app.post('/api/admin/team', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = teamCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Données invalides.' });
      return;
    }
    const [created] = await db
      .insert(teamMembers)
      .values({
        id: makeId('tm'),
        name: parsed.data.name,
        role: parsed.data.role,
        bio: parsed.data.bio,
        image: sanitizeUrl(parsed.data.image) || '',
        category: parsed.data.category,
      })
      .returning();

    res.status(201).json({ teamMember: created });
  } catch (error) {
    console.error('Team create error:', error);
    res.status(500).json({ error: 'Impossible d’ajouter ce membre à l’équipe.' });
  }
});

app.delete('/api/admin/team/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const [deleted] = await db
      .delete(teamMembers)
      .where(eq(teamMembers.id, req.params.id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: 'Membre d’équipe introuvable.' });
      return;
    }
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('Team delete error:', error);
    res.status(500).json({ error: 'Impossible de supprimer ce membre d’équipe.' });
  }
});

// REHEARSALS
app.post('/api/admin/rehearsals', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = rehearsalCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Informations de répétition invalides.' });
      return;
    }
    const [created] = await db
      .insert(rehearsals)
      .values({
        id: makeId('reh'),
        ...parsed.data,
      })
      .returning();

    res.status(201).json({ rehearsal: created });
  } catch (error) {
    console.error('Rehearsal create error:', error);
    res.status(500).json({ error: 'Impossible de créer cette répétition.' });
  }
});

app.delete('/api/admin/rehearsals/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const [deleted] = await db
      .delete(rehearsals)
      .where(eq(rehearsals.id, req.params.id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: 'Répétition introuvable.' });
      return;
    }
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('Rehearsal delete error:', error);
    res.status(500).json({ error: 'Impossible de supprimer cette répétition.' });
  }
});

// Contact messages inbox (admin only)
app.get('/api/admin/messages', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(contactMessages)
      .orderBy(desc(contactMessages.createdAt));
    res.json({ messages: rows });
  } catch (error) {
    console.error('Messages fetch error:', error);
    res.status(500).json({ error: 'Impossible de charger les messages.' });
  }
});

app.delete('/api/admin/messages/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    const [deleted] = await db
      .delete(contactMessages)
      .where(eq(contactMessages.id, id))
      .returning();
    if (!deleted) {
      res.status(404).json({ error: 'Message introuvable.' });
      return;
    }
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('Message delete error:', error);
    res.status(500).json({ error: 'Impossible de supprimer ce message.' });
  }
});

// Site settings: cover image (admin only)
app.put('/api/admin/settings/cover', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      coverImage: z.string().trim().min(1).max(1000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Image de couverture invalide.' });
      return;
    }

    const sanitized = sanitizeUrl(parsed.data.coverImage);
    if (!sanitized) {
      res.status(400).json({ error: 'URL d’image non autorisée. Importez une image ou utilisez un lien http(s).' });
      return;
    }

    const existing = await db
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.key, 'cover_image'))
      .limit(1);

    const previousValue = existing[0]?.value ?? null;

    await db
      .insert(siteSettings)
      .values({ key: 'cover_image', value: sanitized, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: siteSettings.key,
        set: { value: sanitized, updatedAt: new Date() },
      });

    // Permanently remove replaced custom uploaded cover image if no longer referenced elsewhere
    const oldMediaId = extractMediaId(previousValue);
    const newMediaId = extractMediaId(sanitized);
    if (oldMediaId && oldMediaId !== newMediaId && previousValue) {
      const refCheck = await db.execute(sql`
        SELECT 1 FROM (
          SELECT cover_image AS url FROM tracks
          UNION ALL SELECT cover_image FROM albums
          UNION ALL SELECT thumbnail FROM videos
          UNION ALL SELECT image FROM gallery_photos
          UNION ALL SELECT image FROM blog_posts
          UNION ALL SELECT image FROM events
          UNION ALL SELECT image FROM shop_products
        ) refs
        WHERE refs.url = ${previousValue}
        LIMIT 1
      `);
      if (!refCheck.rows || refCheck.rows.length === 0) {
        await db.delete(mediaFiles).where(eq(mediaFiles.id, oldMediaId));
      }
    }

    res.json({ coverImage: sanitized });
  } catch (error) {
    console.error('Cover image update error:', error);
    res.status(500).json({ error: 'Impossible de mettre à jour l’image de couverture.' });
  }
});

// Unknown API routes return clean JSON 404
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Route API introuvable.' });
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Spirit Fire server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
