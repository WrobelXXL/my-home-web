// Das Fenster, das sich über dem Dashboard öffnet. Darin steckt die Seite karte/details dieser Webseite
export const SEITE = new URL("../karte/", import.meta.url);
const DETAILS = new URL("details", SEITE);

export const STIL = `
  dialog { position: fixed; inset: 0; width: 100vw; height: 100dvh; max-width: none; max-height: none; margin: 0; padding: 0;
    border: 0; background: none; overflow: hidden; place-items: center; }
  dialog[open] { display: grid; animation: auf .28s cubic-bezier(.2, .8, .2, 1); }
  @keyframes auf { from { opacity: 0; transform: scale(.94); } }
  @media (prefers-reduced-motion: reduce) { dialog[open] { animation: none; } .blatt, .blatt iframe { transition: none; } }
  .blatt { position: relative; width: min(560px, 100vw); height: min(var(--hoch, 620px), 92dvh); background: #fff; border-radius: 26px; overflow: hidden;
    box-shadow: 0 24px 80px rgb(0 0 0 / .4); transition: height .25s cubic-bezier(.2, .8, .2, 1); }
  .blatt.dunkel { background: #17191d; } .blatt.wetter { width: min(720px, 100vw); background: #35506f; }
  .blatt.energie { width: min(860px, 100vw); background: #14284a; } .blatt.raum { width: min(720px, 100vw); background: #23394c; }
  .blatt iframe { display: block; width: 100%; height: 100%; border: 0; background: none; color-scheme: light; opacity: 0; transition: opacity .2s; } .blatt.da iframe { opacity: 1; }
  .statistik::backdrop { background: rgb(8 12 18 / .55); }
  .zu { position: absolute; right: 14px; top: 14px; width: 40px; height: 40px; border: 0; border-radius: 50%; background: rgb(128 140 148 / .22); color: #1b2226; cursor: pointer; }
  .dunkel .zu, .bunt .zu { color: #fff; } .bunt .zu { background: rgb(20 36 62 / .42); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); } .zu:focus-visible { outline: 2px solid #1397e0; }
  .zu::before, .zu::after { content: ""; position: absolute; left: 12px; right: 12px; top: 19px; height: 2px; border-radius: 2px; background: currentColor; rotate: 45deg; }
  .zu::after { rotate: -45deg; }
  @media (max-width: 600px) { .statistik { place-items: end center; } .blatt { border-radius: 26px 26px 0 0; } }`;

const BUNT = ["wetter", "energie", "raum"];

/** nachricht: was die Seite im Fenster schickt, auch "bereit". zu: das Fenster ist geschlossen */
export class Blatt {
  constructor(wurzel, { nachricht, zu }) {
    this.nachricht = nachricht;
    this.dialog = document.createElement("dialog");
    this.dialog.className = "statistik";
    this.dialog.innerHTML = `<div class="blatt"><button type="button" class="zu" aria-label="Schließen"></button></div>`;
    this.dialog.addEventListener("click", (e) => { if (e.target === this.dialog || e.target.closest(".zu")) this.dialog.close(); });
    this.dialog.addEventListener("close", () => { this.leere(); zu?.(); });
    wurzel.append(this.dialog);
  }

  get offen() { return this.dialog.open; }

  zeige(art, name, dunkel, mehr = {}) {
    const blatt = this.dialog.firstElementChild, rahmen = document.createElement("iframe");
    blatt.className = `blatt ${art}${BUNT.includes(art) ? " bunt" : ""}${dunkel ? " dunkel" : ""}`;
    blatt.style.removeProperty("--hoch");
    this.dialog.setAttribute("aria-label", name);
    rahmen.title = name;
    rahmen.src = `${DETAILS.href}?${new URLSearchParams({ art, ...mehr })}`;
    this.rahmen = rahmen;
    blatt.prepend(rahmen);
    this.dialog.showModal();
  }

  /** Aus dem Fenster kam eine Nachricht? Der Ursprung ist schon geprüft */
  post(e) {
    if (!this.rahmen || e.source !== this.rahmen.contentWindow) return false;
    const { haus, px } = e.data ?? {}, blatt = this.rahmen.parentElement;
    if (haus === "bereit") this.bereit = true;
    if (haus === "hoehe" && px > 0) { blatt.style.setProperty("--hoch", `${Math.min(Number(px), 5000)}px`); blatt.classList.add("da"); }
    if (haus === "zu") this.dialog.close();
    this.nachricht?.(e.data ?? {});
    return true;
  }

  sende(daten) { if (this.bereit) this.rahmen?.contentWindow?.postMessage(daten, SEITE.origin); }
  schliesse() { if (this.dialog.open) this.dialog.close(); this.leere(); }
  leere() { this.rahmen?.remove(); this.rahmen = null; this.bereit = false; }
}

/** Dunkles Dashboard, Wetter und Sonne, für jede Seite dieselbe Nachricht */
export function thema(hass, wetter) {
  const sonne = hass.states?.["sun.sun"]?.attributes, w = hass.states?.[wetter];
  return { haus: "thema", dunkel: !!hass.themes?.darkMode, wetter: w?.state ?? null, temperatur: w?.attributes.temperature ?? null, sonne: sonne?.elevation ?? null, steigt: sonne?.rising ?? null };
}
