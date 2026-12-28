"use client";
// So antwortet die API (Repo my-home-api, logik.py). Leistungen in kW, null = unbekannt
import { useEffect, useState } from "react";

export type Daten = {
  verbunden: boolean;
  sonne: number;                                                    // Höhe der Sonne in Grad
  steigt?: boolean | null;                                          // Sonne steigt, es ist also Morgen
  wetter?: string | null;                                           // Zustand einer Wetter-Entität, z. B. "rainy"
  solar: { kw: number | null };
  haushalt: { kw: number | null };
  netz: { kw: number | null; zustand: "bezug" | "einspeisung" | "ruht" | null };        // + = Bezug
  batterie: {
    prozent: number | null; kw: number | null; zustand: "laedt" | "entlaedt" | "ruht" | null;
    balken: number | null; balken_max: number; leer: boolean | null;
    inhalt_kwh?: number | null; groesse_kwh?: number | null; zyklen?: number | null; stunden?: number | null;     // so lange lädt oder reicht sie noch
  };
  auto: {
    da: boolean; da_bekannt: boolean; stecker: "laedt" | "angesteckt" | "frei" | null;
    kw: number | null; ladestand: number | null;
  };
  technik?: { betriebsart?: string | null; volt: number | null; hertz: number | null; am_netz: boolean | null };
};

/** Angaben zur Batterie aus den Einstellungen der Karte in Home Assistant, alle freiwillig */
export type Schild = { modell?: string; kapazitaet?: number; serie?: string; zyklen?: number; stand?: string };

const ENERGIEN = ["solar", "haushalt", "direkt", "bezug", "einspeisung", "geladen", "entladen", "auto"] as const;
export type Energien = Record<(typeof ENERGIEN)[number], number | null>;
export type Zeitraum = "tag" | "woche" | "monat" | "jahr";
/** tag: kW alle paar Minuten, woche und monat: kWh je Tag, jahr: je Monat. Zeiten in Sekunden seit 1970.
    zurueck: 0 = jetzt, 1 = gestern, letzte Woche und so weiter */
export type Verlauf = {
  zeitraum: Zeitraum; zurueck: number; von: number; bis: number; schritt: number; seit: number | null;
  punkte: (Energien & { zeit: number; prozent?: number | null; prozent_min?: number | null; prozent_max?: number | null; ladestand?: number | null })[]; summen: Energien | null;
};

const PAUSE = 5000;

/** Fragt alle paar Sekunden nach, aber nur solange jemand hinschaut. null = noch keine Antwort */
export function useDaten() {
  const [daten, setDaten] = useState<Daten | null>(null);
  const [weg, setWeg] = useState(false);

  useEffect(() => {
    let wecker = 0, fehler = 0, ende = false, laeuft = false;
    const frage = async () => {
      if (laeuft || ende || document.hidden) return;
      laeuft = true;
      clearTimeout(wecker);
      try {
        const a = await fetch("/api/haus", { signal: AbortSignal.timeout(8000) });
        if (!a.ok) throw new Error(String(a.status));
        const d = await a.json();
        if (ende) return;
        setDaten(d); setWeg(false); fehler = 0;
      } catch {
        if (++fehler >= 3 && !ende) setWeg(true);                   // ein Aussetzer allein ist keine Meldung wert
      } finally {
        laeuft = false;
      }
      if (!ende) wecker = window.setTimeout(frage, PAUSE);
    };
    void frage();
    document.addEventListener("visibilitychange", frage);
    return () => { ende = true; clearTimeout(wecker); document.removeEventListener("visibilitychange", frage); };
  }, []);

  return { daten, weg };
}

/** Statistik für einen Zeitraum, jede Minute frisch. undefined = lädt noch, null = gibt es nicht */
export function useVerlauf(zeitraum: Zeitraum, zurueck = 0) {
  const [verlauf, setVerlauf] = useState<Verlauf | null>();
  useEffect(() => {
    let ende = false;
    const frage = async () => {
      if (document.hidden) return;
      try {
        const a = await fetch(`/api/verlauf?zeitraum=${zeitraum}&zurueck=${zurueck}`, { signal: AbortSignal.timeout(8000) });
        if (!a.ok) throw new Error(String(a.status));
        const v = await a.json();
        if (!ende) setVerlauf(v);
      } catch {
        if (!ende) setVerlauf((alt) => (alt?.zeitraum === zeitraum && alt.zurueck === zurueck ? alt : null));
      }
    };
    void frage();
    const uhr = setInterval(frage, 60_000);
    return () => { ende = true; clearInterval(uhr); };
  }, [zeitraum, zurueck]);
  return verlauf && (verlauf.zeitraum !== zeitraum || verlauf.zurueck !== zurueck) ? undefined : verlauf;
}
