"use client";
// Nur das Haus, durchsichtig, für die Karte in Home Assistant (public/karte.js).
// Die Karte schickt { haus: "thema", dunkel, wetter, sonne, steigt }: ob das Dashboard dunkel ist, dazu Wetter und Sonne
// aus Home Assistant. Zurück geht { haus: "kamera", nr } nach einem Klick auf eine der Kameras
import { useEffect, useState } from "react";
import { useDaten } from "../daten";
import { Haus } from "../haus";
import type { Umgebung } from "../stimmung";

const sende = (haus: string, mehr = {}) => window.parent.postMessage({ haus, ...mehr }, "*");
const kamera = (nr: number) => sende("kamera", { nr });

export default function Karte() {
  const { daten, weg } = useDaten();
  const [umgebung, setUmgebung] = useState<Umgebung>();
  useEffect(() => {
    const post = (e: MessageEvent) => {
      if (window.parent === window || e.source !== window.parent || e.data?.haus !== "thema") return;
      document.documentElement.classList.toggle("dunkel", !!e.data.dunkel);
      setUmgebung({ wetter: e.data.wetter, sonne: e.data.sonne, steigt: e.data.steigt });
    };
    window.addEventListener("message", post);
    sende("bereit");
    return () => window.removeEventListener("message", post);
  }, []);
  if (daten) return <Haus daten={daten} weg={weg} umgebung={umgebung} onKamera={kamera} />;
  return weg && <div className="haus"><p className="meldung">Keine Verbindung</p></div>;
}
