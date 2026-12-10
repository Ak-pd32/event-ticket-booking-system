export interface AppConfig {
  jwtSecret: string;
  appOrigin: string;
  production: boolean;
}

export function loadConfig(): AppConfig {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret || jwtSecret.length < 32 || jwtSecret.startsWith('replace-with-'))
    throw new Error('JWT_SECRET needs at least 32 characters.');
  const appOrigin = process.env.APP_ORIGIN;
  if (!appOrigin || new URL(appOrigin).origin !== appOrigin) {
    throw new Error('APP_ORIGIN must be an exact origin, without a path or trailing slash.');
  }
  const production = process.env.NODE_ENV === 'production';
  if (production && !appOrigin.startsWith('https://')) {
    throw new Error('Production APP_ORIGIN must use HTTPS.');
  }
  return { jwtSecret, appOrigin, production };
}
