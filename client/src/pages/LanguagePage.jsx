import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Volume2, RotateCw, Mic } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const CACHE_KEY = 'settlein_phrases_cache';

export function LanguagePage() {
  const { t } = useTranslation();
  const { apiFetch } = useAuth();
  const [language, setLanguage] = useState('kn');
  const [category, setCategory] = useState('');
  const [cards, setCards] = useState([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [motherTongue, setMotherTongue] = useState('en-IN');
  const [inputText, setInputText] = useState('');
  const [translated, setTranslated] = useState(null);
  const [listening, setListening] = useState(false);

  useEffect(() => {
    const query = new URLSearchParams({ language, ...(category ? { category } : {}) }).toString();
    apiFetch(`/phrases/queue?${query}`)
      .then((d) => {
        setCards(d.queue);
        localStorage.setItem(`${CACHE_KEY}_${language}`, JSON.stringify(d.queue));
        setIndex(0);
        setFlipped(false);
      })
      .catch(() => {
        const cached = localStorage.getItem(`${CACHE_KEY}_${language}`);
        if (cached) {
          setCards(JSON.parse(cached));
          setIndex(0);
          setFlipped(false);
        }
      });
  }, [language, category]);

  function getBcp47Lang(langCode) {
    const map = {
      kn: 'kn-IN',
      hi: 'hi-IN',
      ta: 'ta-IN',
      ml: 'ml-IN',
      te: 'te-IN',
      mr: 'mr-IN',
      en: 'en-IN',
    };
    return map[langCode] || 'en-IN';
  }

  function speakWithBrowserTTS(text, langCode) {
    if (!('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = getBcp47Lang(langCode);
    window.speechSynthesis.speak(utter);
  }

  function speakCard(card) {
    const text = card.native || card.english;
    if (card.audioUrl) {
      const audio = new Audio(card.audioUrl);
      audio.onerror = () => speakWithBrowserTTS(text, card.language);
      audio.play().catch(() => speakWithBrowserTTS(text, card.language));
      return;
    }
    speakWithBrowserTTS(text, card.language);
  }

  async function submitReview(quality) {
    const card = cards[index];
    if (!card) return;
    await apiFetch(`/phrases/${card._id}/review`, {
      method: 'POST',
      body: JSON.stringify({ quality }),
    }).catch(() => {});
    setFlipped(false);
    setIndex((prev) => (prev + 1 < cards.length ? prev + 1 : 0));
  }

  function speakText(text, langCode) {
    const apiUrl = import.meta.env.VITE_API_URL || '/api';
    const audio = new Audio(
      `${apiUrl}/phrases/tts?text=${encodeURIComponent(text)}&lang=${encodeURIComponent(langCode)}`
    );
    audio.onerror = () => speakWithBrowserTTS(text, langCode);
    audio.play().catch(() => speakWithBrowserTTS(text, langCode));
  }

  function startListening() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;
    const rec = new SpeechRec();
    rec.lang = motherTongue;
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      setInputText(transcript);
      handleTranslate(transcript);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
  }

  async function handleTranslate(textOverride) {
    const text = (typeof textOverride === 'string' ? textOverride : inputText).trim();
    if (!text) return;
    const data = await apiFetch('/phrases/translate', {
      method: 'POST',
      body: JSON.stringify({
        text,
        sourceLang: motherTongue.split('-')[0],
        targetLang: language,
      }),
    });
    setTranslated(data);
  }

  const current = cards[index];

  return (
    <div>
      <div className="card">
        <strong style={{ display: 'block', marginBottom: '8px' }}>
          {t('languagePage.speakOrType', 'Speak or Type in Mother Tongue')} → {language === 'kn' ? 'Kannada' : 'Hindi'}
        </strong>
        <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
          <select className="lang-select" value={motherTongue} onChange={(e) => setMotherTongue(e.target.value)}>
            <option value="en-IN">English</option>
            <option value="hi-IN">Hindi</option>
            <option value="ta-IN">Tamil</option>
            <option value="te-IN">Telugu</option>
            <option value="mr-IN">Marathi</option>
            <option value="kn-IN">Kannada</option>
          </select>
          <button type="button" className="lang-select" onClick={startListening}>
            <Mic size={14} /> {listening ? t('languagePage.listening', 'Listening...') : t('languagePage.speak', 'Speak')}
          </button>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <input
            className="input"
            style={{ marginBottom: 0 }}
            placeholder="e.g., How much to Indiranagar?"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
          />
          <button type="button" className="btn" style={{ width: 'auto' }} onClick={() => handleTranslate()}>
            Convert
          </button>
        </div>
        {translated && (
          <div style={{ marginTop: '10px', padding: '10px', background: 'var(--bg)', borderRadius: '8px' }}>
            <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>{translated.translatedText}</div>
            <div style={{ color: 'var(--primary)', fontSize: '0.85rem' }}>{translated.transliteration}</div>
            <button
              type="button"
              className="lang-select"
              style={{ marginTop: '6px' }}
              onClick={() => speakText(translated.translatedText, language)}
            >
              <Volume2 size={14} /> Listen
            </button>
          </div>
        )}
      </div>
      <div className="card" style={{ display: 'flex', gap: '8px' }}>
        <select className="lang-select" value={language} onChange={(e) => setLanguage(e.target.value)}>
          <option value="kn">Kannada (ಕನ್ನಡ)</option>
          <option value="hi">Hindi (हिन्दी)</option>
        </select>
        <select className="lang-select" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All Categories</option>
          <option value="auto">Auto</option>
          <option value="bargaining">Bargaining</option>
          <option value="directions">Directions</option>
          <option value="food">Food</option>
          <option value="emergency">Emergency</option>
          <option value="housing">Housing</option>
        </select>
      </div>

      {!current ? (
        <div className="card">All caught up! No phrases due for review.</div>
      ) : (
        <div
          className="card"
          onClick={() => setFlipped(!flipped)}
          style={{ minHeight: '180px', cursor: 'pointer', textAlign: 'center', padding: '24px 16px' }}
        >
          <span style={{ fontSize: '0.75rem', color: 'var(--muted)', textTransform: 'uppercase' }}>
            {current.category} • {index + 1}/{cards.length}
          </span>
          {!flipped ? (
            <h2 style={{ marginTop: '24px' }}>{current.english}</h2>
          ) : (
            <div style={{ marginTop: '16px' }}>
              <h2>{current.native}</h2>
              <p style={{ color: 'var(--primary)', marginTop: '6px' }}>{current.transliteration}</p>
            </div>
          )}
          <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'center', gap: '12px' }}>
            <button
              type="button"
              className="lang-select"
              onClick={(e) => {
                e.stopPropagation();
                speakCard(current);
              }}
            >
              <Volume2 size={16} /> Listen
            </button>
            <span style={{ fontSize: '0.8rem', color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <RotateCw size={14} /> Tap to flip
            </span>
          </div>
        </div>
      )}

      {current && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
          <button type="button" className="btn btn-secondary" onClick={() => submitReview(1)}>
            Again
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => submitReview(3)}>
            Good
          </button>
          <button type="button" className="btn" onClick={() => submitReview(5)}>
            Easy
          </button>
        </div>
      )}
    </div>
  );
}
