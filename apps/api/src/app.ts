import express from 'express';
import type { Pool } from 'pg';

export interface AppDependencies {
  db: Pool;
}

export function createApp(_dependencies: AppDependencies) {
  return express();
}
