import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

const DEFAULT_ADMIN_EMAIL = (process.env['ADMIN_EMAIL'] || 'abednegomalonga@gmail.com').toLowerCase().trim();

export interface DbUserRecord {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  role: string;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: DbUserRecord;
}

export function isConfiguredAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.toLowerCase().trim() === DEFAULT_ADMIN_EMAIL;
}

export async function upsertUserFromToken(token: DecodedIdToken): Promise<DbUserRecord> {
  const email = (token.email || '').toLowerCase().trim();
  const displayName = typeof token.name === 'string' ? token.name : null;
  const photoUrl = typeof token.picture === 'string' ? token.picture : null;
  const grantAdmin = isConfiguredAdminEmail(email) && token.email_verified !== false;

  try {
    const existingRows = await db
      .select()
      .from(users)
      .where(eq(users.uid, token.uid))
      .limit(1);

    const nextRole = grantAdmin
      ? 'admin'
      : existingRows[0]?.role || 'member';

    const result = await db
      .insert(users)
      .values({
        uid: token.uid,
        email,
        displayName,
        photoUrl,
        role: nextRole,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName,
          photoUrl,
          role: nextRole,
          updatedAt: new Date(),
        },
      })
      .returning({
        id: users.id,
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        photoUrl: users.photoUrl,
        role: users.role,
      });

    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Échec de synchronisation du compte utilisateur.', { cause: error });
  }
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.dbUser = await upsertUserFromToken(decoded);
  } catch {
    // Optional auth silently continues as anonymous
  }
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentification requise.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Jeton d’authentification manquant.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.dbUser = await upsertUserFromToken(decoded);
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Session expirée ou invalide. Veuillez vous reconnecter.' });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  await requireAuth(req, res, () => {
    if (req.dbUser?.role !== 'admin') {
      res.status(403).json({ error: 'Accès réservé à l’administrateur du ministère.' });
      return;
    }
    next();
  });
};
