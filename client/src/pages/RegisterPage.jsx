import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errorMessage, fieldErrors } from '../api/client';

export default function RegisterPage() {
  const { user, household, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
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
    if (name.trim().length < 2) next.name = 'Name must be at least 2 characters';
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Enter a valid email';
    }
    if (password.length < 8) next.password = 'Password must be at least 8 characters';
    else if (password.length > 72) next.password = 'Password must be at most 72 characters';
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
      await register({ name: name.trim(), email: email.trim(), password });
      navigate('/household', { replace: true });
    } catch (err) {
      const fe = fieldErrors(err);
      setErrors(fe);
      setFormError(errorMessage(err, 'Could not create account'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth">
      <section className="auth-pitch" aria-label="About ShelfLife">
        <span className="wordmark">
          Shelf<b>Life</b>
        </span>

        <div>
          <p>
            One shared pantry for your flat or hostel. Create a household in seconds or join an existing one with a
            6-character invite code.
          </p>
        </div>

        <ul className="pitch-specimen" aria-label="How ShelfLife works">
          <li>
            <span className="freshness" style={{ '--days-left': 6 }}>
              Eggs
            </span>
            <small>6 days left · Fridge</small>
          </li>
          <li>
            <span className="freshness" style={{ '--days-left': 1 }}>
              Spinach
            </span>
            <small>Tomorrow · Free for anyone</small>
          </li>
          <li>
            <span className="freshness" style={{ '--days-left': 0 }}>
              Curd
            </span>
            <small>Expires today</small>
          </li>
        </ul>
      </section>

      <main className="auth-form">
        <h1>Create account</h1>
        <p className="muted">Set up your account, then create or join a household.</p>

        <form onSubmit={handleSubmit} noValidate>
          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}

          <div className="field">
            <label htmlFor="reg-name">Your name</label>
            <input
              id="reg-name"
              className="input"
              maxLength={60}
              autoComplete="name"
              placeholder="e.g. Meera"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(errors.name)}
            />
            {errors.name && <span className="field-error">{errors.name}</span>}
          </div>

          <div className="field">
            <label htmlFor="reg-email">Email</label>
            <input
              id="reg-email"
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
            <label htmlFor="reg-password">Password</label>
            <input
              id="reg-password"
              className="input"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(errors.password)}
            />
            {errors.password && <span className="field-error">{errors.password}</span>}
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="small" style={{ marginTop: 'var(--space-4)' }}>
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </main>
    </div>
  );
}
