import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';

const I18N_TO_LANG = {
  en: 'English',
  hi: 'Hindi',
  kn: 'Kannada',
  ta: 'Tamil',
  ml: 'Malayalam',
  te: 'Telugu',
  mr: 'Marathi',
};

export function AssistantPage() {
  const { t, i18n } = useTranslation();
  const { apiFetch } = useAuth();
  const [message, setMessage] = useState('');
  const [language, setLanguage] = useState(I18N_TO_LANG[i18n.language] || 'English');

  useEffect(() => {
    if (I18N_TO_LANG[i18n.language]) {
      setLanguage(I18N_TO_LANG[i18n.language]);
    }
  }, [i18n.language]);
  const [aiResult, setAiResult] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  const [origin, setOrigin] = useState('Majestic');
  const [destination, setDestination] = useState('Indiranagar');
  const [transitMode, setTransitMode] = useState('all');
  const [transportResult, setTransportResult] = useState(null);
  const [transportLoading, setTransportLoading] = useState(false);
  const [transportError, setTransportError] = useState('');

  async function handleAskAssistant(e) {
    e.preventDefault();
    if (!message.trim()) return;
    setAiLoading(true);
    setAiError('');
    try {
      const data = await apiFetch('/assistant/parse-move', {
        method: 'POST',
        body: JSON.stringify({ message, language }),
      });
      setAiResult(data);
    } catch (err) {
      setAiError(err.message || 'Could not process your request');
    } finally {
      setAiLoading(false);
    }
  }

  async function handleFindRoutes(e) {
    e.preventDefault();
    if (!origin.trim() || !destination.trim()) return;
    setTransportLoading(true);
    setTransportError('');
    try {
      const params = new URLSearchParams({ origin, destination, transitMode, language });
      const data = await apiFetch(`/transport/routes?${params.toString()}`);
      setTransportResult(data);
    } catch (err) {
      setTransportError(err.message || 'Could not fetch transit routes');
    } finally {
      setTransportLoading(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>{t('assistant.title')}</h2>
        <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
          {t('assistant.desc')}
        </p>

        <form onSubmit={handleAskAssistant} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <label style={{ fontSize: '0.9rem', fontWeight: 600 }}>
            {t('assistant.yourLanguage')}
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              style={{ width: '100%', padding: '12px', marginTop: '4px', borderRadius: '8px', fontSize: '1rem' }}
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Kannada">Kannada</option>
              <option value="Tamil">Tamil</option>
              <option value="Telugu">Telugu</option>
            </select>
          </label>

          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t('assistant.placeholder')}
            style={{ width: '100%', padding: '12px', borderRadius: '8px', fontSize: '1rem' }}
          />

          <button
            type="submit"
            disabled={aiLoading}
            style={{ padding: '14px', fontSize: '1rem', fontWeight: 600, borderRadius: '10px', cursor: 'pointer' }}
          >
            {aiLoading ? t('assistant.analyzing') : t('assistant.askBtn')}
          </button>
        </form>

        {aiError && <p style={{ color: '#c62828', marginTop: '10px' }}>{aiError}</p>}

        {aiResult && (
          <div style={{ marginTop: '14px', padding: '12px', borderRadius: '8px', background: 'rgba(0,0,0,0.04)' }}>
            <p style={{ margin: '0 0 8px 0' }}>{aiResult.answer}</p>
            <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
              <strong>Extracted:</strong>{' '}
              From: {aiResult.extracted?.fromState || 'Not specified'} | To: {aiResult.extracted?.toState || 'Karnataka'} |{' '}
              Vehicle: {aiResult.extracted?.hasVehicle ? 'Yes' : 'No'} | Family: {aiResult.extracted?.hasFamily ? 'Yes' : 'No'}
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--muted)', marginTop: '6px' }}>
              Source: {aiResult.source}
            </div>
          </div>
        )}
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>{t('assistant.transitTitle')}</h2>
        <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
          {t('assistant.transitDesc')}
        </p>

        <form onSubmit={handleFindRoutes} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <input
            type="text"
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            placeholder="From (e.g. Majestic)"
            style={{ padding: '12px', borderRadius: '8px', fontSize: '1rem' }}
          />
          <input
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="To (e.g. Indiranagar)"
            style={{ padding: '12px', borderRadius: '8px', fontSize: '1rem' }}
          />
          <select
            value={transitMode}
            onChange={(e) => setTransitMode(e.target.value)}
            style={{ padding: '12px', borderRadius: '8px', fontSize: '1rem' }}
          >
            <option value="all">Bus & Metro</option>
            <option value="bus">BMTC Bus Only</option>
            <option value="subway">Namma Metro Only</option>
          </select>
          <button
            type="submit"
            disabled={transportLoading}
            style={{ padding: '14px', fontSize: '1rem', fontWeight: 600, borderRadius: '10px', cursor: 'pointer' }}
          >
            {transportLoading ? t('assistant.searching') : t('assistant.findRoutes')}
          </button>
        </form>

        {transportError && <p style={{ color: '#c62828', marginTop: '10px' }}>{transportError}</p>}

        {transportResult && (
          <div style={{ marginTop: '14px' }}>
            {!transportResult.available ? (
              <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>{transportResult.message}</p>
            ) : (
              transportResult.routes.map((route, idx) => (
                <div
                  key={idx}
                  style={{ padding: '12px', marginBottom: '10px', borderRadius: '8px', background: 'rgba(0,0,0,0.04)' }}
                >
                  <strong>
                    {route.duration} ({route.distance})
                  </strong>
                  <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>Fare: {route.fare}</div>
                  <ul style={{ paddingLeft: '18px', margin: '8px 0 0 0', fontSize: '0.9rem' }}>
                    {route.steps.map((step, sIdx) => (
                      <li key={sIdx}>
                        {step.transit
                          ? `${step.transit.vehicleType}: ${step.transit.lineName} (${step.transit.departureStop} → ${step.transit.arrivalStop})`
                          : step.instruction}{' '}
                        ({step.duration})
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
            <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>Source: {transportResult.source}</div>
          </div>
        )}
      </section>
    </div>
  );
}
