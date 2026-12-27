"use client";
import { useDaten } from "./daten";
import { Seite } from "./seite";

export default function Start() {
  const { daten, weg } = useDaten();
  if (daten) return <Seite daten={daten} weg={weg} />;
  return <main className="seite"><p>{weg ? "Die API antwortet nicht. Läuft my-home-api?" : "Wird geladen"}</p></main>;
}
