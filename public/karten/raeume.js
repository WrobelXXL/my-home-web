// Karte "Meine Räume" für Home Assistant: je Raum ein Thermostat zum Drehen, ein Klick daneben öffnet Verlauf und Einstellungen.
//   type: custom:mein-raeume-karte
//   aussen: sensor.aussentemperatur                    # freiwillig
//   raeume:                                            # ohne diese Liste nimmt die Karte alle Thermostate
//     - name: Wohnzimmer
//       klima: climate.wohnzimmer                      # fehlt es, sucht die Karte nach dem Namen
//       fenster: binary_sensor.fenster_kontakt         # freiwillig, Sensor am Fenster: zeigt, ob es offen ist
//       heizzeit: sensor.heizzeit_heute                # freiwillig, Stunden je Tag, für Woche, Monat und Jahr
//       zeitplan: { automation: automation.x, von: 4, bis: 21, temperatur: input_number.x }
//     - name: Schlafzimmer                              # frei: Zeiten am Wochenende, nacht: Temperatur in der übrigen Zeit
//       klima: climate.schlafzimmer
//       zeitplan: { automation: automation.y, von: 14, bis: 21, frei: { von: 8, bis: 21 }, temperatur: input_number.y, nacht: input_number.z }
//     - name: Keller
//       antenne: binary_sensor.zigbee                  # ohne Thermostat: ob die Zigbee-Antenne verbunden ist
//       seite: /dashboard/keller                       # wohin der Knopf "Neues Gerät anlernen" führt
import { Blatt, SEITE, STIL as BLATT, thema } from "./blatt.js";

const STIL = `:host { display: block; } .alle { display: block; width: 100%; height: 260px; border: 0; background: none; color-scheme: light; } ${BLATT}`;
const WEG = ["unavailable", "unknown"], zahl = (v) => { const z = v === null || v === undefined || v === "" ? NaN : Number(v); return Number.isFinite(z) ? z : null; };

/** Anfang jedes Tags oder Monats und zum Schluss das Ende, gerechnet wie in my-home-api */
function grenzen(zeitraum, zurueck) {
  const h = new Date(), [j, m, t] = [h.getFullYear(), h.getMonth(), h.getDate()], reihe = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i).getTime() / 1000);
  if (zeitraum === "jahr") return reihe(12, (i) => new Date(j - zurueck, i, 1));
  if (zeitraum === "monat") return reihe(new Date(j, m - zurueck + 1, 0).getDate(), (i) => new Date(j, m - zurueck, 1 + i));
  if (zeitraum === "woche") { const montag = t - ((h.getDay() + 6) % 7) - zurueck * 7; return reihe(7, (i) => new Date(j, m, montag + i)); }
  return reihe(1, (i) => new Date(j, m, t - zurueck + i));
}

const zeiten = (p) => ({ von: Number(p.von), bis: Number(p.bis) });

/** Welche Temperatur beim Einschalten gilt. In der kühlen Zeit eines Schlafzimmers ist das die für die Nacht */
function einschalten(states, p, jetzt = new Date()) {
  const z = p?.frei && [0, 6].includes(jetzt.getDay()) ? p.frei : p, h = jetzt.getHours() + jetzt.getMinutes() / 60, tag = zahl(states[p?.temperatur]?.state) ?? 21;
  return p?.nacht && !(h >= z.von && h < z.bis) ? zahl(states[p.nacht]?.state) ?? tag : tag;
}

const RUHE = 3;                                                    // so hell leuchtet ein Display, das immer an ist, von 8

