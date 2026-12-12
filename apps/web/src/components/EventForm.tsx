import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { api, ApiError } from '../lib/api';
import { localDateTime } from '../lib/format';
import type { Event, EventInput } from '../lib/models';
import { Dialog, ErrorPanel } from './ui';

export function EventForm({
  event,
  onClose,
  onSaved,
}: {
  event?: Event;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [values, setValues] = useState({
    eventCode: event?.eventCode ?? '',
    name: event?.name ?? '',
    venue: event?.venue ?? '',
    category: event?.category ?? '',
    startsAt: event ? localDateTime(event.startsAt) : '',
    ticketPrice: event?.ticketPrice ?? '',
    seatsAvailable: '',
  });
  const save = useMutation({
    mutationFn: async () => {
      if (new Date(values.startsAt).getTime() <= Date.now())
        throw new ApiError(400, 'Choose a start time in the future.');
      const body: EventInput = {
        eventCode: values.eventCode.trim(),
        name: values.name.trim(),
        venue: values.venue.trim(),
        category: values.category.trim(),
        startsAt:
          event && values.startsAt === localDateTime(event.startsAt)
            ? event.startsAt
            : new Date(values.startsAt).toISOString(),
        ticketPrice: values.ticketPrice,
      };
      if (!event) body.seatsAvailable = Number(values.seatsAvailable);
      return api<Event>(event ? `/events/${event.id}` : '/events', {
        method: event ? 'PUT' : 'POST',
        body,
      });
    },
    onSuccess: onSaved,
  });
  function field(key: keyof typeof values) {
    return {
      value: values[key],
      onChange: (change: React.ChangeEvent<HTMLInputElement>) =>
        setValues({ ...values, [key]: change.target.value }),
    };
  }
  return (
    <Dialog
      title={event ? 'Edit event' : 'Create an experience.'}
      onClose={onClose}
      busy={save.isPending}
    >
      <form
        onSubmit={(submit) => {
          submit.preventDefault();
          if (!save.isPending) save.mutate();
        }}
      >
        <div className="form-grid">
          <label>
            Event code
            <input required maxLength={50} placeholder="e.g. MUSIC-01" {...field('eventCode')} />
          </label>
          <label>
            Category
            <input required maxLength={100} placeholder="e.g. music" {...field('category')} />
          </label>
          <label className="wide">
            Event name
            <input required maxLength={200} {...field('name')} />
          </label>
          <label className="wide">
            Venue
            <input required maxLength={300} {...field('venue')} />
          </label>
          <label className="wide">
            Starts at
            <input type="datetime-local" required {...field('startsAt')} />
          </label>
          <label>
            Ticket price
            <input
              type="number"
              min="0"
              max="1000000"
              step="0.01"
              required
              placeholder="0.00"
              {...field('ticketPrice')}
            />
          </label>
          {!event && (
            <label>
              Initial seats
              <input
                type="number"
                min="0"
                max="2147483647"
                step="1"
                required
                {...field('seatsAvailable')}
              />
            </label>
          )}
        </div>
        <p className="field-hint">
          Start time uses your local time zone ({Intl.DateTimeFormat().resolvedOptions().timeZone}).
          {event &&
            ' Use Add seats to increase inventory; existing bookings keep their original price.'}
        </p>
        {save.isError && <ErrorPanel error={save.error} />}
        <div className="dialog-actions">
          <button
            type="button"
            className="button secondary"
            disabled={save.isPending}
            onClick={onClose}
          >
            Cancel
          </button>
          <button className="button primary" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save event'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
