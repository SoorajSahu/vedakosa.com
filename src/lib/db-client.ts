export interface SearchResult {
  unit_id: string;
  snippet: string;
  rank: number;
}

class DBClient {
  private worker: Worker | null = null;
  private pending = new Map<string, { resolve: (val: any) => void; reject: (err: any) => void }>();
  private readyPromise: Promise<void> | null = null;
  private readyResolve: (() => void) | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      this.init();
    }
  }

  private init() {
    if (this.worker) return;

    this.readyPromise = new Promise((resolve) => {
      this.readyResolve = resolve;
    });

    try {
      this.worker = new Worker(new URL('../workers/db-worker.ts', import.meta.url), {
        type: 'module'
      });

      this.worker.onmessage = (e: MessageEvent) => {
        const { id, type, success, results, result, error } = e.data;
        if (type === 'READY') {
          if (this.readyResolve) this.readyResolve();
          return;
        }

        if (id && this.pending.has(id)) {
          const { resolve, reject } = this.pending.get(id)!;
          this.pending.delete(id);
          if (success) {
            resolve(results !== undefined ? results : result);
          } else {
            reject(new Error(error || 'Worker operation failed'));
          }
        }
      };

      this.worker.onerror = (err) => {
        console.warn('Worker encountered an error:', err);
      };
    } catch (err) {
      console.warn('Worker initialization skipped or not supported:', err);
    }
  }

  public async waitReady(): Promise<void> {
    if (this.readyPromise) {
      await this.readyPromise;
    }
  }

  private send<T>(action: string, payload: any): Promise<T> {
    if (!this.worker) {
      return Promise.reject(new Error('Web Worker is not active in this environment'));
    }

    const id = Math.random().toString(36).substring(2, 9);
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker!.postMessage({ id, action, payload });

      // Safety timeout after 10 seconds
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error('Worker request timed out'));
        }
      }, 10000);
    });
  }

  public async search(query: string, limit = 20): Promise<SearchResult[]> {
    return this.send<SearchResult[]>('SEARCH', { query, limit });
  }

  public async transliterate(text: string, from: string, to: string): Promise<string> {
    return this.send<string>('TRANSLITERATE', { text, from, to });
  }
}

export const dbClient = new DBClient();
