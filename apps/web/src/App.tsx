import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { SessionProvider, useSession } from './lib/session';
import { api } from './lib/api';
import { AuthPage } from './pages/AuthPage';
import { EventsPage } from './pages/EventsPage';
import { BookingsPage } from './pages/BookingsPage';
import { AdminPage } from './pages/AdminPage';
import { Brand, ErrorPanel, Loading } from './components/ui';

function Application() {
  const { user, setUser } = useSession();
  const location = useLocation();
  const [logoutError, setLogoutError] = useState<unknown>(null);
  const [pending, setPending] = useState(false);
  if (!user)
    return (
      <Routes>
        <Route path="/login" element={<AuthPage key="login" />} />
        <Route path="/register" element={<AuthPage key="register" register />} />
        <Route
          path="*"
          element={
            <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
          }
        />
      </Routes>
    );
  async function logout() {
    setPending(true);
    setLogoutError(null);
    try {
      await api('/auth/logout', { method: 'POST' });
      setUser(null);
    } catch (error) {
      setLogoutError(error);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link to="/" aria-label="Passage home">
            <Brand />
          </Link>
          <nav aria-label="Main navigation">
            <NavLink to="/" end>
              Explore events
            </NavLink>
            <NavLink to="/bookings">My bookings</NavLink>
            {user.role === 'admin' && <NavLink to="/admin">Manage events</NavLink>}
          </nav>
          <div className="account">
            <span className="account-email" title={user.email}>
              {user.email}
            </span>
            <button
              className="signout"
              aria-label="Sign out"
              onClick={() => {
                void logout();
              }}
              disabled={pending}
            >
              <LogOut size={17} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>
      {logoutError !== null && (
        <div className="container">
          <ErrorPanel error={logoutError} />
        </div>
      )}
      <Routes>
        <Route path="/" element={<EventsPage />} />
        <Route path="/bookings" element={<BookingsPage />} />
        <Route
          path="/admin"
          element={
            user.role === 'admin' ? (
              <AdminPage />
            ) : (
              <main className="container page">
                <h1>This page is for event administrators.</h1>
                <Link to="/">Explore events</Link>
              </main>
            )
          }
        />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/register" element={<Navigate to="/" replace />} />
        <Route
          path="*"
          element={
            <main className="container page">
              <h1>We couldn’t find that page.</h1>
              <Link to="/">Explore events</Link>
            </main>
          }
        />
      </Routes>
      <footer className="site-footer container">
        <Brand />
        <span>Good experiences. Great memories.</span>
        <span>Made for being there.</span>
      </footer>
    </>
  );
}
export function App() {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, staleTime: 30_000, refetchOnWindowFocus: true },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <SessionProvider
        loading={<Loading text="Getting things ready…" />}
        failed={(error, retry) => (
          <main className="container page">
            <Brand />
            <h1>Let’s get you connected.</h1>
            <ErrorPanel error={error} retry={retry} />
          </main>
        )}
      >
        <Application />
      </SessionProvider>
    </QueryClientProvider>
  );
}
