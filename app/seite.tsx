"use client";
// Haus vor passendem Himmel. Die Schrift wird hell, sobald es draußen dunkel ist
import { useEffect, useRef, useState } from "react";
import type { Daten } from "./daten";
import { GERAETE, Geraetefenster, type Geraet } from "./geraete";
import { Haus, type Ziel } from "./haus";
import { dunkel, stimmung } from "./stimmung";

export function Seite({ daten, weg, children }: { daten: Daten; weg?: boolean; children?: React.ReactNode }) {
  const s = stimmung(daten), nacht = dunkel(s), [offen, setOffen] = useState<Geraet | null>(null), blatt = useRef<HTMLDialogElement>(null);
  useEffect(() => { document.documentElement.classList.toggle("dunkel", nacht); }, [nacht]);
  useEffect(() => { if (offen) blatt.current?.showModal(); }, [offen]);
  return (
    <main className="seite">
      <div className={`himmel ${s}`} key={s} />
      <Haus daten={daten} weg={weg} onZiel={(z: Ziel) => { if (Object.hasOwn(GERAETE, z)) setOffen(z as Geraet); }} />
      {children}
      {offen && (
        <dialog ref={blatt} className="blatt" aria-label={GERAETE[offen]} onClose={() => setOffen(null)} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
          <button type="button" className="zu" aria-label="Schließen" onClick={() => blatt.current?.close()} />
          <div className="inhalt"><Geraetefenster art={offen} daten={daten} /></div>
        </dialog>
      )}
    </main>
  );
}
