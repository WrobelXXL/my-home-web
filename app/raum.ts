"use client";
// Räume und ihre Thermostate. Alles kommt aus Home Assistant, public/karten/raeume.js schickt es her
import { useEffect, useRef, useState } from "react";
import { sende } from "./karte/eltern";
import type { Zeitraum } from "./daten";
import { zahl } from "./zahlen";

export type Zeiten = { von: number; bis: number };
/** Wann das Display am Thermostat leuchtet */
export type Display = "immer" | "naehe" | "nutzung";
export type Raum = {
  nr: number; name: string;
  klima: null | {                                                   // null: hier gibt es noch keinen Thermostat
    da: boolean; an: boolean; heizt: boolean; ist: number | null; ziel: number | null; min: number; max: number; schritt: number; feuchte: number | null; fenster: boolean | null;
  };
  /** Zeitplan aus Home Assistant: von und bis in Stunden, ziel = Temperatur, die dann gilt. frei: andere Zeiten am Wochenende.
      nacht = Temperatur außerhalb der Zeiten, ohne sie ist die Heizung dann aus */
  plan: null | (Zeiten & { frei: Zeiten | null; ziel: number | null; nacht: number | null });
  display: Display | null;                                          // null: lässt sich an diesem Thermostat nicht einstellen
  aussen: number | null; heizt_heute: number | null;                 // Stunden
  /** Eigener Sensor am Fenster. offen: die beiden Teile sind getrennt. manipuliert: der Knopf auf der Rückseite ist nicht gedrückt */
  kontakt: null | { da: boolean; offen: boolean; seit: string; batterie: number | null; leer: boolean; manipuliert: boolean | null };
  antenne: null | { an: boolean; seit: string }; seite: boolean;
};
/** tag: jede Änderung. Sonst je Tag oder Monat. Zeiten in Sekunden, heizung in Stunden */
export type Raumverlauf = {
  nr: number; zeitraum: Zeitraum; zurueck: number; von: number; bis: number;
  linie: { zeit: number; ist: number | null; ziel: number | null; heizt: boolean }[];
  faecher: { zeit: number; mittel: number | null; tief: number | null; hoch: number | null; heizung: number | null }[];
};

export const grad = (v: number | null | undefined, stellen = 1) => `${zahl(v, stellen)}°`;
export const kurz = (v: number) => grad(v, v % 1 ? 1 : 0);
/** 14 oder 14.5 -> "14" oder "14:30" */
export const stunde = (h: number) => (h % 1 ? `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}` : String(h));

export const zeitenAm = (plan: NonNullable<Raum["plan"]>, tag: Date): Zeiten => (plan.frei && [0, 6].includes(tag.getDay()) ? plan.frei : plan);
/** Wann der Plan die Heizung das nächste Mal hochstellt */
function naechster(plan: NonNullable<Raum["plan"]>, jetzt = new Date()) {
  const heute = zeitenAm(plan, jetzt).von;
  return heute > jetzt.getHours() + jetzt.getMinutes() / 60 ? heute : zeitenAm(plan, new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + 1)).von;
}

export function lage({ klima: k, plan, antenne }: Raum, ziel: number | null) {
  if (!k) return antenne ? "Noch kein Thermostat" : "Kein Thermostat";
  if (!k.da) return "Nicht erreichbar";
  if (!k.an) return plan?.ziel != null ? `Aus, ab ${stunde(naechster(plan))} Uhr ${kurz(plan.ziel)}` : "Aus";
  if (ziel === null) return k.heizt ? "Heizt" : "An";
  return k.heizt ? `Heizt auf ${kurz(ziel)}` : k.ist !== null && k.ist >= ziel ? `${kurz(ziel)} erreicht` : `Ziel ${kurz(ziel)}`;
}

/** Zieltemperatur, die sofort reagiert: Erst wenn das Rädchen kurz ruht, geht der Wert an Home Assistant */
export function useZiel(raum: Raum) {
  const k = raum.klima, [wunsch, setWunsch] = useState<number | null>(null), senden = useRef(0), vergessen = useRef(0);
  useEffect(() => () => { clearTimeout(senden.current); clearTimeout(vergessen.current); }, []);
  // Angekommen: ab jetzt gilt wieder, was Home Assistant sagt
  if (wunsch !== null && k?.an && k.ziel === wunsch) setWunsch(null);
  const echt = k ? (k.an ? k.ziel : raum.plan?.ziel ?? null) ?? Math.min(k.max, Math.max(k.min, 21)) : null;
  const stelle = (ziel: number) => {
    setWunsch(ziel);
    clearTimeout(senden.current); clearTimeout(vergessen.current);
    senden.current = window.setTimeout(() => sende("stelle", { nr: raum.nr, ziel }), 600);
    vergessen.current = window.setTimeout(() => setWunsch(null), 20_000);
  };
  return { ziel: wunsch ?? echt, wunsch, stelle, stellung: k?.da && echt !== null ? { ziel: wunsch ?? echt, min: k.min, max: k.max, schritt: k.schritt } : null };
}
