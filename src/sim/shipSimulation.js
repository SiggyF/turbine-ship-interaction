import * as d3 from 'd3';
import { calculateTriangleProbability } from '../math/probability.js';

const SHIP_COUNT = 100000;

/**
 * Monte Carlo scheepssimulatie op de Noordzeekaart (100.000 schepen via TypedArrays).
 * @param {{ getState: () => object, getMapChart: () => object }} deps
 */
export function createShipSimulation({ getState, getMapChart }) {
  const s = new Float32Array(SHIP_COUNT);
  const speed = new Float32Array(SHIP_COUNT);
  const offset = new Float32Array(SHIP_COUNT);
  const y = new Float32Array(SHIP_COUNT);
  const x = new Float32Array(SHIP_COUNT);
  const goLeft = new Uint8Array(SHIP_COUNT);
  const inDanger = new Uint8Array(SHIP_COUNT);

  let hasActiveBatch = false;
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
    const yt = resAtTurbine.yTurbine;
    const xt = resAtTurbine.xTurbine;
    const rSq = resAtTurbine.xBound * resAtTurbine.xBound;

    let activeShips = 0;

    for (let i = 0; i < SHIP_COUNT; i++) {
      const nextS = s[i] + speed[i];
      s[i] = nextS;
      if (nextS <= 22.5) activeShips++;
      if (nextS < -2 || nextS > 22) continue;

      let posY;
      let posX;
      const off = offset[i];
      if (nextS <= 0 || goLeft[i]) {
        posY = nextS;
        posX = off;
      } else {
        posY = nextS * cosTheta - off * sinTheta;
        posX = nextS * sinTheta + off * cosTheta;
      }
      y[i] = posY;
      x[i] = posX;

      const dy = posY - yt;
      const dx = posX - xt;
      if (dy * dy + dx * dx <= rSq) {
        inDanger[i] = 1;
      }
    }

    if (activeShips > 0) {
      mapChart.renderShips({ count: SHIP_COUNT, s, y, x, inDanger });
      animationFrameId = requestAnimationFrame(animate);
    } else {
      hasActiveBatch = false;
      mapChart.renderShips(null);
      animationFrameId = null;
    }
  }

  function spawn() {
    const state = getState();
    const randomNormal = d3.randomNormal(0, state.sigma);

    for (let i = 0; i < SHIP_COUNT; i++) {
      s[i] = -2 - Math.random() * 26;
      speed[i] = 0.075 + Math.random() * 0.035;
      goLeft[i] = Math.random() < state.splitRatio ? 1 : 0;
      offset[i] = randomNormal();
      inDanger[i] = 0;
    }

    hasActiveBatch = true;
    stop();
    animate();
  }

  return {
    spawn,
    stop: () => {
      hasActiveBatch = false;
      stop();
    },
    isActive: () => hasActiveBatch,
  };
}
