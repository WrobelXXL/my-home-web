"use client";
// Gespräch mit den Karten in Home Assistant (public/karte.js und public/karten), in deren Rahmen diese Seite steckt
import { useEffect, useState } from "react";
import type { Schild } from "../daten";
import type { Raum, Raumverlauf } from "../raum";
import type { Umgebung } from "../stimmung";
import type { Vorhersage } from "../vorhersage";

export const sende = (haus: string, mehr = {}) => window.parent.postMessage({ haus, ...mehr }, "*");

export function useEltern() {
  const [umgebung, setUmgebung] = useState<Umgebung>(), [vorhersage, setVorhersage] = useState<Vorhersage>(), [dunkel, setDunkel] = useState(false);
  const [raeume, setRaeume] = useState<Raum[]>(), [verlauf, setVerlauf] = useState<Raumverlauf>(), [fehler, setFehler] = useState<{ nr: number; text: string }>();
  const [schild, setSchild] = useState<Schild>();
  useEffect(() => {
    let uhr = 0;
    const post = (e: MessageEvent) => {
      if (window.parent === window || e.source !== window.parent) return;
      const d = e.data;
      if (d?.haus === "vorhersage") setVorhersage(d.vorhersage);
      if (d?.haus === "batterie") setSchild(d.schild);
      if (d?.haus === "raeume") setRaeume(d.raeume);
      if (d?.haus === "raumverlauf") setVerlauf(d.verlauf);
      if (d?.haus === "fehler") { setFehler({ nr: d.nr, text: d.text }); clearTimeout(uhr); uhr = window.setTimeout(() => setFehler(undefined), 6000); }
      if (d?.haus !== "thema") return;
      document.documentElement.classList.toggle("dunkel", !!d.dunkel);
      setDunkel(!!d.dunkel);
      setUmgebung({ wetter: d.wetter, sonne: d.sonne, steigt: d.steigt, temperatur: d.temperatur });
    };
    window.addEventListener("message", post);
    sende("bereit");
    return () => { window.removeEventListener("message", post); clearTimeout(uhr); };
  }, []);
  return { schild, umgebung, vorhersage, dunkel, raeume, verlauf, fehler };
}
