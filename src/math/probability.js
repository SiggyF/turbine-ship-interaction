/**
 * Vaste veiligheidsstraal rondom de windturbine (km).
 */
export const TURBINE_SAFETY_RADIUS_KM = 0.5;

/**
 * Benadering van de Error Function erf(x) (Abramowitz & Stegun 7.1.26).
 * @param {number} x
 * @returns {number}
 */
export function erf(x) {
  const sign = x >= 0 ? 1 : -1;
  const absX = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const t = 1.0 / (1.0 + p * absX);
  const y =
    1.0 -
    (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) * Math.exp(-absX * absX);
  return sign * y;
}

/**
 * Cumulatieve Normale Verdeling CDF(x; mu, sigma).
 * @param {number} x
 * @param {number} mu
 * @param {number} sigma
 * @returns {number}
 */
export function normalCDF(x, mu, sigma) {
  return 0.5 * (1 + erf((x - mu) / (sigma * Math.sqrt(2))));
}

/**
 * Kansdichtheidsfunctie PDF(x; mu, sigma).
 * @param {number} x
 * @param {number} mu
 * @param {number} sigma
 * @returns {number}
 */
export function normalPDF(x, mu, sigma) {
  const coeff = 1 / (sigma * Math.sqrt(2 * Math.PI));
  const exponent = -0.5 * Math.pow((x - mu) / sigma, 2);
  return coeff * Math.exp(exponent);
}

/**
 * Bereken de kans dat een schip binnen de veiligheidsstraal van de turbine vaart op afstand y.
 * @param {number} y - Positie van de turbine na de splitsing (km)
 * @param {{ angleDeg: number, sigma: number, splitRatio: number, radius?: number }} params
 * @returns {{ prob: number, xBound: number, muLeft: number, muRight: number }}
 */
export function calculateTriangleProbability(
  y,
  { angleDeg, sigma, splitRatio, radius = TURBINE_SAFETY_RADIUS_KM }
) {
  const halfAngleRad = (angleDeg / 2) * (Math.PI / 180);
  const muLeft = -y * Math.tan(halfAngleRad);
  const muRight = y * Math.tan(halfAngleRad);
  const xBound = radius;

  const probLeft = normalCDF(xBound, muLeft, sigma) - normalCDF(-xBound, muLeft, sigma);
  const probRight = normalCDF(xBound, muRight, sigma) - normalCDF(-xBound, muRight, sigma);
  const totalProb = splitRatio * probLeft + (1 - splitRatio) * probRight;

  return {
    prob: totalProb,
    xBound,
    muLeft,
    muRight,
  };
}

/**
 * Classificeer de berekende trefkans in een risiconiveau.
 * @param {number} prob - Kans in [0, 1]
 * @returns {{ level: 'high' | 'moderate' | 'low', label: string }}
 */
export function classifyRisk(prob) {
  if (prob > 0.25) {
    return { level: 'high', label: 'Hoog Risico' };
  }
  if (prob > 0.08) {
    return { level: 'moderate', label: 'Matig Risico' };
  }
  return { level: 'low', label: 'Laag Risico' };
}
