"use client";
// Haus vor passendem Himmel. Die Schrift wird hell, sobald es draußen dunkel ist
import { useEffect } from "react";
import type { Daten } from "./daten";
import { Haus, licht } from "./haus";

export function Seite({ daten, weg, children }: { daten: Daten; weg?: boolean; children?: React.ReactNode }) {
  const { daemmer, nacht } = licht(daten.sonne);
  useEffect(() => { document.documentElement.classList.toggle("dunkel", daemmer > 0.5); }, [daemmer]);
  return (
    <main className="seite">
      <div className="himmel">
        <div className="daemmer" style={{ opacity: daemmer }} /><div className="nacht" style={{ opacity: nacht }} />
      </div>
      <Haus daten={daten} weg={weg} />
      {children}
    </main>
  );
}
