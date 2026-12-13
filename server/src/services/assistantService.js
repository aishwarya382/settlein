import { env } from '../config/env.js';

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Delhi', 'Chandigarh', 'Puducherry',
];

const CITY_TO_STATE = {
  bengaluru: 'Karnataka',
  bangalore: 'Karnataka',
  mysuru: 'Karnataka',
  mumbai: 'Maharashtra',
  pune: 'Maharashtra',
  chennai: 'Tamil Nadu',
  hyderabad: 'Telangana',
  kochi: 'Kerala',
  delhi: 'Delhi',
  noida: 'Uttar Pradesh',
  gurugram: 'Haryana',
  kolkata: 'West Bengal',
  jaipur: 'Rajasthan',
  ahmedabad: 'Gujarat',
};

/**
 * Redacts sensitive PII (Aadhaar, PAN) so it is never sent to external AI APIs.
 */
export function sanitizeForAI(text) {
  let sanitized = String(text || '');
  let redacted = false;

  const aadhaarPattern = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
  if (aadhaarPattern.test(sanitized)) {
    sanitized = sanitized.replace(aadhaarPattern, '[REDACTED_AADHAAR]');
    redacted = true;
  }

  const panPattern = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
  if (panPattern.test(sanitized)) {
    sanitized = sanitized.replace(panPattern, '[REDACTED_PAN]');
    redacted = true;
  }

  return { sanitized, redacted };
}

/**
 * Deterministic fallback extractor when GEMINI_API_KEY is not configured.
 */
export function extractMoveDetailsFallback(message) {
  const lower = message.toLowerCase();
  const foundStates = INDIAN_STATES.filter((s) => lower.includes(s.toLowerCase()));

  let fromState = foundStates[0] || null;
  let toState = foundStates[1] || null;

  for (const [city, state] of Object.entries(CITY_TO_STATE)) {
    if (lower.includes(city)) {
      if (lower.includes(`to ${city}`) || lower.includes(`moving to ${city}`)) {
        toState = state;
      } else if (lower.includes(`from ${city}`)) {
        fromState = state;
      } else if (!toState) {
        toState = state;
      }
    }
  }

  if (!toState && (lower.includes('bengaluru') || lower.includes('bangalore'))) {
    toState = 'Karnataka';
  }

  const hasVehicle = /\b(car|bike|scooter|two-wheeler|vehicle|rc)\b/i.test(message);
  const hasFamily = /\b(family|wife|husband|kids|children|parents|school)\b/i.test(message);

  let lifestyle = null;
  if (/\bpg\b|paying guest/i.test(message)) lifestyle = 'pg';
  else if (/shared|flatmate|roommate/i.test(message)) lifestyle = 'shared';
  else if (/1bhk|1 bhk|apartment|flat/i.test(message)) lifestyle = '1bhk';

  return {
    fromState,
    toState: toState || 'Karnataka',
    city: lower.includes('bengaluru') || lower.includes('bangalore') ? 'Bengaluru' : null,
    hasVehicle,
    hasFamily,
    lifestyle,
  };
}

export async function parseMoveAndAnswer({ message, language = 'English' }) {
  const { sanitized, redacted } = sanitizeForAI(message);
  const fallbackDetails = extractMoveDetailsFallback(sanitized);

  if (!env.GEMINI_API_KEY) {
    const tips = [];
    if (fallbackDetails.fromState && fallbackDetails.toState) {
      tips.push(
        `Moving from ${fallbackDetails.fromState} to ${fallbackDetails.toState}${
          fallbackDetails.city ? ` (${fallbackDetails.city})` : ''
        }:`
      );
    }
    if (fallbackDetails.lifestyle) {
      tips.push(
        `• Accommodation: Check the Areas tab for ${fallbackDetails.lifestyle.toUpperCase()} options, 1BHK/PG rent ranges, and safety ratings.`
      );
    } else {
      tips.push(
        '• Accommodation: Explore the Areas tab to compare neighborhood rents, safety ratings, and metro connectivity.'
      );
    }
    if (fallbackDetails.hasVehicle) {
      tips.push(
        '• Vehicle Relocation: Remember to obtain an NOC from your source RTO and re-register/pay road tax in your destination state within 12 months.'
      );
    }
    if (fallbackDetails.hasFamily) {
      tips.push(
        '• Family Move: Use the Checklist tab to track school transfers, address updates, and LPG gas connection transfer.'
      );
    }
    tips.push(
      '• Next Steps: Generate your personalized week-by-week plan in the Checklist tab and estimate your monthly budget in the Planner tab.'
    );

    return {
      extracted: fallbackDetails,
      answer: tips.join('\n'),
      source: 'SettleIn Smart Local Assistant',
      redacted,
      aiUsed: false,
    };
  }

  const systemPrompt = [
    'You are SettleIn, an India interstate relocation assistant.',
    `Respond in ${language}.`,
    'Extract move details as JSON: fromState, toState, city, hasVehicle (boolean), hasFamily (boolean), lifestyle ("pg"|"shared"|"1bhk"|null).',
    'STRICT RULES:',
    '1. Never invent legal rules, bus/metro routes, fares, or housing listings.',
    '2. If you do not have verified official data, state that the information is unavailable and direct the user to official government portals or SettleIn tabs.',
    '3. Never ask for or process Aadhaar, PAN, or locker documents.',
    'Return ONLY valid JSON with keys: "extracted" (object) and "answer" (string).',
  ].join('\n');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
    env.GEMINI_API_KEY
  )}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: `${systemPrompt}\n\nUser message: ${sanitized}` }],
        },
      ],
      generationConfig: { responseMimeType: 'application/json' },
    }),
  });

  if (!response.ok) {
    throw new Error(`AI provider returned ${response.status}`);
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  const parsed = JSON.parse(rawText);

  return {
    extracted: { ...fallbackDetails, ...(parsed.extracted || {}) },
    answer: parsed.answer || 'Unable to generate an answer.',
    source: 'Gemini AI (with SettleIn safety guardrails)',
    redacted,
    aiUsed: true,
  };
}

export async function translateText({ text, targetLanguage = 'Kannada', sourceLanguage = 'English' }) {
  const { sanitized, redacted } = sanitizeForAI(text);

  if (!env.GEMINI_API_KEY) {
    return {
      available: false,
      translatedText: null,
      source: 'Translation unavailable (GEMINI_API_KEY not configured)',
      redacted,
    };
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
    env.GEMINI_API_KEY
  )}`;

  const prompt = `Translate the following text from ${sourceLanguage} to ${targetLanguage}. Also provide a simple phonetic pronunciation in brackets if helpful. Return only the translation.\n\nText: ${sanitized}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
    }),
  });

  if (!response.ok) {
    throw new Error(`Translation provider returned ${response.status}`);
  }

  const data = await response.json();
  const translatedText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;

  return {
    available: Boolean(translatedText),
    translatedText,
    source: 'Gemini AI Translation',
    redacted,
  };
}
