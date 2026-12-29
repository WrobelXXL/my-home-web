"use client";
// Diagramme für die Statistiken: eine Kurve über den Tag, Balken über Tage oder Monate. Farben stehen in details.css
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { datum, monat, monatJahr, tagImMonat, uhrzeit, wochentag, zahl } from "./zahlen";

export type Reihe<P> = { name: string; farbe: string; wert: (p: P) => number | null };
type Punkt = { zeit: number };
const HOCH = 190, OBEN = 12, UNTEN = 24;
export const LINKS = 34, RECHTS = 6;

/** Beschriftung unter Balken: Wochentage, Tage oder Monate, je nachdem wie viele es sind */
export const fachname = (anzahl: number, t: number) => (anzahl === 12 ? monat(t * 1000).slice(0, 3) : anzahl > 10 ? tagImMonat(t * 1000) : wochentag(t * 1000));
export const fachtitel = (anzahl: number, t: number) => (anzahl === 12 ? monatJahr : datum)(t * 1000);
/** Bei einem ganzen Monat steht nur unter jedem siebten Tag etwas */
export const beschriftet = (anzahl: number, i: number) => anzahl <= 12 || i % 7 === 0;

export function useBreite() {
  const ref = useRef<HTMLDivElement>(null), [breite, setBreite] = useState(0);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setBreite(Math.round(e.contentRect.width)));
    o.observe(ref.current!);
    return () => o.disconnect();
  }, []);
  return [ref, breite] as const;
}

/** Runde Teilstriche: 0, 1, 2, 3 oder 0, 5, 10 */
export function skala(max: number) {
  const roh = Math.max(max, 0.3) / 3, z = 10 ** Math.floor(Math.log10(roh)), schritt = [1, 2, 2.5, 5, 10].find((f) => f * z >= roh)! * z;
  return Array.from({ length: Math.ceil(Math.max(max, 0.3) / schritt - 1e-9) + 1 }, (_, i) => i * schritt);
}

function Legende<P>({ reihen }: { reihen: Reihe<P>[] }) {
  if (reihen.length < 2) return null;
  return <ul className="legende">{reihen.map((r) => <li key={r.name}><i style={{ background: r.farbe }} />{r.name}</li>)}</ul>;
}

function Hinweis<P>({ p, reihen, einheit, titel, x, breite }: { p: P; reihen: Reihe<P>[]; einheit: string; titel: string; x: number; breite: number }) {
  return (
    <div className="hinweis" style={x < breite / 2 ? { left: x + 10 } : { right: breite - x + 10 }}>
      <span>{titel}</span>
      {reihen.map((r) => <b key={r.name}><i style={{ background: r.farbe }} />{zahl(r.wert(p), einheit === "%" ? 0 : 1, einheit === "%" ? 0 : 2)} {einheit}{reihen.length > 1 && <em>{r.name}</em>}</b>)}
    </div>
  );
}

function Raster({ striche, y, breite }: { striche: number[]; y: (v: number) => number; breite: number }) {
  return striche.map((s) => (
    <g key={s}><line x1={LINKS} x2={breite - RECHTS} y1={y(s)} y2={y(s)} className={s ? "raster" : "grund"} /><text x={LINKS - 8} y={y(s) + 4} textAnchor="end">{zahl(s, 0, 2)}</text></g>
  ));
}

/** Zeiger bewegen, tippen oder Pfeiltasten: welcher Punkt gerade gemeint ist */
export function useWahl(anzahl: number, finde: (x: number) => number) {
  const [wahl, setWahl] = useState<number | null>(null);
  const zeige = (e: PointerEvent<HTMLDivElement>) => { if (anzahl) setWahl(finde(e.clientX - e.currentTarget.getBoundingClientRect().left)); };
  return [wahl !== null && wahl < anzahl ? wahl : null, {
    onPointerMove: zeige, onPointerDown: zeige, onPointerLeave: () => setWahl(null), onBlur: () => setWahl(null), tabIndex: 0,
    onKeyDown: (e: KeyboardEvent) => {
      const s = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (s && anzahl) { e.preventDefault(); setWahl((w) => Math.min(anzahl - 1, Math.max(0, w === null ? (s > 0 ? 0 : anzahl - 1) : w + s))); }
    },
  }] as const;
}

