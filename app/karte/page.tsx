"use client";
// Nur das Haus, durchsichtig, für die Karte in Home Assistant (public/karte.js).
// Die Karte schickt { haus: "thema", dunkel, wetter, temperatur, sonne, steigt }: ob das Dashboard dunkel ist, dazu Wetter
// und Sonne aus Home Assistant. Zurück geht { haus: "ziel", ziel } nach einem Klick auf ein Gerät, eine Kamera oder das Wetter
import { useDaten } from "../daten";
import { Haus, type Ziel } from "../haus";
import { sende, useEltern } from "./eltern";

const zeige = (ziel: Ziel) => sende("ziel", { ziel });

export default function Karte() {
  const { daten, weg } = useDaten(), { umgebung } = useEltern();
  if (daten) return <Haus daten={daten} weg={weg} umgebung={umgebung} kameras onZiel={zeige} />;
  return weg && <div className="haus"><p className="meldung">Keine Verbindung</p></div>;
}
