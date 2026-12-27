// Karte für Home Assistant: zeigt das Haus durchsichtig auf dem Dashboard.
// In Home Assistant als Ressource "http://<Adresse dieser Seite>/karte.js" (JavaScript-Modul) eintragen,
// danach gibt es die Karte "Mein Haus" zur Auswahl.
const SEITE = new URL("karte", import.meta.url);

class MeinHausKarte extends HTMLElement {
  setConfig(config) { this._config = config; }
  getCardSize() { return 6; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
  static getStubConfig() { return {}; }

  set hass(hass) {
    const dunkel = !!hass.themes?.darkMode;
    if (!this._rahmen) {
      // color-scheme muss zur Seite passen, sonst malt der Browser einen weißen Grund
      this.attachShadow({ mode: "open" }).innerHTML = `<style>
        :host { display: block; }
        iframe { display: block; width: 100%; aspect-ratio: 2400 / 1680; border: 0; background: none; color-scheme: light; }
      </style><iframe title="Mein Haus"></iframe>`;
      this._rahmen = this.shadowRoot.querySelector("iframe");
      this._rahmen.src = SEITE.href;
    }
    if (dunkel !== this._dunkel) { this._dunkel = dunkel; this._sende(); }
  }

  connectedCallback() {
    this._post = (e) => {
      if (e.origin === SEITE.origin && e.source === this._rahmen?.contentWindow && e.data?.haus === "bereit") {
        this._bereit = true;
        this._sende();
      }
    };
    window.addEventListener("message", this._post);
  }

  disconnectedCallback() {
    window.removeEventListener("message", this._post);
    this._bereit = false;
  }

  _sende() {
    if (this._bereit) this._rahmen.contentWindow?.postMessage({ haus: "thema", dunkel: this._dunkel }, SEITE.origin);
  }
}

if (!customElements.get("mein-haus-karte")) {
  customElements.define("mein-haus-karte", MeinHausKarte);
  (window.customCards ??= []).push({
    type: "mein-haus-karte", name: "Mein Haus", description: "Solar, Batterie, Netz und Auto am Haus",
  });
}
