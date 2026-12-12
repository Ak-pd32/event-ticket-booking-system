import { rm } from 'node:fs/promises';
export function createDatabaseStopper(_postgres: { stop: () => Promise<void> }, _localRoot: string, _directory: string, _temporary: boolean, _remove = rm): () => Promise<void> {
  return async () => {};
}
