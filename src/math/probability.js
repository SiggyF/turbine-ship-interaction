import normalCDF from '@stdlib/stats-base-dists-normal-cdf';
import normalPDF from '@stdlib/stats-base-dists-normal-pdf';

export { normalCDF, normalPDF };

/**
 * Vaste veiligheidsstraal rondom de windturbine (km).
 */
export const TURBINE_SAFETY_RADIUS_KM = 0.5;

/**
 * Bereken de kans dat een schip binnen de veiligheidsstraal van de turbine vaart op afstand y.
 * Eén baan loopt rechtdoor (muLeft = 0), de andere takt naar het noorden af onder hoek theta (muRight = y * tan(theta)).
 * De turbine staat op de bissectrice tussen beide banen: xTurbine = y * tan(theta / 2).
 * @param {number} y - Positie van de turbine na de splitsing (km)
 * @param {{ angleDeg: number, sigma: number, splitRatio: number, radius?: number }} params
 * @returns {{ prob: number, xBound: number, xTurbine: number, muLeft: number, muRight: number }}
 */
export function calculateTriangleProbability(
  y,
  { angleDeg, sigma, splitRatio, radius = TURBINE_SAFETY_RADIUS_KM }
) {
  const thetaRad = angleDeg * (Math.PI / 180);
  const halfAngleRad = thetaRad / 2;
  const muLeft = 0;
  const muRight = y * Math.tan(thetaRad);
  const xTurbine = y * Math.tan(halfAngleRad);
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
 * geplaatst net buiten de vaargeulrand (1.5 * sigma + R).
 * @param {{ sigma: number, radius?: number }} params
 * @returns {{ prob: number, xRef: number, xBound: number }}
 */
export function calculateReferenceProbability({
  sigma,
  radius = TURBINE_SAFETY_RADIUS_KM,
}) {
  const xRef = 1.5 * sigma + radius;
  const prob = normalCDF(xRef + radius, 0, sigma) - normalCDF(xRef - radius, 0, sigma);

  return {
    prob,
    xRef,
    xBound: radius,
  };
}
