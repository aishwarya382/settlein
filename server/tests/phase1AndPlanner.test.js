import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeForAI, extractMoveDetailsFallback } from '../src/services/assistantService.js';
import { calculateCostEstimate } from '../src/services/costPlannerService.js';

test('sanitizeForAI redacts Aadhaar and PAN numbers', () => {
  const input = 'My Aadhaar is 1234 5678 9012 and PAN is ABCDE1234F.';
  const { sanitized, redacted } = sanitizeForAI(input);
  assert.equal(redacted, true);
  assert.ok(!sanitized.includes('1234 5678 9012'));
  assert.ok(!sanitized.includes('ABCDE1234F'));
  assert.ok(sanitized.includes('[REDACTED_AADHAAR]'));
  assert.ok(sanitized.includes('[REDACTED_PAN]'));
});

test('extractMoveDetailsFallback extracts state, vehicle, and lifestyle', () => {
  const details = extractMoveDetailsFallback('Moving from Maharashtra to Bengaluru with my bike, looking for a PG.');
  assert.equal(details.fromState, 'Maharashtra');
  assert.equal(details.toState, 'Karnataka');
  assert.equal(details.city, 'Bengaluru');
  assert.equal(details.hasVehicle, true);
  assert.equal(details.lifestyle, 'pg');
});

test('calculateCostEstimate returns labeled estimates, setup costs, savings, and source', () => {
  const result = calculateCostEstimate({
    salary: 60000,
    officeArea: 'Koramangala',
    lifestyle: 'pg',
  });

  assert.equal(result.isEstimate, true);
  assert.ok(result.source);
  assert.ok(result.lastUpdated);
  assert.ok(result.dailyEstimate.total > 0);
  assert.ok(result.monthlyEstimate.total > 0);
  assert.ok(result.oneTimeSetupCosts.total > 0);
  assert.equal(result.savings.monthlySavings, 60000 - result.monthlyEstimate.total);
  assert.ok(result.suitableAreas.includes('Koramangala'));
});
