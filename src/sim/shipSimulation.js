import * as d3 from 'd3';
import { calculateTriangleProbability } from '../math/probability.js';

/**
 * Monte Carlo scheepssimulatie op de Noordzeekaart.
 * @param {{ getState: () => object, getMapChart: () => object }} deps
 */
export function createShipSimulation({ getState, getMapChart }) {
  let ships = [];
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
    const resAtTurbine = calculateTriangleProbability(state.turbineY, state);

    let activeShips = 0;

    for (const ship of ships) {
      ship.y += ship.speed;
      if (ship.y <= 22.5) activeShips++;

      if (ship.y <= 0) {
        ship.x = ship.offset;
      } else {
        const centerLine = ship.goLeft ? 0 : ship.y * Math.tan(thetaRad);
        ship.x = centerLine + ship.offset;
      }

      if (
        Math.abs(ship.y - state.turbineY) < 0.2 &&
        Math.abs(ship.x - resAtTurbine.xTurbine) <= resAtTurbine.xBound
      ) {
        ship.inDanger = true;
      }
    }

    const visibleShips = ships.filter((s) => s.y >= -2 && s.y <= 22);
    mapChart.renderShips(visibleShips);

    if (activeShips > 0) {
      animationFrameId = requestAnimationFrame(animate);
    } else {
      mapChart.renderShips([]);
      animationFrameId = null;
    }
  }

  function spawn() {
    const state = getState();
    const randomNormal = d3.randomNormal(0, state.sigma);

    ships = Array.from({ length: 10000 }, () => ({
      y: -2 - Math.random() * 24,
      speed: 0.075 + Math.random() * 0.035,
      goLeft: Math.random() < state.splitRatio,
      offset: randomNormal(),
      x: 0,
      inDanger: false,
    }));

    stop();
    animate();
  }

  return {
    spawn,
    stop,
  };
}
