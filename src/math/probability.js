import normalCDF from '@stdlib/stats-base-dists-normal-cdf';
import normalPDF from '@stdlib/stats-base-dists-normal-pdf';

export { normalCDF, normalPDF };

export const NM_TO_KM = 1.852;

/**
 * Vaste veiligheidsstraal rondom de windturbine (500 m = 0.27 NM).
 */
export const TURBINE_SAFETY_RADIUS_NM = 0.5 / NM_TO_KM;

/**
 * Standaard bufferzone uit het Afwegingskader Noordzee: 2.0 NM buiten de vaarwegrand.
 */
export const REFERENCE_BUFFER_NM = 2.0;

/**
 * Bereken de kans dat een schip binnen de veiligheidsstraal van de turbine vaart
 * op hemelsbrede afstand d (NM) vanaf het splitsingspunt langs de bissectrice (hoek theta/2).
 * @param {number} d - Hemelsbrede afstand van de turbine tot het splitsingspunt (NM)
 * @param {{ angleDeg: number, sigma: number, splitRatio: number, radius?: number }} params
 * @returns {{ prob: number, xBound: number, yTurbine: number, xTurbine: number, muLeft: number, muRight: number }}
 */
export function calculateTriangleProbability(
  d,
  { angleDeg, sigma, splitRatio, radius = TURBINE_SAFETY_RADIUS_NM }
) {
  const thetaRad = angleDeg * (Math.PI / 180);
  const halfAngleRad = thetaRad / 2;
  const yTurbine = d * Math.cos(halfAngleRad);
  const xTurbine = d * Math.sin(halfAngleRad);
  const muLeft = 0;
  const muRight = yTurbine * Math.tan(thetaRad);
  const xBound = radius;

  // Loodrechte afstand van het turbinecentrum tot beide vaarweg-assen is d * sin(theta / 2)
  const perpDist = d * Math.sin(halfAngleRad);
  const probStraight =
    normalCDF(perpDist + xBound, 0, sigma) - normalCDF(perpDist - xBound, 0, sigma);
  const probNorth =
    normalCDF(perpDist + xBound, 0, sigma) - normalCDF(perpDist - xBound, 0, sigma);
  const totalProb = splitRatio * probStraight + (1 - splitRatio) * probNorth;

  return {
    prob: totalProb,
    xBound,
    yTurbine,
    xTurbine,
    muLeft,
    muRight,
  };
}

/**
 * Bereken de referentie-trefkans voor een turbine langs de rechtdoorlopende vaarweg (y < 0),
 * geplaatst op 2.0 NM buiten de vaargeulrand (2.0 * sigma + 2.0 NM).
 * @param {{ sigma: number, radius?: number, bufferNm?: number }} params
 * @returns {{ prob: number, xRef: number, xBound: number }}
 */
export function calculateReferenceProbability({
  sigma,
  radius = TURBINE_SAFETY_RADIUS_NM,
  bufferNm = REFERENCE_BUFFER_NM,
}) {
  const xRef = 2.0 * sigma + bufferNm;
  const prob = normalCDF(xRef + radius, 0, sigma) - normalCDF(xRef - radius, 0, sigma);

  return {
    prob,
    xRef,
    xBound: radius,
  };
}

/**
 * Formatteer een kans in [0, 1] als percentage met decimalen (of exponentieel onder 0.01%).
 * @param {number} prob
 * @returns {string}
 */
export function formatProbability(prob) {
  if (prob === 0) return '0.00%';
  const pct = prob * 100;
  if (pct >= 0.01) {
    return `${pct.toFixed(2)}%`;
  }
  return `${pct.toExponential(2)}%`;
}

/**
 * Formatteer de verhouding van de kans ten opzichte van de referentieturbine.
 * @param {number} prob
 * @param {number} refProb
 * @returns {string}
 */
export function formatRelativeToReference(prob, refProb) {
  if (refProb <= 0) return '—';
  const ratio = prob / refProb;
  if (ratio >= 1000 || (ratio > 0 && ratio < 0.01)) {
    return `${ratio.toExponential(2)}×`;
  }
  return `${ratio.toFixed(2)}×`;
}

/**
 * Bereken de loodrechte afstand van het turbinecentrum tot de ±2σ vaargeulranden (NM).
 * Negatief of 0 betekent dat de turbine binnen de ±2σ vaargeul staat.
 * @param {number} d - Hemelsbrede afstand vanaf het splitsingspunt (NM)
 * @param {{ angleDeg: number, sigma: number }} params
 * @returns {number}
 */
export function calculateTurbineClearance(d, { angleDeg, sigma }) {
  const halfAngleRad = (angleDeg * (Math.PI / 180)) / 2;
  return d * Math.sin(halfAngleRad) - 2.0 * sigma;
}

/**
 * Los P(d) = P_ref numeriek op voor de hemelsbrede afstand d (NM) langs de bissectrice.
 * @param {{ angleDeg: number, sigma: number, splitRatio: number, radius?: number, bufferNm?: number }} params
 * @returns {number}
 */
export function solveEqualRiskDistance(params) {
  const targetProb = calculateReferenceProbability(params).prob;
  let lo = 0;
  let hi = 50;

  while (calculateTriangleProbability(hi, params).prob > targetProb && hi < 10000) {
    hi *= 2;
  }

  for (let i = 0; i < 64; i++) {
    const mid = 0.5 * (lo + hi);
    const pMid = calculateTriangleProbability(mid, params).prob;
    if (pMid > targetProb) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return 0.5 * (lo + hi);
}
