import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  photoUrl: text('photo_url'),
  role: text('role').notNull().default('member'), // 'admin' | 'member'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const mediaFiles = pgTable('media_files', {
  id: text('id').primaryKey(),
  mimeType: text('mime_type').notNull(),
  fileName: text('file_name').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  dataBase64: text('data_base64').notNull(),
  isPrivate: boolean('is_private').notNull().default(false),
  createdByUid: text('created_by_uid'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const tracks = pgTable('tracks', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  artist: text('artist').notNull(),
  album: text('album').notNull(),
  year: integer('year').notNull(),
  duration: text('duration').notNull(),
  durationSeconds: integer('duration_seconds').notNull().default(240),
  coverImage: text('cover_image').notNull(),
  lyrics: text('lyrics').notNull().default(''),
  audioUrl: text('audio_url'),
  audioMediaId: text('audio_media_id').references(() => mediaFiles.id, { onDelete: 'set null' }),
  audioFileName: text('audio_file_name'),
  audioFileSize: text('audio_file_size'),
  isSingle: boolean('is_single').notNull().default(true),
  youtubeUrl: text('youtube_url'),
  spotifyUrl: text('spotify_url'),
  appleMusicUrl: text('apple_music_url'),
  publishedAt: text('published_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const albums = pgTable('albums', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  year: integer('year').notNull(),
  type: text('type').notNull().default('Album Studio'),
  coverImage: text('cover_image').notNull(),
  tracksCount: integer('tracks_count').notNull().default(0),
  spotifyUrl: text('spotify_url'),
  youtubeUrl: text('youtube_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const videos = pgTable('videos', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  duration: text('duration').notNull(),
  views: text('views').notNull().default('0 vue'),
  thumbnail: text('thumbnail').notNull(),
  videoUrl: text('video_url'),
  description: text('description').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const galleryPhotos = pgTable('gallery_photos', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  date: text('date').notNull(),
  image: text('image').notNull(),
  location: text('location').notNull(),
  description: text('description').notNull().default(''),
  uploadedAt: text('uploaded_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const teamMembers = pgTable('team_members', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  role: text('role').notNull(),
  bio: text('bio').notNull().default(''),
  image: text('image').notNull().default(''),
  category: text('category').notNull().default('Direction'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const events = pgTable('events', {
  id: text('id').primaryKey(),
  day: text('day').notNull(),
  month: text('month').notNull(),
  date: text('date'),
  title: text('title').notNull(),
  tag: text('tag').notNull().default('Concert'),
  time: text('time').notNull(),
  location: text('location').notNull(),
  description: text('description').notNull().default(''),
  registeredCount: integer('registered_count').notNull().default(0),
  maxSeats: integer('max_seats').notNull().default(100),
  image: text('image'),
  isNew: boolean('is_new').notNull().default(false),
  isUpdated: boolean('is_updated').notNull().default(false),
  updateNote: text('update_note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const eventRegistrations = pgTable(
  'event_registrations',
  {
    id: serial('id').primaryKey(),
    eventId: text('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    userUid: text('user_uid').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('event_reg_unique_idx').on(table.eventId, table.userUid)]
);

export const shopProducts = pgTable('shop_products', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  subtitle: text('subtitle').notNull().default(''),
  category: text('category').notNull().default('clothing'),
  price: doublePrecision('price').notNull(),
  stock: integer('stock').notNull().default(0),
  description: text('description').notNull().default(''),
  image: text('image').notNull().default(''),
  isFeatured: boolean('is_featured').notNull().default(false),
  badge: text('badge'),
  format: text('format').default('Physical'),
  digitalPrice: doublePrecision('digital_price'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: text('id').primaryKey(),
  userUid: text('user_uid'),
  customerEmail: text('customer_email'),
  customerName: text('customer_name'),
  totalAmount: doublePrecision('total_amount').notNull(),
  status: text('status').notNull().default('confirmed'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: text('order_id')
    .notNull()
    .references(() => orders.id, { onDelete: 'cascade' }),
  productId: text('product_id').references(() => shopProducts.id, { onDelete: 'set null' }),
  productTitle: text('product_title').notNull(),
  format: text('format').notNull().default('Physical'),
  quantity: integer('quantity').notNull(),
  unitPrice: doublePrecision('unit_price').notNull(),
});

export const blogPosts = pgTable('blog_posts', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull().default('Nouvelles'),
  excerpt: text('excerpt').notNull().default(''),
  content: text('content').notNull(),
  date: text('date').notNull(),
  readTime: text('read_time').notNull().default('3 min de lecture'),
  author: text('author').notNull(),
  authorRole: text('author_role').notNull().default('Rédaction Spirit Fire'),
  image: text('image').notNull().default(''),
  views: integer('views').notNull().default(0),
  likes: integer('likes').notNull().default(0),
  isFeatured: boolean('is_featured').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const blogComments = pgTable('blog_comments', {
  id: serial('id').primaryKey(),
  postId: text('post_id')
    .notNull()
    .references(() => blogPosts.id, { onDelete: 'cascade' }),
  author: text('author').notNull(),
  userUid: text('user_uid'),
  text: text('text').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const communityMembers = pgTable('community_members', {
  id: text('id').primaryKey(),
  userUid: text('user_uid'),
  name: text('name').notNull(),
  firstName: text('first_name').notNull().default(''),
  lastName: text('last_name').notNull().default(''),
  email: text('email').notNull(),
  role: text('role').notNull().default('Chantre'),
  pupitre: text('pupitre').notNull().default(''),
  section: text('section').notNull().default(''),
  department: text('department').notNull().default('Louange'),
  avatar: text('avatar').notNull().default(''),
  phone: text('phone'),
  activeSince: text('active_since').notNull().default('Nouveau membre'),
  isOnline: boolean('is_online').notNull().default(false),
  status: text('status').notNull().default('En attente'),
  approvalStatus: text('approval_status').notNull().default('pending'),
  registrationDate: text('registration_date'),
  approvedAt: text('approved_at'),
  approvedBy: text('approved_by'),
  rejectionReason: text('rejection_reason'),
  bio: text('bio'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const attendances = pgTable('attendances', {
  id: text('id').primaryKey(),
  activityId: text('activity_id').notNull(),
  activityTitle: text('activity_title').notNull(),
  activityType: text('activity_type').notNull().default('rehearsal'),
  date: text('date').notNull(),
  time: text('time').notNull(),
  location: text('location').notNull(),
  memberId: text('member_id')
    .notNull()
    .references(() => communityMembers.id, { onDelete: 'cascade' }),
  memberName: text('member_name').notNull(),
  memberEmail: text('member_email'),
  memberRole: text('member_role').notNull(),
  memberPupitre: text('member_pupitre'),
  memberAvatar: text('member_avatar'),
  status: text('status').notNull().default('pending'),
  declaredAt: text('declared_at').notNull(),
  validatedAt: text('validated_at'),
  validatedBy: text('validated_by'),
  note: text('note'),
  adminNote: text('admin_note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const rehearsals = pgTable('rehearsals', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  date: text('date').notNull(),
  time: text('time').notNull(),
  isMandatory: boolean('is_mandatory').notNull().default(false),
  location: text('location').notNull(),
  status: text('status').notNull().default('upcoming'),
  type: text('type'),
  startTime: text('start_time'),
  endTime: text('end_time'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const internalDocs = pgTable('internal_docs', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  fileSize: text('file_size').notNull(),
  icon: text('icon').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const trainingResources = pgTable('training_resources', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  type: text('type').notNull(),
  duration: text('duration').notNull(),
  description: text('description').notNull(),
  moduleNumber: integer('module_number'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const leviteResources = pgTable('levite_resources', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  resourceType: text('resource_type').notNull(), // 'partition' | 'grille' | 'lyrics_composition' | 'lyrics_interpretation' | 'audio' | 'video' | 'youtube'
  mediaKind: text('media_kind').notNull(), // 'pdf' | 'audio' | 'video' | 'youtube'
  targetAudience: text('target_audience').notNull().default('Tous'), // 'Tous' | 'Chantre' | 'Instrumentiste' | 'Direction'
  songKey: text('song_key'),
  description: text('description').notNull().default(''),
  fileUrl: text('file_url'),
  mediaId: text('media_id').references(() => mediaFiles.id, { onDelete: 'set null' }),
  fileName: text('file_name'),
  fileSize: text('file_size'),
  uploadedByUid: text('uploaded_by_uid'),
  uploadedByName: text('uploaded_by_name').notNull(),
  uploadedByRole: text('uploaded_by_role').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const absenceReports = pgTable('absence_reports', {
  id: text('id').primaryKey(),
  memberId: text('member_id')
    .notNull()
    .references(() => communityMembers.id, { onDelete: 'cascade' }),
  memberName: text('member_name').notNull(),
  memberRole: text('member_role').notNull(),
  memberSection: text('member_section').notNull().default(''),
  activityTitle: text('activity_title').notNull(),
  absenceDate: text('absence_date').notNull(),
  reason: text('reason').notNull(),
  proofMediaId: text('proof_media_id').references(() => mediaFiles.id, { onDelete: 'set null' }),
  proofFileName: text('proof_file_name'),
  proofFileSize: text('proof_file_size'),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  coordinatorNote: text('coordinator_note'),
  reviewedBy: text('reviewed_by'),
  reviewedAt: text('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const executiveReports = pgTable('executive_reports', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  periodType: text('period_type').notNull(), // 'trimestriel' | 'annuel'
  periodLabel: text('period_label').notNull(), // e.g. 'T1 2026' or 'Année 2026'
  year: integer('year').notNull(),
  eventsSummary: text('events_summary').notNull().default(''),
  organizationStatus: text('organization_status').notNull().default(''),
  progressSummary: text('progress_summary').notNull().default(''),
  attachmentMediaId: text('attachment_media_id').references(() => mediaFiles.id, { onDelete: 'set null' }),
  attachmentFileName: text('attachment_file_name'),
  attachmentFileSize: text('attachment_file_size'),
  authorUid: text('author_uid'),
  authorName: text('author_name').notNull(),
  authorRole: text('author_role').notNull(),
  status: text('status').notNull().default('submitted'), // 'submitted' | 'reviewed'
  promoterFeedback: text('promoter_feedback'),
  reviewedBy: text('reviewed_by'),
  reviewedAt: text('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const executiveMessages = pgTable('executive_messages', {
  id: serial('id').primaryKey(),
  senderUid: text('sender_uid'),
  senderName: text('sender_name').notNull(),
  senderRole: text('sender_role').notNull(),
  senderAvatar: text('sender_avatar').notNull().default(''),
  content: text('content').notNull().default(''),
  attachmentMediaId: text('attachment_media_id').references(() => mediaFiles.id, { onDelete: 'set null' }),
  attachmentFileName: text('attachment_file_name'),
  attachmentMimeType: text('attachment_mime_type'),
  attachmentFileSize: text('attachment_file_size'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const siteMetrics = pgTable('site_metrics', {
  key: text('key').primaryKey(),
  value: integer('value').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const siteSettings = pgTable('site_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const visitEvents = pgTable('visit_events', {
  id: serial('id').primaryKey(),
  path: text('path').notNull().default('home'),
  visitedAt: timestamp('visited_at').defaultNow().notNull(),
});

export const trackPlays = pgTable('track_plays', {
  id: serial('id').primaryKey(),
  trackId: text('track_id')
    .notNull()
    .references(() => tracks.id, { onDelete: 'cascade' }),
  playedAt: timestamp('played_at').defaultNow().notNull(),
});

// Relations
export const eventsRelations = relations(events, ({ many }) => ({
  registrations: many(eventRegistrations),
}));

export const eventRegistrationsRelations = relations(eventRegistrations, ({ one }) => ({
  event: one(events, {
    fields: [eventRegistrations.eventId],
    references: [events.id],
  }),
}));

export const blogPostsRelations = relations(blogPosts, ({ many }) => ({
  comments: many(blogComments),
}));

export const blogCommentsRelations = relations(blogComments, ({ one }) => ({
  post: one(blogPosts, {
    fields: [blogComments.postId],
    references: [blogPosts.id],
  }),
}));

export const communityMembersRelations = relations(communityMembers, ({ many }) => ({
  attendances: many(attendances),
}));

export const attendancesRelations = relations(attendances, ({ one }) => ({
  member: one(communityMembers, {
    fields: [attendances.memberId],
    references: [communityMembers.id],
  }),
}));

export const ordersRelations = relations(orders, ({ many }) => ({
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
}));
