import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { CalendarDays, MapPin, Ticket } from 'lucide-react';
import { api } from '../lib/api';
import { useBookings, useNow, useRefreshInventory } from '../lib/events';
import { dateParts, dateTime, money } from '../lib/format';
import type { Booking } from '../lib/models';
import { Dialog, EmptyState, ErrorPanel, Loading } from '../components/ui';

function CancelDialog({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const refresh = useRefreshInventory();
  const cancellation = useMutation({
    mutationFn: () => api<Booking>(`/bookings/${booking.id}/cancel`, { method: 'POST' }),
    onSuccess: async () => {
      await refresh();
      onClose();
    },
    onError: refresh,
  });
  return (
    <Dialog title="Cancel this booking?" onClose={onClose} busy={cancellation.isPending}>
      <p>
        This will cancel your booking for <strong>{booking.event.name}</strong> and return{' '}
        {booking.tickets} seats for others to book.
      </p>
      <p className="field-hint cancel-note">You can book again if seats are still available.</p>
      {cancellation.isError && <ErrorPanel error={cancellation.error} />}
      <div className="dialog-actions">
        <button className="button secondary" disabled={cancellation.isPending} onClick={onClose}>
          Keep my tickets
        </button>
        <button
          className="button danger"
          disabled={cancellation.isPending}
          onClick={() => cancellation.mutate()}
        >
          {cancellation.isPending ? 'Cancelling…' : 'Confirm cancellation'}
        </button>
      </div>
    </Dialog>
  );
}
export function BookingsPage() {
  const bookings = useBookings();
  const now = useNow();
  const [selected, setSelected] = useState<Booking | null>(null);
  return (
    <main className="container page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">YOUR PLANS, ALL IN ONE PLACE</span>
          <h1>My bookings</h1>
          <p className="muted">The moments you’re looking forward to. The memories you’ve made.</p>
        </div>
        <Link className="button secondary" to="/">
          Explore events
        </Link>
      </div>
      {bookings.isPending ? (
        <Loading />
      ) : bookings.isError ? (
        <ErrorPanel
          error={bookings.error}
          retry={() => {
            void bookings.refetch();
          }}
        />
      ) : bookings.data.length === 0 ? (
        <EmptyState title="Your next story starts here.">
          You haven’t booked any events yet. Let’s find something you’ll love.
          <Link className="button primary empty-link" to="/">
            Find an event
          </Link>
        </EmptyState>
      ) : (
        <>
          <p className="results-count">
            {bookings.data.length} {bookings.data.length === 1 ? 'booking' : 'bookings'} · Times
            shown in your local time zone
          </p>
          <div className="booking-list">
            {bookings.data.map((booking) => {
              const past = new Date(booking.event.startsAt).getTime() <= now;
              const cancelled = booking.status === 'cancelled';
              const date = dateParts(booking.event.startsAt);
              return (
                <article
                  className={`booking-card ${cancelled ? 'cancelled' : ''}`}
                  key={booking.id}
                >
                  <div className="booking-date">
                    <span>{date.month}</span>
                    <strong>{date.day}</strong>
                    <Ticket size={25} aria-hidden="true" />
                  </div>
                  <div className="booking-info">
                    <div className="booking-title">
                      <h2>{booking.event.name}</h2>
                      <span
                        className={`status-badge ${cancelled ? 'neutral' : past ? 'neutral' : ''}`}
                      >
                        {cancelled ? 'Cancelled' : past ? 'Event finished' : 'Confirmed'}
                      </span>
                    </div>
                    <p className="detail-line">
                      <MapPin size={16} aria-hidden="true" />
                      {booking.event.venue}
                    </p>
                    <p className="detail-line">
                      <CalendarDays size={16} aria-hidden="true" />
                      <time dateTime={booking.event.startsAt}>
                        {dateTime(booking.event.startsAt)}
                      </time>
                    </p>
                    {booking.event.archived && (
                      <p className="field-hint">
                        This event is no longer listed. Your booking history is saved.
                      </p>
                    )}
                    <p className="booking-reference">
                      Ref: {booking.id} · Booked {dateTime(booking.bookedAt)}
                    </p>
                  </div>
                  <div className="booking-cost">
                    <strong>{money(booking.totalPrice)}</strong>
                    <p>
                      {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} ×{' '}
                      {money(booking.unitPrice)}
                    </p>
                    {!cancelled && !past && (
                      <button
                        className="text-button cancel-button"
                        aria-label={`Cancel ${booking.event.name}`}
                        onClick={() => setSelected(booking)}
                      >
                        Cancel booking
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
      {selected && <CancelDialog booking={selected} onClose={() => setSelected(null)} />}
    </main>
  );
}
