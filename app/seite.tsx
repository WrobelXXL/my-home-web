"use client";
// Haus vor passendem Himmel. Die Schrift wird hell, sobald es draußen dunkel ist
import { useEffect } from "react";
import type { Daten } from "./daten";
import { Haus } from "./haus";
import { dunkel, stimmung } from "./stimmung";

export function Seite({ daten, weg, children }: { daten: Daten; weg?: boolean; children?: React.ReactNode }) {
  const s = stimmung(daten), nacht = dunkel(s);
  useEffect(() => { document.documentElement.classList.toggle("dunkel", nacht); }, [nacht]);
  return (
    <main className="seite">
      <div className={`himmel ${s}`} key={s} />
      <Haus daten={daten} weg={weg} />
      {children}
    </main>
  );
}
