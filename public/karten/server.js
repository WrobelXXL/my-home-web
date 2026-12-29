// Karte "Mein Server" für Home Assistant: der Schrank in 3D mit allen Werten von Server, NAS und Netzwerk.
//   type: custom:mein-server-karte                     # am schönsten allein auf einer Seite vom Typ "Panel"
// Die Werte holt my-home-api, aus Home Assistant kommt nur hell oder dunkel.
import { SEITE, thema } from "./blatt.js";

class MeinServer extends HTMLElement {
  setConfig(config) { this._config = config; }
  getCardSize() { return 14; }
  getGridOptions() { return { columns: "full", rows: "auto" }; }
  static getStubConfig() { return {}; }

  set hass(hass) {
    if (!this._rahmen) {
      this.attachShadow({ mode: "open" }).innerHTML = `<style>:host { display: block; } iframe { display: block; width: 100%; height: 900px; border: 0; background: none; color-scheme: light; }</style><iframe title="Mein Server" scrolling="no"></iframe>`;
      this._rahmen = this.shadowRoot.querySelector("iframe");
      this._rahmen.src = new URL("server", SEITE).href;
    }
    const { haus, dunkel } = thema(hass);
    if (dunkel !== this._thema?.dunkel) { this._thema = { haus, dunkel }; this._sende(); }
  }

  connectedCallback() {
    this._post = (e) => {
      if (e.origin !== SEITE.origin || !this._rahmen || e.source !== this._rahmen.contentWindow) return;
      const { haus, px } = e.data ?? {};
      if (haus === "bereit") { this._bereit = true; this._sende(); }
      if (haus === "hoehe" && px > 0) this._rahmen.style.height = `${Math.min(Number(px), 8000)}px`;
    };
    window.addEventListener("message", this._post);
  }
  disconnectedCallback() { window.removeEventListener("message", this._post); this._bereit = false; }
  _sende() { if (this._bereit) this._rahmen.contentWindow?.postMessage(this._thema, SEITE.origin); }
}

if (!customElements.get("mein-server-karte")) {
  customElements.define("mein-server-karte", MeinServer);
  (window.customCards ??= []).push({ type: "mein-server-karte", name: "Mein Server", description: "Der Schrank in 3D mit Server, NAS, Router und Switch" });
}
