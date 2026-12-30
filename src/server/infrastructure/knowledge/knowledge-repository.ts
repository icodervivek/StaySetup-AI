import { readFile } from 'node:fs/promises';
import type { KnowledgeChunk } from '../../../shared/domain/types';

export class KnowledgeRepository {
  private chunks: KnowledgeChunk[] = [];

  constructor(private readonly filePath: string) {}

  async load() {
    try { this.chunks = JSON.parse(await readFile(this.filePath, 'utf8')) as KnowledgeChunk[]; }
    catch { this.chunks = []; }
  }

  search(query: string) {
    const tokens = new Set(query.toLowerCase().split(/[^a-z0-9]+/).filter(token => token.length > 2));
    return this.chunks
      .map(chunk => ({ chunk, score: [...new Set(`${chunk.title} ${chunk.content} ${chunk.tags.join(' ')}`.toLowerCase().split(/[^a-z0-9]+/))].filter(token => tokens.has(token)).length }))
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map(item => item.chunk);
  }
}
