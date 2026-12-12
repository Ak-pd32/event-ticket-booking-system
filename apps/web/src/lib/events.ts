import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import { useSession } from './session';
import type { Booking, Event } from './models';

export function useEvents(filters = '') {
  const { user } = useSession();
  return useQuery({
    queryKey: ['events', user?.id, filters],
    queryFn: ({ signal }) =>
      api<Event[]>(filters ? `/events/search?${filters}` : '/events', { signal }),
  });
}
export function useBookings() {
  const { user } = useSession();
  return useQuery({
    queryKey: ['bookings', user?.id],
    queryFn: ({ signal }) => api<Booking[]>('/bookings/me', { signal }),
  });
}
export function useRefreshInventory() {
  const client = useQueryClient();
  return async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['events'] }),
      client.invalidateQueries({ queryKey: ['bookings'] }),
    ]);
  };
}
export function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}