/** marken: Beschriftung unter der Kurve, sonst die Uhrzeiten eines Tages. titel: was über den Werten steht */
export function Kurve<P extends Punkt>({ punkte, reihen, von, bis, schritt, einheit, hoechstens, name, marken, titel }: {
  punkte: P[]; reihen: Reihe<P>[]; von: number; bis: number; schritt: number; einheit: string; hoechstens?: number; name: string; marken?: { zeit: number; text: string }[]; titel?: (zeit: number) => string;
}) {
  const [ref, breite] = useBreite();
  const striche = hoechstens ? [0, hoechstens / 2, hoechstens] : skala(Math.max(0, ...punkte.flatMap((p) => reihen.map((r) => r.wert(p) ?? 0))));
  const innen = Math.max(1, breite - LINKS - RECHTS);
  const x = (z: number) => LINKS + ((z + schritt / 2 - von) / (bis - von)) * innen, y = (v: number) => HOCH - UNTEN - (v / striche.at(-1)!) * (HOCH - OBEN - UNTEN);
  const [wahl, griff] = useWahl(punkte.length, (px) => punkte.reduce((b, p, i) => (Math.abs(x(p.zeit) - px) < Math.abs(x(punkte[b].zeit) - px) ? i : b), 0));

  // Wo Werte fehlen, reißt die Linie ab
  const stuecke = (r: Reihe<P>) => {
    const alle: [number, number][][] = [];
    let zuletzt = -Infinity;
    for (const p of punkte) {
      const v = r.wert(p);
      if (v === null) continue;
      if (p.zeit - zuletzt > schritt * 2.5) alle.push([]);
      alle.at(-1)!.push([x(p.zeit), y(v)]);
      zuletzt = p.zeit;
    }
    return alle;
  };
  return (
    <figure className="diagramm">
      <Legende reihen={reihen} />
      <div ref={ref} className="flaeche" role="img" aria-label={name} {...griff}>
        {breite > 0 && (
          <svg width={breite} height={HOCH}>
            <Raster striche={striche} y={y} breite={breite} />
            {marken ? marken.map(({ zeit, text }) => { const l = LINKS + ((zeit - von) / (bis - von)) * innen; return l < breite - 24 && <text key={zeit} x={l} y={HOCH - 6} textAnchor={l < LINKS + 20 ? "start" : "middle"}>{text}</text>; }) : [0, 6, 12, 18, 24].map((h) => <text key={h} x={LINKS + (h / 24) * innen} y={HOCH - 6} textAnchor={h === 0 ? "start" : h === 24 ? "end" : "middle"}>{h} Uhr</text>)}
            {reihen.map((r) => stuecke(r).map((s, i) => (
              s.length === 1 ? <circle key={r.name + i} cx={s[0][0]} cy={s[0][1]} r="3" fill={r.farbe} /> : (
                <g key={r.name + i}>
                  <path d={`M${s.map((q) => q.join(" ")).join("L")}L${s.at(-1)![0]} ${y(0)}L${s[0][0]} ${y(0)}Z`} fill={r.farbe} opacity={reihen.length > 1 ? 0.1 : 0.18} />
                  <path d={`M${s.map((q) => q.join(" ")).join("L")}`} fill="none" stroke={r.farbe} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                </g>
              ))))}
            {wahl !== null && (
              <g>
                <line x1={x(punkte[wahl].zeit)} x2={x(punkte[wahl].zeit)} y1={OBEN} y2={HOCH - UNTEN} className="faden" />
                {reihen.map((r) => { const v = r.wert(punkte[wahl]); return v === null ? null : <circle key={r.name} cx={x(punkte[wahl].zeit)} cy={y(v)} r="5" fill={r.farbe} className="knopf" />; })}
              </g>
            )}
          </svg>
        )}
        {wahl !== null && <Hinweis p={punkte[wahl]} reihen={reihen} einheit={einheit} titel={titel?.(punkte[wahl].zeit) ?? `${uhrzeit(punkte[wahl].zeit * 1000)} Uhr`} x={x(punkte[wahl].zeit)} breite={breite} />}
      </div>
    </figure>
  );
}

export function Balken<P extends Punkt>({ punkte, reihen, einheit, name }: { punkte: P[]; reihen: Reihe<P>[]; einheit: string; name: string }) {
  const [ref, breite] = useBreite();
  const striche = skala(Math.max(0, ...punkte.flatMap((p) => reihen.map((r) => r.wert(p) ?? 0))));
  const fach = Math.max(1, breite - LINKS - RECHTS) / Math.max(1, punkte.length), luft = fach > 20 ? 2 : 1;
  const dick = Math.max(1.5, Math.min(24, (fach * 0.72 - luft * (reihen.length - 1)) / reihen.length));
  const y = (v: number) => HOCH - UNTEN - (v / striche.at(-1)!) * (HOCH - OBEN - UNTEN), mitte = (i: number) => LINKS + (i + 0.5) * fach;
  const [wahl, griff] = useWahl(punkte.length, (px) => Math.min(punkte.length - 1, Math.max(0, Math.floor((px - LINKS) / fach))));
  return (
    <figure className="diagramm">
      <Legende reihen={reihen} />
      <div ref={ref} className="flaeche" role="img" aria-label={name} {...griff}>
        {breite > 0 && (
          <svg width={breite} height={HOCH}>
            <Raster striche={striche} y={y} breite={breite} />
            {punkte.map((p, i) => (
              <g key={p.zeit} opacity={wahl === null || wahl === i ? 1 : 0.45}>
                {reihen.map((r, j) => {
                  const v = r.wert(p) ?? 0, h = y(0) - y(v), l = mitte(i) + (j - reihen.length / 2) * (dick + luft) + luft / 2, k = Math.min(4, h, dick / 2);
                  return h > 0.4 && <path key={r.name} fill={r.farbe} d={`M${l} ${y(0)}V${y(v) + k}q0 ${-k} ${k} ${-k}h${dick - 2 * k}q${k} 0 ${k} ${k}V${y(0)}Z`} />;
                })}
                {beschriftet(punkte.length, i) && <text x={mitte(i)} y={HOCH - 6} textAnchor="middle">{fachname(punkte.length, p.zeit)}</text>}
              </g>
            ))}
          </svg>
        )}
        {wahl !== null && <Hinweis p={punkte[wahl]} reihen={reihen} einheit={einheit} titel={fachtitel(punkte.length, punkte[wahl].zeit)} x={mitte(wahl)} breite={breite} />}
      </div>
      <table className="unsichtbar">
        <caption>{name}</caption>
        <thead><tr><th>Zeit</th>{reihen.map((r) => <th key={r.name}>{r.name}</th>)}</tr></thead>
        <tbody>{punkte.map((p) => <tr key={p.zeit}><th>{fachtitel(punkte.length, p.zeit)}</th>{reihen.map((r) => <td key={r.name}>{zahl(r.wert(p), 1)} {einheit}</td>)}</tr>)}</tbody>
      </table>
    </figure>
  );
}
