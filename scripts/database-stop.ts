import { rm } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';

export function createDatabaseStopper(
  postgres: { stop: () => Promise<void> },
  localRoot: string,
  directory: string,
  temporary: boolean,
  remove = rm,
): () => Promise<void> {
  const target = resolve(directory);
  const withinLocal = relative(resolve(localRoot), target);
  if (
    !withinLocal ||
    withinLocal === '..' ||
    withinLocal.startsWith(`..${sep}`) ||
    isAbsolute(withinLocal)
  ) {
    throw new Error('Database cleanup must stay strictly inside the local directory.');
  }
  let stopping: Promise<void> | undefined;
  return () =>
    (stopping ??= (async () => {
      await postgres.stop();
      if (temporary)
        await remove(target, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    })());
}
