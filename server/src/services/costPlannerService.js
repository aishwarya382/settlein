import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.resolve(__dirname, '../../data/costOfLiving.json');

export function loadCostData(filePath = DATA_PATH) {
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw);
}

export function calculateCostEstimate({ salary, officeArea, lifestyle }, data = null) {
  const config = data || loadCostData();
  const lifestyleData = config.lifestyles[lifestyle];
  if (!lifestyleData) {
    throw new Error(`Unsupported lifestyle: ${lifestyle}`);
  }

  const areaData =
    config.officeAreas.find((a) => a.name.toLowerCase() === officeArea.toLowerCase()) || {
      name: officeArea,
      rentMultiplier: 1.0,
      suitableAreas: [officeArea],
    };

  const rent = Math.round(lifestyleData.monthly.rent * areaData.rentMultiplier);
  const food = lifestyleData.monthly.food;
  const commute = lifestyleData.monthly.commute;
  const utilities = lifestyleData.monthly.utilities;
  const misc = lifestyleData.monthly.misc;

  const monthlyTotal = rent + food + commute + utilities + misc;
  const dailyTotal = Math.round(monthlyTotal / 30);

  const securityDeposit = rent * lifestyleData.oneTime.depositMonths;
  const setupAndMoving = lifestyleData.oneTime.setupAndMoving;
  const oneTimeTotal = securityDeposit + setupAndMoving;

  const monthlySavings = salary - monthlyTotal;
  const savingsRatePercent = salary > 0 ? Math.round((monthlySavings / salary) * 100) : 0;

  return {
    isEstimate: true,
    currency: config.currency,
    source: config.source,
    lastUpdated: config.lastUpdated,
    disclaimer: config.disclaimer,
    inputs: {
      salary,
      officeArea: areaData.name,
      lifestyle,
      lifestyleLabel: lifestyleData.label,
    },
    monthlyEstimate: {
      total: monthlyTotal,
      breakdown: { rent, food, commute, utilities, misc },
    },
    dailyEstimate: {
      total: dailyTotal,
    },
    oneTimeSetupCosts: {
      total: oneTimeTotal,
      securityDeposit,
      setupAndMoving,
      depositMonths: lifestyleData.oneTime.depositMonths,
    },
    savings: {
      monthlySavings,
      savingsRatePercent,
    },
    suitableAreas: areaData.suitableAreas,
  };
}
