"use client";
// Der Schrank in 3D. three.js wird erst geladen, wenn er wirklich zu sehen ist
import { useEffect, useRef, useState } from "react";
import type { Leben, Platz } from "./schrank/modell";
import type { Szene } from "./schrank/szene";
import { NAMEN, type Geraet, type Id } from "./serverdaten";

const IM_SCHRANK: Record<Platz, { id: Id | null; name: string }> = {
  raspi: { id: "raspi", name: NAMEN.raspi }, nas: { id: "nas", name: NAMEN.nas }, platten: { id: "nas", name: "Festplatten vom NAS" },
  router: { id: "router", name: NAMEN.router }, switch: { id: "switch", name: NAMEN.switch }, strom: { id: null, name: "Überspannungsschutz" },
};
const PLAETZE = Object.keys(IM_SCHRANK) as Platz[];
const GEWAEHLT: Partial<Record<Id, Platz>> = { raspi: "raspi", nas: "nas", router: "router", switch: "switch" };

export function leben(geraete: Geraet[]): Leben {
  const l: Leben = {};
  for (const g of geraete) {
    if (g.id === "server") continue;
    const daten = g.netz ? g.netz.rein + g.netz.raus : 0;
    l[g.id] = { da: g.da, cpu: g.cpu, ram: g.ram?.prozent, temperatur: g.temperatur, ports: g.ports?.map((p) => p.an), last: Math.min(1, Math.log10(1 + daten / 2e4) / 3) };
    if (g.id === "nas") l.platten = { da: g.da };
  }
  return l;
}

export function Schrankbild({ geraete, wahl, onWahl }: { geraete: Geraet[]; wahl: Id | null; onWahl(id: Id | null): void }) {
  const bild = useRef<HTMLCanvasElement>(null), schilder = useRef<Partial<Record<Platz, HTMLSpanElement | null>>>({}), szene = useRef<Szene>(null), melde = useRef(onWahl);
  const [ueber, setUeber] = useState<Platz | null>(null), [zustand, setZustand] = useState<"laedt" | "da" | "geht nicht">("laedt");
  useEffect(() => { melde.current = onWahl; });
  useEffect(() => {
    let weg = false;
    import("./schrank/szene").then(({ baueSzene }) => {
      if (weg) return;
      szene.current = baueSzene(bild.current!, {
        onWahl: (p) => melde.current(p && IM_SCHRANK[p].id), onSchweben: setUeber,
        onOrte: (orte) => { for (const p of PLAETZE) { const s = schilder.current[p]; if (s) { s.style.left = `${orte[p].x * 100}%`; s.style.top = `${orte[p].y * 100}%`; } } },
      });
      setZustand("da");
    }).catch(() => { if (!weg) setZustand("geht nicht"); });
    return () => { weg = true; szene.current?.ende(); szene.current = null; };
  }, []);
  const stand = JSON.stringify(leben(geraete));
  useEffect(() => { szene.current?.setze(JSON.parse(stand)); }, [stand, zustand]);
  useEffect(() => { szene.current?.waehle((wahl && GEWAEHLT[wahl]) ?? null); }, [wahl, zustand]);
  if (zustand === "geht nicht") return <div className="schrankbild ohne"><p>Dieses Gerät kann den Schrank nicht in 3D zeigen. Die Werte stehen trotzdem alle hier.</p></div>;
  return (
    <div className={`schrankbild ${zustand}${wahl && GEWAEHLT[wahl] ? " nah" : ""}`}>
      <canvas ref={bild} role="img" aria-label="Netzwerkschrank in 3D, mit dem Finger oder der Maus drehbar" />
      {PLAETZE.map((p) => <span key={p} ref={(e) => { schilder.current[p] = e; }} className={p === ueber ? "schild an" : "schild"} aria-hidden>{IM_SCHRANK[p].name}</span>)}
      {wahl && GEWAEHLT[wahl] && <button type="button" className="ganz" onClick={() => onWahl(null)}>Ganzer Schrank</button>}
    </div>
  );
}
