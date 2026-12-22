/**
 * Client-side IndexedDB Audio Storage Utility
 * Allows importing audio files (MP3, WAV, M4A, AAC, etc.) from the administrator's computer
 * without running into localStorage 5MB size limits.
 */

const DB_NAME = 'spiritfire_media_db';
const DB_VERSION = 1;
const AUDIO_STORE = 'audio_files';

class AudioStorageManager {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private memoryCache: Map<string, string> = new Map();

  private getDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof window === 'undefined' || !window.indexedDB) {
        reject(new Error('IndexedDB not available'));
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(AUDIO_STORE)) {
          db.createObjectStore(AUDIO_STORE, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(request.error);
      };
    });

    return this.dbPromise;
  }

  /**
   * Stores an imported audio file or blob associated with a track ID
   */
  async saveAudio(trackId: string, file: File | Blob): Promise<string> {
    // Generate an in-memory object URL for immediate playback
    const objectUrl = URL.createObjectURL(file);
    this.memoryCache.set(trackId, objectUrl);

    try {
      const db = await this.getDB();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(AUDIO_STORE, 'readwrite');
        const store = transaction.objectStore(AUDIO_STORE);
        const record = {
          id: trackId,
          blob: file,
          name: (file as File).name || 'audio.mp3',
          type: file.type || 'audio/mpeg',
          size: file.size,
          updatedAt: Date.now(),
        };

        const req = store.put(record);
        req.onsuccess = () => resolve(objectUrl);
        req.onerror = () => {
          console.warn('[AudioStorage] Error persisting to IndexedDB:', req.error);
          resolve(objectUrl); // Still resolve with the working memory object URL
        };
      });
    } catch (e) {
      console.warn('[AudioStorage] IndexedDB unavailable, using memory URL:', e);
      return objectUrl;
    }
  }

  /**
   * Retrieves an audio URL for a given track ID
   */
  async getAudioUrl(trackId: string): Promise<string | null> {
    if (this.memoryCache.has(trackId)) {
      return this.memoryCache.get(trackId) || null;
    }

    try {
      const db = await this.getDB();
      return new Promise((resolve) => {
        const transaction = db.transaction(AUDIO_STORE, 'readonly');
        const store = transaction.objectStore(AUDIO_STORE);
        const req = store.get(trackId);

        req.onsuccess = () => {
          if (req.result && req.result.blob) {
            const url = URL.createObjectURL(req.result.blob);
            this.memoryCache.set(trackId, url);
            resolve(url);
          } else {
            resolve(null);
          }
        };

        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  /**
   * Deletes an audio file from IndexedDB
   */
  async deleteAudio(trackId: string): Promise<void> {
    if (this.memoryCache.has(trackId)) {
      const oldUrl = this.memoryCache.get(trackId);
      if (oldUrl && oldUrl.startsWith('blob:')) {
        URL.revokeObjectURL(oldUrl);
      }
      this.memoryCache.delete(trackId);
    }

    try {
      const db = await this.getDB();
      const transaction = db.transaction(AUDIO_STORE, 'readwrite');
      transaction.objectStore(AUDIO_STORE).delete(trackId);
    } catch (e) {
      console.warn('[AudioStorage] Could not delete record from IndexedDB:', e);
    }
  }
}

export const audioStorage = new AudioStorageManager();
