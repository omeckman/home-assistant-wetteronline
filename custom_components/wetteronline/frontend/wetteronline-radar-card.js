// WetterOnline radar card: step through, pause, zoom, and move the radar frames of the
// WetterOnline integration. Served and loaded by the integration itself.

const API_URL = "/api/wetteronline/radar";
const MAP_API_URL = "/api/wetteronline/map";
// WetterOnline's forecast maps are 520 x 571 px.
const MAP_RATIO = 520 / 571;
const REFRESH_MS = 10 * 60 * 1000;
// Views opened before are kept for a while, so going back to them needs no download.
const CACHE_MS = 5 * 60 * 1000;
const CACHED_VIEWS = 6;
const SWIPE_STEP_PX = 24;
const TRACKER_RELOAD_MS = 3000;
const DEFAULT_ZOOM = 8;
// At zoom 6, a view around the middle of Germany shows all of it.
const GERMANY = { latitude: 51.16, longitude: 10.45, zoom: 6 };
const SELECTION_KEYS = ["layer", "period", "zoom", "pan_x", "pan_y"];
// On a bad connection, downloads can stall without failing. The first answer may take a
// while, as Home Assistant may still be drawing the frames; after that, a download that
// gets no further for a while is given up.
const FIRST_ANSWER_MS = 60 * 1000;
const STALL_MS = 30 * 1000;
// A frame lost on the way is downloaded again before the whole view counts as failed.
const FRAME_RETRIES = 2;
// After a failed download the card tries again by itself, waiting longer each time, and at
// once when the phone is back online or the page is shown again.
const RETRY_MS = [5000, 15000, 30000, 60000, 120000];

const TEXT = {
  de: {
    periods: { animation: "Jetzt", today: "Heute", tomorrow: "Morgen" },
    layers: { weather: "Wetter", rain: "Regen", clouds: "Wolken", map: "Vorhersage" },
    now: "jetzt",
    loading: "Lade Radar …",
    error: "Radar nicht verfügbar",
    offline: "Keine Verbindung",
    retry: "Erneut versuchen",
    play: "Abspielen",
    pause: "Pause",
    previous: "Zurück",
    next: "Weiter",
    zoomIn: "Näher",
    zoomOut: "Weiter weg",
    myLocation: "Mein Standort",
    germany: "Deutschland",
    recenter: "Zur Mitte",
    temperatures: "Temperaturen",
    day: "Tag",
    night: "Nacht",
    mapError: "Vorhersagekarte nicht verfügbar",
    mapMissing: "Für diese Zeit gibt es keine Vorhersagekarte",
    regions: {
      deutschland: "Deutschland",
      "baden-wuerttemberg": "Baden-Württemberg",
      bayern: "Bayern",
      "berlin-bundesland": "Berlin",
      "brandenburg-bundesland": "Brandenburg",
      "bremen-bundesland": "Bremen",
      "hamburg-bundesland": "Hamburg",
      hessen: "Hessen",
      "mecklenburg-vorpommern": "Mecklenburg-Vorpommern",
      niedersachsen: "Niedersachsen",
      "nordrhein-westfalen": "Nordrhein-Westfalen",
      "rheinland-pfalz": "Rheinland-Pfalz",
      saarland: "Saarland",
      sachsen: "Sachsen",
      "sachsen-anhalt": "Sachsen-Anhalt",
      "schleswig-holstein": "Schleswig-Holstein",
      thueringen: "Thüringen",
      mitteleuropa: "Mitteleuropa",
      europa: "Europa",
      oesterreich: "Österreich",
      schweiz: "Schweiz",
      frankreich: "Frankreich",
      italien: "Italien",
      spanien: "Spanien",
      griechenland: "Griechenland",
      kroatien: "Kroatien",
      tuerkei: "Türkei",
      afrika: "Afrika",
      asien: "Asien",
      nordamerika: "Nordamerika",
      mittelamerika: "Mittelamerika",
      suedamerika: "Südamerika",
      ozeanien: "Ozeanien",
    },
    move: { left: "Nach links", right: "Nach rechts", up: "Nach oben", down: "Nach unten" },
    editor: {
      entity: "WetterOnline-Entität des Orts",
      layer: "Karte beim Öffnen",
      period: "Zeitraum beim Öffnen",
      zoom: "Zoomstufe beim Öffnen",
      frame_duration: "Dauer pro Bild",
      autoplay: "Automatisch abspielen",
      temperatures: "Temperaturen der Städte zeigen",
      title: "Titel",
      map_size: "Kartengröße (z. B. 400px oder 60vh; leer: passend zum Bildschirm)",
      tracker: "Mein Standort aus (Standard: eigene Person)",
      center: "Mitte beim Öffnen",
      region: "Region der Vorhersagekarte (Standard: Region des Orts)",
    },
  },
  en: {
    periods: { animation: "Now", today: "Today", tomorrow: "Tomorrow" },
    layers: { weather: "Weather", rain: "Rain", clouds: "Clouds", map: "Forecast" },
    now: "now",
    loading: "Loading radar …",
    error: "Radar not available",
    offline: "No connection",
    retry: "Retry",
    play: "Play",
    pause: "Pause",
    previous: "Previous",
    next: "Next",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    myLocation: "My location",
    germany: "Germany",
    recenter: "Back to center",
    temperatures: "Temperatures",
    day: "Day",
    night: "Night",
    mapError: "Forecast map not available",
    mapMissing: "There is no forecast map for this time",
    regions: {
      deutschland: "Germany",
      "baden-wuerttemberg": "Baden-Württemberg",
      bayern: "Bavaria",
      "berlin-bundesland": "Berlin",
      "brandenburg-bundesland": "Brandenburg",
      "bremen-bundesland": "Bremen",
      "hamburg-bundesland": "Hamburg",
      hessen: "Hesse",
      "mecklenburg-vorpommern": "Mecklenburg-Western Pomerania",
      niedersachsen: "Lower Saxony",
      "nordrhein-westfalen": "North Rhine-Westphalia",
      "rheinland-pfalz": "Rhineland-Palatinate",
      saarland: "Saarland",
      sachsen: "Saxony",
      "sachsen-anhalt": "Saxony-Anhalt",
      "schleswig-holstein": "Schleswig-Holstein",
      thueringen: "Thuringia",
      mitteleuropa: "Central Europe",
      europa: "Europe",
      oesterreich: "Austria",
      schweiz: "Switzerland",
      frankreich: "France",
      italien: "Italy",
      spanien: "Spain",
      griechenland: "Greece",
      kroatien: "Croatia",
      tuerkei: "Turkey",
      afrika: "Africa",
      asien: "Asia",
      nordamerika: "North America",
      mittelamerika: "Central America",
      suedamerika: "South America",
      ozeanien: "Oceania",
    },
    move: { left: "Move left", right: "Move right", up: "Move up", down: "Move down" },
    editor: {
      entity: "WetterOnline entity of the location",
      layer: "Map when opened",
      period: "Period when opened",
      zoom: "Zoom level when opened",
      frame_duration: "Duration per frame",
      autoplay: "Play automatically",
      temperatures: "Show the temperatures of cities",
      title: "Title",
      map_size: "Map size (e.g. 400px or 60vh; empty: fit the screen)",
      tracker: "My location from (default: own person)",
      center: "Center when opened",
      region: "Forecast map region (default: region of the location)",
    },
  },
};
const DAY_OFFSETS = { animation: 0, today: 0, tomorrow: 1, in_2_days: 2, in_3_days: 3, in_4_days: 4 };

