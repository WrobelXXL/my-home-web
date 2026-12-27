"use client";
// Nur das Haus, durchsichtig, für die Karte in Home Assistant (public/karte.js).
// Die Karte sagt mit { haus: "thema", dunkel, gross }, ob das Dashboard hell oder dunkel ist und ob das Haus schon groß
// gezeigt wird. Ein Klick geht als { haus: "klick" } zurück, die Karte öffnet oder schließt dann die große Ansicht
import { useEffect, useState } from "react";
import { useDaten } from "../daten";
import { Haus } from "../haus";

const klick = () => window.parent.postMessage({ haus: "klick" }, "*");

export default function Karte() {
  const { daten, weg } = useDaten();
  const [gross, setGross] = useState(false);
  useEffect(() => {
    const post = (e: MessageEvent) => {
      if (window.parent === window || e.source !== window.parent || e.data?.haus !== "thema") return;
      document.documentElement.classList.toggle("dunkel", !!e.data.dunkel);
      setGross(!!e.data.gross);
    };
    window.addEventListener("message", post);
    window.parent.postMessage({ haus: "bereit" }, "*");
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
      onClick={klick} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); klick(); } }}>
      {daten ? <Haus daten={daten} weg={weg} /> : weg && <div className="haus"><p className="meldung">Keine Verbindung</p></div>}
    </div>
  );
}
