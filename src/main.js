import 'leaflet/dist/leaflet.css';
import './styles/main.css';
import { calculateTriangleProbability } from './math/probability.js';
import { createMapChart } from './viz/mapChart.js';
import { createPdfChart } from './viz/pdfChart.js';
import { createCurveChart } from './viz/curveChart.js';
import { createShipSimulation } from './sim/shipSimulation.js';

const state = {
  turbineY: 2.0,
  angleDeg: 30,
  sigmaLeft: 0.8,
  sigmaRight: 0.8,
  splitRatio: 0.5,
};

const elements = {
  probValue: document.getElementById('probValue'),
  yPosText: document.getElementById('yPosText'),
  valTurbine: document.getElementById('valTurbine'),
  valAngle: document.getElementById('valAngle'),
  valSigmaLeft: document.getElementById('valSigmaLeft'),
  valSigmaRight: document.getElementById('valSigmaRight'),
  valSplit: document.getElementById('valSplit'),
  sliderTurbine: document.getElementById('sliderTurbine'),
  sliderAngle: document.getElementById('sliderAngle'),
  sliderSigmaLeft: document.getElementById('sliderSigmaLeft'),
  sliderSigmaRight: document.getElementById('sliderSigmaRight'),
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

  elements.probValue.textContent = `${pct}%`;

  elements.yPosText.textContent = `y = ${state.turbineY.toFixed(1)} km`;
  elements.valTurbine.textContent = `${state.turbineY.toFixed(1)} km`;
  elements.valAngle.textContent = `${state.angleDeg}°`;
  elements.valSigmaLeft.textContent = `${state.sigmaLeft.toFixed(2)} km`;
  elements.valSigmaRight.textContent = `${state.sigmaRight.toFixed(2)} km`;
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
  [elements.sliderSigmaLeft, 'sigmaLeft'],
  [elements.sliderSigmaRight, 'sigmaRight'],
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
