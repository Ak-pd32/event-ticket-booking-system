import { useState } from 'react';
import type { FormEvent } from 'react';
import { CalendarDays, MapPin, Search, SlidersHorizontal, Ticket } from 'lucide-react';
import { useEvents, useNow } from '../lib/events';
import { ApiError } from '../lib/api';
import { dateParts, dateTime, money } from '../lib/format';
import type { Event } from '../lib/models';
import { EmptyState, ErrorPanel, Loading } from '../components/ui';
import { EventArt } from '../components/EventArt';
import { BookingDialog } from '../components/BookingDialog';

const empty = {
  name: '',
  venue: '',
  category: '',
  dateFrom: '',
  dateTo: '',
  minPrice: '',
  maxPrice: '',
};
export function EventsPage() {
  const [draft, setDraft] = useState(empty);
  const [filters, setFilters] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [selected, setSelected] = useState<Event | null>(null);
  const events = useEvents(filters);
  const now = useNow();
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (
      (draft.dateFrom && draft.dateTo && draft.dateFrom > draft.dateTo) ||
      (draft.minPrice && draft.maxPrice && Number(draft.minPrice) > Number(draft.maxPrice))
    ) {
      setError(new ApiError(400, 'The start of each range must come before its end.'));
      return;
    }
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(draft)) {
      if (!value.trim()) continue;
      if (key === 'dateFrom' || key === 'dateTo') {
        const date = new Date(`${value}T00:00:00`);
        if (key === 'dateTo') date.setDate(date.getDate() + 1);
        params.set(key, date.toISOString());
      } else params.set(key, value.trim());
    }
    setFilters(params.toString());
  }
  function field(key: keyof typeof empty) {
    return {
      value: draft[key],
      onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
        setDraft({ ...draft, [key]: event.target.value }),
    };
  }
  return (
    <main>
      <section className="explore-hero">
        <div className="container hero-inner">
          <div>
            <span className="eyebrow">LESS SCROLLING. MORE LIVING.</span>
            <h1>
              Make room for
              <br />a great experience<span>.</span>
            </h1>
            <p>
              From big ideas to live moments, find an event
              <br className="desktop-break" /> that deserves a place on your calendar.
            </p>
            <a className="hero-link" href="#events">
              <Ticket size={18} />
              Find your next moment
            </a>
          </div>
          <div className="hero-art" aria-hidden="true">
            <span className="hero-orbit" />
            <div className="hero-ticket">
              <span>
                YOUR NEXT
                <br />
                <b>
                  “I WAS
                  <br />
                  THERE.”
                </b>
              </span>
              <span className="hero-ticket-bottom">
                PASSAGE · ADMIT ONE
                <i />
              </span>
            </div>
            <span className="hero-tag">Make memories, not maybes.</span>
            <span className="spark spark-one">✳</span>
            <span className="spark spark-two">✳</span>
          </div>
        </div>
      </section>
      <section id="events" className="container events-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">FIND YOUR KIND OF GOOD TIME</span>
            <h2>What’s coming up</h2>
          </div>
          <span className="timezone-note">
            All times in {Intl.DateTimeFormat().resolvedOptions().timeZone}
          </span>
        </div>
        <form className="filter-panel" onSubmit={apply}>
          <div className="filter-top">
            <label className="search-field">
              Event name
              <div className="input-icon">
                <Search size={18} aria-hidden="true" />
                <input placeholder="What are you looking for?" {...field('name')} />
              </div>
            </label>
            <label>
              Venue
              <input placeholder="Any venue" {...field('venue')} />
            </label>
            <label>
              Category
              <input placeholder="e.g. music, conference" {...field('category')} />
            </label>
            <button className="button primary filter-submit">
              <Search size={17} aria-hidden="true" />
              Apply filters
            </button>
          </div>
          <details className="advanced-filters">
            <summary>
              <SlidersHorizontal size={16} aria-hidden="true" />
              Dates & price range
            </summary>
            <div className="filter-ranges">
              <label>
                From date
                <input type="date" {...field('dateFrom')} />
              </label>
              <label>
                Through date
                <input type="date" {...field('dateTo')} />
              </label>
              <label>
                Minimum price
                <input
                  type="number"
                  min="0"
                  max="1000000"
                  step="0.01"
                  placeholder="0.00"
                  {...field('minPrice')}
                />
              </label>
              <label>
                Maximum price
                <input
                  type="number"
                  min="0"
                  max="1000000"
                  step="0.01"
                  placeholder="Any price"
                  {...field('maxPrice')}
                />
              </label>
            </div>
            <p className="field-hint">
              Dates include the full selected day in your local time zone.
            </p>
          </details>
          <div className="filter-bottom">
            <span>{filters ? 'Filters applied' : 'Find something worth being there for.'}</span>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setDraft(empty);
                setFilters('');
                setError(null);
              }}
            >
              Clear filters
            </button>
          </div>
        </form>
        {error !== null && <ErrorPanel error={error} />}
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
            <p className="results-count">
              {events.data.length} upcoming {events.data.length === 1 ? 'event' : 'events'}
              {events.isFetching && ' · Updating…'}
            </p>
            {events.data.length === 0 ? (
              <EmptyState title="No events found.">
                Try a different name, venue or date range. Your next great experience could be just
                around the corner.
              </EmptyState>
            ) : (
              <div className="event-grid">
                {events.data.map((event) => {
                  const started = new Date(event.startsAt).getTime() <= now;
                  const date = dateParts(event.startsAt);
                  return (
                    <article className="event-card" key={event.id}>
                      <div className="card-art">
                        <EventArt category={event.category} name={event.name} />
                        <span className="category-badge">{event.category}</span>
                      </div>
                      <div className="event-card-content">
                        <div className="event-title-row">
                          <span className="date-block">
                            <span>{date.month}</span>
                            <strong>{date.day}</strong>
                          </span>
                          <h3>{event.name}</h3>
                        </div>
                        <p className="detail-line">
                          <MapPin size={16} aria-hidden="true" />
                          {event.venue}
                        </p>
                        <p className="detail-line">
                          <CalendarDays size={16} aria-hidden="true" />
                          <time dateTime={event.startsAt}>{dateTime(event.startsAt)}</time>
                        </p>
                        <div className="event-availability">
                          <span
                            className={`availability-dot ${event.seatsAvailable === 0 ? 'sold' : ''}`}
                          />
                          {event.seatsAvailable === 0
                            ? 'No seats left'
                            : `${event.seatsAvailable} seats available`}
                        </div>
                        <div className="card-bottom">
                          <div>
                            <strong>{money(event.ticketPrice)}</strong>
                            <span>per ticket</span>
                          </div>
                          <button
                            className="button primary"
                            aria-label={
                              started
                                ? 'Event started'
                                : event.seatsAvailable === 0
                                  ? 'Sold out'
                                  : `Book ${event.name}`
                            }
                            disabled={started || event.seatsAvailable === 0}
                            onClick={() => setSelected(event)}
                          >
                            {started
                              ? 'Event started'
                              : event.seatsAvailable === 0
                                ? 'Sold out'
                                : 'Book tickets'}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>
      {selected && (
        <BookingDialog
          event={events.data?.find((event) => event.id === selected.id) ?? selected}
          onClose={() => setSelected(null)}
        />
      )}
    </main>
  );
}
