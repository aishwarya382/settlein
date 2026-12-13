export const LANGUAGE_META = {
  en: { code: 'en', name: 'English', nativeName: 'English' },
  ta: { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்' },
  ml: { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം' },
  kn: { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ' },
  te: { code: 'te', name: 'Telugu', nativeName: 'తెలుగు' },
  hi: { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
  mr: { code: 'mr', name: 'Marathi', nativeName: 'मराठी' },
  bn: { code: 'bn', name: 'Bengali', nativeName: 'বাংলা' },
  gu: { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી' },
  pa: { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ' },
};

const STATE_TO_LANG = {
  'tamil nadu': 'ta',
  'tamilnadu': 'ta',
  'puducherry': 'ta',
  'pondicherry': 'ta',
  'kerala': 'ml',
  'lakshadweep': 'ml',
  'karnataka': 'kn',
  'andhra pradesh': 'te',
  'telangana': 'te',
  'maharashtra': 'mr',
  'goa': 'mr',
  'west bengal': 'bn',
  'tripura': 'bn',
  'gujarat': 'gu',
  'dadra and nagar haveli': 'gu',
  'daman and diu': 'gu',
  'punjab': 'pa',
  'chandigarh': 'pa',
  'delhi': 'hi',
  'new delhi': 'hi',
  'uttar pradesh': 'hi',
  'madhya pradesh': 'hi',
  'rajasthan': 'hi',
  'bihar': 'hi',
  'haryana': 'hi',
  'uttarakhand': 'hi',
  'himachal pradesh': 'hi',
  'jharkhand': 'hi',
  'chhattisgarh': 'hi',
  'jammu and kashmir': 'hi',
  'ladakh': 'hi',
  'odisha': 'hi',
  'assam': 'hi',
};

export function getLanguageForState(stateName) {
  if (!stateName || typeof stateName !== 'string') return null;
  const normalized = stateName.trim().toLowerCase();
  const code = STATE_TO_LANG[normalized];
  return code && LANGUAGE_META[code] ? code : null;
}

export function getAvailableLanguages(fromState, toState) {
  const options = [
    {
      ...LANGUAGE_META.en,
      role: 'default',
      state: null,
    },
  ];

  const sourceCode = getLanguageForState(fromState);
  if (sourceCode && !options.some((o) => o.code === sourceCode)) {
    options.push({
      ...LANGUAGE_META[sourceCode],
      role: 'source',
      state: fromState,
    });
  }

  const destCode = getLanguageForState(toState);
  if (destCode && !options.some((o) => o.code === destCode)) {
    options.push({
      ...LANGUAGE_META[destCode],
      role: 'destination',
      state: toState,
    });
  }

  return options;
}
