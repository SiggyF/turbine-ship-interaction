import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalCDF,
  normalPDF,
  calculateTriangleProbability,
  calculateReferenceProbability,
} from '../src/math/probability.js';

test('normalCDF and normalPDF match standard normal properties', () => {
  assert.equal(normalCDF(0, 0, 1), 0.5);
  assert.ok(Math.abs(normalCDF(1, 0, 1) - 0.8413447460685429) < 1e-12);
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

test('calculateReferenceProbability computes edge-of-lane probability', () => {
  const ref = calculateReferenceProbability({
    sigma: 0.8,
  });
  assert.ok(Math.abs(ref.xRef - 1.7) < 1e-12);
  assert.ok(ref.prob > 0.05 && ref.prob < 0.08);
});
