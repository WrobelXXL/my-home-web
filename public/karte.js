// Karte für Home Assistant: zeigt das Haus durchsichtig auf dem Dashboard.
// In Home Assistant als Ressource "http://<Adresse dieser Seite>/karte.js" (JavaScript-Modul) eintragen,
// danach gibt es die Karten "Mein Haus", "Meine Räume" (karten/raeume.js) und "Mein Server" (karten/server.js) zur Auswahl. Wetter und Sonne kommen aus Home Assistant. Ein Klick auf
// ein Gerät öffnet seine Statistik, einer aufs Wetter die Vorhersage (Seite karte/details). Ein Klick auf eine Kamera zeigt
// ihr Livebild, das läuft ganz in Home Assistant, diese Seite bekommt davon nichts mit.
import { Blatt, SEITE, STIL as BLATT, thema } from "./karten/blatt.js";
import { Kino, STIL as KINO } from "./karten/kamera.js";
import "./karten/raeume.js";
import "./karten/server.js";

const FENSTER = { solar: "Solaranlage", wechselrichter: "Wechselrichter", batterie: "Batterie", wallbox: "Wallbox", auto: "BMW iX3", wetter: "Wetter", energie: "Energie" };
const KAMERAS = { 1: "Kamera am Haus", 2: "Kamera am Carport" };

// color-scheme muss zur Seite passen, sonst malt der Browser einen weißen Grund
const STIL = `:host { display: block; } .haus { display: block; width: 100%; border: 0; background: none; color-scheme: light; aspect-ratio: 2400 / 1680; } ${BLATT} ${KINO}`;

class MeinHausKarte extends HTMLElement {
  setConfig(config) { this._config = config; }
  getCardSize() { return 6; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
  static getStubConfig() { return {}; }
  static getConfigForm() {
    const namen = { cam1: "Kamera am Haus", cam2: "Kamera am Carport", wetter: "Wetter" };
    return {
      schema: [
        { name: "cam1", selector: { entity: { domain: "camera" } } },
        { name: "cam2", selector: { entity: { domain: "camera" } } },
        { name: "wetter", selector: { entity: { domain: "weather" } } },
      ],
      computeLabel: (feld) => namen[feld.name],
      computeHelper: (feld) => (feld.name === "wetter" ? "Leer: das erste Wetter in Home Assistant" : `Leer: die Kamera mit dem Namen ${feld.name}`),
    };
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._rahmen) {
      this.attachShadow({ mode: "open" }).innerHTML = `<style>${STIL}</style><iframe class="haus" title="Mein Haus" scrolling="no"></iframe>`;
      this._rahmen = this.shadowRoot.querySelector("iframe");
      this._rahmen.src = SEITE.href.replace(/\/$/, "");
      this._kino = new Kino(this.shadowRoot);
      this._blatt = new Blatt(this.shadowRoot, { nachricht: (d) => { if (d.haus === "bereit") { this._blatt.sende({ haus: "batterie", schild: JSON.parse(JSON.stringify(this._config?.batterie ?? {})) }); this._sende(); this._sendeVorhersage(); } }, zu: () => this._ohneVorhersage() });
    }
    this._kino.hass = hass;
    this._wetter = this._config?.wetter || Object.keys(hass.states ?? {}).find((e) => e.startsWith("weather."));
    const lage = thema(hass, this._wetter);
    if (JSON.stringify(lage) !== JSON.stringify(this._lage)) {                       // hass kommt bei jeder Kleinigkeit neu
      this._lage = lage;
      this._sende();
      this._sendeVorhersage();
    }
  }

