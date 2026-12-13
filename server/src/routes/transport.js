import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { env } from '../config/env.js';

const router = Router();
router.use(requireAuth);

const querySchema = z.object({
  origin: z.string().trim().min(2).max(200),
  destination: z.string().trim().min(2).max(200),
  transitMode: z.enum(['all', 'bus', 'subway']).default('all'),
  language: z.string().trim().optional().default('English'),
});

const LANGUAGE_CODES = {
  English: 'en-IN',
  Hindi: 'hi',
  Kannada: 'kn',
  Tamil: 'ta',
  Telugu: 'te',
};

const ROUTES_API_URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';
const FIELD_MASK = [
  'routes.duration',
  'routes.distanceMeters',
  'routes.localizedValues',
  'routes.legs.steps.travelMode',
  'routes.legs.steps.staticDuration',
  'routes.legs.steps.distanceMeters',
  'routes.legs.steps.navigationInstruction',
  'routes.legs.steps.transitDetails',
].join(',');

function formatDuration(durationStr) {
  if (!durationStr) return '';
  const seconds = parseInt(String(durationStr).replace('s', ''), 10);
  if (Number.isNaN(seconds)) return durationStr;
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} hr ${rem} min` : `${hrs} hr`;
}

router.get('/routes', async (req, res, next) => {
  try {
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid origin or destination', details: parsed.error.flatten() });
    }

    const { origin, destination, transitMode, language } = parsed.data;
    const languageCode = LANGUAGE_CODES[language] || 'en-IN';

    if (!env.GOOGLE_MAPS_API_KEY) {
      return res.json({
        available: false,
        source: 'Google Maps Routes API (computeRoutes)',
        message:
          'Live bus, metro, and train routes are unavailable because GOOGLE_MAPS_API_KEY is not configured in server/.env.',
        routes: [],
      });
    }

    const body = {
      origin: { address: `${origin}, Bengaluru, India` },
      destination: { address: `${destination}, Bengaluru, India` },
      travelMode: 'TRANSIT',
      computeAlternativeRoutes: true,
      languageCode,
    };

    if (transitMode === 'bus') {
      body.transitPreferences = { allowedTravelModes: ['BUS'] };
    } else if (transitMode === 'subway') {
      body.transitPreferences = { allowedTravelModes: ['SUBWAY', 'TRAIN'] };
    } else {
      body.transitPreferences = { allowedTravelModes: ['BUS', 'SUBWAY', 'TRAIN'] };
    }

    const response = await fetch(ROUTES_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': env.GOOGLE_MAPS_API_KEY,
        'X-Goog-FieldMask': FIELD_MASK,
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();

    if (!response.ok) {
      const apiErr = data?.error?.message || `HTTP ${response.status}`;
      return res.json({
        available: false,
        source: 'Google Maps Routes API (computeRoutes)',
        message: `Transit routes unavailable: ${apiErr}`,
        routes: [],
      });
    }

    if (!Array.isArray(data.routes) || data.routes.length === 0) {
      return res.json({
        available: false,
        source: 'Google Maps Routes API (computeRoutes)',
        message: 'No transit routes found for this origin and destination.',
        routes: [],
      });
    }

    const routes = data.routes.slice(0, 3).map((route) => {
      const leg = route.legs?.[0] || {};
      const steps = (leg.steps || []).map((step) => {
        const td = step.transitDetails;
        return {
          travelMode: step.travelMode || 'WALK',
          instruction: step.navigationInstruction?.instructions || (step.travelMode === 'WALK' ? 'Walk' : 'Transit'),
          duration: formatDuration(step.staticDuration),
          distance: step.distanceMeters ? `${(step.distanceMeters / 1000).toFixed(1)} km` : '',
          transit: td
            ? {
                lineName: td.transitLine?.nameShort || td.transitLine?.name || '',
                vehicleType: td.transitLine?.vehicle?.type || 'TRANSIT',
                departureStop: td.stopDetails?.departureStop?.name || '',
                arrivalStop: td.stopDetails?.arrivalStop?.name || '',
                numStops: td.stopCount || 0,
              }
            : null,
        };
});

return {
  summary: 'Transit route',
  duration: route.localizedValues?.duration?.text || formatDuration(route.duration),
  distance:
    route.localizedValues?.distance?.text ||
    (route.distanceMeters ? `${(route.distanceMeters / 1000).toFixed(1)} km` : ''),
  fare: 'Fare unavailable from API',
  steps,
};
    });

return res.json({
  available: true,
  source: 'Google Maps Routes API (computeRoutes)',
  routes,
});
  } catch (err) {
  next(err);
}
});

export default router;
