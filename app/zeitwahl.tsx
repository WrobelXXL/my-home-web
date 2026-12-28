"use client";
// Welcher Zeitraum: Tag, Woche, Monat oder Jahr, mit den Pfeilen zurück und wieder vor
import { useState } from "react";
import type { Zeitraum } from "./daten";
import { datum, kurzdatum, monatJahr } from "./zahlen";

const NAMEN: Record<Zeitraum, string> = { tag: "Tag", woche: "Woche", monat: "Monat", jahr: "Jahr" };

/** Gerechnet wird wie in my-home-api: Die Woche fängt am Montag an, Monat und Jahr am Ersten */
export function zeitname(zeitraum: Zeitraum, zurueck: number, heute = new Date()) {
  const [j, m, t] = [heute.getFullYear(), heute.getMonth(), heute.getDate()];
  if (zeitraum === "tag") return zurueck === 0 ? "Heute" : zurueck === 1 ? "Gestern" : datum(new Date(j, m, t - zurueck));
  if (zeitraum === "monat") return monatJahr(new Date(j, m - zurueck, 1));
  if (zeitraum === "jahr") return String(j - zurueck);
  const montag = t - ((heute.getDay() + 6) % 7) - zurueck * 7;
  return `${kurzdatum(new Date(j, m, montag))} bis ${kurzdatum(new Date(j, m, montag + 6))}`;
}

export function useZeitwahl() {
  const [wahl, setWahl] = useState<{ zeitraum: Zeitraum; zurueck: number }>({ zeitraum: "tag", zurueck: 0 });
  return { ...wahl, setWahl };
}

/** ende: weiter zurück gibt es nichts mehr */
export function Zeitwahl({ zeitraum, zurueck, setWahl, ende }: ReturnType<typeof useZeitwahl> & { ende: boolean }) {
  return (
    <div className="zeitwahl">
      <div className="wahl" role="group" aria-label="Zeitraum">
        {(Object.keys(NAMEN) as Zeitraum[]).map((z) => <button key={z} type="button" aria-pressed={z === zeitraum} onClick={() => setWahl({ zeitraum: z, zurueck: 0 })}>{NAMEN[z]}</button>)}
      </div>
      <div className="blaettern">
        <button type="button" aria-label="Zurück" disabled={ende} onClick={() => setWahl({ zeitraum, zurueck: zurueck + 1 })}><svg viewBox="0 0 24 24" aria-hidden><path d="m14.5 5-7 7 7 7" /></svg></button>
        <strong aria-live="polite">{zeitname(zeitraum, zurueck)}</strong>
        <button type="button" aria-label="Vor" disabled={zurueck === 0} onClick={() => setWahl({ zeitraum, zurueck: zurueck - 1 })}><svg viewBox="0 0 24 24" aria-hidden><path d="m9.5 5 7 7-7 7" /></svg></button>
      </div>
    </div>
  );
}
