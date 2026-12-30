import type { Database, Project } from '../../../shared/domain/types';

export interface DatabaseStore {
  load(): Promise<Database>;
  save(database: Database): Promise<void>;
  close?(): Promise<void>;
}

export type ProjectNormalizer = (project: Project) => Project;
