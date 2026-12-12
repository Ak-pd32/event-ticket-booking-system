import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CalendarDays, MapPin, Ticket } from 'lucide-react';
import { api } from '../lib/api';
import type { User } from '../lib/models';
import { useSession } from '../lib/session';
import { Brand, ErrorPanel } from '../components/ui';

export function AuthPage({ register = false }: { register?: boolean }) {
  const { setUser } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { email?: string; registered?: boolean; from?: string } | null;
  const [email, setEmail] = useState(state?.email ?? '');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const user = await api<User>(register ? '/auth/register' : '/auth/login', {
        method: 'POST',
        body: { email: email.trim(), password },
      });
      if (register) navigate('/login', { replace: true, state: { registered: true, email } });
      else {
        setUser(user);
        navigate(state?.from ?? '/', { replace: true });
      }
    } catch (error) {
      setError(error);
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="auth-layout">
      <aside className="auth-story">
        <Brand />
        <div className="auth-story-copy">
          <span className="eyebrow">GOOD TIMES START HERE</span>
          <h1>
            Be there.
            <br />
            Make a memory.
          </h1>
          <p>Find your people, discover something new, and save your seat for what comes next.</p>
          <div className="sample-ticket" aria-hidden="true">
            <div className="ticket-art">
              <span>
                LIVE
                <br />
                IN THE
                <br />
                MOMENT.
              </span>
              <i />
              <i />
            </div>
            <div className="sample-ticket-info">
              <span className="eyebrow">YOUR NEXT GREAT EXPERIENCE</span>
              <strong>Something to look forward to.</strong>
              <span>
                <CalendarDays size={16} /> A date worth saving
              </span>
              <span>
                <MapPin size={16} /> A place to come together
              </span>
            </div>
            <span className="ticket-stub">
              <Ticket size={28} />
              ADMIT ONE
            </span>
          </div>
        </div>
        <p className="auth-footnote">A little anticipation goes a long way.</p>
      </aside>
      <main className="auth-main">
        <div className="mobile-brand">
          <Brand />
        </div>
        <div className="auth-form">
          <span className="eyebrow">YOUR SEAT IS WAITING</span>
          <h2>{register ? 'Join the good times.' : 'Welcome back.'}</h2>
          <p className="muted">
            {register
              ? 'Create an account to discover and book upcoming events.'
              : 'Sign in to find your next can’t-miss moment.'}
          </p>
          {state?.registered && (
            <p className="success-message" role="status">
              Account created. Sign in to book your first event.
            </p>
          )}
          {error !== null && <ErrorPanel error={error} />}
          <form
            onSubmit={(event) => {
              void submit(event);
            }}
          >
            <label>
              Email address
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
              />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete={register ? 'new-password' : 'current-password'}
                required
                minLength={register ? 15 : 1}
                maxLength={128}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-describedby={register ? 'password-hint' : undefined}
              />
            </label>
            {register && (
              <p id="password-hint" className="field-hint">
                Use 15–128 characters. A memorable passphrase works well.
              </p>
            )}
            <button className="button primary full" disabled={pending}>
              {pending ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
            </button>
          </form>
          <p className="auth-switch">
            {register ? 'Already have an account? ' : 'New to Passage? '}
            <Link to={register ? '/login' : '/register'}>
              {register ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
          <p className="auth-privacy">Your plans, all in one place. Your password stays private.</p>
        </div>
        <p className="auth-copyright">Passage · Make room for a great experience.</p>
      </main>
    </div>
  );
}
