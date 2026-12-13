import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from './AuthContext.jsx';
import { getAvailableLanguages, LANGUAGE_META } from '../i18n/stateLanguages.js';

const LanguageContext = createContext(null);

const STORAGE_LANG_KEY = 'settlein_language';
const STORAGE_FROM_KEY = 'settlein_from_state';
const STORAGE_TO_KEY = 'settlein_to_state';

export function LanguageProvider({ children }) {
  const { i18n } = useTranslation();
  const { user } = useAuth();

  const [fromState, setFromState] = useState(
    () => localStorage.getItem(STORAGE_FROM_KEY) || 'Tamil Nadu'
  );
  const [toState, setToState] = useState(
    () => localStorage.getItem(STORAGE_TO_KEY) || 'Kerala'
  );
  const [currentLanguage, setCurrentLanguage] = useState(
    () => localStorage.getItem(STORAGE_LANG_KEY) || 'en'
  );

  // Sync from user profile when logged in
  useEffect(() => {
    if (user) {
      if (user.homeState) {
        setFromState(user.homeState);
        localStorage.setItem(STORAGE_FROM_KEY, user.homeState);
      }
      if (user.currentState) {
        setToState(user.currentState);
        localStorage.setItem(STORAGE_TO_KEY, user.currentState);
      }
      const userLangKey = `${STORAGE_LANG_KEY}_${user.id || user._id || user.email}`;
      const savedUserLang = localStorage.getItem(userLangKey);
      if (savedUserLang && LANGUAGE_META[savedUserLang]) {
        setCurrentLanguage(savedUserLang);
        localStorage.setItem(STORAGE_LANG_KEY, savedUserLang);
        if (i18n.language !== savedUserLang) {
          i18n.changeLanguage(savedUserLang);
        }
      }
    }
  }, [user, i18n]);

  // Keep i18n and <html lang> synced on initial mount and language change
  useEffect(() => {
    if (i18n.language !== currentLanguage) {
      i18n.changeLanguage(currentLanguage);
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = currentLanguage;
    }
  }, [currentLanguage, i18n]);

  const availableLanguages = useMemo(
    () => getAvailableLanguages(fromState, toState),
    [fromState, toState]
  );

  function changeLanguage(code) {
    if (!LANGUAGE_META[code]) return;
    setCurrentLanguage(code);
    localStorage.setItem(STORAGE_LANG_KEY, code);
    if (user) {
      const userLangKey = `${STORAGE_LANG_KEY}_${user.id || user._id || user.email}`;
      localStorage.setItem(userLangKey, code);
    }
    i18n.changeLanguage(code);
  }

  function setStates(newFromState, newToState) {
    if (newFromState) {
      setFromState(newFromState);
      localStorage.setItem(STORAGE_FROM_KEY, newFromState);
    }
    if (newToState) {
      setToState(newToState);
      localStorage.setItem(STORAGE_TO_KEY, newToState);
    }
  }

  return (
    <LanguageContext.Provider
      value={{
        currentLanguage,
        changeLanguage,
        availableLanguages,
        fromState,
        toState,
        setStates,
        currentLanguageMeta: LANGUAGE_META[currentLanguage] || LANGUAGE_META.en,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
