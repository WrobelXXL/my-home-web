"use client";
// Server und Netzwerk, so antwortet die API (Repo my-home-api, geraete.py). null = unbekannt
import { useEffect, useState } from "react";
import { zahl } from "./zahlen";

export const NAMEN = { server: "Server", raspi: "Raspberry Pi", nas: "NAS", router: "Router", switch: "Switch" };
export type Id = keyof typeof NAMEN;
export type Platte = { name: string; belegt: number; gesamt: number; prozent: number | null };
export type Buchse = { name: string; an: boolean; mbit: number | null; rein: number | null; raus: number | null };
export type Geraet = {
  id: Id; eingerichtet: boolean; da: boolean | null; verfuegbar: number | null; gezaehlt_seit: number | null;
  hostname?: string | null; system?: string | null; seit?: number | null; kerne?: number; cpu?: number | null; last?: number | null;
  ram?: { belegt: number | null; gesamt: number | null; prozent: number | null }; temperatur?: number | null; netz?: { rein: number; raus: number } | null;
  platten?: Platte[]; raid?: { gut: boolean; baut: boolean; aktiv: number; soll: number } | null; ports?: Buchse[]; antwort_ms?: number | null; snmp?: boolean;
};
export type Backup = { laeuft: number | null; gelungen: number | null; letzter_erfolg: number | null; dauer_sekunden: number | null; groesse_bytes: number | null; neu_bytes: number | null; datenbanken_gut: number | null; datenbanken_fehler: number | null };
export type Serverdaten = { zeit: number; geraete: Geraet[]; backup: Backup | null };
export type Zeitraum = "stunden" | "woche" | "monat";
export type Messpunkt = { zeit: number; cpu: number | null; ram: number | null; temperatur: number | null; rein: number | null; raus: number | null; da: number | null };
export type Serververlauf = { geraet: Id; zeitraum: Zeitraum; von: number; bis: number; schritt: number; punkte: Messpunkt[] };

/** Fragt regelmäßig nach, aber nur solange jemand hinschaut. undefined = noch keine Antwort, null = keine Verbindung */
function useAbfrage<A>(adresse: string, pause: number) {
  const [antwort, setAntwort] = useState<{ adresse: string; wert: A | null }>();
  useEffect(() => {
    let ende = false, fehler = 0;
    const frage = async () => {
      if (document.hidden) return;
      try {
        const a = await fetch(adresse, { signal: AbortSignal.timeout(8000) });
        if (!a.ok) throw new Error(String(a.status));
        const wert = await a.json();
        fehler = 0;
        if (!ende) setAntwort({ adresse, wert });
      } catch {
        if (++fehler >= 3 && !ende) setAntwort({ adresse, wert: null });          // ein Aussetzer allein ist keine Meldung wert
      }
    };
    void frage();
    const uhr = setInterval(frage, pause);
    document.addEventListener("visibilitychange", frage);
    return () => { ende = true; clearInterval(uhr); document.removeEventListener("visibilitychange", frage); };
  }, [adresse, pause]);
  return antwort?.adresse === adresse ? antwort.wert : undefined;
}
export const useServer = () => useAbfrage<Serverdaten>("/api/server", 5000);
export const useSerververlauf = (geraet: Id, zeitraum: Zeitraum) => useAbfrage<Serververlauf>(`/api/server/verlauf?geraet=${geraet}&zeitraum=${zeitraum}`, 60_000);

/** Speichergröße wie auf der Verpackung: 1 TB = 1000 GB. ram: wie bei Arbeitsspeicher üblich, 1 GB = 1024 MB */
export function groesse(b: number | null | undefined, ram = false) {
  if (b === null || b === undefined) return "–";
  const k = ram ? 1024 : 1000;
  for (const [n, e] of [["TB", 4], ["GB", 3], ["MB", 2]] as const) if (b >= k ** e || n === "MB") { const v = b / k ** e; return `${zahl(v, 0, v < 10 ? 1 : 0)} ${n}`; }
}
/** Bytes je Sekunde als Datenrate, wie beim Internetanschluss in Megabit */
export const mbit = (b: number) => (b * 8) / 1e6;
export function rate(b: number | null | undefined) {
  if (b === null || b === undefined) return "–";
  const m = mbit(b);
  return m >= 1 ? `${zahl(m, 0, m < 10 ? 1 : 0)} Mbit/s` : `${zahl(m * 1000)} kbit/s`;
}
const viele = (n: number, eins: string, mehr: string) => `${n} ${n === 1 ? eins : mehr}`;
/** Zeitspanne in der größten passenden Einheit */
export function spanne(sekunden: number) {
  const m = Math.max(0, Math.floor(sekunden / 60)), h = Math.floor(m / 60), t = Math.floor(h / 24);
  return t >= 2 ? viele(t, "Tag", "Tagen") : h >= 1 ? viele(h, "Stunde", "Stunden") : viele(m, "Minute", "Minuten");
}

/** Was nicht stimmt, das Wichtigste zuerst */
export function sorgen({ geraete, backup, zeit }: Serverdaten) {
  const s: string[] = geraete.filter((g) => g.da === false).map((g) => `${NAMEN[g.id]} antwortet nicht`);
  for (const g of geraete) {
    if (g.raid && !g.raid.gut) s.push(g.raid.baut ? `${NAMEN[g.id]}: Die Spiegelung wird gerade wiederhergestellt` : `${NAMEN[g.id]}: Eine gespiegelte Platte fehlt`);
    for (const p of g.platten ?? []) if ((p.prozent ?? 0) >= 90) s.push(`${NAMEN[g.id]}: ${p.name} ist zu ${zahl(p.prozent)} % voll`);
    if ((g.temperatur ?? 0) >= 80) s.push(`${NAMEN[g.id]} ist ${zahl(g.temperatur)} °C heiß`);
  }
  if (backup && !backup.laeuft) {
    if (backup.gelungen === 0) s.push("Das letzte Backup ist fehlgeschlagen");
    else if (backup.letzter_erfolg && zeit - backup.letzter_erfolg > 36 * 3600) s.push(`Das letzte Backup ist ${spanne(zeit - backup.letzter_erfolg)} alt`);
    if (backup.datenbanken_fehler) s.push(`${viele(backup.datenbanken_fehler, "Datenbank fehlt", "Datenbanken fehlen")} im Backup`);
  }
  return s;
}
