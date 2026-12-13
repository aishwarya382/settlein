import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';

const STATES = [
  'Karnataka',
  'Maharashtra',
  'Telangana',
  'Tamil Nadu',
  'Delhi',
  'Gujarat',
  'West Bengal',
  'Kerala',
];

function ProgressRing({ percent }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;

  return (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-label={`Progress ${percent}%`}>
      <circle cx="32" cy="32" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="6" />
      <circle
        cx="32"
        cy="32"
        r={radius}
        fill="none"
        stroke="var(--primary)"
        strokeWidth="6"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform="rotate(-90 32 32)"
      />
      <text x="32" y="37" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--text)">
        {percent}%
      </text>
    </svg>
  );
}

function getDeadlineState(deadline, status) {
  if (status === 'done' || status === 'skipped') return 'completed';
  const diffDays = Math.ceil((new Date(deadline) - new Date()) / 86400000);
  if (diffDays < 0) return 'overdue';
  if (diffDays <= 7) return 'due-soon';
  return 'upcoming';
}

export function ChecklistPage() {
  const { t, i18n } = useTranslation();
  const { apiFetch, user } = useAuth();
  const { setStates } = useLanguage();
  const [checklist, setChecklist] = useState(null);
  useEffect(() => {
    setStates(wizard.fromState, wizard.toState);
  }, [wizard.fromState, wizard.toState]);
  const [loading, setLoading] = useState(true);
  const [showWizard, setShowWizard] = useState(false);
  const [wizard, setWizard] = useState({
    fromState: user?.homeState || 'Maharashtra',
    toState: user?.currentState || 'Karnataka',
    moveDate: new Date().toISOString().slice(0, 10),
    isRenting: true,
    hasVehicle: false,
    needsGasConnection: false,
  });

  useEffect(() => {
    apiFetch('/checklists/active')
      .then((d) => setChecklist(d.checklist))
      .catch(() => setShowWizard(true))
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    const data = await apiFetch('/checklists', {
      method: 'POST',
      body: JSON.stringify({
        fromState: wizard.fromState,
        toState: wizard.toState,
        moveDate: wizard.moveDate,
        facts: {
          isRenting: wizard.isRenting,
          hasVehicle: wizard.hasVehicle,
          needsGasConnection: wizard.needsGasConnection,
        },
      }),
    });
    setChecklist(data.checklist);
    setShowWizard(false);
  }

  async function updateStatus(templateKey, status) {
    const data = await apiFetch(`/checklists/${checklist._id}/items/${templateKey}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setChecklist(data.checklist);
  }

  if (loading) return <div className="card">{t('loading')}</div>;

  if (showWizard || !checklist) {
    return (
      <div className="card">
        <h2 style={{ marginBottom: '12px' }}>{t('checklistPage.wizardTitle')}</h2>
        <form onSubmit={handleCreate}>
          <label style={{ fontSize: '0.85rem' }}>{t('checklistPage.fromState')}</label>
          <select
            className="input"
            value={wizard.fromState}
            onChange={(e) => setWizard({ ...wizard, fromState: e.target.value })}
          >
            {STATES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <label style={{ fontSize: '0.85rem' }}>{t('checklistPage.toState')}</label>
          <select
            className="input"
            value={wizard.toState}
            onChange={(e) => setWizard({ ...wizard, toState: e.target.value })}
          >
            {STATES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <label style={{ fontSize: '0.85rem' }}>{t('checklistPage.moveDate')}</label>
          <input
            className="input"
            type="date"
            value={wizard.moveDate}
            onChange={(e) => setWizard({ ...wizard, moveDate: e.target.value })}
            required
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
            <label>
              <input
                type="checkbox"
                checked={wizard.isRenting}
                onChange={(e) => setWizard({ ...wizard, isRenting: e.target.checked })}
              />{' '}
              {t('checklistPage.renting')}
            </label>
            <label>
              <input
                type="checkbox"
                checked={wizard.hasVehicle}
                onChange={(e) => setWizard({ ...wizard, hasVehicle: e.target.checked })}
              />{' '}
              {t('checklistPage.vehicle')}
            </label>
            <label>
              <input
                type="checkbox"
                checked={wizard.needsGasConnection}
                onChange={(e) => setWizard({ ...wizard, needsGasConnection: e.target.checked })}
              />{' '}
              {t('checklistPage.gas')}
            </label>
          </div>

          <button className="btn" type="submit">
            {t('checklistPage.generate')}
          </button>
        </form>
      </div>
    );
  }

  const total = checklist.items.length || 1;
  const doneCount = checklist.items.filter((i) => i.status === 'done' || i.status === 'skipped').length;
  const percent = Math.round((doneCount / total) * 100);

  const groupedByWeek = checklist.items.reduce((acc, item) => {
    const weekNum = Math.max(
      1,
      Math.ceil((new Date(item.deadline) - new Date(checklist.moveDate)) / (7 * 86400000))
    );
    const label = `Week ${weekNum}`;
    if (!acc[label]) acc[label] = [];
    acc[label].push(item);
    return acc;
  }, {});

  return (
    <div>
      <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h3>
            {checklist.fromState} → {checklist.toState}
          </h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
            {doneCount} of {total} tasks completed
          </p>
          <button
            type="button"
            className="lang-select"
            style={{ marginTop: '6px', cursor: 'pointer' }}
            onClick={() => setShowWizard(true)}
          >
            New Move
          </button>
        </div>
        <ProgressRing percent={percent} />
      </div>

      {Object.entries(groupedByWeek).map(([week, items]) => (
        <div key={week} style={{ marginBottom: '16px' }}>
          <h4 style={{ marginBottom: '8px', color: 'var(--muted)' }}>{week}</h4>
          {items.map((item) => {
            const state = getDeadlineState(item.deadline, item.status);
            const titleText =
              typeof item.title === 'object'
                ? item.title[i18n.language] || item.title.en
                : item.title;
            return (
              <div key={item.templateKey} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                  <strong>{titleText}</strong>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      padding: '2px 6px',
                      borderRadius: '6px',
                      background:
                        state === 'overdue'
                          ? '#fee2e2'
                          : state === 'due-soon'
                          ? '#fef3c7'
                          : 'var(--primary-light)',
                      color: state === 'overdue' ? '#991b1b' : '#0f172a',
                    }}
                  >
                    {state}
                  </span>
                </div>
                <p style={{ fontSize: '0.8rem', color: 'var(--muted)', margin: '4px 0 8px' }}>
                  Due: {new Date(item.deadline).toLocaleDateString()}
                </p>
                <select
                  className="lang-select"
                  value={item.status}
                  onChange={(e) => updateStatus(item.templateKey, e.target.value)}
                >
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                  <option value="skipped">Skipped</option>
                </select>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
