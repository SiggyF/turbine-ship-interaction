import * as d3 from 'd3';
import { calculateReferenceProbability, calculateTriangleProbability } from '../math/probability.js';

const MAX_SHIPS = 1000000;
const TURN_HALF_LEN_NM = 1.5;
const REF_TURBINE_Y_NM = -4.0;

/**
 * Monte Carlo scheepssimulatie op de Noordzeekaart (1k–1M schepen via TypedArrays).
 * @param {{ getState: () => object, getMapChart: () => object }} deps
 */
export function createShipSimulation({ getState, getMapChart }) {
  const s = new Float32Array(MAX_SHIPS);
  const speed = new Float32Array(MAX_SHIPS);
  const offset = new Float32Array(MAX_SHIPS);
  const y = new Float32Array(MAX_SHIPS);
  const x = new Float32Array(MAX_SHIPS);
  const goLeft = new Uint8Array(MAX_SHIPS);
  const inDanger = new Uint8Array(MAX_SHIPS);

  let activeCount = 100000;
  let animationFrameId = null;

  function stop() {
    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }
  }

  function animate() {
    const state = getState();
    const mapChart = getMapChart();

    const thetaRad = state.angleDeg * (Math.PI / 180);
    const cosTheta = Math.cos(thetaRad);
    const sinTheta = Math.sin(thetaRad);
    const resAtTurbine = calculateTriangleProbability(state.turbineY, state);
    const ref = calculateReferenceProbability(state);
    const maxS = Math.max(22, resAtTurbine.yTurbine + 4);
    const yt = resAtTurbine.yTurbine;
    const xt = resAtTurbine.xTurbine;
    const refX = ref.xRef;
    const rSq = resAtTurbine.xBound * resAtTurbine.xBound;

    let activeShips = 0;

    for (let i = 0; i < activeCount; i++) {
      const nextS = s[i] + speed[i];
      s[i] = nextS;
      if (nextS <= maxS + 0.5) activeShips++;
      if (nextS < -8 || nextS > maxS) continue;

      let posY;
      let posX;
      const off = offset[i];
      if (goLeft[i] || nextS <= -TURN_HALF_LEN_NM) {
        posY = nextS;
        posX = off;
      } else if (nextS >= TURN_HALF_LEN_NM) {
        posY = nextS * cosTheta - off * sinTheta;
        posX = nextS * sinTheta + off * cosTheta;
      } else {
        // Vloeiende kwadratische Bezier-bocht van (-L, 0) via (0, 0) naar (L cos θ, L sin θ)
        const t = (nextS + TURN_HALF_LEN_NM) / (2 * TURN_HALF_LEN_NM);
        const omt = 1 - t;
        const cy = (-omt * omt + t * t * cosTheta) * TURN_HALF_LEN_NM;
        const cx = t * t * TURN_HALF_LEN_NM * sinTheta;
        const ty = omt + t * cosTheta;
        const tx = t * sinTheta;
        const invLen = 1 / Math.hypot(ty, tx);
        posY = cy - off * tx * invLen;
        posX = cx + off * ty * invLen;
      }
      y[i] = posY;
      x[i] = posX;

      const dy = posY - yt;
      const dx = posX - xt;
      const dRefY = posY - REF_TURBINE_Y_NM;
      const dRefX = posX - refX;
      if (dy * dy + dx * dx <= rSq || dRefY * dRefY + dRefX * dRefX <= rSq) {
        inDanger[i] = 1;
      }
    }

    if (activeShips > 0) {
      mapChart.renderShips({ count: activeCount, s, y, x, inDanger });
      animationFrameId = requestAnimationFrame(animate);
    } else {
      mapChart.renderShips(null);
      animationFrameId = null;
    }
  }

  function spawn(count = 100000) {
    const state = getState();
    const randomNormal = d3.randomNormal(0, state.sigma);
    activeCount = Math.max(1, Math.min(MAX_SHIPS, count));

    for (let i = 0; i < activeCount; i++) {
      s[i] = -8 - Math.random() * 4;
      speed[i] = 0.075 + Math.random() * 0.035;
      goLeft[i] = Math.random() < state.splitRatio ? 1 : 0;
      offset[i] = randomNormal();
      inDanger[i] = 0;
    }

    stop();
    animate();
  }

  return {
    spawn,
    stop,
  };
}
