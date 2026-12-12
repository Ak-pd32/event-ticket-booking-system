export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const response = await fetch(new URL(`/api${path}`, window.location.origin), {
    method: options.method ?? 'GET',
    credentials: 'include',
    ...(options.signal ? { signal: options.signal } : {}),
    ...(options.body !== undefined
      ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(options.body) }
      : {}),
  });
  if (response.status === 204) return undefined as T;
  const payload = (await response.json().catch(() => null)) as {
    data?: T;
    error?: { message?: string };
  } | null;
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/'))
      window.dispatchEvent(new Event('passage:session-expired'));
    throw new ApiError(
      response.status,
      payload?.error?.message ?? 'The service is unavailable. Please try again.',
    );
  }
  return payload?.data as T;
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : 'We could not connect. Check your connection and try again.';
}
