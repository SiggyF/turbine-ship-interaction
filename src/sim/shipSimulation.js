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
      ship.s += ship.speed;
      if (ship.s <= 22.5) activeShips++;

      if (ship.s <= 0 || ship.goLeft) {
        ship.y = ship.s;
        ship.x = ship.offset;
      } else {
        // Loodrechte spreiding t.o.v. de noordelijke aftakking (onder hoek theta)
        ship.y = ship.s * Math.cos(thetaRad) - ship.offset * Math.sin(thetaRad);
        ship.x = ship.s * Math.sin(thetaRad) + ship.offset * Math.cos(thetaRad);
      }

      if (
        Math.hypot(ship.y - resAtTurbine.yTurbine, ship.x - resAtTurbine.xTurbine) <=
        resAtTurbine.xBound
      ) {
        ship.inDanger = true;
      }
    }

    const visibleShips = ships.filter((s) => s.s >= -2 && s.s <= 22);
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
      s: -2 - Math.random() * 24,
      speed: 0.075 + Math.random() * 0.035,
      goLeft: Math.random() < state.splitRatio,
      offset: randomNormal(),
      y: 0,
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
