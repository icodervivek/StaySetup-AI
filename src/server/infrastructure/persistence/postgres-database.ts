import { Pool } from 'pg';
import type { Database, Project } from '../../../shared/domain/types';
import type { DatabaseStore, ProjectNormalizer } from './database-store';

const emptyDb: Database = { projects: [], events: [] };

export class PostgresDatabase implements DatabaseStore {
  private readonly pool: Pool;
  private initialized: Promise<void> | null = null;

  constructor(connectionString: string, private readonly normalizeProject: ProjectNormalizer) {
    this.pool = new Pool({ connectionString, max: 10, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 5_000 });
  }

  async load(): Promise<Database> {
    await this.ensureSchema();
    const result = await this.pool.query<{ payload: Database }>('SELECT payload FROM roomnexa_state WHERE id = 1');
    if (!result.rowCount) {
      await this.pool.query('INSERT INTO roomnexa_state (id, payload, updated_at) VALUES (1, $1::jsonb, NOW()) ON CONFLICT (id) DO NOTHING', [JSON.stringify(emptyDb)]);
      return structuredClone(emptyDb);
    }
    const data = result.rows[0].payload || emptyDb;
    return { projects: (data.projects || []).map(project => this.normalizeProject(project)), events: data.events || [] };
  }

  async save(database: Database) {
    await this.ensureSchema();
    await this.pool.query('INSERT INTO roomnexa_state (id, payload, updated_at) VALUES (1, $1::jsonb, NOW()) ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()', [JSON.stringify(database)]);
  }

  async close() { await this.pool.end(); }

  private ensureSchema() {
    this.initialized ||= this.pool.query(`CREATE TABLE IF NOT EXISTS roomnexa_state (id INTEGER PRIMARY KEY, payload JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`).then(() => undefined);
    return this.initialized;
  }
}
