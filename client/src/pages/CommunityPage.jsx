import { useEffect, useState } from 'react';
import { ThumbsUp, ThumbsDown, Flag, Users, MessageSquareWarning } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function CommunityPage() {
  const { apiFetch, user } = useAuth();
  const [tab, setTab] = useState('tips');
  const [tips, setTips] = useState([]);
  const [city, setCity] = useState('');
  const [tipForm, setTipForm] = useState({
    city: user?.currentCity || 'Bengaluru',
    type: 'tip',
    title: '',
    body: '',
  });
  const [matches, setMatches] = useState([]);
  const [buddyEnabled, setBuddyEnabled] = useState(Boolean(user?.buddyProfile?.enabled));
  const [buddyBio, setBuddyBio] = useState(user?.buddyProfile?.bio || '');
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  async function loadTips() {
    const q = city ? `?city=${encodeURIComponent(city)}` : '';
    const data = await apiFetch(`/tips${q}`).catch(() => ({ tips: [] }));
    setTips(data.tips || []);
  }

  async function loadMatches() {
    const data = await apiFetch('/buddies/matches').catch(() => ({ matches: [] }));
    setMatches(data.matches || []);
  }

  useEffect(() => {
    if (tab === 'tips') loadTips();
    else loadMatches();
  }, [tab, city]);

  async function handlePostTip(e) {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    try {
      const data = await apiFetch('/tips', {
        method: 'POST',
        body: JSON.stringify(tipForm),
      });
      setTipForm({ ...tipForm, title: '', body: '' });
      setStatusMsg(
        data.tip.status === 'approved'
          ? 'Tip published!'
          : 'Tip submitted to moderation queue (pending review).'
      );
      await loadTips();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleVote(id, value) {
    await apiFetch(`/tips/${id}/vote`, {
      method: 'POST',
      body: JSON.stringify({ value }),
    }).catch(() => {});
    await loadTips();
  }

  async function handleReport(id) {
    const reason = window.prompt('Reason for reporting this tip:');
    if (!reason) return;
    await apiFetch(`/tips/${id}/report`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }).catch(() => {});
    await loadTips();
  }

  async function saveBuddyProfile(e) {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    try {
      await apiFetch('/buddies/profile', {
        method: 'PATCH',
        body: JSON.stringify({ enabled: buddyEnabled, bio: buddyBio }),
      });
      setStatusMsg('Buddy profile updated!');
      await loadMatches();
    } catch (err) {
      setError(err.message);
    }
  }

  async function sendBuddyRequest(toUserId) {
    try {
      await apiFetch('/buddies/requests', {
        method: 'POST',
        body: JSON.stringify({ toUserId, message: 'Hi! Would love to connect for our move.' }),
      });
      setStatusMsg('Buddy request sent!');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="card" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
        <button
          type="button"
          className={`btn ${tab === 'tips' ? '' : 'btn-secondary'}`}
          onClick={() => setTab('tips')}
        >
          <MessageSquareWarning size={16} /> Scam & Tips
        </button>
        <button
          type="button"
          className={`btn ${tab === 'buddies' ? '' : 'btn-secondary'}`}
          onClick={() => setTab('buddies')}
        >
          <Users size={16} /> Buddy Match
        </button>
      </div>

      {error && <p className="error-text">{error}</p>}
      {statusMsg && (
        <p style={{ color: 'var(--primary)', fontSize: '0.85rem', marginBottom: '10px' }}>{statusMsg}</p>
      )}

      {tab === 'tips' ? (
        <div>
          <div className="card">
            <h3 style={{ marginBottom: '8px' }}>Share a Tip or Scam Alert</h3>
            <form onSubmit={handlePostTip}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <input
                  className="input"
                  placeholder="City"
                  value={tipForm.city}
                  onChange={(e) => setTipForm({ ...tipForm, city: e.target.value })}
                  required
                />
                <select
                  className="input"
                  value={tipForm.type}
                  onChange={(e) => setTipForm({ ...tipForm, type: e.target.value })}
                >
                  <option value="tip">General Tip</option>
                  <option value="rental_scam">Rental Scam</option>
                  <option value="broker">Broker Warning</option>
                  <option value="auto_fare">Auto Fare</option>
                </select>
              </div>
              <input
                className="input"
                placeholder="Title (min 5 chars)"
                value={tipForm.title}
                onChange={(e) => setTipForm({ ...tipForm, title: e.target.value })}
                required
              />
              <textarea
                className="input"
                rows={3}
                placeholder="Details (no phone numbers or links)"
                value={tipForm.body}
                onChange={(e) => setTipForm({ ...tipForm, body: e.target.value })}
                required
              />
              <button className="btn" type="submit">
                Post Tip
              </button>
            </form>
          </div>

          <div className="card">
            <select className="lang-select" value={city} onChange={(e) => setCity(e.target.value)}>
              <option value="">All Cities</option>
              <option value="Bengaluru">Bengaluru</option>
              <option value="Hyderabad">Hyderabad</option>
              <option value="Pune">Pune</option>
              <option value="Chennai">Chennai</option>
            </select>
          </div>

          {tips.length === 0 ? (
            <div className="card">No approved tips yet for this filter.</div>
          ) : (
            tips.map((tip) => (
              <div key={tip._id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--muted)' }}>
                  <span>{tip.city} • {tip.type}</span>
                  <span>Score: {tip.score}</span>
                </div>
                <strong style={{ display: 'block', margin: '4px 0' }}>{tip.title}</strong>
                <p style={{ fontSize: '0.9rem', marginBottom: '8px' }}>{tip.body}</p>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" className="lang-select" onClick={() => handleVote(tip._id, 1)}>
                    <ThumbsUp size={14} />
                  </button>
                  <button type="button" className="lang-select" onClick={() => handleVote(tip._id, -1)}>
                    <ThumbsDown size={14} />
                  </button>
                  <button type="button" className="lang-select" onClick={() => handleReport(tip._id)}>
                    <Flag size={14} /> Report
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div>
          <div className="card">
            <h3 style={{ marginBottom: '8px' }}>Your Buddy Profile</h3>
            <form onSubmit={saveBuddyProfile}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                <input
                  type="checkbox"
                  checked={buddyEnabled}
                  onChange={(e) => setBuddyEnabled(e.target.checked)}
                />
                Opt-in to Buddy Matching
              </label>
              <input
                className="input"
                placeholder="Short bio (e.g., Moving from Pune to Indiranagar)"
                value={buddyBio}
                onChange={(e) => setBuddyBio(e.target.value)}
              />
              <button className="btn" type="submit">
                Save Buddy Profile
              </button>
            </form>
          </div>

          {matches.length === 0 ? (
            <div className="card">No buddy matches found yet.</div>
          ) : (
            matches.map((m) => (
              <div key={m._id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong>{m.name}</strong>
                  <p style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                    {m.homeState} → {m.currentCity}
                  </p>
                  {m.buddyProfile?.bio && <p style={{ fontSize: '0.85rem' }}>{m.buddyProfile.bio}</p>}
                </div>
                <button
                  type="button"
                  className="btn"
                  style={{ width: 'auto' }}
                  onClick={() => sendBuddyRequest(m._id)}
                >
                  Connect
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
