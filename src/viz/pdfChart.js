import * as d3 from 'd3';
import { normalPDF } from '../math/probability.js';

/**
 * Initialiseer de dwarsdoorsnede PDF-grafiek (Figuur 2).
 * @param {HTMLElement} container
 */
export function createPdfChart(container) {
  let svg = null;
  const scales = {};

  function setup() {
    container.innerHTML = '';
    const width = container.clientWidth;
    const height = container.clientHeight;
    const margin = { top: 15, right: 20, bottom: 28, left: 35 };

    svg = d3
      .select(container)
      .append('svg')
      .attr('width', width)
      .attr('height', height);

    scales.x = d3.scaleLinear().domain([-3, 10]).range([margin.left, width - margin.right]);
    scales.y = d3.scaleLinear().domain([0, 0.8]).range([height - margin.bottom, margin.top]);

    svg
      .append('g')
      .attr('class', 'x-axis text-slate-700')
      .attr('transform', `translate(0, ${height - margin.bottom})`)
      .call(d3.axisBottom(scales.x).ticks(7).tickFormat((d) => `${d} NM`));

    svg
      .append('g')
      .attr('class', 'y-axis text-slate-700')
      .attr('transform', `translate(${margin.left}, 0)`)
      .call(d3.axisLeft(scales.y).ticks(4));

    svg.append('g').attr('class', 'pdf-content');
  }

  function update(state, res) {
    const content = svg.select('.pdf-content');
    content.selectAll('*').remove();

    const marginSigma = 3.2 * state.sigma;
    const xMin = Math.min(-3, res.muLeft - marginSigma);
    const xMax = Math.max(6, res.muRight + marginSigma);
    scales.x.domain([xMin, xMax]);
    svg
      .select('.x-axis')
      .call(d3.axisBottom(scales.x).ticks(6).tickFormat((d) => `${d} NM`));

    const step = (xMax - xMin) / 240;
    const xValues = d3.range(xMin, xMax + step * 0.5, step);
    const data = xValues.map((x) => {
      const pdfL = state.splitRatio * normalPDF(x, res.muLeft, state.sigma);
      const pdfR = (1 - state.splitRatio) * normalPDF(x, res.muRight, state.sigma);
      return {
        x,
        left: pdfL,
        right: pdfR,
        total: pdfL + pdfR,
      };
    });

    const maxY = Math.max(0.45, d3.max(data, (d) => d.total) * 1.15);
    scales.y.domain([0, maxY]);
    svg.select('.y-axis').call(d3.axisLeft(scales.y).ticks(4));

    const areaTotal = d3
      .area()
      .x((d) => scales.x(d.x))
      .y0(scales.y(0))
      .y1((d) => scales.y(d.total))
      .curve(d3.curveBasis);

    // 1. Volledige gecombineerde verdeling
    content
      .append('path')
      .datum(data)
      .attr('fill', 'rgba(14, 165, 233, 0.18)')
      .attr('stroke', '#0284c7')
      .attr('stroke-width', 2)
      .attr('d', areaTotal);

    // 2. Gevarenzone oppervlakte tussen [xTurbine - xBound, xTurbine + xBound]
    const dangerData = data.filter(
      (d) => d.x >= res.xTurbine - res.xBound && d.x <= res.xTurbine + res.xBound
    );
    if (dangerData.length > 1) {
      content
        .append('path')
        .datum(dangerData)
        .attr('fill', 'rgba(225, 29, 72, 0.55)')
        .attr('stroke', '#e11d48')
        .attr('stroke-width', 1.5)
        .attr('d', areaTotal);
    }

    // 3. Individuele stippellijnen voor Links en Rechts
    const lineL = d3
      .line()
      .x((d) => scales.x(d.x))
      .y((d) => scales.y(d.left))
      .curve(d3.curveBasis);
    const lineR = d3
      .line()
      .x((d) => scales.x(d.x))
      .y((d) => scales.y(d.right))
      .curve(d3.curveBasis);

    for (const lineGen of [lineL, lineR]) {
      content
        .append('path')
        .datum(data)
        .attr('fill', 'none')
        .attr('stroke', '#64748b')
        .attr('stroke-dasharray', '3,3')
        .attr('d', lineGen);
    }

    // 4. Turbine positie lijn op x = xTurbine
    content
      .append('line')
      .attr('x1', scales.x(res.xTurbine))
      .attr('x2', scales.x(res.xTurbine))
      .attr('y1', scales.y(0))
      .attr('y2', scales.y(maxY))
      .attr('stroke', '#16a34a')
      .attr('stroke-width', 2);
  }

  setup();

  return {
    resize: setup,
    update,
  };
}
