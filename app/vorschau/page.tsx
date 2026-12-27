"use client";
// Zum Ausprobieren mit ausgedachten Werten, ohne API
import { useState } from "react";
import type { Daten } from "../daten";
import { Seite } from "../seite";

const WETTER = { "": "trocken", partlycloudy: "teils bewölkt", cloudy: "bewölkt", fog: "Nebel", rainy: "Regen", lightning: "Gewitter", snowy: "Schnee" };
const AUTO = { laedt: "lädt", angesteckt: "angesteckt", frei: "parkt", weg: "unterwegs" };

export default function Vorschau() {
  const [sonne, setSonne] = useState(35), [solar, setSolar] = useState(6.4), [haushalt, setHaushalt] = useState(0.9);
  const [prozent, setProzent] = useState(64), [auto, setAuto] = useState<keyof typeof AUTO>("laedt");
  const [wetter, setWetter] = useState(""), [steigt, setSteigt] = useState(false);
  const wallbox = auto === "laedt" ? 3.7 : 0;
  // Überschuss lädt die Batterie, fehlender Strom kommt erst aus ihr und dann aus dem Netz
  const rest = solar - haushalt - wallbox;
  const batterie = rest > 0 ? (prozent < 100 ? -Math.min(rest, 3.3) : 0) : prozent > 5 ? Math.min(-rest, 3.3) : 0;
  const netz = Math.round(-(rest + batterie) * 100) / 100;
  const daten: Daten = {
    verbunden: true, sonne, steigt, wetter, solar: { kw: solar }, haushalt: { kw: haushalt },
    netz: { kw: netz, zustand: Math.abs(netz) < 0.05 ? "ruht" : netz > 0 ? "bezug" : "einspeisung" },
    batterie: {
      prozent, kw: batterie, zustand: Math.abs(batterie) < 0.05 ? "ruht" : batterie > 0 ? "entlaedt" : "laedt",
      balken: Math.max(1, Math.ceil(prozent / 20)), balken_max: 5, leer: prozent < 10,
      inhalt_kwh: prozent / 10, groesse_kwh: 10,
    },
    auto: { da: auto !== "weg", da_bekannt: true, stecker: auto === "weg" ? "frei" : auto, kw: wallbox, ladestand: null },
    technik: { volt: 231, hertz: 50, am_netz: true },
  };
  const regler = (name: string, wert: number, setze: (v: number) => void, min: number, max: number, schritt: number, einheit: string) => (
    <label>
      <span>{name}<b>{wert.toLocaleString("de-DE")} {einheit}</b></span>
      <input type="range" min={min} max={max} step={schritt} value={wert} onChange={(e) => setze(Number(e.target.value))} />
    </label>
  );
  return (
    <Seite daten={daten}>
      <div className="regler">
        {regler("Sonnenstand", sonne, setSonne, -15, 60, 0.5, "°")}
        {regler("Solar", solar, setSolar, 0, 12, 0.1, "kW")}
        {regler("Haushalt", haushalt, setHaushalt, 0.1, 8, 0.1, "kW")}
        {regler("Batterie", prozent, setProzent, 0, 100, 1, "%")}
        <label>Tageszeit
          <select value={String(steigt)} onChange={(e) => setSteigt(e.target.value === "true")}>
            <option value="true">Vormittag</option><option value="false">Nachmittag</option>
          </select>
        </label>
        <label>Wetter
          <select value={wetter} onChange={(e) => setWetter(e.target.value)}>
            {Object.entries(WETTER).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
        </label>
        <label>Auto
          <select value={auto} onChange={(e) => setAuto(e.target.value as keyof typeof AUTO)}>
            {Object.entries(AUTO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
        </label>
      </div>
    </Seite>
  );
}
