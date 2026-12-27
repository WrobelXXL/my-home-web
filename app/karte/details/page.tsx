"use client";
// Inhalt des Fensters nach einem Klick, für die Karte in Home Assistant: /karte/details?art=batterie oder ?art=wetter.
// Zurück geht { haus: "hoehe", px }, damit das Fenster so hoch wird wie sein Inhalt, und { haus: "zu" } bei Escape
import { useEffect, useRef, useSyncExternalStore } from "react";
import { useDaten } from "../../daten";
import { GERAETE, Geraetefenster, type Geraet } from "../../geraete";
import { Wetterfenster } from "../../vorhersage";
import { sende, useEltern } from "../eltern";

const nie = () => () => {};
const lies = () => new URLSearchParams(location.search).get("art") ?? "";

function Geraeteseite({ art, umgebung }: { art: Geraet; umgebung: ReturnType<typeof useEltern>["umgebung"] }) {
  const { daten, weg } = useDaten();
  if (daten) return <Geraetefenster art={art} daten={daten} umgebung={umgebung} />;
  return weg && <article className="fenster"><header><h2>{GERAETE[art]}</h2><p>Keine Verbindung zu den Geräten.</p></header></article>;
}

export default function Details() {
  const art = useSyncExternalStore(nie, lies, () => ""), { umgebung, vorhersage } = useEltern(), ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const o = new ResizeObserver(() => { const px = Math.ceil(ref.current!.getBoundingClientRect().height); if (px) sende("hoehe", { px }); });
    o.observe(ref.current!);
    const taste = (e: KeyboardEvent) => { if (e.key === "Escape") sende("zu"); };
    window.addEventListener("keydown", taste);
    return () => { o.disconnect(); window.removeEventListener("keydown", taste); };
  }, []);
  return (
    <div ref={ref}>
      {art === "wetter" ? umgebung && vorhersage && <Wetterfenster umgebung={umgebung} vorhersage={vorhersage} />
        : Object.hasOwn(GERAETE, art) && umgebung && <Geraeteseite art={art as Geraet} umgebung={umgebung} />}
    </div>
  );
}
