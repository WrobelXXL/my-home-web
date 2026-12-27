// Karte für Home Assistant: zeigt das Haus durchsichtig auf dem Dashboard, ein Klick zeigt es groß.
// In Home Assistant als Ressource "http://<Adresse dieser Seite>/karte.js" (JavaScript-Modul) eintragen,
// danach gibt es die Karte "Mein Haus" zur Auswahl.
const SEITE = new URL("karte", import.meta.url);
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
  }`;

class MeinHausKarte extends HTMLElement {
  setConfig(config) { this._config = config; }
  getCardSize() { return 6; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
  static getStubConfig() { return {}; }

  set hass(hass) {
    const dunkel = !!hass.themes?.darkMode;
    if (!this._klein) {
      this.attachShadow({ mode: "open" }).innerHTML = `<style>${STIL}</style><iframe title="Mein Haus"></iframe>
        <dialog aria-label="Mein Haus"><div class="buehne"></div></dialog>`;
      this._klein = this.shadowRoot.querySelector("iframe");
      this._klein.src = SEITE.href;
      this._dialog = this.shadowRoot.querySelector("dialog");
      this._buehne = this._dialog.firstElementChild;
      this._dialog.addEventListener("click", () => this._schliesse());              // Klick neben das Haus
      this._dialog.addEventListener("cancel", (e) => { e.preventDefault(); this._schliesse(); });   // Escape
    }
    if (dunkel !== this._dunkel) {
      this._dunkel = dunkel;
      this._dialog.classList.toggle("hell", !dunkel);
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
      if (e.data?.haus === "klick") rahmen === this._gross ? this._schliesse() : this._oeffne();
    };
    window.addEventListener("message", this._post);
  }

  disconnectedCallback() {
    window.removeEventListener("message", this._post);
    if (this._klein) this._klein.bereit = false;
    this._raeumeAuf();
  }

  _sende(rahmen) {
    if (rahmen?.bereit) {
      rahmen.contentWindow?.postMessage({ haus: "thema", dunkel: this._dunkel, gross: rahmen === this._gross }, SEITE.origin);
    }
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
