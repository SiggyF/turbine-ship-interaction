import * as d3 from 'd3';

/**
 * Initialiseer het bovenaanzicht (Figuur 1) in de opgegeven container.
 * Schepen varen van rechts (y = -3 km) naar links (y = +11 km).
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

    // Horizontaal: longitudinale afstand y van +11 km (links) naar -3 km (rechts)
    // Verticaal: laterale positie x van -7 km (onder) naar +7 km (boven)
    scales.x = d3.scaleLinear().domain([11, -3]).range([margin.left, width - margin.right]);
    scales.y = d3.scaleLinear().domain([-7, 7]).range([height - margin.bottom, margin.top]);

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

    // Subtiele zeekaart-achtergrond & kompasroos
    svg
      .insert('rect', ':first-child')
      .attr('x', margin.left)
      .attr('y', margin.top)
      .attr('width', width - margin.left - margin.right)
      .attr('height', height - margin.top - margin.bottom)
      .attr('fill', '#f4f8fb');

    // TikZ-stijl fijn coördinatenraster
    const gridGroup = svg.append('g').attr('class', 'grid-lines opacity-40');
    for (let y = -2; y <= 10; y += 2) {
      gridGroup
        .append('line')
        .attr('x1', scales.x(y))
        .attr('x2', scales.x(y))
        .attr('y1', margin.top)
        .attr('y2', height - margin.bottom)
        .attr('stroke', '#cbd5e1')
        .attr('stroke-width', 0.75)
        .attr('stroke-dasharray', '2,2');
    }
    for (let x = -6; x <= 6; x += 2) {
      gridGroup
        .append('line')
        .attr('x1', margin.left)
        .attr('x2', width - margin.right)
        .attr('y1', scales.y(x))
        .attr('y2', scales.y(x))
        .attr('stroke', '#cbd5e1')
        .attr('stroke-width', 0.75)
        .attr('stroke-dasharray', '2,2');
    }

    svg.append('g').attr('class', 'lanes-layer');
    svg.append('g').attr('class', 'triangle-layer');
    svg.append('g').attr('class', 'ships-layer');
    svg.append('g').attr('class', 'turbine-layer');

    // Noordpijl rechtsboven in de kaart
    const compass = svg
      .append('g')
      .attr('transform', `translate(${width - margin.right - 22}, ${margin.top + 22})`);
    compass
      .append('circle')
      .attr('r', 14)
      .attr('fill', '#ffffff')
      .attr('stroke', '#64748b')
      .attr('stroke-width', 1);
    compass
      .append('path')
      .attr('d', 'M 0,-10 L 4,3 L 0,0 L -4,3 Z')
      .attr('fill', '#1e293b');
    compass
      .append('text')
      .attr('x', 0)
      .attr('y', 11)
      .attr('text-anchor', 'middle')
      .attr('font-size', '8px')
      .attr('font-weight', '700')
      .attr('fill', '#334155')
      .text('N');

    // Splitsingslijn (y = 0)
    svg
      .append('line')
      .attr('x1', scales.x(0))
      .attr('x2', scales.x(0))
      .attr('y1', margin.top)
      .attr('y2', height - margin.bottom)
      .attr('stroke', '#475569')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '4,3');

    svg
      .append('text')
      .attr('x', scales.x(0) - 6)
      .attr('y', margin.top + 14)
      .attr('text-anchor', 'end')
      .attr('fill', '#334155')
      .attr('font-size', '11px')
      .attr('font-style', 'italic')
      .text('Splitsingslijn (y = 0 km)');
  }

  function drawDirectionArrow(layer, x1, y1, x2, y2, frac) {
    const cx = x1 + (x2 - x1) * frac;
    const cy = y1 + (y2 - y1) * frac;
    const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
    layer
      .append('path')
      .attr('d', 'M -7,-4 L 5,0 L -7,4 L -4,0 Z')
      .attr('transform', `translate(${cx}, ${cy}) rotate(${angle})`)
      .attr('fill', '#0369a1')
      .attr('opacity', 0.75);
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
    const leftHalfWidth = 1.5 * state.sigmaLeft;
    const rightHalfWidth = 1.5 * state.sigmaRight;

    // 1. Inkomende vaarweg vanuit rechts (y = -3 tot 0)
    const innerBoundAtSplit = Math.min(leftHalfWidth, rightHalfWidth);
    const incomingCoords = [
      [scales.x(yMin), scales.y(-leftHalfWidth)],
      [scales.x(yMin), scales.y(rightHalfWidth)],
      [scales.x(0), scales.y(rightHalfWidth)],
      [scales.x(0), scales.y(-leftHalfWidth)],
    ];
    lanesLayer
      .append('polygon')
      .attr('points', incomingCoords.map((d) => d.join(',')).join(' '))
      .attr('fill', 'rgba(14, 165, 233, 0.14)');

    lanesLayer
      .append('line')
      .attr('x1', scales.x(yMin))
      .attr('y1', scales.y(0))
      .attr('x2', scales.x(0))
      .attr('y2', scales.y(0))
      .attr('stroke', '#0284c7')
      .attr('stroke-width', 2)
      .attr('stroke-dasharray', '6,4');

    drawDirectionArrow(
      lanesLayer,
      scales.x(yMin),
      scales.y(0),
      scales.x(0),
      scales.y(0),
      0.55
    );

    // 2. Linker en Rechter uitgaande vaarweg naar links (y = 0 tot 11)
    // Deel door cos(halfAngleRad) zodat de loodrechte breedte gelijk blijft aan 2 * halfWidth
    const xLeftEnd = -yMax * Math.tan(halfAngleRad);
    const xRightEnd = yMax * Math.tan(halfAngleRad);
    const leftVertHalf = leftHalfWidth / Math.cos(halfAngleRad);
    const rightVertHalf = rightHalfWidth / Math.cos(halfAngleRad);

    const leftLaneCoords = [
      [scales.x(0), scales.y(-leftHalfWidth)],
      [scales.x(0), scales.y(innerBoundAtSplit)],
      [scales.x(yMax), scales.y(xLeftEnd + leftVertHalf)],
      [scales.x(yMax), scales.y(xLeftEnd - leftVertHalf)],
    ];
    lanesLayer
      .append('polygon')
      .attr('points', leftLaneCoords.map((d) => d.join(',')).join(' '))
      .attr('fill', 'rgba(14, 165, 233, 0.14)');

    const rightLaneCoords = [
      [scales.x(0), scales.y(-innerBoundAtSplit)],
      [scales.x(0), scales.y(rightHalfWidth)],
      [scales.x(yMax), scales.y(xRightEnd + rightVertHalf)],
      [scales.x(yMax), scales.y(xRightEnd - rightVertHalf)],
    ];
    lanesLayer
      .append('polygon')
      .attr('points', rightLaneCoords.map((d) => d.join(',')).join(' '))
      .attr('fill', 'rgba(14, 165, 233, 0.14)');

    // Randlijnen langs de vaargeulen (zonder verticale snijlijn bij y = 0)
    const boundaryLines = [
      [scales.x(yMin), scales.y(-leftHalfWidth), scales.x(0), scales.y(-leftHalfWidth)],
      [scales.x(yMin), scales.y(rightHalfWidth), scales.x(0), scales.y(rightHalfWidth)],
      [scales.x(0), scales.y(-leftHalfWidth), scales.x(yMax), scales.y(xLeftEnd - leftVertHalf)],
      [scales.x(0), scales.y(innerBoundAtSplit), scales.x(yMax), scales.y(xLeftEnd + leftVertHalf)],
      [scales.x(0), scales.y(-innerBoundAtSplit), scales.x(yMax), scales.y(xRightEnd - rightVertHalf)],
      [scales.x(0), scales.y(rightHalfWidth), scales.x(yMax), scales.y(xRightEnd + rightVertHalf)],
    ];
    for (const [x1, y1, x2, y2] of boundaryLines) {
      lanesLayer
        .append('line')
        .attr('x1', x1)
        .attr('y1', y1)
        .attr('x2', x2)
        .attr('y2', y2)
        .attr('stroke', 'rgba(2, 132, 199, 0.45)')
        .attr('stroke-width', 1);
    }

    for (const xEnd of [xLeftEnd, xRightEnd]) {
      lanesLayer
        .append('line')
        .attr('x1', scales.x(0))
        .attr('y1', scales.y(0))
        .attr('x2', scales.x(yMax))
        .attr('y2', scales.y(xEnd))
        .attr('stroke', '#0284c7')
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', '6,4');

      drawDirectionArrow(
        lanesLayer,
        scales.x(0),
        scales.y(0),
        scales.x(yMax),
        scales.y(xEnd),
        0.55
      );
    }

    // 3. Dwarsdoorsnede-lijn ter hoogte van de turbine (voor Figuur 2)
    const tx = scales.x(state.turbineY);
    triangleLayer
      .append('line')
      .attr('x1', tx)
      .attr('x2', tx)
      .attr('y1', scales.y(-6.8))
      .attr('y2', scales.y(6.8))
      .attr('stroke', '#94a3b8')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '3,3');

    // 5. De Windturbine (Horizontaal sleepbaar)
    const safetyRadiusPx = Math.abs(scales.y(res.xBound) - scales.y(0));
    const turbineGroup = turbineLayer
      .append('g')
      .attr('transform', `translate(${tx}, ${scales.y(0)})`)
      .style('cursor', 'ew-resize');

    turbineGroup
      .append('circle')
      .attr('r', safetyRadiusPx)
      .attr('fill', 'rgba(22, 163, 74, 0.15)')
      .attr('stroke', '#16a34a')
      .attr('stroke-width', 1.5);

    turbineGroup.append('circle').attr('r', 5).attr('fill', '#16a34a');

    for (let a = 0; a < 360; a += 120) {
      const rad = ((a - 30) * Math.PI) / 180;
      turbineGroup
        .append('line')
        .attr('x1', 0)
        .attr('y1', 0)
        .attr('x2', Math.cos(rad) * 14)
        .attr('y2', Math.sin(rad) * 14)
        .attr('stroke', '#15803d')
        .attr('stroke-width', 2.5)
        .attr('stroke-linecap', 'round');
    }

    turbineGroup
      .append('text')
      .attr('x', 0)
      .attr('y', -Math.max(18, safetyRadiusPx + 6))
      .attr('text-anchor', 'middle')
      .attr('fill', '#15803d')
      .attr('font-size', '12px')
      .attr('font-weight', '600')
      .text(`Turbine (y = ${state.turbineY.toFixed(1)} km)`);

    const drag = d3.drag().on('drag', (event) => {
      const rawY = scales.x.invert(event.x);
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
