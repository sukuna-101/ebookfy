import { dbRepo } from '../db/ebookfyDb';

interface CachedPageEntry {
  fileId: string;
  url: string;
  sizeBytes: number;
  width: number;
  height: number;
  lastAccessed: number;
}

const MAX_CACHE_BYTES = 20 * 1024 * 1024; // ~20 MB LRU budget (R20)

class BitmapCacheService {
  private entries = new Map<string, CachedPageEntry>();
  private inFlight = new Map<string, Promise<CachedPageEntry | null>>();
  private currentBytes = 0;

  private evictIfNeeded(incomingBytes: number): void {
    if (this.currentBytes + incomingBytes <= MAX_CACHE_BYTES) return;
    const sorted = Array.from(this.entries.values()).sort(
      (a, b) => a.lastAccessed - b.lastAccessed
    );
    for (const entry of sorted) {
      if (this.currentBytes + incomingBytes <= MAX_CACHE_BYTES) break;
      URL.revokeObjectURL(entry.url);
      this.entries.delete(entry.fileId);
      this.currentBytes = Math.max(0, this.currentBytes - entry.sizeBytes);
    }
  }

  getCached(fileId: string): CachedPageEntry | undefined {
    const hit = this.entries.get(fileId);
    if (hit) {
      hit.lastAccessed = Date.now();
    }
    return hit;
  }

  getDimensionsMap(fileIds: string[]): Record<string, { width: number; height: number }> {
    const out: Record<string, { width: number; height: number }> = {};
    for (const id of fileIds) {
      const hit = this.entries.get(id);
      if (hit && hit.width > 0 && hit.height > 0) {
        out[id] = { width: hit.width, height: hit.height };
      }
    }
    return out;
  }

  async loadPage(fileId: string): Promise<CachedPageEntry | null> {
    const existing = this.getCached(fileId);
    if (existing) return existing;

    const pending = this.inFlight.get(fileId);
    if (pending) return pending;

    const promise = (async (): Promise<CachedPageEntry | null> => {
      try {
        const stored = await dbRepo.getFile(fileId);
        if (!stored) return null;

        const url = URL.createObjectURL(stored.blob);
        let width = 800;
        let height = 1200;

        if (typeof createImageBitmap !== 'undefined') {
          try {
            const bmp = await createImageBitmap(stored.blob);
            width = bmp.width;
            height = bmp.height;
            bmp.close();
          } catch {
            // Keep default dimensions if decode fails
          }
        }

        const sizeBytes = Math.max(stored.size || 64_000, width * height * 0.25);
        this.evictIfNeeded(sizeBytes);

        const entry: CachedPageEntry = {
          fileId,
          url,
          sizeBytes,
          width,
          height,
          lastAccessed: Date.now(),
        };
        this.entries.set(fileId, entry);
        this.currentBytes += sizeBytes;
        return entry;
      } catch {
        return null;
      } finally {
        this.inFlight.delete(fileId);
      }
    })();

    this.inFlight.set(fileId, promise);
    return promise;
  }

  /**
   * R9: Preloads +/- radius pages cleanly in background without blocking UI.
   */
  preloadRange(pageIds: string[], centerIdx: number, radius = 5): void {
    const start = Math.max(0, centerIdx - Math.min(2, radius));
    const end = Math.min(pageIds.length - 1, centerIdx + radius);
    for (let i = centerIdx; i <= end; i++) {
      const id = pageIds[i];
      if (id && !this.entries.has(id) && !this.inFlight.has(id)) {
        void this.loadPage(id);
      }
    }
    for (let i = centerIdx - 1; i >= start; i--) {
      const id = pageIds[i];
      if (id && !this.entries.has(id) && !this.inFlight.has(id)) {
        void this.loadPage(id);
      }
    }
  }

  getBufferStatus(pageIds: string[], centerIdx: number, radius = 5): {
    readyCount: number;
    targetCount: number;
    usedMb: number;
  } {
    const start = Math.max(0, centerIdx);
    const end = Math.min(pageIds.length - 1, centerIdx + radius);
    let readyCount = 0;
    let targetCount = 0;
    for (let i = start; i <= end; i++) {
      targetCount++;
      if (this.entries.has(pageIds[i])) readyCount++;
    }
    return {
      readyCount,
      targetCount: Math.max(1, targetCount),
      usedMb: Math.round((this.currentBytes / (1024 * 1024)) * 10) / 10,
    };
  }

  clearAll(): void {
    for (const e of this.entries.values()) {
      URL.revokeObjectURL(e.url);
    }
    this.entries.clear();
    this.inFlight.clear();
    this.currentBytes = 0;
  }
}

export const bitmapCacheService = new BitmapCacheService();
