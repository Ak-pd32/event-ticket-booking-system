import { describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { api } from '../src/lib/api';
import { server } from './server';

describe('API boundary', () => {
  it('sends cookies and JSON and unwraps the response envelope', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    server.use(
      http.post('*/api/example', async ({ request }) => {
        expect(request.headers.get('Content-Type')).toBe('application/json');
        expect(await request.json()).toEqual({ tickets: 2 });
        return HttpResponse.json({ data: { id: 'saved' } });
      }),
    );
    expect(await api('/example', { method: 'POST', body: { tickets: 2 } })).toEqual({
      id: 'saved',
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.any(URL),
      expect.objectContaining({ credentials: 'include' }),
    );
  });
  it('accepts a successful empty response', async () => {
    server.use(http.delete('*/api/example', () => new HttpResponse(null, { status: 204 })));
    await expect(api('/example', { method: 'DELETE' })).resolves.toBeUndefined();
  });
  it('exposes a clear fallback for a non-JSON server failure', async () => {
    server.use(
      http.get('*/api/example', () => new HttpResponse('<html>Oops</html>', { status: 502 })),
    );
    await expect(api('/example')).rejects.toMatchObject({
      status: 502,
      message: 'The service is unavailable. Please try again.',
    });
  });
});
