import './styles/main.css';
import { calculateTriangleProbability, classifyRisk } from './math/probability.js';
import { createMapChart } from './viz/mapChart.js';
import { createPdfChart } from './viz/pdfChart.js';
import { createCurveChart } from './viz/curveChart.js';
import { createShipSimulation } from './sim/shipSimulation.js';

const RISK_STYLES = {
  high: {
    badge: 'text-xs font-mono px-2 py-0.5 rounded-none border border-rose-800 bg-rose-50 text-rose-800',
    value: 'text-4xl font-bold font-mono text-rose-700',
  },
  moderate: {
    badge: 'text-xs font-mono px-2 py-0.5 rounded-none border border-amber-800 bg-amber-50 text-amber-800',
    value: 'text-4xl font-bold font-mono text-amber-700',
  },
  low: {
    badge: 'text-xs font-mono px-2 py-0.5 rounded-none border border-emerald-800 bg-emerald-50 text-emerald-800',
    value: 'text-4xl font-bold font-mono text-emerald-700',
  },
};

const state = {
  turbineY: 2.0,
  angleDeg: 30,
  sigma: 0.8,
  splitRatio: 0.5,
};

const elements = {
  probValue: document.getElementById('probValue'),
  probRiskLabel: document.getElementById('probRiskLabel'),
  yPosText: document.getElementById('yPosText'),
  valTurbine: document.getElementById('valTurbine'),
  valAngle: document.getElementById('valAngle'),
  valSigma: document.getElementById('valSigma'),
  valSplit: document.getElementById('valSplit'),
  sliderTurbine: document.getElementById('sliderTurbine'),
  sliderAngle: document.getElementById('sliderAngle'),
  sliderSigma: document.getElementById('sliderSigma'),
  sliderSplit: document.getElementById('sliderSplit'),
  btnSimulate: document.getElementById('btnSimulate'),
  mapContainer: document.getElementById('mapContainer'),
  pdfContainer: document.getElementById('pdfContainer'),
  curveContainer: document.getElementById('curveContainer'),
};

const mapChart = createMapChart(elements.mapContainer, {
  onTurbineDrag: (newY) => {
    state.turbineY = newY;
    elements.sliderTurbine.value = String(newY);
    updateAll();
  },
});

const pdfChart = createPdfChart(elements.pdfContainer);
const curveChart = createCurveChart(elements.curveContainer);

const simulation = createShipSimulation({
  getState: () => state,
  getMapChart: () => mapChart,
});

function updateAll() {
  const res = calculateTriangleProbability(state.turbineY, state);
  const pct = (res.prob * 100).toFixed(2);
  const risk = classifyRisk(res.prob);
  const riskStyle = RISK_STYLES[risk.level];

  elements.probValue.textContent = `${pct}%`;
  elements.probValue.className = riskStyle.value;
  elements.probRiskLabel.textContent = risk.label;
  elements.probRiskLabel.className = riskStyle.badge;

  elements.yPosText.textContent = `y = ${state.turbineY.toFixed(1)} km`;
  elements.valTurbine.textContent = `${state.turbineY.toFixed(1)} km`;
  elements.valAngle.textContent = `${state.angleDeg}°`;
  elements.valSigma.textContent = `${state.sigma.toFixed(2)} km`;
  elements.valSplit.textContent = `${Math.round(state.splitRatio * 100)}% / ${Math.round(
    (1 - state.splitRatio) * 100
  )}%`;

  mapChart.update(state, res);
  pdfChart.update(state, res);
  curveChart.update(state);
}

const sliderBindings = [
  [elements.sliderTurbine, 'turbineY'],
  [elements.sliderAngle, 'angleDeg'],
  [elements.sliderSigma, 'sigma'],
  [elements.sliderSplit, 'splitRatio'],
];

for (const [slider, key] of sliderBindings) {
  slider.addEventListener('input', (event) => {
    state[key] = parseFloat(event.target.value);
    updateAll();
  });
}

elements.btnSimulate.addEventListener('click', () => {
  simulation.spawn();
});

window.addEventListener('resize', () => {
  mapChart.resize();
  pdfChart.resize();
  curveChart.resize();
  updateAll();
});

updateAll();
setTimeout(() => simulation.spawn(), 400);