const MARKER_COLORS = { location: "#00a7d1", tracker: "#ff9800", place: "#9c27b0" };

// Web Mercator world pixel of a coordinate at a zoom level, as used by the frames.
const worldPixel = (latitude, longitude, zoom) => {
  const size = 256 * 2 ** zoom;
  const lat = (Math.max(Math.min(latitude, 85.0511), -85.0511) * Math.PI) / 180;
  return [((longitude + 180) / 360) * size, ((1 - Math.asinh(Math.tan(lat)) / Math.PI) / 2) * size];
};

const languageOf = (hass) =>
  ((hass && (hass.locale?.language || hass.language)) || navigator.language || "en").split("-")[0];
const textFor = (hass) => TEXT[languageOf(hass)] || TEXT.en;

// Home Assistant answered, but with an error that trying again does not fix.
const isLasting = (err) => err?.status >= 400 && err.status < 500;

// Downloads of a view or map, given up once they got no further for a while, as on a phone
// whose connection broke off without it noticing, or once a newer view replaces them.
class Download {
  constructor() {
    this._controller = new AbortController();
    this.signal = this._controller.signal;
    // Logging in again before a download cannot be cancelled, so waiting for it can.
    this._aborted = new Promise((_, reject) => {
      this.signal.addEventListener("abort", () => reject(this.signal.reason), { once: true });
    });
    this._aborted.catch(() => undefined);
    this.progress(FIRST_ANSWER_MS);
  }

  progress(ms = STALL_MS) {
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.abort(new DOMException("The download stalled", "TimeoutError")), ms);
  }

  done() {
    clearTimeout(this._timer);
  }

  abort(reason) {
    clearTimeout(this._timer);
    this._controller.abort(reason);
  }

  async fetch(hass, url) {
    const response = await Promise.race([hass.fetchWithAuth(url, { signal: this.signal }), this._aborted]);
    if (!response.ok) throw Object.assign(new Error(`HTTP ${response.status}`), { status: response.status });
    this.progress();
    return response;
  }
}

const STYLE = `
  :host { display: block; }
  [hidden] { display: none !important; }
  ha-card { overflow: hidden; }
  .title { padding: 12px 16px 0; font-size: 1.2em; font-weight: 500; }
  .chips { display: flex; gap: 6px; padding: 8px 12px 0; overflow-x: auto; scrollbar-width: none; }
  .chips::-webkit-scrollbar { display: none; }
  .chip {
    flex: none; border: 1px solid var(--divider-color); border-radius: 6px;
    background: none; color: var(--primary-text-color); padding: 4px 12px;
    font: inherit; font-size: 0.9em; cursor: pointer;
  }
  .chip.selected { background: var(--primary-color); border-color: var(--primary-color); color: var(--text-primary-color, #fff); }
  /* The square map fills the card width, but leaves room on screen for the rest of the card. */
  .viewport {
    --ratio: 1;
    position: relative; margin: 8px auto 0; aspect-ratio: var(--ratio);
    width: min(
      100%,
      calc(var(--map-size, max(240px, calc(100dvh - var(--header-height, 56px) - var(--card-rest, 0px) - 16px))) * var(--ratio))
    );
    background: var(--secondary-background-color); touch-action: pan-y; user-select: none;
  }
  /* A phone in landscape would leave a small map; the whole map fills the width instead,
     and the page scrolls. */
  @media (orientation: landscape) and (max-height: 500px) {
    .viewport.fit { width: 100%; }
  }
  /* The forecast map replaces the radar and its controls. */
  .viewport.map-mode { --ratio: ${MAP_RATIO}; }
  .viewport.map-mode > :not(.forecast):not(.status):not(.spinner) { display: none !important; }
  .viewport img.forecast { object-fit: contain; }
  .viewport:not(.map-mode) img.forecast { display: none; }
  .regions { align-items: center; }
  ha-card.map-mode .controls { display: none; }
  .region-select {
    font: inherit; font-size: 0.9em; padding: 4px 8px; border: 1px solid var(--divider-color); border-radius: 6px;
    background: var(--card-background-color); color: var(--primary-text-color); cursor: pointer;
  }
  .viewport img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: opacity 0.2s; }
  .viewport.busy img, .viewport.busy .temps { opacity: 0.5; }
  .time {
    position: absolute; top: 8px; left: 8px; padding: 2px 10px; border-radius: 8px;
    background: rgba(0, 0, 0, 0.45); color: #fff; font-size: 1.6em; font-weight: 600;
    text-shadow: 0 0 3px #000; display: flex; align-items: center; gap: 8px;
  }
  .badge { font-size: 0.55em; font-weight: 600; background: #fff; color: #000; border-radius: 6px; padding: 1px 6px; text-shadow: none; }
  .credits { position: absolute; right: 6px; bottom: 4px; color: #fff; font-size: 0.7em; text-shadow: 0 0 2px #000, 0 0 2px #000; }
  .temps { position: absolute; inset: 0; pointer-events: none; transition: opacity 0.2s; }
  /* Like the time: white on a soft dark shadow, readable on clouds, land, and sea. */
  .temp {
    position: absolute; transform: translate(-50%, -50%); color: #fff;
    font-size: 15px; font-weight: 700; line-height: 18px; white-space: nowrap;
    text-shadow: 0 0 3px #000, 0 0 2px #000, 0 0 1px #000;
  }
  .temp .name { font-weight: 500; margin-right: 4px; }
  .chip.toggle { display: inline-flex; align-items: center; gap: 4px; margin-left: 6px; }
  .chip.toggle ha-icon { --mdc-icon-size: 16px; }
  .marker {
    position: absolute; width: 14px; height: 14px; margin: -10px 0 0 -10px; border-radius: 50%;
    border: 3px solid #fff; box-shadow: 0 0 3px rgba(0, 0, 0, 0.6); pointer-events: none;
  }
  .map-button {
    position: absolute; width: 36px; height: 36px; border: none; border-radius: 6px; padding: 0;
    background: rgba(0, 0, 0, 0.45); color: #fff; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
  }
  .map-button:hover { background: rgba(0, 0, 0, 0.65); }
  .move-left { left: 6px; top: 50%; transform: translateY(-50%); }
  .move-right { right: 6px; top: 50%; transform: translateY(-50%); }
  .move-up { top: 6px; left: 50%; transform: translateX(-50%); }
  .move-down { bottom: 6px; left: 50%; transform: translateX(-50%); }
  .recenter { left: 6px; bottom: 6px; }
  .spinner {
    position: absolute; top: 6px; right: 6px; width: 36px; height: 36px; border-radius: 6px;
    background: rgba(0, 0, 0, 0.45); display: flex; align-items: center; justify-content: center;
    pointer-events: none;
  }
  .spinner::after {
    content: ""; width: 16px; height: 16px; border-radius: 50%;
    border: 3px solid rgba(255, 255, 255, 0.3); border-top-color: #fff;
    animation: spin 0.8s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
  .status {
    position: absolute; inset: 0; display: flex; flex-direction: column; gap: 8px;
    align-items: center; justify-content: center; color: var(--primary-text-color); text-align: center;
  }
  .status span { background: var(--card-background-color); padding: 6px 12px; border-radius: 8px; }
  .controls { display: flex; align-items: center; gap: 2px; padding: 4px 6px 0; }
  .icon-button {
    flex: none; width: 40px; height: 40px; border: none; border-radius: 6px; background: none;
    color: var(--primary-text-color); cursor: pointer; display: flex; align-items: center; justify-content: center;
  }
  .icon-button:disabled { color: var(--disabled-text-color); cursor: default; }
  .icon-button:not(:disabled):hover { background: var(--secondary-background-color); }
  .timeline { position: relative; flex: 1; min-width: 0; padding: 0 9px 22px; }
  .timeline input { width: calc(100% + 18px); margin: 0 -9px; accent-color: var(--primary-color); }
  .ticks { position: absolute; left: 9px; right: 9px; top: 26px; height: 18px; font-size: 0.75em; color: var(--secondary-text-color); }
  .ticks span { position: absolute; transform: translateX(-50%); white-space: nowrap; }
  .ticks span.now { color: var(--primary-text-color); font-weight: 700; }
  .now-mark { position: absolute; top: 2px; width: 3px; height: 22px; margin-left: -1.5px; background: var(--primary-text-color); border-radius: 2px; pointer-events: none; }
  .spacer { height: 8px; }
`;

