import { initializeApp, getApps, getApp, cert, type ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json';

function parseServiceAccountFromEnv(): ServiceAccount | null {
  const raw = process.env['FIREBASE_SERVICE_ACCOUNT_JSON']?.trim();
  if (raw) {
    try {
      const jsonText = raw.startsWith('{')
        ? raw
        : Buffer.from(raw, 'base64').toString('utf8');
      const parsed = JSON.parse(jsonText) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
        projectId?: string;
        clientEmail?: string;
        privateKey?: string;
      };
      const projectId = parsed.project_id || parsed.projectId;
      const clientEmail = parsed.client_email || parsed.clientEmail;
      const privateKey = (parsed.private_key || parsed.privateKey)?.replace(/\\n/g, '\n');

      if (projectId && clientEmail && privateKey) {
        return { projectId, clientEmail, privateKey };
      }
      console.error('FIREBASE_SERVICE_ACCOUNT_JSON is missing project_id, client_email, or private_key.');
    } catch (error) {
      console.error('Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON:', error);
    }
  }

  const projectId = process.env['FIREBASE_PROJECT_ID']?.trim();
  const clientEmail = process.env['FIREBASE_CLIENT_EMAIL']?.trim();
  const privateKey = process.env['FIREBASE_PRIVATE_KEY']?.replace(/\\n/g, '\n').trim();

  if (projectId && clientEmail && privateKey) {
    return { projectId, clientEmail, privateKey };
  }

  return null;
}

const serviceAccount = parseServiceAccountFromEnv();

const adminApp = getApps().length
  ? getApp()
  : serviceAccount
    ? initializeApp({
        credential: cert(serviceAccount),
        projectId: serviceAccount.projectId,
      })
    : initializeApp({
        projectId: process.env['FIREBASE_PROJECT_ID']?.trim() || firebaseConfig.projectId,
      });

export const adminAuth = getAuth(adminApp);
