import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';

export function LoginPage() {
  const { t } = useTranslation();
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (user) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError(t('auth.enterBoth'));
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await login(trimmedEmail, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || t('auth.invalidCredentials'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card auth-card">
      <div style={{ marginBottom: '20px' }}>
        <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '4px' }}>
          {t('auth.login')}
        </h2>
        <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
          {t('auth.loginSubtitle')}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="error-text"
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '8px',
            padding: '10px 12px',
            marginBottom: '14px',
          }}
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div style={{ marginBottom: '12px' }}>
          <label
            htmlFor="login-email"
            style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}
          >
            {t('auth.email')}
          </label>
          <input
            id="login-email"
            className="input"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={submitting}
            required
          />
        </div>

        <div style={{ marginBottom: '16px' }}>
          <label
            htmlFor="login-password"
            style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}
          >
            {t('auth.password')}
          </label>
          <div style={{ position: 'relative' }}>
            <input
              id="login-password"
              className="input"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              style={{ paddingRight: '64px', marginBottom: 0 }}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              style={{
                position: 'absolute',
                right: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                color: 'var(--primary)',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        <button
          className="btn"
          type="submit"
          disabled={submitting}
          style={{ width: '100%', opacity: submitting ? 0.7 : 1 }}
        >
          {submitting ? 'Signing in...' : t('auth.login')}
        </button>
      </form>

      <p style={{ marginTop: '16px', fontSize: '0.875rem', color: 'var(--muted)', textAlign: 'center' }}>
        New to SettleIn?{' '}
        <Link to="/register" style={{ color: 'var(--primary)', fontWeight: 600 }}>
          {t('auth.register')}
        </Link>
      </p>
    </div>
  );
}
