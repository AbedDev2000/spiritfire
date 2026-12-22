import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  albums,
  attendances,
  blogPosts,
  communityMembers,
  events,
  galleryPhotos,
  internalDocs,
  rehearsals,
  shopProducts,
  siteMetrics,
  trainingResources,
  videos,
} from './schema.ts';
import {
  SEED_ALBUMS,
  SEED_ATTENDANCES,
  SEED_BLOG_POSTS,
  SEED_EVENTS,
  SEED_GALLERY_PHOTOS,
  SEED_INTERNAL_DOCS,
  SEED_MEMBERS,
  SEED_PRODUCTS,
  SEED_REHEARSALS,
  SEED_TRAINING_RESOURCES,
  SEED_VIDEOS,
} from './seedDataServer.ts';

const SEED_FLAG_KEY = 'initial_seed_done';

let seedPromise: Promise<void> | null = null;

/**
 * Performs a strictly ONE-TIME initial seed guarded by `site_metrics.initial_seed_done`.
 * Once completed, deleting any record from the admin panel is permanent forever
 * and will NEVER be re-inserted on refresh or server restart.
 * Tracks table intentionally starts EMPTY (no predefined songs).
 */
export async function ensureInitialSeedOnce(): Promise<void> {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    try {
      const existingFlag = await db
        .select()
        .from(siteMetrics)
        .where(eq(siteMetrics.key, SEED_FLAG_KEY))
        .limit(1);

      if (existingFlag.length > 0 && existingFlag[0].value >= 1) {
        return;
      }

      await db.transaction(async (tx) => {
        const claimed = await tx
          .insert(siteMetrics)
          .values({ key: SEED_FLAG_KEY, value: 1 })
          .onConflictDoNothing({ target: siteMetrics.key })
          .returning();

        if (claimed.length === 0) {
          return;
        }

        await tx
          .insert(siteMetrics)
          .values({ key: 'platform_views', value: 1420 })
          .onConflictDoNothing({ target: siteMetrics.key });

        await tx.insert(albums).values(SEED_ALBUMS).onConflictDoNothing();
        await tx.insert(videos).values(SEED_VIDEOS).onConflictDoNothing();
        await tx.insert(galleryPhotos).values(SEED_GALLERY_PHOTOS).onConflictDoNothing();
        await tx.insert(events).values(SEED_EVENTS).onConflictDoNothing();
        await tx.insert(shopProducts).values(SEED_PRODUCTS).onConflictDoNothing();
        await tx.insert(blogPosts).values(SEED_BLOG_POSTS).onConflictDoNothing();
        await tx.insert(communityMembers).values(SEED_MEMBERS).onConflictDoNothing();
        await tx.insert(rehearsals).values(SEED_REHEARSALS).onConflictDoNothing();
        await tx.insert(internalDocs).values(SEED_INTERNAL_DOCS).onConflictDoNothing();
        await tx.insert(trainingResources).values(SEED_TRAINING_RESOURCES).onConflictDoNothing();
        await tx.insert(attendances).values(SEED_ATTENDANCES).onConflictDoNothing();
      });
    } catch (error) {
      seedPromise = null;
      console.error('One-time seed failed:', error);
      throw error;
    }
  })();

  return seedPromise;
}
