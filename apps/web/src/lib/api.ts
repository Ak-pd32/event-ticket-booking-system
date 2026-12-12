export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function api<T>(_path: string, _options: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  throw new Error('API client not implemented.');
}
