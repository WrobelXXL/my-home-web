// Karte für Home Assistant: zeigt das Haus durchsichtig auf dem Dashboard.
// In Home Assistant als Ressource "http://<Adresse dieser Seite>/karte.js" (JavaScript-Modul) eintragen,
// danach gibt es die Karte "Mein Haus" zur Auswahl. Wetter und Sonne kommen aus Home Assistant. Ein Klick auf
// ein Gerät öffnet seine Statistik, einer aufs Wetter die Vorhersage (Seite karte/details). Ein Klick auf eine Kamera zeigt
// ihr Livebild, das läuft ganz in Home Assistant, diese Seite bekommt davon nichts mit.
const SEITE = new URL("karte", import.meta.url);
const DETAILS = new URL("karte/details", import.meta.url);
const FENSTER = { solar: "Solaranlage", wechselrichter: "Wechselrichter", batterie: "Batterie", wallbox: "Wallbox", auto: "BMW iX3", wetter: "Wetter" };
const KAMERAS = { 1: "Kamera am Haus", 2: "Kamera am Carport" };

// color-scheme muss zur Seite passen, sonst malt der Browser einen weißen Grund
const STIL = `
  :host { display: block; }
  iframe { display: block; width: 100%; border: 0; background: none; color-scheme: light; }
  .haus { aspect-ratio: 2400 / 1680; }
  dialog { position: fixed; inset: 0; width: 100vw; height: 100dvh; max-width: none; max-height: none; margin: 0; padding: 0;
    border: 0; background: none; overflow: hidden; place-items: center; }
  dialog[open] { display: grid; animation: auf .28s cubic-bezier(.2, .8, .2, 1); }
  dialog::backdrop { background: rgb(8 11 16 / .9); }
  @keyframes auf { from { opacity: 0; transform: scale(.94); } }
  @media (prefers-reduced-motion: reduce) { dialog[open] { animation: none; } .blatt, .blatt iframe { transition: none; } }
  .blatt { position: relative; width: min(560px, 100vw); height: min(var(--hoch, 620px), 92dvh); background: #fff; border-radius: 26px; overflow: hidden;
    box-shadow: 0 24px 80px rgb(0 0 0 / .4); transition: height .25s cubic-bezier(.2, .8, .2, 1); }
  .blatt.dunkel { background: #17191d; } .blatt.wetter { width: min(720px, 100vw); background: #35506f; }
  .blatt iframe { height: 100%; opacity: 0; transition: opacity .2s; } .blatt.da iframe { opacity: 1; }
  .statistik::backdrop { background: rgb(8 12 18 / .55); }
  .zu { position: absolute; right: 14px; top: 14px; width: 40px; height: 40px; border: 0; border-radius: 50%; background: rgb(128 140 148 / .22); color: #1b2226; cursor: pointer; }
  .dunkel .zu, .wetter .zu { color: #fff; } .wetter .zu { background: rgb(20 36 62 / .42); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); } .zu:focus-visible { outline: 2px solid #1397e0; }
  .zu::before, .zu::after { content: ""; position: absolute; left: 12px; right: 12px; top: 19px; height: 2px; border-radius: 2px; background: currentColor; rotate: 45deg; }
  .zu::after { rotate: -45deg; }
  @media (max-width: 600px) { .statistik { place-items: end center; } .blatt { border-radius: 26px 26px 0 0; } }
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
      this.attachShadow({ mode: "open" }).innerHTML = `<style>${STIL}</style><iframe class="haus" title="Mein Haus"></iframe>
        <dialog><div class="fenster"><div class="kopf"><i></i><b></b><button type="button" aria-label="Schließen">×</button></div><div class="film"></div></div></dialog>
        <dialog class="statistik"><div class="blatt"><button type="button" class="zu" aria-label="Schließen"></button></div></dialog>`;
      this._rahmen = this.shadowRoot.querySelector("iframe");
      this._rahmen.src = SEITE.href;
      this._kino = this.shadowRoot.querySelector("dialog");
      this._kino.addEventListener("click", (e) => { if (e.target === this._kino || e.target.closest(".kopf button")) this._kino.close(); });
      this._kino.addEventListener("close", () => this._filmAus());
      this._statistik = this.shadowRoot.querySelector(".statistik");
      this._statistik.addEventListener("click", (e) => { if (e.target === this._statistik || e.target.closest(".zu")) this._statistik.close(); });
      this._statistik.addEventListener("close", () => this._detailsAus());
    }
    const sonne = hass.states?.["sun.sun"]?.attributes;
    const wetter = this._wetter = this._config?.wetter || Object.keys(hass.states ?? {}).find((e) => e.startsWith("weather."));
    const lage = {
      dunkel: !!hass.themes?.darkMode, wetter: hass.states?.[wetter]?.state ?? null,
      temperatur: hass.states?.[wetter]?.attributes.temperature ?? null,
      sonne: sonne?.elevation ?? null, steigt: sonne?.rising ?? null,
    };
    if (JSON.stringify(lage) !== JSON.stringify(this._lage)) {                       // hass kommt bei jeder Kleinigkeit neu
      this._lage = lage;
      this._sende();
      this._sendeVorhersage();
    }
  }

  connectedCallback() {
    this._post = (e) => {
      if (e.origin !== SEITE.origin || !e.source) return;
      const { haus, ziel, px } = e.data ?? {};
      if (e.source === this._rahmen?.contentWindow) {
        if (haus === "bereit") { this._bereit = true; this._sende(); }
        if (haus !== "ziel") return;
        if (ziel === "kamera1" || ziel === "kamera2") this._zeigeKamera(Number(ziel.slice(-1)));
        else if (Object.hasOwn(FENSTER, ziel)) this._zeigeDetails(ziel);
      } else if (e.source === this._details?.contentWindow) {
        if (haus === "bereit") { this._detailsBereit = true; this._sende(); this._sendeVorhersage(); }
        if (haus === "hoehe" && px > 0) { const b = this._details.parentElement; b.style.setProperty("--hoch", `${Math.min(Number(px), 5000)}px`); b.classList.add("da"); }
        if (haus === "zu") this._statistik.close();
      }
    };
    window.addEventListener("message", this._post);
  }

  disconnectedCallback() {
    window.removeEventListener("message", this._post);
    this._bereit = false;
    if (this._kino?.open) this._kino.close();
    this._filmAus();
    if (this._statistik?.open) this._statistik.close();
    this._detailsAus();
  }

  _sende() {
    if (this._bereit) this._rahmen.contentWindow?.postMessage({ haus: "thema", ...this._lage }, SEITE.origin);
    if (this._detailsBereit) this._details?.contentWindow?.postMessage({ haus: "thema", ...this._lage }, SEITE.origin);
  }

  // ---------- Statistik und Wetter ----------

  _zeigeDetails(art) {
    if (this._statistik.open || this._kino.open) return;
    const blatt = this._statistik.firstElementChild, rahmen = document.createElement("iframe");
    blatt.className = `blatt${art === "wetter" ? " wetter" : ""}${this._lage.dunkel ? " dunkel" : ""}`;
    blatt.style.removeProperty("--hoch");
    this._statistik.setAttribute("aria-label", FENSTER[art]);
    rahmen.title = FENSTER[art];
    rahmen.src = `${DETAILS.href}?art=${art}`;
    this._details = rahmen;
    blatt.prepend(rahmen);
    this._statistik.showModal();
    if (art === "wetter") this._holeVorhersage();
  }

  _detailsAus() {
    this._details?.remove();
    this._details = null;
    this._detailsBereit = false;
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
    if (!this._detailsBereit || !v?.hourly || !v.daily || !jetzt) return;
    this._details.contentWindow?.postMessage({ haus: "vorhersage", vorhersage: {
      jetzt: JSON.parse(JSON.stringify(jetzt)), stunden: v.hourly, tage: v.daily, auf: sonne?.next_rising ?? null, unter: sonne?.next_setting ?? null,
    } }, SEITE.origin);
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
    if (this._kino.open || this._statistik.open) return;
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
    type: "mein-haus-karte", name: "Mein Haus", description: "Solar, Batterie, Netz, Auto und Wetter am Haus",
  });
}
