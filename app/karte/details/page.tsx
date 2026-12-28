"use client";
// Inhalt des Fensters nach einem Klick, für die Karte in Home Assistant: /karte/details?art=batterie, energie, wetter oder raum&nr=0.
// Zurück geht { haus: "hoehe", px }, damit das Fenster so hoch wird wie sein Inhalt, und { haus: "zu" } bei Escape
import { useEffect, useRef, useSyncExternalStore } from "react";
import { useDaten, type Schild } from "../../daten";
import { Energiefenster } from "../../energie";
import { GERAETE, Geraetefenster, type Geraet } from "../../geraete";
import { Raumfenster } from "../../raumfenster";
import { Wetterfenster } from "../../vorhersage";
import { sende, useEltern } from "../eltern";

const nie = () => () => {};
const lies = () => new URLSearchParams(location.search).get("art") ?? "";
const liesNr = () => Number(new URLSearchParams(location.search).get("nr") ?? -1);

function Geraeteseite({ art, schild, umgebung }: { art: Geraet | "energie"; schild?: Schild; umgebung: ReturnType<typeof useEltern>["umgebung"] }) {
  const { daten, weg } = useDaten();
  if (daten && art === "energie") return <Energiefenster daten={daten} schild={schild} />;
  if (daten) return <Geraetefenster art={art as Geraet} daten={daten} schild={schild} umgebung={umgebung} />;
  return weg && <article className="fenster"><header><h2>{art === "energie" ? "Energie" : GERAETE[art as Geraet]}</h2><p>Keine Verbindung zu den Geräten.</p></header></article>;
}

export default function Details() {
  const art = useSyncExternalStore(nie, lies, () => ""), nr = useSyncExternalStore(nie, liesNr, () => -1), { schild, umgebung, vorhersage, raeume, verlauf, dunkel, fehler } = useEltern(), raum = raeume?.find((r) => r.nr === nr), ref = useRef<HTMLDivElement>(null);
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
        : art === "raum" ? raum && <Raumfenster raum={raum} verlauf={verlauf} dunkel={dunkel} fehler={fehler?.nr === nr ? fehler.text : undefined} />
        : (art === "energie" || Object.hasOwn(GERAETE, art)) && umgebung && <Geraeteseite art={art as Geraet} schild={schild} umgebung={umgebung} />}
    </div>
  );
}
