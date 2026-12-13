import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './translations/en.js';
import ta from './translations/ta.js';
import ml from './translations/ml.js';
import kn from './translations/kn.js';
import te from './translations/te.js';
import hi from './translations/hi.js';
import mr from './translations/mr.js';

const resources = {
  en: { translation: en },
  ta: { translation: ta },
  ml: { translation: ml },
  kn: { translation: kn },
  te: { translation: te },
  hi: { translation: hi },
  mr: { translation: mr },
};

const savedLanguage =
  typeof window !== 'undefined' ? localStorage.getItem('settlein_language') || 'en' : 'en';

i18n.use(initReactI18next).init({
  resources,
  lng: savedLanguage,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
