import { SYNC_TABLES, type LocalStore, type TableMap, type TableName } from "@cielo/core";
export class SqliteStore implements LocalStore {
  private t: Record<string, Map<string, any>> = {}; private m = new Map<string, string>();
  private static one: SqliteStore | null = null;
  static async open(_n?: string) {
    if (!SqliteStore.one) {
      const s = new SqliteStore(); for (const t of SYNC_TABLES) s.t[t] = new Map();
      const seed = (globalThis as any).__seed; if (seed) { for (const t of Object.keys(seed.tables)) for (const r of seed.tables[t]) s.t[t]!.set(r.id, r); for (const k of Object.keys(seed.meta)) s.m.set(k, seed.meta[k]); }
      SqliteStore.one = s; (globalThis as any).__store = s;
    }
    return SqliteStore.one;
  }
  async all<T extends TableName>(t: T): Promise<TableMap[T][]> { return [...this.t[t]!.values()]; }
  async get<T extends TableName>(t: T, id: string): Promise<TableMap[T] | undefined> { return this.t[t]!.get(id); }
  async bulkPut<T extends TableName>(t: T, rows: TableMap[T][]) { for (const r of rows) this.t[t]!.set((r as any).id, r); }
  async changedSince<T extends TableName>(t: T, iso: string): Promise<TableMap[T][]> { return [...this.t[t]!.values()].filter((r) => r.updatedAt > iso); }
  async getMeta(k: string) { return this.m.get(k); }
  async setMeta(k: string, v: string) { this.m.set(k, v); }
  async clear() { for (const t of SYNC_TABLES) this.t[t]!.clear(); this.m.clear(); }
}
