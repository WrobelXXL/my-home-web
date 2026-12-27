// Karte für Home Assistant: zeigt das Haus durchsichtig auf dem Dashboard, ein Klick zeigt es groß.
// In Home Assistant als Ressource "http://<Adresse dieser Seite>/karte.js" (JavaScript-Modul) eintragen,
// danach gibt es die Karte "Mein Haus" zur Auswahl. Wetter und Sonne kommen aus Home Assistant, ein Klick auf eine
// Kamera am Haus zeigt ihr Livebild. Das läuft ganz in Home Assistant, diese Seite bekommt davon nichts mit.
const SEITE = new URL("karte", import.meta.url);
const KAMERAS = { 1: "Kamera am Haus", 2: "Kamera am Carport" };
const RUHIG = matchMedia("(prefers-reduced-motion: reduce)");

// color-scheme muss zur Seite passen, sonst malt der Browser einen weißen Grund
const STIL = `
  :host { display: block; }
  iframe { display: block; width: 100%; aspect-ratio: 2400 / 1680; border: 0; background: none; color-scheme: light; }
  dialog { position: fixed; inset: 0; width: 100vw; height: 100dvh; max-width: none; max-height: none; margin: 0; padding: 0;
    border: 0; background: none; overflow: hidden; cursor: pointer; }
  .buehne { position: absolute; inset: 0; }
  dialog::backdrop { background: rgb(8 11 16 / .9); }
  dialog.hell::backdrop { background: rgb(240 243 246 / .94); }
  dialog iframe { position: absolute; left: 50%; top: 50%; translate: -50% -50%; width: min(96vw, calc(94dvh * 2400 / 1680)); }
  /* Hochkant ist kaum Platz: Das Haus liegt quer und füllt so das Handy */
  @media (orientation: portrait) and (max-width: 600px) {
    dialog iframe { width: min(94dvh, calc(96vw * 2400 / 1680)); rotate: 90deg; }
  }
  .kamera { display: grid; place-items: center; }
  .kamera:not([open]) { display: none; }
  .kamera[open] { animation: auf .28s cubic-bezier(.2, .8, .2, 1); }
  @keyframes auf { from { opacity: 0; transform: scale(.94); } }
  @media (prefers-reduced-motion: reduce) { .kamera[open] { animation: none; } }
  .fenster { width: min(94vw, calc(84dvh * 16 / 9), 1500px); cursor: default; color: #f2f5f6; background: #0c1014; border-radius: 18px;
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
    if (!this._klein) {
      this.attachShadow({ mode: "open" }).innerHTML = `<style>${STIL}</style><iframe title="Mein Haus"></iframe>
        <dialog aria-label="Mein Haus"><div class="buehne"></div></dialog>
        <dialog class="kamera"><div class="fenster"><div class="kopf"><i></i><b></b><button type="button" aria-label="Schließen">×</button></div><div class="film"></div></div></dialog>`;
      this._klein = this.shadowRoot.querySelector("iframe");
      this._klein.src = SEITE.href;
      this._dialog = this.shadowRoot.querySelector("dialog");
      this._buehne = this._dialog.firstElementChild;
      this._dialog.addEventListener("click", () => this._schliesse());              // Klick neben das Haus
      this._dialog.addEventListener("cancel", (e) => { e.preventDefault(); this._schliesse(); });   // Escape
      this._kino = this.shadowRoot.querySelector(".kamera");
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
      this._dialog.classList.toggle("hell", !lage.dunkel);
      this._sende(this._klein);
      this._sende(this._gross);
    }
  }

  connectedCallback() {
    this._post = (e) => {
      if (e.origin !== SEITE.origin || !e.source) return;
      const rahmen = [this._klein, this._gross].find((r) => r?.contentWindow === e.source);
      if (!rahmen) return;
      if (e.data?.haus === "bereit") { rahmen.bereit = true; this._sende(rahmen); }
      if (e.data?.haus === "kamera" && KAMERAS[e.data.nr]) this._zeigeKamera(e.data.nr);
      if (e.data?.haus === "klick") rahmen === this._gross ? this._schliesse() : this._oeffne();
    };
    window.addEventListener("message", this._post);
  }

  disconnectedCallback() {
    window.removeEventListener("message", this._post);
    if (this._klein) this._klein.bereit = false;
    if (this._kino?.open) this._kino.close();
    this._filmAus();
    this._raeumeAuf();
  }

  _sende(rahmen) {
    if (rahmen?.bereit) {
      rahmen.contentWindow?.postMessage({ haus: "thema", ...this._lage, gross: rahmen === this._gross }, SEITE.origin);
    }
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

  // ---------- Große Ansicht ----------

  _oeffne() {
    if (this._dialog.open) return;
    this._gross = Object.assign(document.createElement("iframe"), { title: "Mein Haus groß", src: SEITE.href });
    this._buehne.append(this._gross);
    this._dialog.showModal();
    this._gross.focus();                                                             // damit Escape auch im Rahmen ankommt
    this._bewege(false);
    this._klein.style.visibility = "hidden";                                         // sonst scheint es hinter dem großen durch
  }

  async _schliesse() {
    if (!this._dialog.open || this._geht) return;
    this._geht = true;
    await this._bewege(true);
    this._raeumeAuf();
  }

  _raeumeAuf() {
    this._geht = false;
    if (this._dialog?.open) this._dialog.close();
    if (this._klein) this._klein.style.visibility = "";
    this._gross?.remove();
    this._gross = null;
  }

  /** Lässt das Haus aus der Karte heraus wachsen und wieder dorthin zurück */
  _bewege(zurueck) {
    const von = this._klein.getBoundingClientRect(), nach = this._gross.getBoundingClientRect();
    const x = von.x + von.width / 2 - innerWidth / 2, y = von.y + von.height / 2 - innerHeight / 2;
    const optionen = { duration: RUHIG.matches ? 0 : 320, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "both",
      direction: zurueck ? "reverse" : "normal" };
    this._dialog.animate([{ opacity: 0 }, { opacity: 1 }], { ...optionen, pseudoElement: "::backdrop" });
    return this._buehne.animate([
      { transform: `translate(${x}px, ${y}px) scale(${von.width / nach.width})`, opacity: 0 },
      { opacity: 1, offset: .4 }, { transform: "none", opacity: 1 },
    ], optionen).finished.catch(() => {});
  }
}

if (!customElements.get("mein-haus-karte")) {
  customElements.define("mein-haus-karte", MeinHausKarte);
  (window.customCards ??= []).push({
    type: "mein-haus-karte", name: "Mein Haus", description: "Solar, Batterie, Netz und Auto am Haus",
  });
}