class WetterOnlineRadarCard extends HTMLElement {
  static getStubConfig(hass) {
    const entities = Object.values(hass.entities || {}).filter((entry) => entry.platform === "wetteronline");
    const entity = entities.find((entry) => entry.entity_id.startsWith("camera.")) || entities[0];
    return { entity: entity ? entity.entity_id : "" };
  }

  static getConfigForm() {
    const text = textFor(document.querySelector("home-assistant")?.hass);
    const options = (keys, labels) => keys.map((value) => ({ value, label: labels[value] || value }));
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: { filter: { integration: "wetteronline" } } } },
        { name: "title", selector: { text: {} } },
        { name: "layer", selector: { select: { mode: "dropdown", options: options(["weather", "rain", "clouds", "map"], text.layers) } } },
        {
          name: "period",
          selector: { select: { mode: "dropdown", options: options(Object.keys(DAY_OFFSETS), { ...text.periods, in_2_days: "+2", in_3_days: "+3", in_4_days: "+4" }) } },
        },
        { name: "zoom", selector: { number: { min: 6, max: 9, mode: "slider" } } },
        { name: "tracker", selector: { entity: { filter: [{ domain: "person" }, { domain: "device_tracker" }] } } },
        {
          name: "center",
          selector: {
            select: {
              mode: "dropdown",
              options: [
                { value: "location", label: "WetterOnline" },
                { value: "tracker", label: text.myLocation },
                { value: "germany", label: text.germany },
              ],
            },
          },
        },
        { name: "region", selector: { select: { mode: "dropdown", options: options(Object.keys(TEXT.de.regions), text.regions) } } },
        { name: "frame_duration", selector: { number: { min: 200, max: 5000, step: 100, unit_of_measurement: "ms" } } },
        { name: "autoplay", selector: { boolean: {} } },
        { name: "temperatures", selector: { boolean: {} } },
        { name: "map_size", selector: { text: {} } },
      ],
      computeLabel: (schema) => text.editor[schema.name] || schema.name,
    };
  }

  setConfig(config) {
    if (!config || !config.entity) {
      throw new Error("Please choose a WetterOnline entity");
    }
    this._config = { frame_duration: 1000, autoplay: true, temperatures: true, ...config };
    this._showTemperatures = this._config.temperatures !== false;
    this._config.places = (Array.isArray(config.places) ? config.places : [])
      .map((place) => ({ ...place, latitude: Number(place.latitude), longitude: Number(place.longitude) }))
      .filter((place) => Number.isFinite(place.latitude) && Number.isFinite(place.longitude));
    const placeIndex = this._config.places.findIndex((place) => place.name === config.center);
    this._center =
      placeIndex >= 0 ? `place:${placeIndex}` : ["tracker", "germany"].includes(config.center) ? config.center : "location";
    // Without a zoom, the card opens a step closer than the overview, or with all of Germany.
    const zoom = config.zoom ?? (this._center === "germany" ? GERMANY.zoom : DEFAULT_ZOOM);
    // The forecast maps are a mode of the card; the radar keeps its own layer meanwhile.
    this._mapMode = config.layer === "map";
    // The radar and the forecast map show the same day; switching between them keeps it.
    this._mapDay = DAY_OFFSETS[config.period] ?? 0;
    this._mapNight = false;
    this._region = config.region;
    this._mapDownload?.abort();
    this._mapDownload = undefined;
    this._mapStatus = undefined;
    (this._maps ? [...this._maps.values()] : []).forEach((url) => URL.revokeObjectURL(url));
    this._maps = new Map();
    const layer = config.layer === "map" ? undefined : config.layer;
    this._selection = { layer, period: config.period, zoom, pan_x: 0, pan_y: 0 };
    this._playing = this._config.autoplay;
    (this._frames || []).forEach((frame) => URL.revokeObjectURL(frame.url));
    this._frames = [];
    this._views = new Map();
    this._data = undefined;
    this._index = 0;
    this._radarStatus = undefined;
    this._refreshFailed = false;
    this._retries = 0;
    clearTimeout(this._retryTimer);
    if (this.shadowRoot) {
      this._render();
      this._load();
    }
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first && this._config) {
      this._render();
      this._load();
      return;
    }
    if (!this._data) return;
    // Follow the phone: markers move at once, the map once it left the loaded section.
    const trackerKey = JSON.stringify(this._trackerPoint());
    if (trackerKey !== this._trackerKey) {
      this._trackerKey = trackerKey;
      this._renderCenters();
      this._renderMarkers();
      if (this._center === "tracker" && this._trackerLeftCenter()) {
        clearTimeout(this._trackerTimer);
        this._trackerTimer = setTimeout(() => this._load({ prefetch: false }), TRACKER_RELOAD_MS);
      }
    }
  }

  connectedCallback() {
    this._observeSize();
    // A view still downloading is new enough; on a slow connection it would start over.
    this._refreshTimer = setInterval(() => {
      if (!this._download) this._load({ refresh: true, prefetch: false });
    }, REFRESH_MS);
    this._recoverListener ||= () => this._recover();
    window.addEventListener("online", this._recoverListener);
    document.addEventListener("visibilitychange", this._recoverListener);
    this._syncPlayback();
    this._recover();
  }

  disconnectedCallback() {
    this._sizeObserver?.disconnect();
    clearInterval(this._refreshTimer);
    clearTimeout(this._trackerTimer);
    clearTimeout(this._retryTimer);
    window.removeEventListener("online", this._recoverListener);
    document.removeEventListener("visibilitychange", this._recoverListener);
    clearInterval(this._playTimer);
    this._playTimer = undefined;
  }

  // Try again what failed: after a while, once the phone is back online, or when the page
  // is shown again.
  _recover() {
    clearTimeout(this._retryTimer);
    if (!this.isConnected || document.hidden) return;
    const radarFailed = this._radarStatus?.[0] === "error";
    if ((radarFailed || this._refreshFailed) && !this._download) {
      this._load({ refresh: !radarFailed, prefetch: false });
    }
    if (this._mapMode && this._mapStatus === "error" && !this._mapDownload) this._showMap();
  }

  _scheduleRetry() {
    clearTimeout(this._retryTimer);
    if (!this.isConnected) return;
    const delay = RETRY_MS[Math.min(this._retries, RETRY_MS.length - 1)];
    this._retries += 1;
    this._retryTimer = setTimeout(() => this._recover(), delay);
  }

  getCardSize() {
    return 9;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  _render() {
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
    }
    const text = textFor(this._hass);
    this.shadowRoot.innerHTML = `
      <style>${STYLE}</style>
      <ha-card>
        ${this._config.title ? `<div class="title"></div>` : ""}
        <div class="chips periods"></div>
        <div class="chips layers"></div>
        <div class="chips centers"></div>
        <div class="chips regions" hidden><select class="region-select"></select></div>
        <div class="viewport">
          <img alt="" />
          <img class="forecast" alt="" hidden />
          <div class="temps"></div>
          <div class="markers"></div>
          <div class="time" hidden><span class="label"></span><span class="badge" hidden>${text.now}</span></div>
          <div class="credits"></div>
          <button class="map-button move-left" title="${text.move.left}" hidden><ha-icon icon="mdi:chevron-left"></ha-icon></button>
          <button class="map-button move-right" title="${text.move.right}" hidden><ha-icon icon="mdi:chevron-right"></ha-icon></button>
          <button class="map-button move-up" title="${text.move.up}" hidden><ha-icon icon="mdi:chevron-up"></ha-icon></button>
          <button class="map-button move-down" title="${text.move.down}" hidden><ha-icon icon="mdi:chevron-down"></ha-icon></button>
          <button class="map-button recenter" title="${text.recenter}" hidden><ha-icon icon="mdi:crosshairs"></ha-icon></button>
          <div class="status" hidden></div>
          <div class="spinner" hidden></div>
        </div>
        <div class="controls">
          <button class="icon-button previous" title="${text.previous}"><ha-icon icon="mdi:skip-previous"></ha-icon></button>
          <button class="icon-button play"><ha-icon></ha-icon></button>
          <button class="icon-button next" title="${text.next}"><ha-icon icon="mdi:skip-next"></ha-icon></button>
          <div class="timeline">
            <input type="range" min="0" max="0" step="1" value="0" />
            <div class="now-mark" hidden></div>
            <div class="ticks"></div>
          </div>
          <button class="icon-button zoom-out" title="${text.zoomOut}"><ha-icon icon="mdi:magnify-minus-outline"></ha-icon></button>
          <button class="icon-button zoom-in" title="${text.zoomIn}"><ha-icon icon="mdi:magnify-plus-outline"></ha-icon></button>
        </div>
        <div class="spacer"></div>
      </ha-card>`;
    const root = this.shadowRoot;
    if (this._config.title) {
      root.querySelector(".title").textContent = this._config.title;
    }
    root.querySelector(".previous").addEventListener("click", () => this._step(-1));
    root.querySelector(".next").addEventListener("click", () => this._step(1));
    root.querySelector(".play").addEventListener("click", () => {
      this._playing = !this._playing;
      this._syncPlayback();
      this._update();
    });
    const mapSize = this._config.map_size;
    root.querySelector(".viewport").classList.toggle("fit", !mapSize);
    if (mapSize) {
      const size = typeof mapSize === "number" || /^\d+$/.test(mapSize) ? `${mapSize}px` : String(mapSize);
      root.querySelector(".viewport").style.setProperty("--map-size", size);
    }
    this._observeSize();
    root.querySelector(".zoom-in").addEventListener("click", () => this._zoom(1));
    root.querySelector(".zoom-out").addEventListener("click", () => this._zoom(-1));
    root.querySelector(".move-left").addEventListener("click", () => this._move(-1, 0));
    root.querySelector(".move-right").addEventListener("click", () => this._move(1, 0));
    root.querySelector(".move-up").addEventListener("click", () => this._move(0, -1));
    root.querySelector(".move-down").addEventListener("click", () => this._move(0, 1));
    root.querySelector(".recenter").addEventListener("click", () => this._select({ pan_x: 0, pan_y: 0 }));
    root.querySelector("input").addEventListener("input", (event) => {
      this._pause();
      this._show(Number(event.target.value));
    });
    this._bindSwipe(root.querySelector(".viewport"));
    root.querySelector(".region-select").addEventListener("change", (event) => {
      this._region = event.target.value;
      this._showMap();
    });
    this._applyMode();
    // The location's region comes with the radar data; a configured one needs no wait.
    if (this._mapMode) {
      if (this._region) this._showMap();
      else this._setMapStatus("loading");
    }
    this._update();
  }

  // The map's size depends on the height of the rest of the card: title, buttons, and timeline.
  _observeSize() {
    const card = this.shadowRoot?.querySelector("ha-card");
    if (!card) return;
    this._sizeObserver ||= new ResizeObserver(() => {
      const card = this.shadowRoot.querySelector("ha-card");
      const viewport = this.shadowRoot.querySelector(".viewport");
      if (!card || !viewport) return;
      const rest = `${Math.round(card.offsetHeight - viewport.offsetHeight)}px`;
      if (card.style.getPropertyValue("--card-rest") !== rest) card.style.setProperty("--card-rest", rest);
      // Labels that fit apart on a large map may overlap on a smaller one.
      if (viewport.offsetWidth !== this._tempsWidth) this._layoutTemperatures();
    });
    this._sizeObserver.disconnect();
    this._sizeObserver.observe(card);
  }

  _bindSwipe(viewport) {
    let startX = null;
    let startIndex = 0;
    viewport.addEventListener("pointerdown", (event) => {
      if (event.target.closest("button") || this._mapMode) return;
      startX = event.clientX;
      startIndex = this._index;
    });
    viewport.addEventListener("pointermove", (event) => {
      if (startX === null || !this._frames.length) return;
      const steps = Math.trunc((event.clientX - startX) / SWIPE_STEP_PX);
      if (steps) {
        this._pause();
        this._show(Math.min(Math.max(startIndex + steps, 0), this._frames.length - 1));
      }
    });
    const end = () => {
      startX = null;
    };
    viewport.addEventListener("pointerup", end);
    viewport.addEventListener("pointercancel", end);
    viewport.addEventListener("pointerleave", end);
  }

  async _load({ refresh = false, prefetch = true } = {}) {
    if (!this._hass || !this._config) return;
    const token = (this._loadToken = (this._loadToken || 0) + 1);
    // A newer view replaces one still downloading, which frees the connection for it.
    this._download?.abort();
    this._prefetching?.abort();
    const keepId = this._frames[this._index]?.id;
    const center = this._centerPoint();
    const url = this._viewUrl(this._selection, center);
    const cached = refresh ? undefined : this._cachedView(url);
    // A refresh keeps the frames shown, also when it fails; then it is tried again later.
    const quiet = refresh && this._frames.length > 0;
    if (!cached && !quiet) this._setStatus("loading");
    const download = (this._download = cached ? undefined : new Download());
    try {
      const view = cached || (await this._fetchView(url, download));
      if (token !== this._loadToken) return;
      if (!cached) this._cacheView(view, center);
      const { data, blobs } = view;
      const frames = data.frames.map((frame, index) => ({
        id: frame.id,
        time: frame.time ? new Date(frame.time) : null,
        url: URL.createObjectURL(blobs[index]),
        temperatures: frame.temperatures || {},
      }));
      // Decode all frames up front so stepping through them does not flicker.
      await Promise.all(
        frames.map((frame) => {
          const image = new Image();
          image.src = frame.url;
          return image.decode().catch(() => undefined);
        })
      );
      if (token !== this._loadToken) {
        frames.forEach((frame) => URL.revokeObjectURL(frame.url));
        return;
      }
      const previous = this._frames;
      const samePeriod = this._data && this._data.period === data.period;
      // A card opening with the forecast map shows the day of its entity's period.
      if (!this._data && this._mapMode) this._mapDay = this._mapDayOf(data.period);
      this._frames = frames;
      // Now has moved on since a cached view was loaded.
      this._data = { ...data, now: new Date(Date.parse(data.now) + Date.now() - view.time) };
      this._selection = { layer: data.layer, period: data.period, zoom: data.zoom, pan_x: data.pan_x, pan_y: data.pan_y };
      this._trackerKey = JSON.stringify(this._trackerPoint());
      const kept = samePeriod ? frames.findIndex((frame) => frame.id === keepId) : -1;
      this._index = kept >= 0 ? kept : this._nowIndex();
      previous.forEach((frame) => URL.revokeObjectURL(frame.url));
      this._refreshFailed = false;
      this._retries = 0;
      this._setStatus();
      this._renderChips();
      this._renderCenters();
      this._renderMarkers();
      this._renderTimeline();
      this._renderTemperatures();
      this._show(this._index);
      this._syncPlayback();
      if (this._mapMode) this._showMap();
      if (prefetch) this._prefetch(token, center);
    } catch (err) {
      if (token !== this._loadToken) return;
      if (quiet) this._refreshFailed = true;
      else this._setStatus("error", err);
      // Without the radar's data, the forecast map opens with the default region.
      if (this._mapMode && !this._data) this._showMap();
      if (!isLasting(err)) this._scheduleRetry();
    } finally {
      download?.done();
      if (this._download === download) this._download = undefined;
    }
  }

  _viewUrl(selection, center) {
    const params = new URLSearchParams();
    for (const key of SELECTION_KEYS) {
      const value = selection[key];
      if (value !== undefined && value !== null && value !== "") params.set(key, value);
    }
    if (center) {
      params.set("lat", center.latitude.toFixed(5));
      params.set("lon", center.longitude.toFixed(5));
    }
    return `${API_URL}/${encodeURIComponent(this._config.entity)}?${params}`;
  }

  async _fetchView(url, download) {
    const data = await (await download.fetch(this._hass, url)).json();
    try {
      const blobs = await Promise.all(data.frames.map((frame) => this._fetchFrame(frame.url, download)));
      return { time: Date.now(), data, blobs };
    } catch (err) {
      // Without one of its frames the view failed, so the others are no longer needed.
      download.abort(err);
      throw err;
    }
  }

  async _fetchFrame(url, download) {
    for (let attempt = 0; ; attempt++) {
      try {
        const blob = await (await download.fetch(this._hass, url)).blob();
        download.progress();
        return blob;
      } catch (err) {
        if (download.signal.aborted || isLasting(err) || attempt >= FRAME_RETRIES) throw err;
        await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
      }
    }
  }

  _cachedView(url) {
    const view = this._views.get(url);
    this._views.delete(url);
    if (!view || Date.now() - view.time >= CACHE_MS) return undefined;
    // Keep the most recently opened views.
    this._views.set(url, view);
    return view;
  }

  _cacheView(view, center) {
    // The returned selection also names the layer and period of the card's entity.
    this._views.set(this._viewUrl(view.data, center), view);
    while (this._views.size > CACHED_VIEWS) this._views.delete(this._views.keys().next().value);
  }

  async _prefetch(token, center) {
    const controller = (this._prefetching = new AbortController());
    // Let the server prepare the views one move or zoom step away, one after the other, so
    // they open without waiting for WetterOnline. Their frames are downloaded once opened.
    for (const change of this._neighbors()) {
      if (token !== this._loadToken || !this.isConnected) return;
      const url = this._viewUrl({ ...this._selection, ...change }, center);
      if (this._views.has(url)) continue;
      // A view that fails here shows its error once opened.
      await this._hass
        .fetchWithAuth(url, { signal: controller.signal })
        .then((response) => response.text())
        .catch(() => undefined);
    }
  }

  _neighbors() {
    return [this._moved(1, 0), this._moved(-1, 0), this._moved(0, 1), this._moved(0, -1), this._zoomed(1), this._zoomed(-1)]
      .filter(Boolean);
  }

  _nowIndex() {
    const now = this._data.now.getTime();
    let best = 0;
    this._frames.forEach((frame, index) => {
      if (frame.time && frame.time.getTime() <= now) best = index;
    });
    return best;
  }

  _nowPosition() {
    // Fractional frame index of now, or null when now is outside the frames.
    const now = this._data.now.getTime();
    const times = this._frames.map((frame) => frame.time && frame.time.getTime());
    if (times.length < 2 || times.some((time) => !time)) return null;
    if (now < times[0] || now > times[times.length - 1]) return null;
    for (let index = 0; index < times.length - 1; index++) {
      if (now <= times[index + 1]) {
        return index + (now - times[index]) / (times[index + 1] - times[index]);
      }
    }
    return times.length - 1;
  }

  _setStatus(state, error) {
    const root = this.shadowRoot;
    if (!root) return;
    const text = textFor(this._hass);
    // The map has its own status; the radar's is shown again when it returns.
    this._radarStatus = [state, error];
    if (this._mapMode) return;
    const status = root.querySelector(".status");
    const viewport = root.querySelector(".viewport");
    viewport.classList.toggle("busy", state === "loading" && this._frames.length > 0);
    root.querySelector(".spinner").hidden = state !== "loading";
    if (!state || (state === "loading" && this._frames.length)) {
      status.hidden = true;
      return;
    }
    status.hidden = false;
    status.innerHTML = "";
    const message = document.createElement("span");
    // An error without an answer of Home Assistant means the connection failed.
    message.textContent = state === "loading" ? text.loading : error && !error.status ? text.offline : text.error;
    status.append(message);
    if (state === "error") {
      if (error) console.warn("WetterOnline radar card:", error);
      const retry = document.createElement("button");
      retry.className = "chip";
      retry.textContent = text.retry;
      retry.addEventListener("click", () => this._load());
      status.append(retry);
    }
  }

  _renderChips() {
    const root = this.shadowRoot;
    const text = textFor(this._hass);
    const periods = this._config.periods || this._data.periods;
    const layers = this._config.layers || this._data.layers;
    const periodRow = root.querySelector(".periods");
    const layerRow = root.querySelector(".layers");
    // The buttons show what was chosen, also while its frames still load.
    periodRow.replaceChildren(
      ...periods.map((period) =>
        this._chip(this._periodLabel(period, text), period === this._selection.period, () => this._select({ period }))
      )
    );
    const hasTemperatures = (this._data.cities || []).length > 0 && !this._mapMode;
    // The forecast map comes first, unless the configuration lists the maps in its own order.
    const layerChips = this._config.layers ? layers : ["map", ...layers.filter((layer) => layer !== "map")];
    const selectLayer = (layer) => {
      if (layer === "map") return this._setMapMode(true);
      const change = {};
      if (layer !== this._selection.layer) change.layer = layer;
      // Back from the forecast map, the radar shows the day the map showed.
      const period = this._mapMode ? this._periodOfDay(this._mapDay) : this._selection.period;
      if (period !== this._selection.period) change.period = period;
      this._setMapMode(false);
      if (Object.keys(change).length) this._select(change);
    };
    layerRow.replaceChildren(
      ...(layerChips.length < 2 ? [] : layerChips).map((layer) =>
        this._chip(
          text.layers[layer] || layer,
          this._mapMode ? layer === "map" : layer === this._selection.layer,
          () => selectLayer(layer)
        )
      ),
      ...(hasTemperatures ? [this._temperatureChip(text)] : [])
    );
    layerRow.hidden = layerChips.length < 2 && !hasTemperatures && !this._mapMode;
    if (this._mapMode) {
      // The forecast maps cover today and the next days, each by day and by night.
      periodRow.replaceChildren(
        ...Array.from({ length: this._data.map_days || 1 }, (_, day) =>
          this._chip(this._mapDayLabel(day, text), day === this._mapDay, () => {
            this._mapDay = day;
            this._renderChips();
            this._showMap();
          })
        )
      );
    }
    periodRow.hidden = this._mapMode ? false : periods.length < 2;
    this._renderRegions(text);
    root.querySelector(".credits").textContent = this._data.credits || "";
    const zoomLevels = this._data.zoom_levels;
    root.querySelector(".zoom-in").disabled = this._data.zoom >= zoomLevels[zoomLevels.length - 1];
    root.querySelector(".zoom-out").disabled = this._data.zoom <= zoomLevels[0];
    const { pan_x: panX, pan_y: panY, max_pan: maxPan } = this._data;
    root.querySelector(".move-left").hidden = panX <= -maxPan;
    root.querySelector(".move-right").hidden = panX >= maxPan;
    root.querySelector(".move-up").hidden = panY <= -maxPan;
    root.querySelector(".move-down").hidden = panY >= maxPan;
    root.querySelector(".recenter").hidden = !panX && !panY;
  }

  _trackerPoint() {
    const hass = this._hass;
    if (!hass) return null;
    let entityId = this._config.tracker;
    if (!entityId) {
      // By default "my location" is the person of the user looking at the card.
      const person = Object.values(hass.states).find(
        (state) => state.entity_id.startsWith("person.") && state.attributes.user_id === hass.user?.id
      );
      entityId = person?.entity_id;
    }
    const attributes = (entityId && hass.states[entityId]?.attributes) || {};
    const { latitude, longitude } = attributes;
    return typeof latitude === "number" && typeof longitude === "number" ? { latitude, longitude } : null;
  }

  _centers() {
    const text = textFor(this._hass);
    const centers = [{ key: "location", label: this._data?.location?.name || "WetterOnline", ...this._data?.location }];
    const tracker = this._trackerPoint();
    if (tracker) centers.push({ key: "tracker", label: text.myLocation, ...tracker });
    centers.push({ key: "germany", label: text.germany, latitude: GERMANY.latitude, longitude: GERMANY.longitude });
    this._config.places.forEach((place, index) => {
      centers.push({ ...place, key: `place:${index}`, label: place.name || `${place.latitude}, ${place.longitude}` });
    });
    return centers;
  }

  _centerPoint() {
    // The WetterOnline location is the default center, so it needs no coordinates.
    if (this._center === "location") return null;
    return this._centers().find((center) => center.key === this._center) || null;
  }

  _trackerLeftCenter() {
    // Reload only once the phone is an eighth of the view away from the loaded center,
    // so GPS jitter does not reload the frames again and again.
    const tracker = this._trackerPoint();
    if (!tracker) return false;
    const { view, pan_x: panX, pan_y: panY } = this._data;
    const [x, y] = worldPixel(tracker.latitude, tracker.longitude, view.zoom);
    const centerX = view.x + (view.size / 2) * (1 - panX);
    const centerY = view.y + (view.size / 2) * (1 - panY);
    return Math.hypot(x - centerX, y - centerY) > view.size / 8;
  }

  _renderCenters() {
    const row = this.shadowRoot.querySelector(".centers");
    const centers = this._centers();
    // Without its position, e.g. without GPS, the map shows the WetterOnline location.
    const active = centers.some((center) => center.key === this._center) ? this._center : "location";
    row.hidden = centers.length < 2 || this._mapMode;
    row.replaceChildren(
      ...centers.map((center) => this._chip(center.label, center.key === active, () => this._selectCenter(center.key)))
    );
  }

  _selectCenter(key) {
    const change = { pan_x: 0, pan_y: 0 };
    // All of Germany needs the widest view; leaving that view returns to the card's zoom.
    if (key === "germany") change.zoom = GERMANY.zoom;
    else if (this._center === "germany" && this._selection.zoom === GERMANY.zoom) {
      change.zoom = this._config.zoom ?? DEFAULT_ZOOM;
    }
    this._center = key;
    this._select(change);
  }

  _renderMarkers() {
    const container = this.shadowRoot.querySelector(".markers");
    const { view, location } = this._data;
    const points = [{ ...location, color: MARKER_COLORS.location }];
    const tracker = this._trackerPoint();
    if (tracker) points.push({ ...tracker, color: MARKER_COLORS.tracker });
    if (this._center.startsWith("place:")) points.push({ ...this._centerPoint(), color: MARKER_COLORS.place });
    container.replaceChildren(
      ...points
        .map((point) => {
          const [x, y] = worldPixel(point.latitude, point.longitude, view.zoom);
          return { ...point, left: ((x - view.x) / view.size) * 100, top: ((y - view.y) / view.size) * 100 };
        })
        .filter((point) => point.left >= 0 && point.left <= 100 && point.top >= 0 && point.top <= 100)
        .map((point) => {
          const marker = document.createElement("div");
          marker.className = "marker";
          marker.style.left = `${point.left}%`;
          marker.style.top = `${point.top}%`;
          marker.style.background = point.color;
          return marker;
        })
    );
  }

  _chip(label, selected, onClick) {
    const chip = document.createElement("button");
    chip.className = selected ? "chip selected" : "chip";
    chip.textContent = label;
    chip.addEventListener("click", onClick);
    return chip;
  }

  _setMapMode(on) {
    if (on === this._mapMode) return;
    // The forecast map opens with the day the radar showed.
    if (on) this._mapDay = this._mapDayOf(this._selection.period);
    this._mapMode = on;
    this._applyMode();
    this._syncPlayback();
    if (this._data) {
      this._renderChips();
      this._renderCenters();
    }
    if (on) {
      this._showMap();
      return;
    }
    this._mapToken = (this._mapToken || 0) + 1;
    this._setStatus(...(this._radarStatus || []));
    // The temperatures were laid out while hidden.
    this._layoutTemperatures();
  }

  _applyMode() {
    const root = this.shadowRoot;
    if (!root) return;
    root.querySelector("ha-card").classList.toggle("map-mode", this._mapMode);
    root.querySelector(".viewport").classList.toggle("map-mode", this._mapMode);
  }

  _currentRegion() {
    const regions = this._data?.regions || Object.keys(TEXT.de.regions);
    if (regions.includes(this._region)) return this._region;
    return this._data?.region || "deutschland";
  }

  _renderRegions(text) {
    const row = this.shadowRoot.querySelector(".regions");
    row.hidden = !this._mapMode;
    if (!this._mapMode) return;
    const select = row.querySelector("select");
    row.querySelectorAll(".chip").forEach((chip) => chip.remove());
    row.append(...this._dayNightChips(text));
    const regions = this._data?.regions || Object.keys(TEXT.de.regions);
    if (select.options.length !== regions.length) {
      select.replaceChildren(
        ...regions.map((region) => {
          const option = document.createElement("option");
          option.value = region;
          option.textContent = text.regions[region] || region;
          return option;
        })
      );
    }
    select.value = this._currentRegion();
  }

  _dayNightChips(text) {
    const chips = [false, true].map((night) =>
      this._chip(night ? text.night : text.day, night === this._mapNight, () => {
        this._mapNight = night;
        this._renderChips();
        this._showMap();
      })
    );
    chips[0].style.marginLeft = "6px";
    return chips;
  }

  // The forecast map's day of a radar period: now and today are both today.
  _mapDayOf(period) {
    return Math.min(DAY_OFFSETS[period] ?? 0, (this._data?.map_days ?? Infinity) - 1);
  }

  // The radar period of a forecast map's day, or of the closest day among the offered ones.
  _periodOfDay(day) {
    const current = this._selection.period;
    const periods = (this._config.periods || this._data?.periods || []).filter((period) => period in DAY_OFFSETS);
    if (!periods.length) return current;
    const distance = (period) => Math.abs(DAY_OFFSETS[period] - day);
    const closest = Math.min(...periods.map(distance));
    const candidates = periods.filter((period) => distance(period) === closest);
    // Today stays now if the radar showed now; otherwise it is the whole day.
    if (candidates.includes(current)) return current;
    return candidates.find((period) => period !== "animation") || candidates[0];
  }

  _mapDayLabel(day, text) {
    if (day === 0) return text.periods.today;
    if (day === 1) return text.periods.tomorrow;
    return this._format(new Date(Date.now() + day * 86400000), { weekday: "short" }).replace(/\.$/, "");
  }

  async _showMap() {
    if (!this._hass || !this._config || !this.shadowRoot) return;
    const region = this._currentRegion();
    const key = `${region}|${this._mapDay}|${this._mapNight}`;
    const token = (this._mapToken = (this._mapToken || 0) + 1);
    let url = this._maps.get(key);
    if (!url) {
      this._setMapStatus("loading");
      try {
        const params = new URLSearchParams({ region, day: String(this._mapDay), night: this._mapNight ? "1" : "0" });
        url = await this._downloadMap(key, `${MAP_API_URL}/${encodeURIComponent(this._config.entity)}?${params}`);
      } catch (err) {
        if (token !== this._mapToken || !this._mapMode) return;
        this._setMapStatus(err.status === 404 ? "missing" : "error", err);
        if (!isLasting(err)) this._scheduleRetry();
        return;
      }
    }
    if (token !== this._mapToken || !this._mapMode) return;
    const image = this.shadowRoot.querySelector(".forecast");
    image.src = url;
    image.hidden = false;
    this._setMapStatus();
  }

  // One map downloads at a time: asking for it again waits for it, another map replaces it.
  _downloadMap(key, url) {
    if (this._mapDownload?.key === key) return this._mapDownload.promise;
    this._mapDownload?.abort();
    const download = (this._mapDownload = new Download());
    download.key = key;
    download.promise = (async () => {
      try {
        const blob = await (await download.fetch(this._hass, url)).blob();
        const objectUrl = URL.createObjectURL(blob);
        this._maps.set(key, objectUrl);
        return objectUrl;
      } finally {
        download.done();
        if (this._mapDownload === download) this._mapDownload = undefined;
      }
    })();
    return download.promise;
  }

  _setMapStatus(state, error) {
    const root = this.shadowRoot;
    const text = textFor(this._hass);
    this._mapStatus = state;
    const image = root.querySelector(".forecast");
    const shown = !image.hidden && image.src;
    root.querySelector(".viewport").classList.toggle("busy", state === "loading" && !!shown);
    root.querySelector(".spinner").hidden = state !== "loading";
    const status = root.querySelector(".status");
    if (!state || (state === "loading" && shown)) {
      status.hidden = true;
      return;
    }
    if (state !== "loading") image.hidden = true;
    status.hidden = false;
    const message = document.createElement("span");
    message.textContent =
      state === "loading"
        ? text.loading
        : state === "missing"
          ? text.mapMissing
          : error && !error.status
            ? text.offline
            : text.mapError;
    status.replaceChildren(message);
    if (state === "error") {
      if (error) console.warn("WetterOnline radar card:", error);
      const retry = document.createElement("button");
      retry.className = "chip";
      retry.textContent = text.retry;
      retry.addEventListener("click", () => this._showMap());
      status.append(retry);
    }
  }

  _temperatureChip(text) {
    const chip = this._chip(text.temperatures, this._showTemperatures, () => {
      this._showTemperatures = !this._showTemperatures;
      chip.classList.toggle("selected", this._showTemperatures);
      this._layoutTemperatures();
    });
    chip.classList.add("toggle");
    const icon = document.createElement("ha-icon");
    icon.setAttribute("icon", "mdi:thermometer");
    chip.prepend(icon);
    return chip;
  }

  _renderTemperatures() {
    const container = this.shadowRoot.querySelector(".temps");
    const { view, cities = [], city_names_on_map: namesOnMap } = this._data;
    // Largest cities first, so they keep their label where labels would overlap.
    this._temps = cities.map((city) => {
      const [x, y] = worldPixel(city.latitude, city.longitude, view.zoom);
      const label = document.createElement("div");
      label.className = "temp";
      label.style.left = `${((x - view.x) / view.size) * 100}%`;
      label.style.top = `${((y - view.y) / view.size) * 100}%`;
      if (!namesOnMap) {
        const name = document.createElement("span");
        name.className = "name";
        name.textContent = city.name;
        label.append(name);
      }
      const value = document.createElement("span");
      label.append(value);
      return { id: city.id, label, value };
    });
    container.replaceChildren(...this._temps.map((temp) => temp.label));
    this._layoutTemperatures();
  }

  _layoutTemperatures() {
    const container = this.shadowRoot?.querySelector(".temps");
    if (!container) return;
    container.hidden = !this._showTemperatures;
    const temps = this._temps || [];
    this._tempsWidth = container.offsetWidth;
    if (!this._showTemperatures || !this._tempsWidth) return;
    // Show every label, then hide those overlapping a larger city's label.
    this._updateTemperatures();
    temps.forEach((temp) => (temp.label.style.visibility = ""));
    const placed = [];
    for (const temp of temps) {
      if (temp.label.hidden) continue;
      const box = temp.label.getBoundingClientRect();
      const overlaps = placed.some(
        (other) =>
          box.left < other.right + 2 && other.left < box.right + 2 && box.top < other.bottom && other.top < box.bottom
      );
      if (overlaps) temp.label.style.visibility = "hidden";
      else placed.push(box);
    }
  }

  _updateTemperatures() {
    const values = this._frames[this._index]?.temperatures || {};
    for (const temp of this._temps || []) {
      const value = values[temp.id];
      temp.label.hidden = value === undefined;
      if (value !== undefined) temp.value.textContent = `${value}°`;
    }
  }

  _periodLabel(period, text) {
    if (text.periods[period]) return text.periods[period];
    const day = new Date(Date.now() + DAY_OFFSETS[period] * 86400000);
    return this._format(day, { weekday: "short" }).replace(/\.$/, "");
  }

  _renderTimeline() {
    const root = this.shadowRoot;
    const text = textFor(this._hass);
    const input = root.querySelector("input");
    const last = Math.max(this._frames.length - 1, 0);
    input.max = String(last);
    input.disabled = last === 0;
    const ticks = root.querySelector(".ticks");
    ticks.replaceChildren();
    const nowPosition = this._nowPosition();
    const nowMark = root.querySelector(".now-mark");
    const percent = (index) => (last ? (index / last) * 100 : 0);
    nowMark.hidden = nowPosition === null;
    if (nowPosition !== null) {
      // The range thumb travels between half a thumb width from each edge.
      nowMark.style.left = `calc(9px + (100% - 18px) * ${percent(nowPosition) / 100})`;
      const label = document.createElement("span");
      label.className = "now";
      label.textContent = text.now;
      label.style.left = `${percent(nowPosition)}%`;
      ticks.append(label);
    }
    const times = this._frames.map((frame) => frame.time);
    if (times.length < 2 || times.some((time) => !time)) return;
    const hours = (times[times.length - 1] - times[0]) / 3600000;
    const interval = hours <= 4 ? 1 : hours <= 12 ? 3 : 6;
    // Labels are about 32 px wide; skip ticks that would touch the now label.
    const minGap = (38 / (ticks.clientWidth || 200)) * 100;
    times.forEach((time, index) => {
      const { hour, minute } = this._clock(time);
      if (minute !== 0 || hour % interval !== 0) return;
      if (nowPosition !== null && Math.abs(percent(index) - percent(nowPosition)) < minGap) return;
      const label = document.createElement("span");
      label.textContent = `${String(hour).padStart(2, "0")}:00`;
      label.style.left = `${percent(index)}%`;
      ticks.append(label);
    });
  }

  _show(index) {
    if (!this._frames.length) return;
    this._index = index;
    const root = this.shadowRoot;
    const frame = this._frames[index];
    root.querySelector("img").src = frame.url;
    root.querySelector("input").value = String(index);
    const time = root.querySelector(".time");
    time.hidden = !frame.time;
    if (frame.time) {
      const weekday = this._format(frame.time, { weekday: "short" }).replace(/\.$/, "");
      const clock = this._format(frame.time, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
      root.querySelector(".label").textContent = `${weekday} ${clock}`;
    }
    const nowPosition = this._nowPosition();
    root.querySelector(".badge").hidden = nowPosition === null || Math.round(nowPosition) !== index;
    if (this._showTemperatures) this._updateTemperatures();
    this._update();
  }

  _update() {
    const text = textFor(this._hass);
    const play = this.shadowRoot.querySelector(".play");
    play.title = this._playing ? text.pause : text.play;
    play.querySelector("ha-icon").setAttribute("icon", this._playing ? "mdi:pause" : "mdi:play");
    play.disabled = this._frames.length < 2;
  }

  _clock(date) {
    const parts = new Intl.DateTimeFormat("en", {
      timeZone: this._hass?.config?.time_zone,
      hour: "numeric",
      minute: "numeric",
      hourCycle: "h23",
    }).formatToParts(date);
    const part = (type) => Number(parts.find((item) => item.type === type)?.value);
    return { hour: part("hour"), minute: part("minute") };
  }

  _format(date, options) {
    return new Intl.DateTimeFormat(this._hass?.locale?.language || this._hass?.language || "en", {
      timeZone: this._hass?.config?.time_zone,
      ...options,
    }).format(date);
  }

  _step(delta) {
    if (!this._frames.length) return;
    this._pause();
    const count = this._frames.length;
    this._show((this._index + delta + count) % count);
  }

  _pause() {
    if (this._playing) {
      this._playing = false;
      this._syncPlayback();
    }
  }

  _syncPlayback() {
    clearInterval(this._playTimer);
    this._playTimer = undefined;
    if (this._playing && this.isConnected && this._frames.length > 1 && !this._mapMode) {
      this._playTimer = setInterval(
        () => this._show((this._index + 1) % this._frames.length),
        Number(this._config.frame_duration) || 1000
      );
    }
    if (this.shadowRoot && this._config) this._update();
  }

  _select(change) {
    this._selection = { ...this._selection, ...change };
    // Show the choice at once; on a slow connection its frames take a while.
    if (this._data) {
      this._renderChips();
      this._renderCenters();
    }
    this._load();
  }

  _zoom(delta) {
    const change = this._zoomed(delta);
    if (change) this._select(change);
  }

  _move(dx, dy) {
    const change = this._moved(dx, dy);
    if (change) this._select(change);
  }

  _zoomed(delta) {
    const levels = this._data?.zoom_levels || [];
    const next = levels[levels.indexOf(this._data?.zoom) + delta];
    if (next === undefined) return null;
    // Keep roughly the same section: one step is half a view, which doubles per level.
    const maxPan = 2 ** (next - levels[0]) - 1;
    const scale = (pan) => Math.max(-maxPan, Math.min(maxPan, delta > 0 ? pan * 2 : Math.round(pan / 2)));
    return { zoom: next, pan_x: scale(this._data.pan_x), pan_y: scale(this._data.pan_y) };
  }

  _moved(dx, dy) {
    const { pan_x: panX, pan_y: panY, max_pan: maxPan } = this._data || {};
    if (maxPan === undefined) return null;
    const [x, y] = [panX + dx, panY + dy];
    return Math.abs(x) <= maxPan && Math.abs(y) <= maxPan ? { pan_x: x, pan_y: y } : null;
  }
}

// Home Assistant replaces window.customElements with its own registry while it starts.
// The integration loads this file early, so define the card only once Home Assistant
// is defined; otherwise the card would end up in the replaced registry.
const define = () => {
  if (!window.customElements.get("wetteronline-radar-card")) {
    window.customElements.define("wetteronline-radar-card", WetterOnlineRadarCard);
  }
};
if (window.customElements.get("home-assistant")) {
  define();
} else {
  window.customElements.whenDefined("home-assistant").then(define);
}
window.customCards = window.customCards || [];
window.customCards.push({
  type: "wetteronline-radar-card",
  name: "WetterOnline Radar",
  description: "Weather, rain, and cloud radar of the WetterOnline integration with day selection, pause, zoom, and your location.",
  preview: false,
  documentationURL: "https://github.com/GLG9/home-assistant-wetteronline",
});
