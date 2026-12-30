import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type { Database, Project } from '../../../shared/domain/types';
import type { DatabaseStore, ProjectNormalizer } from './database-store';

const emptyDb: Database = { projects: [], events: [] };

export class JsonDatabase implements DatabaseStore {
  private writeQueue = Promise.resolve();

  constructor(private readonly filePath: string, private readonly normalizeProject: ProjectNormalizer) {}

  async load(): Promise<Database> {
    await mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      const parsed = JSON.parse(await readFile(this.filePath, 'utf8')) as Database;
      return { projects: (parsed.projects || []).map(project => this.normalizeProject(project)), events: parsed.events || [] };
    } catch {
      await this.save(structuredClone(emptyDb));
      return structuredClone(emptyDb);
    }
  }

  async save(database: Database) {
    const snapshot = JSON.stringify(database, null, 2);
    this.writeQueue = this.writeQueue.then(async () => {
      await mkdir(path.dirname(this.filePath), { recursive: true });
      const temporaryPath = `${this.filePath}.${randomUUID()}.tmp`;
      await writeFile(temporaryPath, snapshot, 'utf8');
      await rename(temporaryPath, this.filePath);
    });
    return this.writeQueue;
  }

  async close() {}
}
