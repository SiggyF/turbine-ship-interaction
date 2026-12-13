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
 * Bereken de kans dat een schip binnen de veiligheidsstraal van de turbine vaart op afstand y (NM).
 * Eén baan loopt rechtdoor (muLeft = 0), de andere takt naar het noorden af onder hoek theta (muRight = y * tan(theta)).
 * De turbine staat halverwege beide banen op de dwarsdoorsnede: xTurbine = 0.5 * y * tan(theta).
 * @param {number} y - Positie van de turbine na de splitsing (NM)
 * @param {{ angleDeg: number, sigma: number, splitRatio: number, radius?: number }} params
 * @returns {{ prob: number, xBound: number, xTurbine: number, muLeft: number, muRight: number }}
 */
export function calculateTriangleProbability(
  y,
  { angleDeg, sigma, splitRatio, radius = TURBINE_SAFETY_RADIUS_NM }
) {
  const thetaRad = angleDeg * (Math.PI / 180);
  const muLeft = 0;
  const muRight = y * Math.tan(thetaRad);
  const xTurbine = 0.5 * muRight;
  const xBound = radius;

  const probLeft =
    normalCDF(xTurbine + xBound, muLeft, sigma) -
    normalCDF(xTurbine - xBound, muLeft, sigma);
  const probRight =
    normalCDF(xTurbine + xBound, muRight, sigma) -
    normalCDF(xTurbine - xBound, muRight, sigma);
  const totalProb = splitRatio * probLeft + (1 - splitRatio) * probRight;

  return {
    prob: totalProb,
    xBound,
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
 * Bereken de kleinste loodrechte afstand van het turbinecentrum tot de ±2σ vaargeulranden (NM).
 * Negatief of 0 betekent dat de turbine binnen de ±2σ vaargeul staat.
 * @param {number} y
 * @param {{ angleDeg: number, sigma: number }} params
 * @returns {number}
 */
export function calculateTurbineClearance(y, { angleDeg, sigma }) {
  const thetaRad = angleDeg * (Math.PI / 180);
  const xTurbine = 0.5 * y * Math.tan(thetaRad);
  const distStraightAxis = xTurbine;
  const distNorthAxis = 0.5 * y * Math.sin(thetaRad);
  return Math.min(distStraightAxis, distNorthAxis) - 2.0 * sigma;
}
