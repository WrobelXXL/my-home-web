// Karte für Home Assistant: zeigt das Haus durchsichtig auf dem Dashboard.
// In Home Assistant als Ressource "http://<Adresse dieser Seite>/karte.js" (JavaScript-Modul) eintragen,
// danach gibt es die Karte "Mein Haus" zur Auswahl. Wetter und Sonne kommen aus Home Assistant, ein Klick auf eine
// Kamera am Haus zeigt ihr Livebild. Das läuft ganz in Home Assistant, diese Seite bekommt davon nichts mit.
const SEITE = new URL("karte", import.meta.url);
const KAMERAS = { 1: "Kamera am Haus", 2: "Kamera am Carport" };

// color-scheme muss zur Seite passen, sonst malt der Browser einen weißen Grund
const STIL = `
  :host { display: block; }
  iframe { display: block; width: 100%; aspect-ratio: 2400 / 1680; border: 0; background: none; color-scheme: light; }
  dialog { position: fixed; inset: 0; width: 100vw; height: 100dvh; max-width: none; max-height: none; margin: 0; padding: 0;
    border: 0; background: none; overflow: hidden; place-items: center; }
  dialog[open] { display: grid; animation: auf .28s cubic-bezier(.2, .8, .2, 1); }
  dialog::backdrop { background: rgb(8 11 16 / .9); }
  @keyframes auf { from { opacity: 0; transform: scale(.94); } }
  @media (prefers-reduced-motion: reduce) { dialog[open] { animation: none; } }
  .fenster { width: min(94vw, calc(84dvh * 16 / 9), 1500px); color: #f2f5f6; background: #0c1014; border-radius: 18px;
    overflow: hidden; box-shadow: 0 24px 70px rgb(0 0 0 / .5); font: 500 16px/1.4 var(--ha-font-family-body, system-ui, sans-serif); }
  .kopf { display: flex; align-items: center; gap: 10px; padding: 8px 8px 8px 18px; }
  .kopf i { width: 9px; height: 9px; border-radius: 50%; background: #ff3b30; }
  .kopf i[hidden] { display: none; }
  .kopf b { flex: 1; font-weight: 600; }
  .kopf button { width: 44px; height: 44px; border: 0; border-radius: 50%; background: none; color: inherit; font-size: 26px; line-height: 1; cursor: pointer; }
  .kopf button:focus-visible { outline: 2px solid #6cc8ff; outline-offset: -5px; }
  .kopf button:hover { background: rgb(255 255 255 / .1); }
  .film { min-height: 120px; --ha-card-border-radius: 0; --ha-card-border-width: 0; --ha-card-box-shadow: none; --ha-card-background: #0c1014; }
  .film p { margin: 0; padding: 14px 18px 24px; max-width: 60ch; font-weight: 400; }
  .film a { color: #6cc8ff; }`;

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
    if (this._film) this._film.hass = hass;
    if (!this._rahmen) {
      this.attachShadow({ mode: "open" }).innerHTML = `<style>${STIL}</style><iframe title="Mein Haus"></iframe>
        <dialog><div class="fenster"><div class="kopf"><i></i><b></b><button type="button" aria-label="Schließen">×</button></div><div class="film"></div></div></dialog>`;
      this._rahmen = this.shadowRoot.querySelector("iframe");
      this._rahmen.src = SEITE.href;
      this._kino = this.shadowRoot.querySelector("dialog");
      this._kino.addEventListener("click", (e) => { if (e.target === this._kino || e.target.closest(".kopf button")) this._kino.close(); });
      this._kino.addEventListener("close", () => this._filmAus());
    }
    const sonne = hass.states?.["sun.sun"]?.attributes;
    const wetter = this._config?.wetter || Object.keys(hass.states ?? {}).find((e) => e.startsWith("weather."));
    const lage = {
      dunkel: !!hass.themes?.darkMode, wetter: hass.states?.[wetter]?.state ?? null,
      sonne: sonne?.elevation ?? null, steigt: sonne?.rising ?? null,
    };
    if (JSON.stringify(lage) !== JSON.stringify(this._lage)) {                       // hass kommt bei jeder Kleinigkeit neu
      this._lage = lage;
      this._sende();
    }
  }

  connectedCallback() {
    this._post = (e) => {
      if (e.origin !== SEITE.origin || !e.source || e.source !== this._rahmen?.contentWindow) return;
      if (e.data?.haus === "bereit") { this._bereit = true; this._sende(); }
      if (e.data?.haus === "kamera" && KAMERAS[e.data.nr]) this._zeigeKamera(e.data.nr);
    };
    window.addEventListener("message", this._post);
  }

  disconnectedCallback() {
    window.removeEventListener("message", this._post);
    this._bereit = false;
    if (this._kino?.open) this._kino.close();
    this._filmAus();
  }

  _sende() {
    if (this._bereit) this._rahmen.contentWindow?.postMessage({ haus: "thema", ...this._lage }, SEITE.origin);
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

  async _zeigeKamera(nr) {
    if (this._kino.open) return;
    const kamera = this._findeKamera(nr), film = this._kino.querySelector(".film");
    this._kino.setAttribute("aria-label", KAMERAS[nr]);
    this._kino.querySelector("b").textContent = KAMERAS[nr];
    this._kino.querySelector("i").hidden = !kamera;
    if (!kamera) {
      film.innerHTML = `<p>Home Assistant kennt diese Kamera noch nicht. Füge sie mit der Integration
        <a href="/config/integrations/dashboard/add?domain=reolink">Reolink</a> hinzu und nenne sie cam${nr}. Heißt sie anders,
        wähle sie in den Einstellungen dieser Karte aus.</p>`;
      this._kino.showModal();
      return;
    }
    film.replaceChildren();
    this._kino.showModal();
    const helfer = await window.loadCardHelpers();
    if (!this._kino.open) return;
    this._film = helfer.createCardElement({ type: "picture-entity", entity: kamera, camera_view: "live", show_name: false, show_state: false,
      tap_action: { action: "none" }, hold_action: { action: "none" } });
    this._film.hass = this._hass;
    film.append(this._film);
  }

  _filmAus() {
    this._film?.remove();                                                             // beendet auch den Stream
    this._film = null;
  }
}

if (!customElements.get("mein-haus-karte")) {
  customElements.define("mein-haus-karte", MeinHausKarte);
  (window.customCards ??= []).push({
    type: "mein-haus-karte", name: "Mein Haus", description: "Solar, Batterie, Netz und Auto am Haus",
  });
}
