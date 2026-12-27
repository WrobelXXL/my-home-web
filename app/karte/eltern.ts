"use client";
// Gespräch mit der Karte in Home Assistant, in deren Rahmen diese Seite steckt
import { useEffect, useState } from "react";
import type { Umgebung } from "../stimmung";
import type { Vorhersage } from "../vorhersage";

export const sende = (haus: string, mehr = {}) => window.parent.postMessage({ haus, ...mehr }, "*");

export function useEltern() {
  const [umgebung, setUmgebung] = useState<Umgebung>(), [vorhersage, setVorhersage] = useState<Vorhersage>();
  useEffect(() => {
    const post = (e: MessageEvent) => {
      if (window.parent === window || e.source !== window.parent) return;
      if (e.data?.haus === "vorhersage") setVorhersage(e.data.vorhersage);
      if (e.data?.haus !== "thema") return;
      document.documentElement.classList.toggle("dunkel", !!e.data.dunkel);
      setUmgebung({ wetter: e.data.wetter, sonne: e.data.sonne, steigt: e.data.steigt, temperatur: e.data.temperatur });
    };
    window.addEventListener("message", post);
    sende("bereit");
    return () => window.removeEventListener("message", post);
  }, []);
  return { umgebung, vorhersage };
}
