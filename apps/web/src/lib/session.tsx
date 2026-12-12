import { createContext, useContext, useEffect } from 'react';
import type { ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from './api';
import type { User } from './models';

const SessionContext = createContext<{
  user: User | null;
  setUser: (user: User | null) => void;
} | null>(null);

export function SessionProvider({
  children,
  loading,
  failed,
}: {
  children: ReactNode;
  loading: ReactNode;
  failed: (error: unknown, retry: () => void) => ReactNode;
}) {
  const client = useQueryClient();
  const session = useQuery({
    queryKey: ['session'],
    queryFn: async ({ signal }) => {
      try {
        return await api<User>('/auth/me', { signal });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: Infinity,
    retry: false,
  });
  useEffect(() => {
    const expired = () => {
      client.removeQueries({ predicate: (query) => query.queryKey[0] !== 'session' });
      client.setQueryData(['session'], null);
    };
    window.addEventListener('passage:session-expired', expired);
    return () => window.removeEventListener('passage:session-expired', expired);
  }, [client]);
  if (session.isPending) return loading;
  if (session.isError)
    return failed(session.error, () => {
      void session.refetch();
    });
  return (
    <SessionContext.Provider
      value={{
        user: session.data,
        setUser: (user) => {
          client.removeQueries({ predicate: (query) => query.queryKey[0] !== 'session' });
          client.setQueryData(['session'], user);
        },
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('SessionProvider is required.');
  return session;
}
