import L from 'leaflet';
import { calculateReferenceProbability, calculateTriangleProbability } from '../math/probability.js';

// Ankerpunt midden in de noordelijke (westgaande) baan van Terschelling-German Bight
// Hoofd-as loopt ~17° zuidelijk van pal west (WSW ~253°, langs de bestaande baan)
const ANCHOR_LAT = 53.671;
const ANCHOR_LON = 5.537;
const BASE_ANGLE_RAD = (17 * Math.PI) / 180;
const KM_PER_DEG_LAT = 110.574;
const KM_PER_DEG_LON = 111.32 * Math.cos((ANCHOR_LAT * Math.PI) / 180);

/**
 * Converteer modelcoördinaten (yKm langs de splitsingsas naar WZW, xKm loodrecht naar NNW) naar [lat, lon].
 * @param {number} yKm
 * @param {number} xKm
 * @returns {[number, number]}
 */
export function kmToLatLng(yKm, xKm) {
  const eastKm = -yKm * Math.cos(BASE_ANGLE_RAD) - xKm * Math.sin(BASE_ANGLE_RAD);
  const northKm = -yKm * Math.sin(BASE_ANGLE_RAD) + xKm * Math.cos(BASE_ANGLE_RAD);
  return [ANCHOR_LAT + northKm / KM_PER_DEG_LAT, ANCHOR_LON + eastKm / KM_PER_DEG_LON];
}

