import { test } from 'node:test';
import assert from 'node:assert/strict';
import { screenCandidates } from '../src/screening.mjs';

const stock = (priceJpy, priceVerified = true) => ({ priceJpy, priceVerified });

test('excludes prices at and below the default cutoff', () => {
  const result = screenCandidates([stock(99), stock(100), stock(100.1)]);
  assert.deepEqual(result.eligible, [stock(100.1)]);
  assert.deepEqual(result.excluded.map(x => x.reason), ['LOW_PRICE', 'LOW_PRICE']);
});

test('rejects missing, invalid, and unverified prices', () => {
  const result = screenCandidates([stock(null), stock(NaN), stock(Infinity), stock('101'), stock(-1), stock(500, false), {}]);
  assert.equal(result.eligible.length, 0);
  assert.equal(result.excluded.length, 7);
  assert.ok(result.excluded.every(x => x.reason === 'UNVERIFIED_PRICE'));
});

test('supports a configurable cutoff', () => {
  assert.deepEqual(screenCandidates([stock(250), stock(251)], { minPriceJpy: 250 }).eligible, [stock(251)]);
});

test('rejects invalid cutoff values', () => {
  for (const minPriceJpy of [-1, NaN, Infinity, '100']) {
    assert.throws(() => screenCandidates([], { minPriceJpy }), RangeError);
  }
});
