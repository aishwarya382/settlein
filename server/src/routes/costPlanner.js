import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { calculateCostEstimate, loadCostData } from '../services/costPlannerService.js';

const router = Router();
router.use(requireAuth);

const estimateSchema = z.object({
  salary: z.coerce.number().min(5000).max(10000000),
  officeArea: z.string().trim().min(2).max(100),
  lifestyle: z.enum(['pg', 'shared', '1bhk']),
});

router.get('/config', (_req, res) => {
  const data = loadCostData();
  res.json({
    city: data.city,
    currency: data.currency,
    source: data.source,
    lastUpdated: data.lastUpdated,
    disclaimer: data.disclaimer,
    officeAreas: data.officeAreas.map((a) => a.name),
    lifestyles: Object.entries(data.lifestyles).map(([key, val]) => ({
      key,
      label: val.label,
    })),
  });
});

router.post('/estimate', validateBody(estimateSchema), (req, res) => {
  const estimate = calculateCostEstimate(req.body);
  res.json(estimate);
});

export default router;
