import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';

export function HomePage() {
  const { t } = useTranslation();
  const { user } = useAuth();

  return (
    <div className="card">
      <h2>{t('welcome')}</h2>
      <p style={{ color: 'var(--muted)', marginTop: '4px' }}>{t('subtitle')}</p>
      {user && (
        <div style={{ marginTop: '12px', fontSize: '0.9rem' }}>
          <p>
            <strong>{user.name}</strong> ({user.role})
          </p>
          <p>
            {user.homeState || 'Home'} → {user.currentCity || user.currentState || 'Destination'}
          </p>
        </div>
      )}
    </div>
  );
}
