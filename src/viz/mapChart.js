import L from 'leaflet';
import {
  NM_TO_KM,
  calculateReferenceProbability,
  calculateTriangleProbability,
  formatProbability,
} from '../math/probability.js';

// Ankerpunt midden in de noordelijke (westgaande) baan van Terschelling-German Bight
// Hoofd-as loopt ~17° zuidelijk van pal west (WSW ~253°, langs de bestaande baan)
const ANCHOR_LAT = 53.681;
const ANCHOR_LON = 5.532;
const BASE_ANGLE_RAD = (17 * Math.PI) / 180;
const KM_PER_DEG_LAT = 110.574;
const KM_PER_DEG_LON = 111.32 * Math.cos((ANCHOR_LAT * Math.PI) / 180);

/**
 * Converteer modelcoördinaten (yNm langs de splitsingsas naar WZW, xNm loodrecht naar NNW) naar [lat, lon].
 * @param {number} yNm
 * @param {number} xNm
 * @returns {[number, number]}
 */
export function nmToLatLng(yNm, xNm) {
  const yKm = yNm * NM_TO_KM;
  const xKm = xNm * NM_TO_KM;
  const eastKm = -yKm * Math.cos(BASE_ANGLE_RAD) - xKm * Math.sin(BASE_ANGLE_RAD);
  const northKm = -yKm * Math.sin(BASE_ANGLE_RAD) + xKm * Math.cos(BASE_ANGLE_RAD);
  return [ANCHOR_LAT + northKm / KM_PER_DEG_LAT, ANCHOR_LON + eastKm / KM_PER_DEG_LON];
}

function latLngToYNm(lat, lng) {
  const eastKm = (lng - ANCHOR_LON) * KM_PER_DEG_LON;
  const northKm = (lat - ANCHOR_LAT) * KM_PER_DEG_LAT;
  const yKm = -eastKm * Math.cos(BASE_ANGLE_RAD) - northKm * Math.sin(BASE_ANGLE_RAD);
  return yKm / NM_TO_KM;
}

