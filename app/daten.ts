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
  };
  auto: {
    da: boolean; da_bekannt: boolean; stecker: "laedt" | "angesteckt" | "frei" | null;
    kw: number | null; ladestand: number | null;
  };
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
