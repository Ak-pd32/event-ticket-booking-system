import { hash, verify } from '@node-rs/argon2';
import { SignJWT, jwtVerify } from 'jose';
import type { AppConfig } from '../shared/config.js';
import { AppError } from '../shared/errors.js';
import { idSchema } from '../shared/validation.js';
import type { userRepository, User } from './repository.js';

export const SESSION_SECONDS = 30 * 60;
const issuer = 'event-booking-api';
const audience = 'event-booking-web';
export const passwordOptions = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export function authService(
  users: ReturnType<typeof userRepository>,
  config: AppConfig,
  clock: () => Date,
) {
  const key = new TextEncoder().encode(config.jwtSecret);
  // Equalize the password-verification work for unknown accounts without storing a fake user.
  const dummyHash = hash('unusable-dummy-password-for-timing', passwordOptions);
  return {
    async register(email: string, password: string) {
      return users.create(email, await hash(password, passwordOptions));
    },
    async login(email: string, password: string) {
      const user = await users.byEmail(email);
      const valid = await verify(user?.password_hash ?? (await dummyHash), password);
      if (!user || !valid)
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
      const issuedAt = Math.floor(clock().getTime() / 1000);
      const token = await new SignJWT({})
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(user.id)
        .setIssuer(issuer)
        .setAudience(audience)
        .setIssuedAt(issuedAt)
        .setExpirationTime(issuedAt + SESSION_SECONDS)
        .sign(key);
      const safeUser: User = { id: user.id, email: user.email, role: user.role };
      return { user: safeUser, token };
    },
    async authenticate(token: unknown) {
      if (typeof token !== 'string')
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
      let subject: string;
      try {
        const { payload } = await jwtVerify(token, key, {
          issuer,
          audience,
          algorithms: ['HS256'],
          requiredClaims: ['sub', 'iat', 'exp'],
          maxTokenAge: SESSION_SECONDS,
          currentDate: clock(),
        });
        subject = idSchema.parse(payload.sub);
      } catch {
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
      }
      const user = await users.byId(subject);
      if (!user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
      return user;
    },
  };
}
