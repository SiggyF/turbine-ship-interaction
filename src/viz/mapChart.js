import * as d3 from 'd3';

/**
 * Initialiseer het bovenaanzicht (Figuur 1) in de opgegeven container.
 * @param {HTMLElement} container
 * @param {{ onTurbineDrag: (newY: number) => void }} callbacks
 */
export function createMapChart(container, { onTurbineDrag }) {
  let svg = null;
  const scales = {};

  function setup() {
    container.innerHTML = '';
    const width = container.clientWidth;
    const height = container.clientHeight;
    const margin = { top: 20, right: 30, bottom: 35, left: 45 };

    svg = d3
      .select(container)
      .append('svg')
      .attr('width', width)
      .attr('height', height);

    scales.x = d3.scaleLinear().domain([-7, 7]).range([margin.left, width - margin.right]);
    scales.y = d3.scaleLinear().domain([-3, 11]).range([height - margin.bottom, margin.top]);

    const xAxis = d3.axisBottom(scales.x).ticks(7).tickFormat((d) => `${d} km`);
    const yAxis = d3.axisLeft(scales.y).ticks(7).tickFormat((d) => `${d} km`);

    svg
      .append('g')
      .attr('class', 'x-axis text-slate-700')
      .attr('transform', `translate(0, ${height - margin.bottom})`)
      .call(xAxis);

    svg
      .append('g')
      .attr('class', 'y-axis text-slate-700')
      .attr('transform', `translate(${margin.left}, 0)`)
      .call(yAxis);

    // TikZ-stijl fijn coördinatenraster
    const gridGroup = svg.append('g').attr('class', 'grid-lines opacity-40');
    for (let y = -2; y <= 10; y += 2) {
      gridGroup
        .append('line')
        .attr('x1', margin.left)
        .attr('x2', width - margin.right)
        .attr('y1', scales.y(y))
        .attr('y2', scales.y(y))
        .attr('stroke', '#cbd5e1')
        .attr('stroke-width', 0.75)
        .attr('stroke-dasharray', '2,2');
    }
    for (let x = -6; x <= 6; x += 2) {
      gridGroup
        .append('line')
        .attr('x1', scales.x(x))
        .attr('x2', scales.x(x))
        .attr('y1', margin.top)
        .attr('y2', height - margin.bottom)
        .attr('stroke', '#cbd5e1')
        .attr('stroke-width', 0.75)
        .attr('stroke-dasharray', '2,2');
    }

    svg.append('g').attr('class', 'lanes-layer');
    svg.append('g').attr('class', 'triangle-layer');
    svg.append('g').attr('class', 'ships-layer');
    svg.append('g').attr('class', 'turbine-layer');

    // Splitsingslijn (y = 0)
    svg
      .append('line')
      .attr('x1', margin.left)
      .attr('x2', width - margin.right)
      .attr('y1', scales.y(0))
      .attr('y2', scales.y(0))
      .attr('stroke', '#475569')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '4,3');

    svg
      .append('text')
      .attr('x', margin.left + 8)
      .attr('y', scales.y(0) - 6)
      .attr('fill', '#334155')
      .attr('font-size', '11px')
      .attr('font-style', 'italic')
      .text('Splitsingslijn (y = 0 km)');
  }

  function update(state, res) {
    const lanesLayer = svg.select('.lanes-layer');
    const triangleLayer = svg.select('.triangle-layer');
    const turbineLayer = svg.select('.turbine-layer');

    lanesLayer.selectAll('*').remove();
    triangleLayer.selectAll('*').remove();
    turbineLayer.selectAll('*').remove();

    const halfAngleRad = (state.angleDeg / 2) * (Math.PI / 180);
    const yMax = 11;
    const yMin = -3;
    const laneHalfWidth = 1.5 * state.sigma;

    // 1. Inkomende vaarweg (y = -3 tot 0)
    const incomingCoords = [
      [scales.x(-laneHalfWidth), scales.y(yMin)],
      [scales.x(laneHalfWidth), scales.y(yMin)],
      [scales.x(laneHalfWidth), scales.y(0)],
      [scales.x(-laneHalfWidth), scales.y(0)],
    ];
    lanesLayer
      .append('polygon')
      .attr('points', incomingCoords.map((d) => d.join(',')).join(' '))
      .attr('fill', 'rgba(14, 165, 233, 0.12)')
      .attr('stroke', 'rgba(2, 132, 199, 0.35)');

    lanesLayer
      .append('line')
      .attr('x1', scales.x(0))
      .attr('y1', scales.y(yMin))
      .attr('x2', scales.x(0))
      .attr('y2', scales.y(0))
      .attr('stroke', '#0284c7')
      .attr('stroke-width', 2)
      .attr('stroke-dasharray', '6,4');

    // 2. Linker en Rechter uitgaande vaarweg (y = 0 tot 11)
    const xLeftEnd = -yMax * Math.tan(halfAngleRad);
    const xRightEnd = yMax * Math.tan(halfAngleRad);

    const leftLaneCoords = [
      [scales.x(-laneHalfWidth), scales.y(0)],
      [scales.x(laneHalfWidth * 0.5), scales.y(0)],
      [scales.x(xLeftEnd + laneHalfWidth), scales.y(yMax)],
      [scales.x(xLeftEnd - laneHalfWidth), scales.y(yMax)],
    ];
    lanesLayer
      .append('polygon')
      .attr('points', leftLaneCoords.map((d) => d.join(',')).join(' '))
      .attr('fill', 'rgba(14, 165, 233, 0.14)')
      .attr('stroke', 'rgba(2, 132, 199, 0.35)');

    const rightLaneCoords = [
      [scales.x(-laneHalfWidth * 0.5), scales.y(0)],
      [scales.x(laneHalfWidth), scales.y(0)],
      [scales.x(xRightEnd + laneHalfWidth), scales.y(yMax)],
      [scales.x(xRightEnd - laneHalfWidth), scales.y(yMax)],
    ];
    lanesLayer
      .append('polygon')
      .attr('points', rightLaneCoords.map((d) => d.join(',')).join(' '))
      .attr('fill', 'rgba(14, 165, 233, 0.14)')
      .attr('stroke', 'rgba(2, 132, 199, 0.35)');

    for (const xEnd of [xLeftEnd, xRightEnd]) {
      lanesLayer
        .append('line')
        .attr('x1', scales.x(0))
        .attr('y1', scales.y(0))
        .attr('x2', scales.x(xEnd))
        .attr('y2', scales.y(yMax))
        .attr('stroke', '#0284c7')
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', '6,4');
    }

    // 3. De Gevaren-driehoek tussen de twee vaarwegen (ter visuele referentie)
    const yApex = (1.0 * state.sigma) / Math.tan(halfAngleRad);
    const triRightMax = Math.max(res.xBound, yMax * Math.tan(halfAngleRad) - 1.0 * state.sigma);

    const triangleCoords = [
      [scales.x(0), scales.y(Math.max(0, yApex * 0.5))],
      [scales.x(-triRightMax), scales.y(yMax)],
      [scales.x(triRightMax), scales.y(yMax)],
    ];

    triangleLayer
      .append('polygon')
      .attr('points', triangleCoords.map((d) => d.join(',')).join(' '))
      .attr('fill', 'rgba(225, 29, 72, 0.06)')
      .attr('stroke', 'rgba(225, 29, 72, 0.25)')
      .attr('stroke-dasharray', '4,4');

    // 4. Dwarsdoorsnede-lijn ter hoogte van de turbine
    const ty = scales.y(state.turbineY);
    triangleLayer
      .append('line')
      .attr('x1', scales.x(-6.8))
      .attr('x2', scales.x(6.8))
      .attr('y1', ty)
      .attr('y2', ty)
      .attr('stroke', '#d97706')
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', '3,3');

    triangleLayer
      .append('line')
      .attr('x1', scales.x(-res.xBound))
      .attr('x2', scales.x(res.xBound))
      .attr('y1', ty)
      .attr('y2', ty)
      .attr('stroke', '#e11d48')
      .attr('stroke-width', 5)
      .attr('stroke-linecap', 'round');

    // 5. De Windturbine (Sleepbaar)
    const turbineGroup = turbineLayer
      .append('g')
      .attr('transform', `translate(${scales.x(0)}, ${ty})`)
      .style('cursor', 'ns-resize');

    turbineGroup
      .append('circle')
      .attr('r', Math.abs(scales.x(res.xBound) - scales.x(0)))
      .attr('fill', 'rgba(225, 29, 72, 0.15)')
      .attr('stroke', '#e11d48')
      .attr('stroke-width', 1.5);

    turbineGroup.append('circle').attr('r', 5).attr('fill', '#d97706');

    for (let a = 0; a < 360; a += 120) {
      const rad = ((a - 30) * Math.PI) / 180;
      turbineGroup
        .append('line')
        .attr('x1', 0)
        .attr('y1', 0)
        .attr('x2', Math.cos(rad) * 14)
        .attr('y2', Math.sin(rad) * 14)
        .attr('stroke', '#b45309')
        .attr('stroke-width', 2.5)
        .attr('stroke-linecap', 'round');
    }

    turbineGroup
      .append('text')
      .attr('x', 18)
      .attr('y', 4)
      .attr('fill', '#b45309')
      .attr('font-size', '12px')
      .attr('font-weight', '600')
      .text(`Turbine (y = ${state.turbineY.toFixed(1)} km)`);

    const drag = d3.drag().on('drag', (event) => {
      const rawY = scales.y.invert(event.y);
      const clampedY = Math.max(0, Math.min(10, rawY));
      onTurbineDrag(Math.round(clampedY * 10) / 10);
    });

    turbineGroup.call(drag);
  }

  setup();

  return {
    resize: setup,
    update,
    getScales: () => scales,
    getShipsLayer: () => svg.select('.ships-layer'),
  };
}
