import * as d3 from 'd3';
import { calculateTriangleProbability } from '../math/probability.js';

/**
 * Monte Carlo scheepssimulatie op de bovenaanzicht-kaart.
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
    const shipsLayer = mapChart.getShipsLayer();
    const scales = mapChart.getScales();

    const halfAngleRad = (state.angleDeg / 2) * (Math.PI / 180);
    const resAtTurbine = calculateTriangleProbability(state.turbineY, state);

    let activeShips = 0;

    for (const ship of ships) {
      ship.y += ship.speed;
      if (ship.y <= 11.5) activeShips++;

      if (ship.y <= 0) {
        ship.x = ship.offset;
      } else {
        const centerLine = ship.goLeft
          ? -ship.y * Math.tan(halfAngleRad)
          : ship.y * Math.tan(halfAngleRad);
        ship.x = centerLine + ship.offset;
      }

      if (Math.abs(ship.y - state.turbineY) < 0.3 && Math.abs(ship.x) <= resAtTurbine.xBound) {
        ship.inDanger = true;
      }
    }

    const visibleShips = ships.filter((s) => s.y >= -3 && s.y <= 11);

    const circles = shipsLayer.selectAll('circle.ship').data(visibleShips);

    circles
      .enter()
      .append('circle')
      .attr('class', 'ship')
      .attr('r', 3.5)
      .merge(circles)
      .attr('cx', (d) => scales.x(d.y))
      .attr('cy', (d) => scales.y(d.x))
      .attr('fill', (d) => (d.inDanger ? '#e11d48' : '#1e293b'))
      .attr('stroke', (d) => (d.inDanger ? '#fecdd3' : '#ffffff'))
      .attr('stroke-width', 1.2);

    circles.exit().remove();

    if (activeShips > 0) {
      animationFrameId = requestAnimationFrame(animate);
    } else {
      shipsLayer.selectAll('*').remove();
      animationFrameId = null;
    }
  }

  function spawn() {
    const state = getState();
    const randomLeft = d3.randomNormal(0, state.sigmaLeft);
    const randomRight = d3.randomNormal(0, state.sigmaRight);

    ships = Array.from({ length: 65 }, () => {
      const goLeft = Math.random() < state.splitRatio;
      return {
        y: -3 - Math.random() * 8,
        speed: 0.06 + Math.random() * 0.03,
        goLeft,
        offset: goLeft ? randomLeft() : randomRight(),
        x: 0,
        inDanger: false,
      };
    });

    stop();
    animate();
  }

  return {
    spawn,
    stop,
  };
}
