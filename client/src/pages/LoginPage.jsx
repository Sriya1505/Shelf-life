import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errorMessage, fieldErrors } from '../api/client';

export default function LoginPage() {
  const { user, household, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={household ? '/' : '/household'} replace />;
  }

  function validate() {
    const next = {};
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Enter a valid email';
    }
    if (!password) {
      next.password = 'Password is required';
    }
    return next;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrs = validate();
    setErrors(clientErrs);
    setFormError('');
    if (Object.keys(clientErrs).length) return;

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      const dest = location.state?.from?.pathname || '/';
      navigate(dest, { replace: true });
    } catch (err) {
      const fe = fieldErrors(err);
      setErrors(fe);
      setFormError(errorMessage(err, 'Could not log in'));
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(demoEmail) {
    setEmail(demoEmail);
    setPassword('Password123!');
    setErrors({});
    setFormError('');
  }

  return (
    <div className="auth">
      <section className="auth-pitch" aria-label="About ShelfLife">
        <span className="wordmark">
          Shelf<b>Life</b>
        </span>

        <div>
          <p>
            Track what is in your shared fridge and pantry, see what goes off next, claim near-expiry items before
            they turn, and cook with what is already on the shelf.
          </p>
        </div>

        <ul className="pitch-specimen" aria-label="Freshness typography preview">
          <li>
            <span className="freshness" style={{ '--days-left': 8 }}>
              Basmati rice
            </span>
            <small>180 days left</small>
          </li>
          <li>
            <span className="freshness" style={{ '--days-left': 2 }}>
              Paneer
            </span>
            <small>2 days left · Claimed</small>
          </li>
          <li>
            <span className="freshness freshness--expired">Coriander</span>
            <small>Expired yesterday</small>
          </li>
        </ul>
      </section>

      <main className="auth-form">
        <h1>Log in</h1>
        <p className="muted">Open your household’s fridge door.</p>

        <form onSubmit={handleSubmit} noValidate>
          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}

          <div className="field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              className="input"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(errors.email)}
            />
            {errors.email && <span className="field-error">{errors.email}</span>}
          </div>

          <div className="field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              className="input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(errors.password)}
            />
            {errors.password && <span className="field-error">{errors.password}</span>}
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Logging in…' : 'Log in'}
          </button>
        </form>

        <p className="small" style={{ marginTop: 'var(--space-4)' }}>
          New here? <Link to="/register">Create an account</Link>
        </p>

        <div className="demo-hint">
          <strong>Seeded Flat 4B demo</strong> (after <code>npm run seed</code>):
          <br />
          <code>aarav@shelflife.dev</code> (owner), <code>priya@shelflife.dev</code>, or{' '}
          <code>rohan@shelflife.dev</code> · password <code>Password123!</code>
          <div style={{ marginTop: 'var(--space-2)', display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm" onClick={() => fillDemo('aarav@shelflife.dev')}>
              Fill Aarav
            </button>
            <button type="button" className="btn btn-sm" onClick={() => fillDemo('priya@shelflife.dev')}>
              Fill Priya
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
