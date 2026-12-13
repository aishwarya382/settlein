import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Lock, Trash2, Download, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const API_URL = import.meta.env.VITE_API_URL || '/api';

export function LockerPage() {
  const { t } = useTranslation();
  const { apiFetch } = useAuth();
  const [docs, setDocs] = useState([]);
  const [label, setLabel] = useState('');
  const [type, setType] = useState('rental_agreement');
  const [expiresAt, setExpiresAt] = useState('');
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');

  async function loadDocs() {
    try {
      const data = await apiFetch('/documents');
      setDocs(data.documents || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadDocs();
  }, []);

  async function handleUpload(e) {
    e.preventDefault();
    setError('');
    if (!file) return setError('Please select a file');

    const formData = new FormData();
    formData.append('label', label);
    formData.append('type', type);
    if (expiresAt) formData.append('expiresAt', expiresAt);
    formData.append('file', file);

    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/documents`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Upload failed');
      setLabel('');
      setExpiresAt('');
      setFile(null);
      await loadDocs();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDownload(doc) {
    setError('');
    const headers = {};
    const token = localStorage.getItem('accessToken');
    if (token) headers.Authorization = `Bearer ${token}`;

    if (doc.type === 'aadhaar' || doc.type === 'pan') {
      const pwd = window.prompt('Re-enter your password to view Aadhaar/PAN:');
      if (!pwd) return;
      headers['x-reauth-password'] = pwd;
    }

    const res = await fetch(`${API_URL}/documents/${doc._id}/download`, { headers });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      setError(errData?.error?.message || 'Download failed');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.label;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDelete(id) {
    await apiFetch(`/documents/${id}`, { method: 'DELETE' });
    await loadDocs();
  }

  return (
    <div>
      <div className="card">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <Lock size={20} /> {t('lockerPage.title')}
        </h2>
        {error && <p className="error-text">{error}</p>}
        <form onSubmit={handleUpload}>
          <input
            className="input"
            placeholder={t('lockerPage.docName')}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            required
          />
          <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="rental_agreement">{t('lockerPage.types.rental_agreement', 'Rental Agreement')}</option>
            <option value="aadhaar">{t('lockerPage.types.aadhaar', 'Aadhaar (Re-auth protected)')}</option>
            <option value="pan">{t('lockerPage.types.pan', 'PAN (Re-auth protected)')}</option>
            <option value="rc_book">{t('lockerPage.types.rc_book', 'RC Book')}</option>
            <option value="driving_licence">{t('lockerPage.types.driving_licence', 'Driving Licence')}</option>
            <option value="gas_voucher">{t('lockerPage.types.gas_voucher', 'Gas Voucher')}</option>
            <option value="other">{t('lockerPage.types.other', 'Other')}</option>
          </select>
          <label style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
            {t('lockerPage.expiryDate', 'Expiry Date (optional)')}
          </label>
          <input
            className="input"
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
            <label
              htmlFor="locker-file-input"
              className="lang-select"
              style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              {t('lockerPage.chooseFile', 'Choose File')}
            </label>
            <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
              {file ? file.name : t('lockerPage.noFileChosen', 'No file chosen')}
            </span>
            <input
              id="locker-file-input"
              type="file"
              accept=".pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              style={{ display: 'none' }}
            />
          </div>
          <button className="btn" type="submit">
            <Upload size={16} /> {t('lockerPage.encryptUpload', 'Encrypt & Upload')}
          </button>
        </form>
      </div>

      {docs.map((doc) => (
        <div key={doc._id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <strong>{doc.label}</strong>
            <p style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
              {doc.type} • {(doc.sizeBytes / 1024).toFixed(1)} KB
              {doc.expiresAt ? ` • ${t('lockerPage.expires', 'Expires')} ${new Date(doc.expiresAt).toLocaleDateString()}` : ''}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="lang-select" onClick={() => handleDownload(doc)} title={t('lockerPage.download', 'Download')}>
              <Download size={16} />
            </button>
            <button type="button" className="lang-select" onClick={() => handleDelete(doc._id)} title={t('lockerPage.delete', 'Delete')}>
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
