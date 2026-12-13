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
 * @param {{ angleDeg: number, sigmaLeft: number, sigmaRight: number, splitRatio: number, radius?: number }} params
 * @returns {{ prob: number, xBound: number, muLeft: number, muRight: number }}
 */
export function calculateTriangleProbability(
  y,
  { angleDeg, sigmaLeft, sigmaRight, splitRatio, radius = TURBINE_SAFETY_RADIUS_KM }
) {
  const halfAngleRad = (angleDeg / 2) * (Math.PI / 180);
  const muLeft = -y * Math.tan(halfAngleRad);
  const muRight = y * Math.tan(halfAngleRad);
  const xBound = radius;

  const probLeft = normalCDF(xBound, muLeft, sigmaLeft) - normalCDF(-xBound, muLeft, sigmaLeft);
  const probRight = normalCDF(xBound, muRight, sigmaRight) - normalCDF(-xBound, muRight, sigmaRight);
  const totalProb = splitRatio * probLeft + (1 - splitRatio) * probRight;

  return {
    prob: totalProb,
    xBound,
    muLeft,
    muRight,
  };
}

/**
 * Bereken de referentie-trefkans voor een turbine langs de rechtdoorlopende vaarweg (y < 0),
 * geplaatst net buiten de vaargeulrand (1.5 * sigmaRight + R).
 * @param {{ sigmaLeft: number, sigmaRight: number, splitRatio: number, radius?: number }} params
 * @returns {{ prob: number, xRef: number, xBound: number }}
 */
export function calculateReferenceProbability({
  sigmaLeft,
  sigmaRight,
  splitRatio,
  radius = TURBINE_SAFETY_RADIUS_KM,
}) {
  const xRef = 1.5 * sigmaRight + radius;
  const probLeft = normalCDF(xRef + radius, 0, sigmaLeft) - normalCDF(xRef - radius, 0, sigmaLeft);
  const probRight = normalCDF(xRef + radius, 0, sigmaRight) - normalCDF(xRef - radius, 0, sigmaRight);

  return {
    prob: splitRatio * probLeft + (1 - splitRatio) * probRight,
    xRef,
    xBound: radius,
  };
}