  connectedCallback() {
    this._post = (e) => {
      if (e.origin !== SEITE.origin || !e.source || this._blatt?.post(e) || e.source !== this._rahmen?.contentWindow) return;
      const { haus, ziel } = e.data ?? {};
      if (haus === "bereit") { this._bereit = true; this._sende(); }
      if (haus !== "ziel" || this._kino.offen || this._blatt.offen) return;
      if (ziel === "kamera1" || ziel === "kamera2") this._zeigeKamera(Number(ziel.slice(-1)));
      else if (Object.hasOwn(FENSTER, ziel)) {
        this._blatt.zeige(ziel, FENSTER[ziel], this._lage.dunkel);
        if (ziel === "wetter") this._holeVorhersage();
      }
    };
    window.addEventListener("message", this._post);
  }

  disconnectedCallback() {
    window.removeEventListener("message", this._post);
    this._bereit = false;
    this._kino?.schliesse();
    this._blatt?.schliesse();
    this._ohneVorhersage();
  }

  _sende() {
    if (this._bereit) this._rahmen.contentWindow?.postMessage(this._lage, SEITE.origin);
    this._blatt.sende(this._lage);
  }

  // ---------- Wetter ----------

  _ohneVorhersage() {
    this._abos?.forEach((abo) => abo.then((ab) => ab?.()).catch(() => {}));
    this._abos = this._vorhersage = null;
  }

  /** Nur solange das Wetterfenster offen ist */
  _holeVorhersage() {
    const kann = this._hass.states[this._wetter]?.attributes.supported_features ?? 0, vorhersage = this._vorhersage = { hourly: kann & 2 ? null : [], daily: kann & 1 ? null : [] };
    this._abos = Object.keys(vorhersage).filter((art) => !vorhersage[art]).map((art) => {
      const da = (liste) => { if (this._vorhersage === vorhersage) { vorhersage[art] = liste ?? []; this._sendeVorhersage(); } };
      return this._hass.connection.subscribeMessage((n) => da(n.forecast), { type: "weather/subscribe_forecast", forecast_type: art, entity_id: this._wetter })
        .catch(() => da([]));
    });
  }

  _sendeVorhersage() {
    const v = this._vorhersage, jetzt = this._hass.states[this._wetter]?.attributes, sonne = this._hass.states["sun.sun"]?.attributes;
    if (!v?.hourly || !v.daily || !jetzt) return;
    this._blatt.sende({ haus: "vorhersage", vorhersage: {
      jetzt: JSON.parse(JSON.stringify(jetzt)), stunden: v.hourly, tage: v.daily, auf: sonne?.next_rising ?? null, unter: sonne?.next_setting ?? null,
    } });
  }

  // ---------- Kameras ----------

  /** Die eingestellte Kamera, sonst eine, die cam1 oder cam2 heißt */
  _findeKamera(nr) {
    const fest = this._config?.[`cam${nr}`];
    if (fest) return fest;
    const name = new RegExp(`(^|[^a-z])cam[ _-]?0?${nr}(?!\\d)`, "i");
    const passend = Object.values(this._hass.states).filter((s) => s.entity_id.startsWith("camera.")
      && (name.test(s.entity_id.slice(7)) || name.test(s.attributes.friendly_name ?? "")));
    const rang = (s) => (/snapshot|schnappschuss|standbild/i.test(s.entity_id + s.attributes.friendly_name) ? 2 : s.state === "unavailable" ? 1 : 0);
    return passend.sort((a, b) => rang(a) - rang(b))[0]?.entity_id;
  }

  _zeigeKamera(nr) {
    this._kino.zeige(this._findeKamera(nr), KAMERAS[nr], `<p>Home Assistant kennt diese Kamera noch nicht. Füge sie mit der Integration
      <a href="/config/integrations/dashboard/add?domain=reolink">Reolink</a> hinzu und nenne sie cam${nr}. Heißt sie anders,
      wähle sie in den Einstellungen dieser Karte aus.</p>`);
  }
}

if (!customElements.get("mein-haus-karte")) {
  customElements.define("mein-haus-karte", MeinHausKarte);
  (window.customCards ??= []).push({
    type: "mein-haus-karte", name: "Mein Haus", description: "Solar, Batterie, Netz, Auto und Wetter am Haus",
  });
}
