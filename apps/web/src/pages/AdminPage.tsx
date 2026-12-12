import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CalendarDays, MapPin, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { api } from '../lib/api';
import { useEvents, useRefreshInventory } from '../lib/events';
import { dateTime, money, validQuantity } from '../lib/format';
import type { Event } from '../lib/models';
import { Dialog, EmptyState, ErrorPanel, Loading } from '../components/ui';
import { EventForm } from '../components/EventForm';

function AddSeats({
  event,
  onClose,
  onSaved,
}: {
  event: Event;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [seats, setSeats] = useState('');
  const maximum = 2147483647 - event.totalSeats;
  const add = useMutation({
    mutationFn: () =>
      api<Event>(`/events/${event.id}/add-seats`, {
        method: 'POST',
        body: { seats: Number(seats) },
      }),
    onSuccess: onSaved,
  });
  const valid = validQuantity(seats, maximum);
  return (
    <Dialog title="Make room for more." onClose={onClose} busy={add.isPending}>
      <h3>{event.name}</h3>
      <p className="muted inventory-note">
        {event.seatsAvailable} available / {event.totalSeats} total seats
      </p>
      <form
        onSubmit={(submit) => {
          submit.preventDefault();
          if (valid && !add.isPending) add.mutate();
        }}
      >
        <label>
          Seats to add
          <input
            type="number"
            min="1"
            max={maximum}
            step="1"
            required
            value={seats}
            onChange={(change) => setSeats(change.target.value)}
          />
        </label>
        <p className="field-hint">Add a whole number of seats. Inventory updates immediately.</p>
        {add.isError && <ErrorPanel error={add.error} />}
        <div className="dialog-actions">
          <button
            type="button"
            className="button secondary"
            disabled={add.isPending}
            onClick={onClose}
          >
            Cancel
          </button>
          <button className="button primary" disabled={!valid || add.isPending}>
            {add.isPending ? 'Adding…' : 'Add seats'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
function DeleteEvent({
  event,
  onClose,
  onSaved,
}: {
  event: Event;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const remove = useMutation({
    mutationFn: () => api(`/events/${event.id}`, { method: 'DELETE' }),
    onSuccess: onSaved,
  });
  return (
    <Dialog title="Delete this event?" onClose={onClose} busy={remove.isPending}>
      <p>
        <strong>{event.name}</strong> will be removed from discovery and cannot receive new
        bookings.
      </p>
      <p className="field-hint cancel-note">
        Existing bookings stay in booking history and can still be cancelled before the event
        starts. This event code cannot be reused.
      </p>
      {remove.isError && <ErrorPanel error={remove.error} />}
      <div className="dialog-actions">
        <button className="button secondary" disabled={remove.isPending} onClick={onClose}>
          Keep event
        </button>
        <button
          className="button danger"
          disabled={remove.isPending}
          onClick={() => remove.mutate()}
        >
          {remove.isPending ? 'Deleting…' : 'Delete event'}
        </button>
      </div>
    </Dialog>
  );
}
type Action = { type: 'edit' | 'add' | 'delete'; event: Event } | { type: 'create' };
export function AdminPage() {
  const events = useEvents();
  const refresh = useRefreshInventory();
  const [action, setAction] = useState<Action | null>(null);
  const [notice, setNotice] = useState('');
  async function saved(message: string) {
    await refresh();
    setAction(null);
    setNotice(message);
  }
  const available = events.data?.reduce((sum, event) => sum + event.seatsAvailable, 0) ?? 0;
  const booked =
    events.data?.reduce((sum, event) => sum + event.totalSeats - event.seatsAvailable, 0) ?? 0;
  return (
    <main className="container page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">BEHIND EVERY GREAT EXPERIENCE</span>
          <h1>Manage events</h1>
          <p className="muted">Bring people together. Keep the details in order.</p>
        </div>
        <button
          className="button primary"
          onClick={() => {
            setNotice('');
            setAction({ type: 'create' });
          }}
        >
          <Plus size={19} aria-hidden="true" />
          Create event
        </button>
      </div>
      {notice && (
        <p className="success-message admin-notice" role="status">
          {notice}
        </p>
      )}
      {events.isPending ? (
        <Loading />
      ) : events.isError ? (
        <ErrorPanel
          error={events.error}
          retry={() => {
            void events.refetch();
          }}
        />
      ) : (
        <>
          <div className="admin-stats">
            <div>
              <span>Upcoming events</span>
              <strong>{events.data.length}</strong>
              <CalendarDays aria-hidden="true" />
            </div>
            <div>
              <span>Tickets booked</span>
              <strong>{booked.toLocaleString('en-IN')}</strong>
              <Users aria-hidden="true" />
            </div>
            <div>
              <span>Seats available</span>
              <strong>{available.toLocaleString('en-IN')}</strong>
              <Plus aria-hidden="true" />
            </div>
          </div>
          <div className="admin-section-heading">
            <h2>Your upcoming events</h2>
            <span className="field-hint">{events.data.length} active events</span>
          </div>
          {events.data.length === 0 ? (
            <EmptyState title="Let’s put something on the calendar.">
              Create your first event and give people something to look forward to.
            </EmptyState>
          ) : (
            <div className="admin-list">
              {events.data.map((event) => (
                <article className="admin-card" key={event.id}>
                  <div className="admin-event-main">
                    <span className="event-code">
                      {event.eventCode} <span>· {event.category}</span>
                    </span>
                    <h3>{event.name}</h3>
                    <p className="detail-line">
                      <MapPin size={15} aria-hidden="true" />
                      {event.venue}
                    </p>
                    <p className="detail-line">
                      <CalendarDays size={15} aria-hidden="true" />
                      {dateTime(event.startsAt)}
                    </p>
                  </div>
                  <div className="admin-event-inventory">
                    <strong>{money(event.ticketPrice)}</strong>
                    <span>
                      {event.seatsAvailable} / {event.totalSeats} seats left
                    </span>
                    <div className="inventory-meter" aria-hidden="true">
                      <i
                        style={{
                          width: `${event.totalSeats === 0 ? 0 : (event.seatsAvailable / event.totalSeats) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                  <div className="admin-event-actions">
                    <button
                      className="button secondary"
                      aria-label={`Edit ${event.name}`}
                      onClick={() => setAction({ type: 'edit', event })}
                    >
                      <Pencil size={15} aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      className="button secondary"
                      aria-label={`Add seats to ${event.name}`}
                      onClick={() => setAction({ type: 'add', event })}
                    >
                      <Plus size={16} aria-hidden="true" />
                      Add seats
                    </button>
                    <button
                      className="icon-button delete-icon"
                      aria-label={`Delete ${event.name}`}
                      onClick={() => setAction({ type: 'delete', event })}
                    >
                      <Trash2 size={18} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
      {action?.type === 'create' && (
        <EventForm
          onClose={() => setAction(null)}
          onSaved={() => saved('Event created. Your experience is now discoverable.')}
        />
      )}
      {action?.type === 'edit' && (
        <EventForm
          event={action.event}
          onClose={() => setAction(null)}
          onSaved={() => saved('Event updated.')}
        />
      )}
      {action?.type === 'add' && (
        <AddSeats
          event={action.event}
          onClose={() => setAction(null)}
          onSaved={() => saved('Seats added.')}
        />
      )}
      {action?.type === 'delete' && (
        <DeleteEvent
          event={action.event}
          onClose={() => setAction(null)}
          onSaved={() => saved('Event deleted. Booking history has been preserved.')}
        />
      )}
    </main>
  );
}
