// Fenster mit dem Livebild einer Kamera. Der Stream braucht einige Sekunden, bis er läuft. Bis dahin liegt das aktuelle Standbild
// darüber und wird ständig erneuert, man sieht also sofort etwas. Der rote Punkt heißt: Jetzt ist es wirklich live
export const STIL = `
  .kino::backdrop { background: rgb(8 11 16 / .9); }
  .fenster { width: min(94vw, calc(84dvh * 16 / 9), 1500px); color: #f2f5f6; background: #0c1014; border-radius: 22px;
    overflow: hidden; box-shadow: 0 24px 70px rgb(0 0 0 / .5); font: 500 16px/1.4 var(--ha-font-family-body, system-ui, sans-serif); }
  .kopf { display: flex; align-items: center; gap: 12px; padding: 8px 8px 8px 20px; }
  .kopf b { flex: 1; font-weight: 600; }
  .stand { display: flex; align-items: center; gap: 7px; font-size: 14px; color: #b4bec4; }
  .stand::before { content: ""; width: 9px; height: 9px; border-radius: 50%; background: #7b868c; }
  .stand.live { color: #fff; } .stand.live::before { background: #ff3b30; }
  .stand.laedt::before { background: none; border: 2px solid #7b868c; border-top-color: #fff; animation: dreht .8s linear infinite; }
  .stand[hidden] { display: none; }
  @keyframes dreht { to { rotate: 360deg; } }
  .kopf button { width: 44px; height: 44px; border: 0; border-radius: 50%; background: none; color: inherit; font-size: 26px; line-height: 1; cursor: pointer; }
  .kopf button:focus-visible { outline: 2px solid #6cc8ff; outline-offset: -5px; }
  .kopf button:hover { background: rgb(255 255 255 / .1); }
  .film { position: relative; overflow: hidden; background: #070a0d; --ha-card-border-radius: 0; --ha-card-border-width: 0; --ha-card-box-shadow: none; --ha-card-background: #070a0d; }
  .film.bild { aspect-ratio: var(--format, 16 / 9); }
  .film .live { position: absolute; inset: 0; display: grid; align-items: center; }
  .film img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; background: #070a0d; transition: opacity .35s; }
  .film img.weg { opacity: 0; pointer-events: none; } .film img:not([src]) { visibility: hidden; }
  .film p { margin: 0; padding: 14px 20px 24px; max-width: 60ch; font-weight: 400; }
  .film a { color: #6cc8ff; }`;

const PAUSE = 1000, GEDULD = 40_000;

/** Das Video steckt tief in den Karten von Home Assistant, jede Ebene mit eigenem Schatten. wurzel selbst wird nicht geöffnet,
    gesucht wird deshalb ab dem Kasten um die Karte */
function videos(wurzel, gefunden = []) {
  for (const e of wurzel.querySelectorAll?.("*") ?? []) {
    if (e.localName === "video") gefunden.push(e);
    if (e.shadowRoot) videos(e.shadowRoot, gefunden);
  }
  return gefunden;
}

export class Kino {
  constructor(wurzel) {
    this.dialog = document.createElement("dialog");
    this.dialog.className = "kino";
    this.dialog.innerHTML = `<div class="fenster"><div class="kopf"><b></b><span class="stand" role="status"></span><button type="button" aria-label="Schließen">×</button></div><div class="film"></div></div>`;
    this.dialog.addEventListener("click", (e) => { if (e.target === this.dialog || e.target.closest(".kopf button")) this.dialog.close(); });
    this.dialog.addEventListener("close", () => this.aus());
    [this.titel, this.stand, , this.film] = this.dialog.querySelectorAll("b, .stand, button, .film");
    wurzel.append(this.dialog);
  }

  get offen() { return this.dialog.open; }
  set hass(hass) { this._hass = hass; if (this.karte) this.karte.hass = hass; }
  sage(text, art = "") { this.stand.textContent = text; this.stand.className = `stand ${art}`; this.stand.hidden = !text; }

  /** kamera: Entität oder nichts, dann steht hilfe da */
  async zeige(kamera, name, hilfe) {
    const lauf = this.lauf = {}, gilt = () => this.lauf === lauf;
    this.dialog.setAttribute("aria-label", name);
    this.titel.textContent = name;
    this.film.className = `film${kamera ? " bild" : ""}`;
    this.sage(kamera ? "Bild lädt" : "", "laedt");
    this.film.innerHTML = kamera ? `<div class="live"></div><img alt="">` : hilfe;
    this.dialog.showModal();
    if (!kamera) return;
    const bild = this.film.querySelector("img"), anfang = Date.now();
    let live = false, da = false;

    // Standbilder, das nächste erst, wenn das letzte da ist
    const naechstes = () => {
      const ort = this._hass.states[kamera]?.attributes.entity_picture;
      if (!gilt() || live) return;
      if (!ort) { setTimeout(naechstes, PAUSE); return; }
      const neu = new Image();
      neu.onload = () => {
        if (!gilt() || live) return;
        bild.src = neu.src;
        this.film.style.setProperty("--format", `${neu.naturalWidth} / ${neu.naturalHeight}`);
        if (!da) this.sage("Livebild startet", "laedt");
        da = true;
        setTimeout(naechstes, PAUSE);
      };
      neu.onerror = () => { if (gilt() && !da) this.sage("Kamera antwortet nicht"); setTimeout(naechstes, PAUSE * 3); };
      neu.src = `${ort}${ort.includes("?") ? "&" : "?"}t=${Date.now()}`;
    };
    naechstes();

    const helfer = await window.loadCardHelpers();
    if (!gilt()) return;
    this.karte = helfer.createCardElement({ type: "picture-entity", entity: kamera, camera_view: "live", show_name: false, show_state: false, tap_action: { action: "none" }, hold_action: { action: "none" } });
    this.karte.hass = this._hass;
    this.film.querySelector(".live").append(this.karte);
    let zuletzt = 0;
    this.uhr = setInterval(() => {
      // Live ist es erst, wenn das Video wirklich weiterläuft
      const zeit = Math.max(0, ...videos(this.film).filter((v) => v.videoWidth && !v.paused && v.readyState > 2).map((v) => v.currentTime)), laeuft = zeit > 0 && zeit !== zuletzt;
      zuletzt = zeit;
      if (laeuft && !live) { live = true; bild.classList.add("weg"); this.sage("Live", "live"); clearInterval(this.uhr); }
      else if (!live && da && Date.now() - anfang > GEDULD) this.sage("Standbild, jede Sekunde neu");
    }, 400);
  }

  aus() {
    this.lauf = null;
    clearInterval(this.uhr);
    this.karte?.remove();                                                             // beendet auch den Stream
    this.karte = null;
    this.film.replaceChildren();
  }
  schliesse() { if (this.dialog.open) this.dialog.close(); this.aus(); }
}
