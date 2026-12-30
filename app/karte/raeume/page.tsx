"use client";
// Alle Räume mit ihrem Thermostat, für die Karte "Meine Räume" in Home Assistant (public/karten/raeume.js).
// Zurück geht { haus: "raum", nr } nach einem Klick, { haus: "stelle", nr, ziel } vom Rädchen und { haus: "hoehe", px }
import { useEffect, useRef } from "react";
import { lage, useZiel, type Raum } from "../../raum";
import { Thermostat } from "../../thermostat";
import { sende, useEltern } from "../eltern";

function Raumkarte({ raum, dunkel, fehler }: { raum: Raum; dunkel: boolean; fehler?: string }) {
  const { ziel, wunsch, stelle, stellung } = useZiel(raum), k = raum.klima, oeffne = () => sende("raum", { nr: raum.nr });
  return (
    <li className="raum">
      <Thermostat name={raum.name} ist={k?.ist ?? null} stellung={stellung} heizt={k?.heizt} an={k?.an || wunsch !== null} plan={!!raum.plan} dunkel={dunkel} onStelle={stelle} onKlick={oeffne} />
      <button type="button" onClick={oeffne}><strong>{raum.name}</strong><span role="status">{fehler ?? (wunsch !== null ? `Stellt ${wunsch.toLocaleString("de-DE")}° ein` : lage(raum, ziel))}</span>{raum.kontakt?.da && raum.kontakt.offen && <span className="auf">Fenster offen</span>}</button>
    </li>
  );
}

export default function Raeume() {
  const { raeume, dunkel, fehler } = useEltern(), ref = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const o = new ResizeObserver(() => { const px = Math.ceil(ref.current!.getBoundingClientRect().height); if (px) sende("hoehe", { px }); });
    o.observe(ref.current!);
    return () => o.disconnect();
  }, []);
  return <ul className="raeume" ref={ref}>{raeume?.map((r) => <Raumkarte key={r.nr} raum={r} dunkel={dunkel} fehler={fehler?.nr === r.nr ? fehler.text : undefined} />)}</ul>;
}
