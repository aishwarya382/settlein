import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';

export function RegisterPage() {
  const { t } = useTranslation();
  const { user, register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    homeState: '',
    currentState: '',
    currentCity: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (user) {
    return <Navigate to="/" replace />;
  }

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim();

    if (trimmedName.length < 2) {
      setError(t('auth.nameMin'));
      return;
    }
    if (!trimmedEmail) {
      setError(t('auth.validEmail'));
      return;
    }
    if (form.password.length < 8) {
      setError(t('auth.passwordMin'));
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await register({
        ...form,
        name: trimmedName,
        email: trimmedEmail,
        homeState: form.homeState.trim(),
        currentState: form.currentState.trim(),
        currentCity: form.currentCity.trim(),
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || t('auth.registerFailed'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card auth-card">
      <div style={{ marginBottom: '20px' }}>
        <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '4px' }}>
          {t('auth.register')}
        </h2>
        <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
          {t('auth.registerSubtitle')}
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
            htmlFor="register-name"
            style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}
          >
            {t('auth.name')}
          </label>
          <input
            id="register-name"
            className="input"
            type="text"
            autoComplete="name"
            placeholder="Your full name"
            value={form.name}
            onChange={(e) => updateField('name', e.target.value)}
            disabled={submitting}
            required
          />
        </div>

        <div style={{ marginBottom: '12px' }}>
          <label
            htmlFor="register-email"
            style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}
          >
            {t('auth.email')}
          </label>
          <input
            id="register-email"
            className="input"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={(e) => updateField('email', e.target.value)}
            disabled={submitting}
            required
          />
        </div>

        <div style={{ marginBottom: '12px' }}>
          <label
            htmlFor="register-password"
            style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}
          >
            {t('auth.password')}
          </label>
          <div style={{ position: 'relative' }}>
            <input
              id="register-password"
              className="input"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={form.password}
              onChange={(e) => updateField('password', e.target.value)}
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

        <div style={{ marginBottom: '12px' }}>
          <label
            htmlFor="register-home-state"
            style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}
          >
            {t('auth.homeState')}
          </label>
          <input
            id="register-home-state"
            className="input"
            type="text"
            placeholder="e.g. Kerala"
            value={form.homeState}
            onChange={(e) => updateField('homeState', e.target.value)}
            disabled={submitting}
          />
        </div>

        <div style={{ marginBottom: '12px' }}>
          <label
            htmlFor="register-current-state"
            style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}
          >
            {t('auth.currentState')}
          </label>
          <input
            id="register-current-state"
            className="input"
            type="text"
            placeholder="e.g. Karnataka"
            value={form.currentState}
            onChange={(e) => updateField('currentState', e.target.value)}
            disabled={submitting}
          />
        </div>

        <div style={{ marginBottom: '16px' }}>
          <label
            htmlFor="register-current-city"
            style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}
          >
            {t('auth.currentCity')}
          </label>
          <input
            id="register-current-city"
            className="input"
            type="text"
            placeholder="e.g. Bengaluru"
            value={form.currentCity}
            onChange={(e) => updateField('currentCity', e.target.value)}
            disabled={submitting}
          />
        </div>

        <button
          className="btn"
          type="submit"
          disabled={submitting}
          style={{ width: '100%', opacity: submitting ? 0.7 : 1 }}
        >
          {submitting ? 'Creating account...' : t('auth.register')}
        </button>
      </form>

      <p style={{ marginTop: '16px', fontSize: '0.875rem', color: 'var(--muted)', textAlign: 'center' }}>
        Already have an account?{' '}
        <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>
          {t('auth.login')}
        </Link>
      </p>
    </div>
  );
}
