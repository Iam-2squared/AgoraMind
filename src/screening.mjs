export const DEFAULT_MIN_PRICE_JPY = 100;

// Strictly above the configurable cutoff; missing or invalid prices fail closed.
export function screenCandidates(candidates, { minPriceJpy = DEFAULT_MIN_PRICE_JPY } = {}) {
  if (!Number.isFinite(minPriceJpy) || minPriceJpy < 0) {
    throw new RangeError('minPriceJpy must be a finite non-negative number');
  }
  const eligible = [];
  const excluded = [];
  for (const candidate of candidates) {
    const price = candidate.priceJpy;
    if (candidate.priceVerified !== true || !Number.isFinite(price) || price <= 0) {
      excluded.push({ candidate, reason: 'UNVERIFIED_PRICE' });
    } else if (price <= minPriceJpy) {
      excluded.push({ candidate, reason: 'LOW_PRICE' });
    } else {
      eligible.push(candidate);
    }
  }
  return { eligible, excluded };
}
