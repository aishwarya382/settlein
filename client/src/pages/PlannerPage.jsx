import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';

export function PlannerPage() {
  const { t } = useTranslation();
  const { apiFetch } = useAuth();
  const [config, setConfig] = useState(null);
  const [salary, setSalary] = useState('60000');
  const [officeArea, setOfficeArea] = useState('Koramangala');
  const [lifestyle, setLifestyle] = useState('pg');
  const [estimate, setEstimate] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/cost-planner/config')
      .then((data) => {
        setConfig(data);
        if (data.officeAreas?.length) {
          setOfficeArea(data.officeAreas[0]);
        }
      })
      .catch(() => {});
  }, [apiFetch]);

  async function handleCalculate(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch('/cost-planner/estimate', {
        method: 'POST',
        body: JSON.stringify({
          salary: Number(salary),
          officeArea,
          lifestyle,
        }),
      });
      setEstimate(data);
    } catch (err) {
      setError(err.message || 'Could not calculate estimate');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>{t('planner.title')}</h2>
        <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
          {t('planner.desc')}
        </p>

        <form onSubmit={handleCalculate} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <label style={{ fontSize: '0.9rem', fontWeight: 600 }}>
            {t('planner.salary')}
            <input
              type="number"
              min="5000"
              step="1000"
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
              style={{ width: '100%', padding: '12px', marginTop: '4px', borderRadius: '8px', fontSize: '1rem' }}
            />
          </label>

          <label style={{ fontSize: '0.9rem', fontWeight: 600 }}>
            {t('planner.officeArea')}
            <select
              value={officeArea}
              onChange={(e) => setOfficeArea(e.target.value)}
              style={{ width: '100%', padding: '12px', marginTop: '4px', borderRadius: '8px', fontSize: '1rem' }}
            >
              {(config?.officeAreas || ['Koramangala', 'Indiranagar', 'Whitefield', 'Electronic City', 'HSR Layout']).map(
                (area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                )
              )}
            </select>
          </label>

          <div>
            <div style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '6px' }}>{t('planner.lifestyle')}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
              {[
                { key: 'pg', label: 'PG' },
                { key: 'shared', label: 'Shared Flat' },
                { key: '1bhk', label: '1 BHK' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setLifestyle(opt.key)}
                  style={{
                    padding: '12px 8px',
                    borderRadius: '8px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: lifestyle === opt.key ? '2px solid #2563eb' : '1px solid #ccc',
                    background: lifestyle === opt.key ? '#eff6ff' : 'transparent',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{ padding: '14px', fontSize: '1rem', fontWeight: 600, borderRadius: '10px', cursor: 'pointer' }}
          >
            {loading ? t('planner.calculating') : t('planner.calculate')}
          </button>
        </form>

        {error && <p style={{ color: '#c62828', marginTop: '10px' }}>{error}</p>}
      </section>

      {estimate && (
        <section className="card">
          <h3 style={{ marginTop: 0 }}>Estimated Budget ({estimate.inputs.lifestyleLabel})</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
            <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(0,0,0,0.04)' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>Daily Estimate</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>₹{estimate.dailyEstimate.total.toLocaleString()}</div>
            </div>
            <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(0,0,0,0.04)' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>Monthly Estimate</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>₹{estimate.monthlyEstimate.total.toLocaleString()}</div>
            </div>
            <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(0,0,0,0.04)' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>One-Time Setup</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                ₹{estimate.oneTimeSetupCosts.total.toLocaleString()}
              </div>
            </div>
            <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(0,0,0,0.04)' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>Est. Monthly Savings</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                ₹{estimate.savings.monthlySavings.toLocaleString()} ({estimate.savings.savingsRatePercent}%)
              </div>
            </div>
          </div>

          <div style={{ fontSize: '0.9rem', marginBottom: '10px' }}>
            <strong>Monthly Breakdown (Estimates):</strong> Rent ₹{estimate.monthlyEstimate.breakdown.rent.toLocaleString()},
            Food ₹{estimate.monthlyEstimate.breakdown.food.toLocaleString()}, Commute ₹
            {estimate.monthlyEstimate.breakdown.commute.toLocaleString()}, Utilities ₹
            {estimate.monthlyEstimate.breakdown.utilities.toLocaleString()}, Misc ₹
            {estimate.monthlyEstimate.breakdown.misc.toLocaleString()}
          </div>

          <div style={{ fontSize: '0.9rem', marginBottom: '10px' }}>
            <strong>One-Time Setup (Estimates):</strong> Security Deposit (
            {estimate.oneTimeSetupCosts.depositMonths} mo) ₹
            {estimate.oneTimeSetupCosts.securityDeposit.toLocaleString()} + Moving/Setup ₹
            {estimate.oneTimeSetupCosts.setupAndMoving.toLocaleString()}
          </div>

          <div style={{ fontSize: '0.9rem', marginBottom: '10px' }}>
            <strong>Suitable Areas:</strong> {estimate.suitableAreas.join(', ')}
          </div>

          <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
            <div>{estimate.disclaimer}</div>
            <div>
              Source: {estimate.source} | Updated: {estimate.lastUpdated}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
