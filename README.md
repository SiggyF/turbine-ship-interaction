# Noordzee Vaarwegsplitsing & Windturbine Risico-analyse

Interactieve webapplicatie voor het analyseren van de trefkans tussen scheepvaartverkeer en een windturbine bij een maritieme vaarwegsplitsing op de Noordzee.

**Live demo:** [https://siggyf.github.io/turbine-ship-interaction/](https://siggyf.github.io/turbine-ship-interaction/)

## Functionaliteit

- **Noordzeekaart (Figuur 1):** Leaflet-kaart met OpenStreetMap-basiskaart (grijswaarden) en OpenSeaMap ENC/seamark-overlay bij het Verkeersscheidingsstelsel *Terschelling–German Bight*.
- **Vaarwegsplitsing in zeemijlen (`NM`):** Eén doorgaande vaarweg en één noordelijk aftakkende vaarweg onder openingshoek $\theta$, beide met visuele breedte $\pm 2\sigma$ en een vaste veiligheidszone $R = 0{,}27\text{ NM}$ (`500 m`).
- **Bissectrice & gelijke-kansafstand ($d^*$):** De windturbine staat op hemelsbrede afstand $d$ langs de bissectrice ($\theta/2$) en berekent de trefkans t.o.v. een referentieturbine op `2.0 NM` buiten de $\pm 2\sigma$-vaargeulrand (conform het *Afwegingskader veilige afstanden tussen scheepvaartroutes en windparken*), inclusief directe **Zet op d\***-knop.
- **Dwarsdoorsnede & risicoverloop (Figuur 2 & 3):** D3-grafieken van beide normale verdelingen en het kansverloop $P(d)$.
- **Monte Carlo-simulatie:** Geoptimaliseerde TypedArray + Retina-canvas-simulatie voor `1k`, `10k`, `100k` of `1M` schepen met vloeiende Bézier-overgangsbocht.

## Lokaal draaien & testen

```bash
npm install
npm run dev      # Vite dev-server
npm test         # Unit tests (node --test)
npm run build    # Productiebuild in dist/
```

## Python-verificatie

In `notebooks/` staat een onafhankelijke verificatie met `scipy.stats.norm`, `scipy.optimize.brentq`, `pandas` en `matplotlib`:

- Notebook: `notebooks/kansberekening_verificatie.ipynb`
- HTML-export: `notebooks/kansberekening_verificatie.html`

Opnieuw uitvoeren en renderen met `uv`:

```bash
uv run --with jupyter --with numpy --with scipy --with pandas --with matplotlib \
  jupyter nbconvert --to notebook --execute --inplace notebooks/kansberekening_verificatie.ipynb
uv run --with jupyter jupyter nbconvert --to html notebooks/kansberekening_verificatie.ipynb
```

## Projectstructuur

```text
├── index.html
├── vite.config.js
├── src/
│   ├── main.js                   # State, sliders & UI-updates
│   ├── styles/main.css           # Tailwind CSS & thema
│   ├── math/probability.js       # Normale verdeling (@stdlib) & d*-oplosser
│   ├── sim/shipSimulation.js     # Monte Carlo scheepssimulatie (1k–1M)
│   └── viz/
│       ├── mapChart.js           # Leaflet-kaart, meetlijnen & canvas-overlay
│       ├── pdfChart.js           # Figuur 2: kansdichtheid f(x)
│       └── curveChart.js         # Figuur 3: risicoverloop P(d)
├── tests/probability.test.js     # Unit tests voor wiskunde & formatters
├── notebooks/                    # Python-verificatienotebook & HTML-export
└── .github/workflows/deploy.yml  # Automatische GitHub Pages-deploy
```
