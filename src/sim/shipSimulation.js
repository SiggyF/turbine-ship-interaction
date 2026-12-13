import * as d3 from 'd3';
import { calculateTriangleProbability } from '../math/probability.js';

const MAX_SHIPS = 1000000;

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
    const maxS = Math.max(22, resAtTurbine.yTurbine + 4);
    const yt = resAtTurbine.yTurbine;
    const xt = resAtTurbine.xTurbine;
    const rSq = resAtTurbine.xBound * resAtTurbine.xBound;

    let activeShips = 0;

    for (let i = 0; i < activeCount; i++) {
      const nextS = s[i] + speed[i];
      s[i] = nextS;
      if (nextS <= maxS + 0.5) activeShips++;
      if (nextS < -2 || nextS > maxS) continue;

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
      s[i] = -2 - Math.random() * 26;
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
