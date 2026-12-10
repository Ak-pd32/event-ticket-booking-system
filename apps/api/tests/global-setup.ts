import type { TestProject } from 'vitest/node';
import { assertTestDatabase, migrate, startLocalPostgres } from '../../../..//scripts/database.js';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

export default async function setup(project: TestProject) {
  const external = process.env.TEST_DATABASE_URL;
  if (external) assertTestDatabase(external);
  const local = external ? undefined : await startLocalPostgres(true);
  const databaseUrl = external ?? local!.url;
  try {
    await migrate(databaseUrl);
    project.provide('databaseUrl', databaseUrl);
  } catch (error) {
    await local?.stop();
    throw error;
  }
  return async () => {
    await local?.stop();
  };
}
