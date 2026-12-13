import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, ShieldCheck, Train } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function AreasPage() {
  const { t, i18n } = useTranslation();
  const { apiFetch, user } = useAuth();
  const [areas, setAreas] = useState([]);
  const [city, setCity] = useState('');
  const [maxRent, setMaxRent] = useState('');
  const [minSafety, setMinSafety] = useState('');
  const [metroOnly, setMetroOnly] = useState(false);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams();
    if (city) params.set('city', city);
    if (maxRent) params.set('maxRent', maxRent);
    if (minSafety) params.set('minSafety', minSafety);
    if (metroOnly) params.set('metroNearby', 'true');

    apiFetch(`/areas?${params.toString()}`)
      .then((d) => {
        setAreas(d.areas);
        if (d.areas.length > 0) setSelected(d.areas[0]);
      })
      .catch(() => {});
  }, [city, maxRent, minSafety, metroOnly]);

  const hasActiveFilters = Boolean(city || maxRent || minSafety || metroOnly);

  function resetFilters() {
    setCity('');
    setMaxRent('');
    setMinSafety('');
    setMetroOnly(false);
  }

  return (
    <div>
      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '12px',
          }}
        >
          <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>{t('areasPage.filterTitle')}</h3>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--primary)',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {t('areasPage.resetFilters')}
            </button>
          )}
        </div>

        <div className="filter-grid">
          <div>
            <label
              htmlFor="area-city"
              style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--muted)', marginBottom: '4px' }}
            >
              {t('areasPage.city')}
            </label>
            <select
              id="area-city"
              className="lang-select"
              style={{ width: '100%' }}
              value={city}
              onChange={(e) => setCity(e.target.value)}
            >
              <option value="">{t('areasPage.allCities')}</option>
              <option value="Bengaluru">{t('areasPage.cities.Bengaluru', 'Bengaluru')}</option>
              <option value="Hyderabad">{t('areasPage.cities.Hyderabad', 'Hyderabad')}</option>
              <option value="Pune">{t('areasPage.cities.Pune', 'Pune')}</option>
              <option value="Chennai">{t('areasPage.cities.Chennai', 'Chennai')}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="area-max-rent"
              style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--muted)', marginBottom: '4px' }}
            >
              {t('areasPage.maxRent')}
            </label>
            <input
              id="area-max-rent"
              className="lang-select"
              style={{ width: '100%' }}
              type="number"
              min={0}
              step={1000}
              placeholder={t('areasPage.rentPlaceholder', 'e.g. 18000')}
              value={maxRent}
              onChange={(e) => setMaxRent(e.target.value)}
            />
          </div>

          <div>
            <label
              htmlFor="area-safety"
              style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--muted)', marginBottom: '4px' }}
            >
              {t('areasPage.minSafety')}
            </label>
            <select
              id="area-safety"
              className="lang-select"
              style={{ width: '100%' }}
              value={minSafety}
              onChange={(e) => setMinSafety(e.target.value)}
            >
              <option value="">{t('areasPage.anyRating')}</option>
              <option value="4">{t('areasPage.safeRating', '4.0+ (Safe)')}</option>
              <option value="4.5">{t('areasPage.verySafeRating', '4.5+ (Very Safe)')}</option>
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
            <label
              htmlFor="area-metro"
              style={{
                fontSize: '0.82rem',
                fontWeight: 500,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 0',
                cursor: 'pointer',
              }}
            >
              <input
                id="area-metro"
                type="checkbox"
                checked={metroOnly}
                onChange={(e) => setMetroOnly(e.target.checked)}
              />
              {t('areasPage.nearMetro')}
            </label>
          </div>
        </div>
      </div>

      {selected && (
        <div className="card" style={{ padding: '8px' }}>
          <div style={{ fontSize: '0.8rem', marginBottom: '6px', color: 'var(--muted)' }}>
            <MapPin size={14} /> {t('areasPage.mapView', 'Map View')}: {selected.locality}, {t(`areasPage.cities.${selected.city}`, selected.city)}
          </div>
          <iframe
            key={`${selected._id}-${i18n.language}`}
            title={t('areasPage.mapView', 'Area Map')}
            width="100%"
            height="180"
            style={{ border: 0, borderRadius: '8px' }}
            src={
              import.meta.env.VITE_GOOGLE_MAPS_API_KEY
                ? `https://www.google.com/maps/embed/v1/place?key=${import.meta.env.VITE_GOOGLE_MAPS_API_KEY}&q=${selected.location.coordinates[1]},${selected.location.coordinates[0]}&language=${i18n.language}`
                : `https://maps.google.com/maps?q=${selected.location.coordinates[1]},${selected.location.coordinates[0]}&hl=${i18n.language}&z=14&output=embed`
            }
          />
        </div>
      )}

      {areas.map((area) => {
        const hasHomeCommunity =
          user?.homeState &&
          area.communityFromStates.some((s) => s.toLowerCase() === user.homeState.toLowerCase());

        return (
          <div
            key={area._id}
            className="card"
            onClick={() => setSelected(area)}
            style={{ cursor: 'pointer' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>
                {selected && area._id === selected._id ? area.locality : area.locality}, {t(`areasPage.cities.${area.city}`, area.city)}
              </strong>
              <span style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <ShieldCheck size={14} /> {area.safetyRating}/5
              </span>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: '4px' }}>
              {t('areasPage.rent1BHK')}: ₹{area.rentRanges.oneBhkMin.toLocaleString()}–₹{area.rentRanges.oneBhkMax.toLocaleString()}
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
              {area.transport.metroNearby && (
                <span className="lang-select" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <Train size={12} /> {t('areasPage.metro', 'Metro')}
                </span>
              )}
              {hasHomeCommunity && (
                <span
                  style={{
                    fontSize: '0.75rem',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    background: 'var(--primary-light)',
                    color: 'var(--primary)',
                    fontWeight: 600,
                  }}
                >
                  {t('areasPage.communityFromState', { state: user.homeState, defaultValue: `People from ${user.homeState} live here` })}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
