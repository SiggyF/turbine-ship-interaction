import normalCDF from '@stdlib/stats-base-dists-normal-cdf';
import normalPDF from '@stdlib/stats-base-dists-normal-pdf';

export { normalCDF, normalPDF };

/**
 * Vaste veiligheidsstraal rondom de windturbine (km).
 */
export const TURBINE_SAFETY_RADIUS_KM = 0.5;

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