function createTurbineIcon(turbineY) {
  const html = `
    <div style="position:relative;width:36px;height:36px;transform:translate(-50%,-50%);cursor:ew-resize;">
      <svg width="36" height="36" viewBox="-18 -18 36 36" aria-hidden="true">
        <circle r="5" fill="#16a34a" stroke="#ffffff" stroke-width="1.2"/>
        <line x1="0" y1="0" x2="12" y2="-7" stroke="#15803d" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="0" y1="0" x2="-12" y2="-7" stroke="#15803d" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="0" y1="0" x2="0" y2="14" stroke="#15803d" stroke-width="2.5" stroke-linecap="round"/>
      </svg>
      <div class="turbine-label" style="position:absolute;left:50%;top:-18px;transform:translateX(-50%);white-space:nowrap;font-family:'STIX Two Text',Georgia,serif;font-size:11px;font-weight:600;color:#15803d;background:rgba(255,255,255,0.88);padding:0 4px;border:1px solid #bbf7d0;">
        Turbine (y = ${turbineY.toFixed(1)} NM)
      </div>
    </div>
  `;
  return L.divIcon({
    className: '',
    html,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

/**
 * Initialiseer het bovenaanzicht (Figuur 1) op een echte Noordzeekaart met Leaflet.
 * Schepen varen van rechts/oost (y = -2 NM) naar links/west (y = +12 NM).
 * @param {HTMLElement} container
 * @param {{ onTurbineDrag: (newY: number) => void }} callbacks
 */
export function createMapChart(container, { onTurbineDrag }) {
  const map = L.map(container, {
    center: [53.62, 5.10],
    zoom: 9,
    zoomControl: true,
    attributionControl: true,
  });

  // OpenStreetMap basiskaart in grijswaarden + gekleurde OpenSeaMap ENC-overlay
  const osmPane = map.createPane('osmBasemapPane');
  osmPane.style.zIndex = '200';
  osmPane.style.filter = 'grayscale(100%) contrast(1.04) brightness(1.03)';

  const seamarkPane = map.createPane('seamarkPane');
  seamarkPane.style.zIndex = '250';

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    pane: 'osmBasemapPane',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  }).addTo(map);

  L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', {
    pane: 'seamarkPane',
    attribution: '&copy; OpenSeaMap',
    maxZoom: 18,
    opacity: 0.85,
  }).addTo(map);

  L.control.scale({ imperial: false, metric: true }).addTo(map);

  const staticLayer = L.layerGroup().addTo(map);
  const shipsPane = map.createPane('shipsInkPane');
  shipsPane.style.zIndex = '450';
  shipsPane.style.pointerEvents = 'none';

  const shipsCanvas = document.createElement('canvas');
  shipsPane.appendChild(shipsCanvas);
  const shipsCtx = shipsCanvas.getContext('2d');
  const turbineLayer = L.layerGroup().addTo(map);

  let turbineCircle = null;
  let turbineMarker = null;
  let lastVisibleShips = [];

  function syncCanvasSize() {
    const size = map.getSize();
    const dpr = window.devicePixelRatio || 1;
    shipsCanvas.width = Math.round(size.x * dpr);
    shipsCanvas.height = Math.round(size.y * dpr);
    shipsCanvas.style.width = `${size.x}px`;
    shipsCanvas.style.height = `${size.y}px`;
    shipsCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  syncCanvasSize();
  map.on('resize', syncCanvasSize);
  map.on('move zoom viewreset', () => renderShips(lastVisibleShips));

  function addDirectionArrow(layer, yStart, xStart, yEnd, xEnd, frac) {
    const ym = yStart + (yEnd - yStart) * frac;
    const xm = xStart + (xEnd - xStart) * frac;
    const p1 = map.latLngToLayerPoint(nmToLatLng(yStart, xStart));
    const p2 = map.latLngToLayerPoint(nmToLatLng(yEnd, xEnd));
    const angleDeg = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;

    const arrowIcon = L.divIcon({
      className: '',
      html: `<svg width="16" height="16" viewBox="-8 -8 16 16" style="transform:translate(-50%,-50%) rotate(${angleDeg}deg);pointer-events:none;"><path d="M -6,-4 L 5,0 L -6,4 L -3,0 Z" fill="#0369a1" opacity="0.8"/></svg>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    L.marker(nmToLatLng(ym, xm), { icon: arrowIcon, interactive: false }).addTo(layer);
  }

  function addMeasureTape(layer, fromLatLng, toLatLng, label, color = '#334155') {
    L.polyline([fromLatLng, toLatLng], {
      color,
      weight: 1.5,
      dashArray: '2,2',
      interactive: false,
    }).addTo(layer);

    const p1 = map.latLngToLayerPoint(fromLatLng);
    const p2 = map.latLngToLayerPoint(toLatLng);
    const angleDeg = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;

    for (const pt of [fromLatLng, toLatLng]) {
      const tickIcon = L.divIcon({
        className: '',
        html: `<svg width="12" height="12" viewBox="-6 -6 12 12" style="transform:translate(-50%,-50%) rotate(${angleDeg}deg);pointer-events:none;"><line x1="0" y1="-5" x2="0" y2="5" stroke="${color}" stroke-width="1.5"/></svg>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      L.marker(pt, { icon: tickIcon, interactive: false }).addTo(layer);
    }

    const midLatLng = [
      (fromLatLng[0] + toLatLng[0]) * 0.5,
      (fromLatLng[1] + toLatLng[1]) * 0.5,
    ];
    const labelIcon = L.divIcon({
      className: '',
      html: `<div style="transform:translate(-50%,-50%);white-space:nowrap;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:600;color:${color};background:rgba(255,255,255,0.92);padding:1px 4px;border:1px solid #cbd5e1;pointer-events:none;">${label}</div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    L.marker(midLatLng, { icon: labelIcon, interactive: false }).addTo(layer);
  }

  function update(state, res) {
    staticLayer.clearLayers();

    const thetaRad = state.angleDeg * (Math.PI / 180);
    const yMax = 22;
    const yMin = -2;
    const laneHalfWidth = 2.0 * state.sigma;

    // 1. Inkomende vaarweg vanuit oost/rechts (y = -2 tot 0 NM)
    L.polygon(
      [
        nmToLatLng(yMin, -laneHalfWidth),
        nmToLatLng(yMin, laneHalfWidth),
        nmToLatLng(0, laneHalfWidth),
        nmToLatLng(0, -laneHalfWidth),
      ],
      { stroke: false, fillColor: '#0ea5e9', fillOpacity: 0.18, interactive: false }
    ).addTo(staticLayer);

    L.polyline([nmToLatLng(yMin, 0), nmToLatLng(0, 0)], {
      color: '#0284c7',
      weight: 2,
      dashArray: '6,4',
      interactive: false,
    }).addTo(staticLayer);

    addDirectionArrow(staticLayer, yMin, 0, 0, 0, 0.55);

    // 2. Baan 1: rechtdoor in lijn met bestaande baan (x = 0); Baan 2: takt af naar het noorden (+theta)
    const xNorthEnd = yMax * Math.tan(thetaRad);
    const northVertHalf = laneHalfWidth / Math.cos(thetaRad);

    L.polygon(
      [
        nmToLatLng(0, -laneHalfWidth),
        nmToLatLng(0, laneHalfWidth),
        nmToLatLng(yMax, laneHalfWidth),
        nmToLatLng(yMax, -laneHalfWidth),
      ],
      { stroke: false, fillColor: '#0ea5e9', fillOpacity: 0.18, interactive: false }
    ).addTo(staticLayer);

    L.polygon(
      [
        nmToLatLng(0, -laneHalfWidth),
        nmToLatLng(0, laneHalfWidth),
        nmToLatLng(yMax, xNorthEnd + northVertHalf),
        nmToLatLng(yMax, xNorthEnd - northVertHalf),
      ],
      { stroke: false, fillColor: '#0ea5e9', fillOpacity: 0.18, interactive: false }
    ).addTo(staticLayer);

    const boundaryLines = [
      [nmToLatLng(yMin, -laneHalfWidth), nmToLatLng(0, -laneHalfWidth)],
      [nmToLatLng(yMin, laneHalfWidth), nmToLatLng(0, laneHalfWidth)],
      [nmToLatLng(0, -laneHalfWidth), nmToLatLng(yMax, -laneHalfWidth)],
      [nmToLatLng(0, laneHalfWidth), nmToLatLng(yMax, laneHalfWidth)],
      [nmToLatLng(0, -laneHalfWidth), nmToLatLng(yMax, xNorthEnd - northVertHalf)],
      [nmToLatLng(0, laneHalfWidth), nmToLatLng(yMax, xNorthEnd + northVertHalf)],
    ];
    for (const pts of boundaryLines) {
      L.polyline(pts, {
        color: '#0284c7',
        opacity: 0.55,
        weight: 1.2,
        interactive: false,
      }).addTo(staticLayer);
    }

    for (const xEnd of [0, xNorthEnd]) {
      L.polyline([nmToLatLng(0, 0), nmToLatLng(yMax, xEnd)], {
        color: '#0284c7',
        weight: 2,
        dashArray: '6,4',
        interactive: false,
      }).addTo(staticLayer);

      addDirectionArrow(staticLayer, 0, 0, yMax, xEnd, 0.55);
    }

    // 3. Splitsingslijn (y = 0) en dwarsdoorsnede-lijn bij turbine
    L.polyline([nmToLatLng(0, -4), nmToLatLng(0, 4)], {
      color: '#475569',
      weight: 1.2,
      dashArray: '4,3',
      interactive: false,
    }).addTo(staticLayer);

    const crossSectionMaxX = Math.max(4, res.muRight + 2.5);
    L.polyline([nmToLatLng(state.turbineY, -4), nmToLatLng(state.turbineY, crossSectionMaxX)], {
      color: '#94a3b8',
      weight: 1.2,
      dashArray: '3,3',
      interactive: false,
    }).addTo(staticLayer);

    // 3b. Referentie-turbine langs de rechtdoorlopende vaarweg (y = -1.0 NM, 2.0 NM buffer buiten vaargeulrand)
    const ref = calculateReferenceProbability(state);
    const refLatLng = nmToLatLng(-1.0, ref.xRef);
    const refProbLabel = formatProbability(ref.prob);
    L.circle(refLatLng, {
      radius: ref.xBound * NM_TO_KM * 1000,
      color: '#475569',
      weight: 1.2,
      dashArray: '4,3',
      fillColor: '#64748b',
      fillOpacity: 0.12,
      interactive: false,
    }).addTo(staticLayer);

    const refIcon = L.divIcon({
      className: '',
      html: `
        <div style="position:relative;width:30px;height:30px;transform:translate(-50%,-50%);pointer-events:none;">
          <svg width="30" height="30" viewBox="-15 -15 30 30" aria-hidden="true">
            <circle r="4" fill="#475569" stroke="#ffffff" stroke-width="1"/>
            <line x1="0" y1="0" x2="10" y2="-6" stroke="#334155" stroke-width="2" stroke-linecap="round"/>
            <line x1="0" y1="0" x2="-10" y2="-6" stroke="#334155" stroke-width="2" stroke-linecap="round"/>
            <line x1="0" y1="0" x2="0" y2="11" stroke="#334155" stroke-width="2" stroke-linecap="round"/>
          </svg>
          <div style="position:absolute;left:50%;top:-17px;transform:translateX(-50%);white-space:nowrap;font-family:'STIX Two Text',Georgia,serif;font-size:11px;font-weight:600;color:#334155;background:rgba(255,255,255,0.88);padding:0 4px;border:1px solid #cbd5e1;">
            Referentie 2 NM (${refProbLabel})
          </div>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    L.marker(refLatLng, { icon: refIcon, interactive: false }).addTo(staticLayer);

    // 4. Meetlintjes: afstand tot splitsing (y) en loodrechte afstanden tot beide ±2σ vaargeulranden
    const turbineLatLng = nmToLatLng(state.turbineY, res.xTurbine);
    if (state.turbineY >= 0.3) {
      addMeasureTape(
        staticLayer,
        nmToLatLng(0, res.xTurbine),
        turbineLatLng,
        `y = ${state.turbineY.toFixed(1)} NM`,
        '#475569'
      );
    }

    const straightClearance = res.xTurbine - laneHalfWidth;
    if (straightClearance > 0.05) {
      addMeasureTape(
        staticLayer,
        nmToLatLng(state.turbineY, laneHalfWidth),
        turbineLatLng,
        `${straightClearance.toFixed(2)} NM`,
        '#0369a1'
      );
    }

    const northClearance = 0.5 * state.turbineY * Math.sin(thetaRad) - laneHalfWidth;
    if (northClearance > 0.05) {
      const s = state.turbineY * Math.cos(thetaRad) + res.xTurbine * Math.sin(thetaRad);
      const edgeY = s * Math.cos(thetaRad) + laneHalfWidth * Math.sin(thetaRad);
      const edgeX = s * Math.sin(thetaRad) - laneHalfWidth * Math.cos(thetaRad);
      addMeasureTape(
        staticLayer,
        nmToLatLng(edgeY, edgeX),
        turbineLatLng,
        `${northClearance.toFixed(2)} NM`,
        '#0369a1'
      );
    }

    // 5. Veiligheidszone (500 m in echte meters) + versleepbare windturbine op bissectrice
    if (!turbineCircle) {
      turbineCircle = L.circle(turbineLatLng, {
        radius: res.xBound * NM_TO_KM * 1000,
        color: '#16a34a',
        weight: 1.5,
        fillColor: '#16a34a',
        fillOpacity: 0.16,
        interactive: false,
      }).addTo(turbineLayer);
    } else {
      turbineCircle.setLatLng(turbineLatLng);
      turbineCircle.setRadius(res.xBound * NM_TO_KM * 1000);
    }

    if (!turbineMarker) {
      turbineMarker = L.marker(turbineLatLng, {
        icon: createTurbineIcon(state.turbineY),
        draggable: true,
      }).addTo(turbineLayer);

      turbineMarker.on('drag', (event) => {
        const { lat, lng } = event.target.getLatLng();
        const rawY = latLngToYNm(lat, lng);
        const clampedY = Math.max(0, Math.min(20, rawY));
        const roundedY = Math.round(clampedY * 10) / 10;
        const { xTurbine } = calculateTriangleProbability(roundedY, state);
        event.target.setLatLng(nmToLatLng(roundedY, xTurbine));
        onTurbineDrag(roundedY);
      });
    } else {
      turbineMarker.setLatLng(turbineLatLng);
      const labelEl = turbineMarker.getElement()?.querySelector('.turbine-label');
      if (labelEl) {
        labelEl.textContent = `Turbine (y = ${state.turbineY.toFixed(1)} NM)`;
      }
    }
  }

  function renderShips(visibleShips) {
    lastVisibleShips = visibleShips;
    const topLeft = map.containerPointToLayerPoint([0, 0]);
    L.DomUtil.setPosition(shipsCanvas, topLeft);

    const size = map.getSize();
    shipsCtx.clearRect(0, 0, size.x, size.y);
    if (visibleShips.length === 0) return;

    shipsCtx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    for (let i = 0; i < visibleShips.length; i++) {
      const ship = visibleShips[i];
      if (ship.inDanger) continue;
      const pt = map.latLngToContainerPoint(nmToLatLng(ship.y, ship.x));
      shipsCtx.fillRect(pt.x - 1, pt.y - 1, 2, 2);
    }

    shipsCtx.fillStyle = '#e11d48';
    for (let i = 0; i < visibleShips.length; i++) {
      const ship = visibleShips[i];
      if (!ship.inDanger) continue;
      const pt = map.latLngToContainerPoint(nmToLatLng(ship.y, ship.x));
      shipsCtx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
    }
  }

  return {
    resize: () => map.invalidateSize(),
    update,
    renderShips,
  };
}
