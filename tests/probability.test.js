import test from 'node:test';
import assert from 'node:assert/strict';
import {
  erf,
  normalCDF,
  normalPDF,
  calculateTriangleProbability,
  classifyRisk,
} from '../src/math/probability.js';

test('erf satisfies symmetry and known values', () => {
  assert.ok(Math.abs(erf(0)) < 1.5e-7);
  assert.ok(Math.abs(erf(1) - 0.84270079) < 1.5e-7);
  assert.ok(Math.abs(erf(-1) + erf(1)) < 1e-12);
});

test('normalCDF and normalPDF match standard normal properties', () => {
  assert.ok(Math.abs(normalCDF(0, 0, 1) - 0.5) < 1.5e-7);
  assert.ok(Math.abs(normalCDF(1, 0, 1) - 0.8413447) < 1e-6);
  assert.ok(Math.abs(normalPDF(0, 0, 1) - 1 / Math.sqrt(2 * Math.PI)) < 1e-12);
});

test('calculateTriangleProbability decreases monotonically with y', () => {
  const params = { angleDeg: 30, sigma: 0.8, splitRatio: 0.5 };
  const p0 = calculateTriangleProbability(0, params).prob;
  const p2 = calculateTriangleProbability(2, params).prob;
  const p8 = calculateTriangleProbability(8, params).prob;

  assert.ok(p0 > p2);
  assert.ok(p2 > p8);
  assert.ok(p0 > 0 && p0 < 1);
});

test('classifyRisk categorizes probabilities into high, moderate, and low', () => {
  assert.equal(classifyRisk(0.3).level, 'high');
  assert.equal(classifyRisk(0.15).level, 'moderate');
  assert.equal(classifyRisk(0.02).level, 'low');
});
