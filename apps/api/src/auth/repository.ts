import type { Pool } from 'pg';
import { AppError } from '../shared/errors.js';
import { isDatabaseError } from '../shared/validation.js';

export interface User {
  id: string;
  email: string;
  role: 'user' | 'admin';
}

export interface StoredUser extends User {
  password_hash: string;
}

export function userRepository(db: Pool) {
  return {
    async create(email: string, passwordHash: string): Promise<User> {
      try {
        const result = await db.query<User>(
          'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email, role',
          [email, passwordHash],
        );
        return result.rows[0]!;
      } catch (error) {
        if (isDatabaseError(error, '23505', 'users_email_key')) {
          throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
        }
        throw error;
      }
    },
    async byEmail(email: string) {
      const result = await db.query<StoredUser>('SELECT * FROM users WHERE email = $1', [email]);
      return result.rows[0];
    },
    async byId(id: string) {
      const result = await db.query<User>('SELECT id, email, role FROM users WHERE id = $1', [id]);
      return result.rows[0];
    },
  };
}
