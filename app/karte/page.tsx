"use client";
// Nur das Haus, durchsichtig, für die Karte in Home Assistant (public/karte.js).
// Die Karte schickt { haus: "thema", dunkel, gross, wetter, sonne, steigt }: ob das Dashboard dunkel ist, ob das Haus schon
// groß gezeigt wird, dazu Wetter und Sonne aus Home Assistant. Zurück geht { haus: "klick" }, die Karte öffnet oder
// schließt dann die große Ansicht, und { haus: "kamera", nr } nach einem Klick auf eine der Kameras
import { useEffect, useState } from "react";
import { useDaten } from "../daten";
import { Haus } from "../haus";
import type { Umgebung } from "../stimmung";

const sende = (haus: string, mehr = {}) => window.parent.postMessage({ haus, ...mehr }, "*");
const klick = () => sende("klick"), kamera = (nr: number) => sende("kamera", { nr });

export default function Karte() {
  const { daten, weg } = useDaten();
  const [gross, setGross] = useState(false), [umgebung, setUmgebung] = useState<Umgebung>();
  useEffect(() => {
    const post = (e: MessageEvent) => {
      if (window.parent === window || e.source !== window.parent || e.data?.haus !== "thema") return;
      document.documentElement.classList.toggle("dunkel", !!e.data.dunkel);
      setGross(!!e.data.gross);
      setUmgebung({ wetter: e.data.wetter, sonne: e.data.sonne, steigt: e.data.steigt });
    };
    window.addEventListener("message", post);
    sende("bereit");
    return () => window.removeEventListener("message", post);
  }, []);
  useEffect(() => {
    if (!gross) return;
    const taste = (e: KeyboardEvent) => { if (e.key === "Escape") klick(); };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [gross]);
  return (
    <div className="klickbar" role="button" tabIndex={0} aria-label={gross ? "Große Ansicht schließen" : "Haus groß anzeigen"}
      onClick={klick} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); klick(); } }}>
      {daten ? <Haus daten={daten} weg={weg} umgebung={umgebung} onKamera={kamera} /> : weg && <div className="haus"><p className="meldung">Keine Verbindung</p></div>}
    </div>
  );
}
