import 'leaflet/dist/leaflet.css';
import './styles/main.css';
import {
  calculateReferenceProbability,
  calculateTriangleProbability,
  calculateTurbineClearance,
  formatProbability,
  formatRelativeToReference,
  solveEqualRiskDistance,
} from './math/probability.js';
import { createMapChart } from './viz/mapChart.js';
import { createPdfChart } from './viz/pdfChart.js';
import { createCurveChart } from './viz/curveChart.js';
import { createShipSimulation } from './sim/shipSimulation.js';

const state = {
  turbineY: 1.5,
  angleDeg: 30,
  sigma: 0.5,
  splitRatio: 0.5,
};

const elements = {
  probValue: document.getElementById('probValue'),
  probRelative: document.getElementById('probRelative'),
  turbineClearanceRow: document.getElementById('turbineClearanceRow'),
  turbineClearance: document.getElementById('turbineClearance'),
  equalRiskText: document.getElementById('equalRiskText'),
  btnApplyEqualRisk: document.getElementById('btnApplyEqualRisk'),
  maxTurbineLabel: document.getElementById('maxTurbineLabel'),
  shipCountSelect: document.getElementById('shipCountSelect'),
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
  const ref = calculateReferenceProbability(state);
  const clearance = calculateTurbineClearance(state.turbineY, state);
  const equalRiskD = solveEqualRiskDistance(state);

  elements.probValue.textContent = formatProbability(res.prob);
  elements.probRelative.textContent = `${formatRelativeToReference(res.prob, ref.prob)} t.o.v. referentie (${formatProbability(ref.prob)})`;
  elements.equalRiskText.textContent = `Gelijke kans als ref: d* = ${equalRiskD.toFixed(2)} NM`;
  elements.btnApplyEqualRisk.dataset.distance = equalRiskD.toFixed(2);

  if (clearance > 0) {
    elements.turbineClearance.textContent = `Afstand tot vaargeul: ${clearance.toFixed(2)} NM`;
    elements.turbineClearanceRow.classList.remove('hidden');
  } else {
    elements.turbineClearanceRow.classList.add('hidden');
  }

  elements.yPosText.textContent = `d = ${state.turbineY.toFixed(2)} NM`;
  elements.valTurbine.textContent = `${state.turbineY.toFixed(2)} NM`;
  const sliderMax = Math.max(20, Math.ceil(state.turbineY));
  elements.sliderTurbine.max = String(sliderMax);
  elements.maxTurbineLabel.textContent = `${sliderMax} NM (Na splitsing)`;
  elements.valAngle.textContent = `${state.angleDeg}°`;
  elements.valSigma.textContent = `${state.sigma.toFixed(2)} NM`;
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

function getSelectedShipCount() {
  return parseInt(elements.shipCountSelect.value, 10) || 100000;
}

elements.btnSimulate.addEventListener('click', () => {
  simulation.spawn(getSelectedShipCount());
});

elements.shipCountSelect.addEventListener('change', () => {
  simulation.spawn(getSelectedShipCount());
});

elements.btnApplyEqualRisk.addEventListener('click', () => {
  const targetD = parseFloat(elements.btnApplyEqualRisk.dataset.distance);
  if (!Number.isFinite(targetD)) return;
  const roundedD = Math.round(targetD * 100) / 100;
  const sliderMax = Math.max(20, Math.ceil(roundedD));
  elements.sliderTurbine.max = String(sliderMax);
  state.turbineY = roundedD;
  elements.sliderTurbine.value = String(roundedD);
  updateAll();
});

window.addEventListener('resize', () => {
  mapChart.resize();
  pdfChart.resize();
  curveChart.resize();
  updateAll();
});

updateAll();
setTimeout(() => simulation.spawn(getSelectedShipCount()), 400);
