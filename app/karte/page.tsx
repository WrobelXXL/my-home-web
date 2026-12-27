"use client";
// Nur das Haus, durchsichtig, für die Karte in Home Assistant (public/karte.js).
// Die Karte sagt mit { haus: "thema", dunkel }, ob das Dashboard hell oder dunkel ist
import { useEffect } from "react";
import { useDaten } from "../daten";
import { Haus } from "../haus";

export default function Karte() {
  const { daten, weg } = useDaten();
  useEffect(() => {
    const post = (e: MessageEvent) => {
      if (window.parent === window || e.source !== window.parent || e.data?.haus !== "thema") return;
      document.documentElement.classList.toggle("dunkel", !!e.data.dunkel);
    };
    window.addEventListener("message", post);
    window.parent.postMessage({ haus: "bereit" }, "*");
    return () => window.removeEventListener("message", post);
  }, []);
  if (daten) return <Haus daten={daten} weg={weg} />;
  return weg ? <div className="haus"><p className="meldung">Keine Verbindung</p></div> : null;
}
