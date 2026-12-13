import express from 'express';
import { Area } from '../models/Area.js';

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const query = {};
    if (req.query.city) query.city = new RegExp(`^${req.query.city}$`, 'i');
    if (req.query.maxRent) query['rentRanges.oneBhkMin'] = { $lte: Number(req.query.maxRent) };
    if (req.query.minSafety) query.safetyRating = { $gte: Number(req.query.minSafety) };
    if (req.query.metroNearby === 'true') query['transport.metroNearby'] = true;
    if (req.query.minCommute) query['transport.commuteScore'] = { $gte: Number(req.query.minCommute) };

    if (req.query.lat && req.query.lng) {
      const radiusMeters = Number(req.query.radiusKm || 10) * 1000;
      query.location = {
        $nearSphere: {
          $geometry: {
            type: 'Point',
            coordinates: [Number(req.query.lng), Number(req.query.lat)],
          },
          $maxDistance: radiusMeters,
        },
      };
    }

    const areas = await Area.find(query);
    res.json({ areas });
  } catch (err) {
    next(err);
  }
});

export default router;