class MeineRaeume extends HTMLElement {
  setConfig(config) {
    if (config.raeume && !Array.isArray(config.raeume)) throw new Error("raeume muss eine Liste sein");
    this._config = config;
    this._stand = "";
    if (this._hass) this.hass = this._hass;
  }
  getCardSize() { return 5; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
  static getStubConfig() { return {}; }

  set hass(hass) {
    this._hass = hass;
    if (!this._rahmen) {
      this.attachShadow({ mode: "open" }).innerHTML = `<style>${STIL}</style><iframe class="alle" title="Meine Räume" scrolling="no"></iframe>`;
      this._rahmen = this.shadowRoot.querySelector("iframe");
      this._rahmen.src = new URL("raeume", SEITE).href;
      this._blatt = new Blatt(this.shadowRoot, { nachricht: (d) => this._nachricht(d, true) });
    }
    const stand = JSON.stringify([thema(hass), this._raeume()]);
    if (stand !== this._stand) { this._stand = stand; this._sende(); }                 // hass kommt bei jeder Kleinigkeit neu
  }

  connectedCallback() {
    this._post = (e) => {
      if (e.origin !== SEITE.origin || !e.source || this._blatt?.post(e)) return;
      if (e.source === this._rahmen?.contentWindow) this._nachricht(e.data ?? {}, false);
    };
    window.addEventListener("message", this._post);
  }
  disconnectedCallback() {
    window.removeEventListener("message", this._post);
    this._bereit = false;
    this._blatt?.schliesse();
  }

  // ---------- Räume ----------

  _liste() {
    const s = this._hass.states, h = this._hass, klimas = Object.keys(s).filter((e) => e.startsWith("climate."));
    const bereich = (e) => { const x = h.entities?.[e], a = x?.area_id ?? h.devices?.[x?.device_id]?.area_id; return h.areas?.[a]?.name; };
    if (!this._config.raeume) return klimas.map((k) => ({ name: bereich(k) ?? s[k].attributes.friendly_name ?? k, klima: k }));
    // Ohne feste Entität zählt der Name, so taucht ein neuer Thermostat von selbst auf
    return this._config.raeume.map((r) => ({ ...r, klima: r.klima ?? klimas.find((k) => [bereich(k), s[k].attributes.friendly_name].some((n) => n?.toLowerCase().split(/[^a-zäöüß0-9]+/).includes(String(r.name).toLowerCase()))) }));
  }

  /** Ein Sensor vom selben Gerät, z. B. die Temperatur oder ob ein Fenster offen ist */
  _nachbar(entitaet, passt) {
    const e = this._hass.entities ?? {}, geraet = e[entitaet]?.device_id;
    return geraet ? Object.keys(e).find((x) => e[x].device_id === geraet && this._hass.states[x] && passt(x, this._hass.states[x].attributes)) : undefined;
  }

  _raeume() {
    const s = this._hass.states, aussen = zahl(s[this._config.aussen]?.state);
    return this._liste().map((r, nr) => {
      const k = s[r.klima], a = k?.attributes ?? {}, p = r.zeitplan, plan = p && s[p.automation]?.state !== "off" ? { ...zeiten(p), frei: p.frei ? zeiten(p.frei) : null, ziel: zahl(s[p.temperatur]?.state), nacht: zahl(s[p.nacht]?.state) } : null;
      const fenster = s[this._nachbar(r.klima, (x) => x.startsWith("binary_sensor.") && /window|fenster/.test(x))]?.state, antenne = s[r.antenne], kontakt = s[r.fenster];
      const amSensor = (art, klasse) => s[this._nachbar(r.fenster, (x, b) => x.startsWith(art) && b.device_class === klasse)]?.state, zugriff = kontakt && amSensor("binary_sensor.", "tamper");
      return {
        nr, name: String(r.name), plan, display: this._display(r.klima).art, aussen, seite: !!r.seite, heizt_heute: zahl(s[r.heizzeit]?.state),
        klima: k ? {
          da: !WEG.includes(k.state), an: k.state !== "off" && !WEG.includes(k.state), heizt: a.hvac_action === "heating", ist: zahl(a.current_temperature), ziel: zahl(a.temperature),
          min: a.min_temp ?? 5, max: a.max_temp ?? 30, schritt: a.target_temp_step || 0.5, feuchte: zahl(a.current_humidity), fenster: fenster === "on" ? true : fenster === "off" ? false : null,
        } : null,
        kontakt: kontakt ? { da: !WEG.includes(kontakt.state), offen: kontakt.state === "on", seit: kontakt.last_changed, batterie: zahl(amSensor("sensor.", "battery")), leer: amSensor("binary_sensor.", "battery") === "on", manipuliert: ["on", "off"].includes(zugriff) ? zugriff === "on" : null } : null,
        antenne: antenne ? { an: antenne.state === "on", seit: antenne.last_changed } : null,
      };
    });
  }

  /** Wann das Display leuchtet, abgelesen an zwei Einstellungen von SONOFF: Helligkeit in Ruhe und Radar */
  _display(klima) {
    const s = this._hass.states, ruhe = klima && this._nachbar(klima, (x) => /^number\..*_standby_brightness$/.test(x)), radar = klima && this._nachbar(klima, (x) => /^switch\..*_radar_detection$/.test(x));
    const hell = zahl(s[ruhe]?.state), an = s[radar]?.state;
    return { ruhe, radar, art: hell === null || !["on", "off"].includes(an) ? null : hell > 0 ? "immer" : an === "on" ? "naehe" : "nutzung" };
  }

  async _stelleDisplay(raum, art) {
    const { ruhe, radar, art: alt } = this._display(raum.klima);
    if (!alt || !["immer", "naehe", "nutzung"].includes(art)) return;
    await this._hass.callService("switch", art === "naehe" ? "turn_on" : "turn_off", {}, { entity_id: radar });
    await this._hass.callService("number", "set_value", { value: art === "immer" ? RUHE : 0 }, { entity_id: ruhe });
  }

  _sende() {
    const t = thema(this._hass), r = { haus: "raeume", raeume: this._raeume() };
    if (this._bereit) for (const d of [t, r]) this._rahmen.contentWindow?.postMessage(d, SEITE.origin);
    this._blatt.sende(t);
    this._blatt.sende(r);
  }

  // ---------- Was von der Seite kommt ----------

  _nachricht(d, vomBlatt) {
    if (d.haus === "bereit") { if (!vomBlatt) this._bereit = true; this._sende(); return; }
    if (d.haus === "hoehe" && !vomBlatt && d.px > 0) { this._rahmen.style.height = `${Math.min(Number(d.px), 6000)}px`; return; }
    const raum = Number.isInteger(d.nr) ? this._liste()[d.nr] : undefined;
    if (!raum) return;
    if (d.haus === "raum" && !vomBlatt && !this._blatt.offen) this._blatt.zeige("raum", raum.name, !!this._hass.themes?.darkMode, { nr: d.nr });
    if (d.haus === "stelle" && raum.klima) this._versuche(d.nr, () => this._stelle(raum, Number(d.ziel)));
    if (d.haus === "modus" && raum.klima) this._versuche(d.nr, () => (d.an ? this._stelle(raum, einschalten(this._hass.states, raum.zeitplan)) : this._dienst("set_hvac_mode", raum, { hvac_mode: "off" })));
    if (d.haus === "display" && raum.klima) this._versuche(d.nr, () => this._stelleDisplay(raum, d.art));
    if (d.haus === "verlauf" && raum.klima) this._verlauf(raum, d);
    if (d.haus === "seite" && raum.seite?.startsWith("/")) {
      this._blatt.schliesse();
      history.pushState(null, "", raum.seite);
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
    }
  }

  _dienst(name, raum, daten) { return this._hass.callService("climate", name, daten, { entity_id: raum.klima }); }

  async _versuche(nr, tu) {
    try { await tu(); } catch {
      const d = { haus: "fehler", nr, text: "Das hat nicht geklappt" };
      if (this._bereit) this._rahmen.contentWindow?.postMessage(d, SEITE.origin);
      this._blatt.sende(d);
    }
  }

  /** Ist die Heizung aus, geht sie erst an. Der Thermostat braucht danach einen Moment, bis er eine Temperatur annimmt */
  async _stelle(raum, ziel) {
    const a = this._hass.states[raum.klima]?.attributes ?? {};
    if (!Number.isFinite(ziel)) return;
    const wert = Math.min(a.max_temp ?? 30, Math.max(a.min_temp ?? 5, ziel)), lauf = (this._laeufe ??= {})[raum.klima] = {};
    if (this._hass.states[raum.klima].state === "off") {
      await this._dienst("set_hvac_mode", raum, { hvac_mode: "heat" });
      for (let i = 0; i < 20 && this._hass.states[raum.klima]?.state === "off"; i++) await new Promise((r) => setTimeout(r, 250));
      await new Promise((r) => setTimeout(r, 1200));
    }
    if (this._laeufe[raum.klima] === lauf) await this._dienst("set_temperature", raum, { temperature: wert });      // sonst gilt schon ein neuerer Wunsch
  }

  // ---------- Verlauf ----------

  async _verlauf(raum, { nr, zeitraum, zurueck }) {
    if (!["tag", "woche", "monat", "jahr"].includes(zeitraum) || !(zurueck >= 0)) return;
    const g = grenzen(zeitraum, zurueck), [von, bis] = [g[0], g.at(-1)], v = { nr, zeitraum, zurueck, von, bis, linie: [], faecher: [] };
    try {
      if (zeitraum === "tag") v.linie = await this._linie(raum.klima, von, bis);
      else v.faecher = await this._faecher(raum, g);
    } catch { /* dann bleibt es leer */ }
    this._blatt.sende({ haus: "raumverlauf", verlauf: v });
  }

  async _linie(klima, von, bis) {
    const iso = (t) => new Date(t * 1000).toISOString();
    const h = await this._hass.callWS({ type: "history/history_during_period", start_time: iso(von), end_time: iso(Math.min(bis, Date.now() / 1000)), entity_ids: [klima], significant_changes_only: false, minimal_response: false, no_attributes: false });
    const linie = [];
    for (const { s, a = {}, lu, lc } of h[klima] ?? []) {
      const weg = WEG.includes(s), p = { zeit: Math.max(von, Math.round(lu ?? lc)), ist: weg ? null : zahl(a.current_temperature), ziel: weg || s === "off" ? null : zahl(a.temperature), heizt: !weg && a.hvac_action === "heating" }, alt = linie.at(-1);
      if (alt && alt.ist === p.ist && alt.ziel === p.ziel && alt.heizt === p.heizt) continue;
      if (alt?.zeit === p.zeit) linie.pop();
      linie.push(p);
    }
    return linie;
  }

  async _faecher(raum, g) {
    const temperatur = raum.temperatur ?? this._nachbar(raum.klima, (x, a) => x.startsWith("sensor.") && a.device_class === "temperature" && a.state_class), ids = [temperatur, raum.heizzeit].filter(Boolean);
    const s = ids.length ? await this._hass.callWS({ type: "recorder/statistics_during_period", start_time: new Date(g[0] * 1000).toISOString(), end_time: new Date(g.at(-1) * 1000).toISOString(), statistic_ids: ids, period: "day", types: ["mean", "min", "max"] }) : {};
    const t = (x) => (typeof x.start === "number" ? x.start / 1000 : Date.parse(x.start) / 1000), rund = (x) => Math.round(x * 10) / 10;
    return g.slice(0, -1).map((a, i) => {
      const drin = (id) => (s[id] ?? []).filter((x) => t(x) >= a - 7200 && t(x) < g[i + 1] - 7200), w = drin(temperatur), h = drin(raum.heizzeit);
      return { zeit: a, mittel: w.length ? rund(w.reduce((q, x) => q + x.mean, 0) / w.length) : null, tief: w.length ? rund(Math.min(...w.map((x) => x.min))) : null, hoch: w.length ? rund(Math.max(...w.map((x) => x.max))) : null,
        heizung: h.length ? h.reduce((q, x) => q + (x.max ?? 0), 0) : null };
    });
  }
}

if (!customElements.get("mein-raeume-karte")) {
  customElements.define("mein-raeume-karte", MeineRaeume);
  (window.customCards ??= []).push({ type: "mein-raeume-karte", name: "Meine Räume", description: "Thermostate zum Drehen, mit Verlauf" });
}
