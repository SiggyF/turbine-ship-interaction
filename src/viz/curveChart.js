import * as d3 from 'd3';
import { calculateTriangleProbability, solveEqualRiskDistance } from '../math/probability.js';

/**
 * Initialiseer de risicoverloop-curve (Figuur 3).
 * @param {HTMLElement} container
 */
export function createCurveChart(container) {
  let svg = null;
  const scales = {};

  function setup() {
    container.innerHTML = '';
    const width = container.clientWidth;
    const height = container.clientHeight;
    const margin = { top: 15, right: 20, bottom: 28, left: 42 };

    svg = d3
      .select(container)
      .append('svg')
      .attr('width', width)
      .attr('height', height);

    scales.x = d3.scaleLinear().domain([0, 20]).range([margin.left, width - margin.right]);
    scales.y = d3.scaleLinear().domain([0, 100]).range([height - margin.bottom, margin.top]);

    svg
      .append('g')
      .attr('class', 'x-axis text-slate-700')
      .attr('transform', `translate(0, ${height - margin.bottom})`)
      .call(d3.axisBottom(scales.x).ticks(5).tickFormat((d) => `${d} NM`));

    svg
      .append('g')
      .attr('class', 'y-axis text-slate-700')
      .attr('transform', `translate(${margin.left}, 0)`)
      .call(d3.axisLeft(scales.y).ticks(5).tickFormat((d) => `${d}%`));

    svg.append('g').attr('class', 'curve-content');
  }

  function update(state) {
    const content = svg.select('.curve-content');
    content.selectAll('*').remove();

    const equalRiskD = solveEqualRiskDistance(state);
    const maxD = Math.max(20, Math.ceil(Math.max(state.turbineY, equalRiskD) / 5) * 5);
    scales.x.domain([0, maxD]);
    svg
      .select('.x-axis')
      .call(d3.axisBottom(scales.x).ticks(5).tickFormat((d) => `${d} NM`));

    const step = maxD / 100;
    const yValues = d3.range(0, maxD + step * 0.5, step);
    const curveData = yValues.map((y) => ({
      y,
      probPct: calculateTriangleProbability(y, state).prob * 100,
    }));

    const maxProb = Math.max(20, d3.max(curveData, (d) => d.probPct) * 1.1);
    scales.y.domain([0, Math.min(100, maxProb)]);
    svg
      .select('.y-axis')
      .call(d3.axisLeft(scales.y).ticks(5).tickFormat((d) => `${Math.round(d)}%`));

    const line = d3
      .line()
      .x((d) => scales.x(d.y))
      .y((d) => scales.y(d.probPct))
      .curve(d3.curveMonotoneX);

    const area = d3
      .area()
      .x((d) => scales.x(d.y))
      .y0(scales.y(0))
      .y1((d) => scales.y(d.probPct))
      .curve(d3.curveMonotoneX);

    content
      .append('path')
      .datum(curveData)
      .attr('fill', 'rgba(225, 29, 72, 0.14)')
      .attr('d', area);

    content
      .append('path')
      .datum(curveData)
      .attr('fill', 'none')
      .attr('stroke', '#e11d48')
      .attr('stroke-width', 2.5)
      .attr('d', line);

    const ex = scales.x(equalRiskD);
    content
      .append('line')
      .attr('x1', ex)
      .attr('x2', ex)
      .attr('y1', scales.y(0))
      .attr('y2', scales.y(Math.min(100, maxProb)))
      .attr('stroke', '#475569')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '4,3');

    content
      .append('text')
      .attr('x', Math.min(ex + 4, scales.x(maxD) - 48))
      .attr('y', scales.y(Math.min(100, maxProb)) + 11)
      .attr('fill', '#475569')
      .attr('font-size', '10px')
      .text(`d*=${equalRiskD.toFixed(1)}`);

    const currentProbPct = calculateTriangleProbability(state.turbineY, state).prob * 100;
    const cx = scales.x(state.turbineY);
    const cy = scales.y(currentProbPct);

    content
      .append('line')
      .attr('x1', cx)
      .attr('x2', cx)
      .attr('y1', scales.y(0))
      .attr('y2', cy)
      .attr('stroke', '#16a34a')
      .attr('stroke-dasharray', '3,3');

    content
      .append('circle')
      .attr('cx', cx)
      .attr('cy', cy)
      .attr('r', 5)
      .attr('fill', '#16a34a')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.5);
  }

  setup();

  return {
    resize: setup,
    update,
  };
}
