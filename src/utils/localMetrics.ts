export interface LocalPerfEntry {
  id: string;
  event: 'ttfp_reader' | 'page_turn' | 'fuzzy_search';
  durationMs: number;
  label: string;
  timestamp: number;
}

const STORAGE_KEY = 'ebookfy_local_perf_metrics';
const MAX_ENTRIES = 100;

export const localMetrics = {
  record(event: LocalPerfEntry['event'], durationMs: number, label: string, enabled = true): void {
    if (!enabled || typeof window === 'undefined') return;
    try {
      const existing = this.list();
      const next: LocalPerfEntry[] = [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          event,
          durationMs: Math.round(durationMs * 10) / 10,
          label,
          timestamp: Date.now(),
        },
        ...existing,
      ].slice(0, MAX_ENTRIES);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  },

  list(): LocalPerfEntry[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as LocalPerfEntry[]) : [];
    } catch {
      return [];
    }
  },

  clear(): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  },
};