function latLngToYKm(lat, lng) {
  const eastKm = (lng - ANCHOR_LON) * KM_PER_DEG_LON;
  const northKm = (lat - ANCHOR_LAT) * KM_PER_DEG_LAT;
  return -eastKm * Math.cos(BASE_ANGLE_RAD) - northKm * Math.sin(BASE_ANGLE_RAD);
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
        Turbine (y = ${turbineY.toFixed(1)} km)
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
 * Schepen varen van rechts/oost (y = -3 km) naar links/west (y = +11 km).
 * @param {HTMLElement} container
 * @param {{ onTurbineDrag: (newY: number) => void }} callbacks
 */
export function createMapChart(container, { onTurbineDrag }) {
  const map = L.map(container, {
    center: [53.62, 5.25],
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
  shipsPane.style.mixBlendMode = 'multiply';
  shipsPane.style.pointerEvents = 'none';

  const shipsRenderer = L.canvas({ pane: 'shipsInkPane', padding: 0.5 });
  const shipsLayer = L.layerGroup().addTo(map);
  const turbineLayer = L.layerGroup().addTo(map);

  let shipMarkers = [];
  let turbineCircle = null;
  let turbineMarker = null;

  function addDirectionArrow(layer, yStart, xStart, yEnd, xEnd, frac) {
    const ym = yStart + (yEnd - yStart) * frac;
    const xm = xStart + (xEnd - xStart) * frac;
    const p1 = map.latLngToLayerPoint(kmToLatLng(yStart, xStart));
    const p2 = map.latLngToLayerPoint(kmToLatLng(yEnd, xEnd));
    const angleDeg = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;

    const arrowIcon = L.divIcon({
      className: '',
      html: `<svg width="16" height="16" viewBox="-8 -8 16 16" style="transform:translate(-50%,-50%) rotate(${angleDeg}deg);pointer-events:none;"><path d="M -6,-4 L 5,0 L -6,4 L -3,0 Z" fill="#0369a1" opacity="0.8"/></svg>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    L.marker(kmToLatLng(ym, xm), { icon: arrowIcon, interactive: false }).addTo(layer);
  }

  function update(state, res) {
    staticLayer.clearLayers();

    const thetaRad = state.angleDeg * (Math.PI / 180);
    const yMax = 22;
    const yMin = -3;
    const laneHalfWidth = 1.5 * state.sigma;

    // 1. Inkomende vaarweg vanuit oost/rechts (y = -3 tot 0)
    L.polygon(
      [
        kmToLatLng(yMin, -laneHalfWidth),
        kmToLatLng(yMin, laneHalfWidth),
        kmToLatLng(0, laneHalfWidth),
        kmToLatLng(0, -laneHalfWidth),
      ],
      { stroke: false, fillColor: '#0ea5e9', fillOpacity: 0.18, interactive: false }
    ).addTo(staticLayer);

    L.polyline([kmToLatLng(yMin, 0), kmToLatLng(0, 0)], {
      color: '#0284c7',
      weight: 2,
      dashArray: '6,4',
      interactive: false,
    }).addTo(staticLayer);

    addDirectionArrow(staticLayer, yMin, 0, 0, 0, 0.55);

    // 2. Baan 1: rechtdoor in lijn met bestaande baan (x = 0); Baan 2: takt af naar het noorden (+theta)
    const xNorthEnd = yMax * Math.tan(thetaRad);
    const northVertHalf = laneHalfWidth / Math.cos(thetaRad);

    // Rechtdoorgaande baan (in lijn met bestaande baan)
    L.polygon(
      [
        kmToLatLng(0, -laneHalfWidth),
        kmToLatLng(0, laneHalfWidth),
        kmToLatLng(yMax, laneHalfWidth),
        kmToLatLng(yMax, -laneHalfWidth),
      ],
      { stroke: false, fillColor: '#0ea5e9', fillOpacity: 0.18, interactive: false }
    ).addTo(staticLayer);

    // Noordelijke aftakking
    L.polygon(
      [
        kmToLatLng(0, -laneHalfWidth),
        kmToLatLng(0, laneHalfWidth),
        kmToLatLng(yMax, xNorthEnd + northVertHalf),
        kmToLatLng(yMax, xNorthEnd - northVertHalf),
      ],
      { stroke: false, fillColor: '#0ea5e9', fillOpacity: 0.18, interactive: false }
    ).addTo(staticLayer);

    const boundaryLines = [
      [kmToLatLng(yMin, -laneHalfWidth), kmToLatLng(0, -laneHalfWidth)],
      [kmToLatLng(yMin, laneHalfWidth), kmToLatLng(0, laneHalfWidth)],
      [kmToLatLng(0, -laneHalfWidth), kmToLatLng(yMax, -laneHalfWidth)],
      [kmToLatLng(0, laneHalfWidth), kmToLatLng(yMax, laneHalfWidth)],
      [kmToLatLng(0, -laneHalfWidth), kmToLatLng(yMax, xNorthEnd - northVertHalf)],
      [kmToLatLng(0, laneHalfWidth), kmToLatLng(yMax, xNorthEnd + northVertHalf)],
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
      L.polyline([kmToLatLng(0, 0), kmToLatLng(yMax, xEnd)], {
        color: '#0284c7',
        weight: 2,
        dashArray: '6,4',
        interactive: false,
      }).addTo(staticLayer);

      addDirectionArrow(staticLayer, 0, 0, yMax, xEnd, 0.55);
    }

    // 3. Splitsingslijn (y = 0) en dwarsdoorsnede-lijn bij turbine
    L.polyline([kmToLatLng(0, -6.8), kmToLatLng(0, 6.8)], {
      color: '#475569',
      weight: 1.2,
      dashArray: '4,3',
      interactive: false,
    }).addTo(staticLayer);

    const crossSectionMaxX = Math.max(6.8, res.muRight + 4);
    L.polyline([kmToLatLng(state.turbineY, -6.8), kmToLatLng(state.turbineY, crossSectionMaxX)], {
      color: '#94a3b8',
      weight: 1.2,
      dashArray: '3,3',
      interactive: false,
    }).addTo(staticLayer);

    // 3b. Referentie-turbine langs de rechtdoorlopende vaarweg (y = -1.5 km, 2 NM buffer buiten vaargeulrand)
    const ref = calculateReferenceProbability(state);
    const refLatLng = kmToLatLng(-1.5, ref.xRef);
    const refProbLabel =
      ref.prob * 100 < 0.01 ? '< 0.01%' : `${(ref.prob * 100).toFixed(2)}%`;
    L.circle(refLatLng, {
      radius: ref.xBound * 1000,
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

    // 4. Veiligheidszone (R = 500 m in echte meters) + versleepbare windturbine op bissectrice
    const turbineLatLng = kmToLatLng(state.turbineY, res.xTurbine);
    if (!turbineCircle) {
      turbineCircle = L.circle(turbineLatLng, {
        radius: res.xBound * 1000,
        color: '#16a34a',
        weight: 1.5,
        fillColor: '#16a34a',
        fillOpacity: 0.16,
        interactive: false,
      }).addTo(turbineLayer);
    } else {
      turbineCircle.setLatLng(turbineLatLng);
      turbineCircle.setRadius(res.xBound * 1000);
    }

    if (!turbineMarker) {
      turbineMarker = L.marker(turbineLatLng, {
        icon: createTurbineIcon(state.turbineY),
        draggable: true,
      }).addTo(turbineLayer);

      turbineMarker.on('drag', (event) => {
        const { lat, lng } = event.target.getLatLng();
        const rawY = latLngToYKm(lat, lng);
        const clampedY = Math.max(0, Math.min(20, rawY));
        const roundedY = Math.round(clampedY * 10) / 10;
        const { xTurbine } = calculateTriangleProbability(roundedY, state);
        event.target.setLatLng(kmToLatLng(roundedY, xTurbine));
        onTurbineDrag(roundedY);
      });
    } else {
      turbineMarker.setLatLng(turbineLatLng);
      const labelEl = turbineMarker.getElement()?.querySelector('.turbine-label');
      if (labelEl) {
        labelEl.textContent = `Turbine (y = ${state.turbineY.toFixed(1)} km)`;
      }
    }
  }

  function renderShips(visibleShips) {
    while (shipMarkers.length < visibleShips.length) {
      const marker = L.circleMarker([ANCHOR_LAT, ANCHOR_LON], {
        renderer: shipsRenderer,
        pane: 'shipsInkPane',
        radius: 4.5,
        stroke: false,
        fillColor: '#1e293b',
        fillOpacity: 0.22,
        interactive: false,
      }).addTo(shipsLayer);
      shipMarkers.push(marker);
    }
    while (shipMarkers.length > visibleShips.length) {
      const removed = shipMarkers.pop();
      shipsLayer.removeLayer(removed);
    }

    for (let i = 0; i < visibleShips.length; i++) {
      const ship = visibleShips[i];
      const marker = shipMarkers[i];
      marker.setLatLng(kmToLatLng(ship.y, ship.x));
      marker.setStyle({
        fillColor: ship.inDanger ? '#be123c' : '#1e293b',
        fillOpacity: ship.inDanger ? 0.45 : 0.22,
      });
    }
  }

  return {
    resize: () => map.invalidateSize(),
    update,
    renderShips,
  };
}
