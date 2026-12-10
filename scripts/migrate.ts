import 'dotenv/config';
import { migrate } from './database.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
const applied = await migrate(process.env.DATABASE_URL);
console.log(`Applied ${applied.length} migration(s).`);
