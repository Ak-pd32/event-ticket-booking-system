export function up(pgm) {
  pgm.sql(`
    CREATE TABLE users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      email text NOT NULL UNIQUE CHECK (email = lower(btrim(email))),
      password_hash text NOT NULL,
      role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE events (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      event_code text NOT NULL UNIQUE CHECK (event_code = upper(btrim(event_code))),
      name text NOT NULL CHECK (length(btrim(name)) > 0),
      venue text NOT NULL CHECK (length(btrim(venue)) > 0),
      category text NOT NULL CHECK (length(btrim(category)) > 0),
      starts_at timestamptz NOT NULL,
      ticket_price_minor bigint NOT NULL CHECK (ticket_price_minor BETWEEN 0 AND 100000000),
      seats_available integer NOT NULL CHECK (seats_available >= 0),
      total_seats integer NOT NULL CHECK (total_seats >= seats_available),
      archived_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX events_upcoming ON events (starts_at, id) WHERE archived_at IS NULL;
    CREATE INDEX events_category ON events (lower(category)) WHERE archived_at IS NULL;
    CREATE INDEX events_price ON events (ticket_price_minor) WHERE archived_at IS NULL;
    CREATE TABLE bookings (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id),
      event_id uuid NOT NULL REFERENCES events(id),
      tickets integer NOT NULL CHECK (tickets > 0),
      unit_price_minor bigint NOT NULL CHECK (unit_price_minor BETWEEN 0 AND 100000000),
      total_price_minor bigint NOT NULL CHECK (total_price_minor >= 0),
      booked_at timestamptz NOT NULL,
      status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
      cancelled_at timestamptz,
      CHECK (total_price_minor = unit_price_minor * tickets),
      CHECK ((status = 'confirmed' AND cancelled_at IS NULL) OR
             (status = 'cancelled' AND cancelled_at IS NOT NULL))
    );
    CREATE INDEX bookings_by_user ON bookings (user_id, booked_at DESC, id);
    CREATE INDEX bookings_confirmed_event ON bookings (event_id) WHERE status = 'confirmed';
  `);
}

export function down(pgm) {
  pgm.sql('DROP TABLE bookings; DROP TABLE events; DROP TABLE users;');
}
