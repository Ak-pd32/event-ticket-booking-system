import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { CalendarDays, Check, MapPin } from 'lucide-react';
import { api } from '../lib/api';
import { useNow, useRefreshInventory } from '../lib/events';
import { dateTime, money, total, validQuantity } from '../lib/format';
import type { Booking, Event } from '../lib/models';
import { Dialog, ErrorPanel } from './ui';

export function BookingDialog({ event, onClose }: { event: Event; onClose: () => void }) {
  const [quantity, setQuantity] = useState('1');
  const refresh = useRefreshInventory();
  const now = useNow();
  const valid =
    validQuantity(quantity, event.seatsAvailable) && new Date(event.startsAt).getTime() > now;
  const booking = useMutation({
    mutationFn: () =>
      api<Booking>(`/events/${event.id}/book`, {
        method: 'POST',
        body: { tickets: Number(quantity) },
      }),
    onSettled: refresh,
  });
  if (booking.isSuccess)
    return (
      <Dialog title="You’re going!" onClose={onClose}>
        <div className="receipt">
          <span className="success-icon">
            <Check size={32} />
          </span>
          <p>
            Your spot at <strong>{event.name}</strong> is confirmed.
          </p>
          <div className="receipt-summary">
            <span>{booking.data.tickets} tickets</span>
            <strong>{money(booking.data.totalPrice)}</strong>
          </div>
          <p className="field-hint">Booking reference: {booking.data.id}</p>
          <Link className="button primary full" to="/bookings">
            View my bookings
          </Link>
        </div>
      </Dialog>
    );
  return (
    <Dialog title="Save your seat." onClose={onClose} busy={booking.isPending}>
      <h3>{event.name}</h3>
      <p className="detail-line">
        <CalendarDays size={16} />
        {dateTime(event.startsAt)}
      </p>
      <p className="detail-line">
        <MapPin size={16} />
        {event.venue}
      </p>
      <form
        className="booking-form"
        onSubmit={(submit) => {
          submit.preventDefault();
          if (valid && !booking.isPending) booking.mutate();
        }}
      >
        <label>
          Number of tickets
          <input
            type="number"
            min="1"
            max={event.seatsAvailable}
            step="1"
            required
            value={quantity}
            onChange={(change) => setQuantity(change.target.value)}
          />
        </label>
        <p className="field-hint">
          {event.seatsAvailable} seats available · {money(event.ticketPrice)} per ticket
        </p>
        {!valid && (
          <p className="field-hint">
            Choose a whole number from 1 to {event.seatsAvailable}. Booking closes when the event
            starts.
          </p>
        )}
        <div className="price-summary">
          <span>Total</span>
          <strong>
            {validQuantity(quantity, event.seatsAvailable)
              ? money(total(event.ticketPrice, Number(quantity)))
              : '—'}
          </strong>
        </div>
        {booking.isError && <ErrorPanel error={booking.error} />}
        <button className="button primary full" disabled={!valid || booking.isPending}>
          {booking.isPending ? 'Booking your seats…' : 'Confirm booking'}
        </button>
        <p className="field-hint">
          You can cancel before the event starts. Times are shown in your local time zone.
        </p>
      </form>
    </Dialog>
  );
}
