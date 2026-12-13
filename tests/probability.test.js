import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalCDF,
  normalPDF,
  calculateTriangleProbability,
  calculateReferenceProbability,
  calculateTurbineClearance,
  formatProbability,
  formatRelativeToReference,
  solveEqualRiskDistance,
} from '../src/math/probability.js';

test('normalCDF and normalPDF match standard normal properties', () => {
  assert.equal(normalCDF(0, 0, 1), 0.5);
  assert.ok(Math.abs(normalCDF(1, 0, 1) - 0.8413447460685429) < 1e-12);
  assert.ok(Math.abs(normalPDF(0, 0, 1) - 1 / Math.sqrt(2 * Math.PI)) < 1e-12);
});

test('calculateTriangleProbability decreases monotonically with y', () => {
  const params = { angleDeg: 30, sigma: 0.5, splitRatio: 0.5 };
  const p0 = calculateTriangleProbability(0, params).prob;
  const p2 = calculateTriangleProbability(2, params).prob;
  const p8 = calculateTriangleProbability(8, params).prob;

  assert.ok(p0 > p2);
  assert.ok(p2 > p8);
  assert.ok(p0 > 0 && p0 < 1);
});

test('calculateReferenceProbability computes 2 NM buffer probability', () => {
  const ref = calculateReferenceProbability({
    sigma: 0.5,
  });
  assert.ok(Math.abs(ref.xRef - 3.0) < 1e-12);
  assert.ok(ref.prob > 0 && ref.prob < 1e-7);
});

test('formatProbability formats percentages with decimals and exponential for tiny values', () => {
  assert.equal(formatProbability(0.411), '41.10%');
  assert.equal(formatProbability(0.0025), '0.25%');
  assert.equal(formatProbability(1e-6), '1.00e-4%');
});

test('formatRelativeToReference formats ratio against reference turbine', () => {
  assert.equal(formatRelativeToReference(0.05, 0.01), '5.00×');
  assert.equal(formatRelativeToReference(0.4, 1e-6), '4.00e+5×');
  assert.equal(formatRelativeToReference(0.1, 0), '—');
});

test('calculateTurbineClearance returns positive clearance outside ±2 sigma lanes', () => {
  assert.ok(calculateTurbineClearance(1.5, { angleDeg: 30, sigma: 0.5 }) < 0);
  const clearance = calculateTurbineClearance(10, { angleDeg: 30, sigma: 0.5 });
  const expected = 10 * Math.sin((15 * Math.PI) / 180) - 1.0;
  assert.ok(Math.abs(clearance - expected) < 1e-12);
});

test('solveEqualRiskDistance finds d where clearance equals 2 NM reference buffer', () => {
  const params = { angleDeg: 30, sigma: 0.5, splitRatio: 0.5 };
  const dStar = solveEqualRiskDistance(params);
  const pAtStar = calculateTriangleProbability(dStar, params).prob;
  const pRef = calculateReferenceProbability(params).prob;
  const clearanceAtStar = calculateTurbineClearance(dStar, params);

  assert.ok(Math.abs(pAtStar - pRef) < 1e-12);
  assert.ok(Math.abs(clearanceAtStar - 2.0) < 1e-5);
});
