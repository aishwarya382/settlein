import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckSquare, Lock, Languages, MapPin, Users, Bot, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { LanguageSelector } from './LanguageSelector.jsx';

export function BottomTabLayout() {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  return (
    <div className="app-shell">
      <header className="top-bar">
        <span className="brand">{t('appName')}</span>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <LanguageSelector />
          {user && (
            <button
              type="button"
              onClick={logout}
              className="lang-select"
              style={{ cursor: 'pointer' }}
            >
              {t('auth.logout')}
            </button>
          )}
        </div>
      </header>

      <main className="main-content">
        {isOffline && (
          <div
            role="status"
            style={{
              padding: '10px 12px',
              marginBottom: '12px',
              borderRadius: '8px',
              background: '#fef3c7',
              color: '#92400e',
              fontSize: '0.88rem',
              fontWeight: 600,
            }}
          >
            {t('offlineBanner')}
          </div>
        )}
        <Outlet />
      </main>

      <nav className="bottom-tabs" aria-label="Primary">
        <NavLink to="/" end className={({ isActive }) => `tab-link ${isActive ? 'active' : ''}`}>
          <CheckSquare size={20} />
          <span>{t('tabs.checklist')}</span>
        </NavLink>
        <NavLink to="/locker" className={({ isActive }) => `tab-link ${isActive ? 'active' : ''}`}>
          <Lock size={20} />
          <span>{t('tabs.locker')}</span>
        </NavLink>
        <NavLink to="/language" className={({ isActive }) => `tab-link ${isActive ? 'active' : ''}`}>
          <Languages size={20} />
          <span>{t('tabs.language')}</span>
        </NavLink>
        <NavLink to="/areas" className={({ isActive }) => `tab-link ${isActive ? 'active' : ''}`}>
          <MapPin size={20} />
          <span>{t('tabs.areas')}</span>
        </NavLink>
        <NavLink to="/community" className={({ isActive }) => `tab-link ${isActive ? 'active' : ''}`}>
          <Users size={20} />
          <span>{t('tabs.community')}</span>
        </NavLink>
        <NavLink to="/assistant" className={({ isActive }) => `tab-link ${isActive ? 'active' : ''}`}>
          <Bot size={20} />
          <span>{t('tabs.assistant')}</span>
        </NavLink>
        <NavLink to="/planner" className={({ isActive }) => `tab-link ${isActive ? 'active' : ''}`}>
          <Wallet size={20} />
          <span>{t('tabs.planner')}</span>
        </NavLink>
      </nav>
    </div>
  );
}
