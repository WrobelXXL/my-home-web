"use client";
// Der Thermostat als 3D-Modell (Bilder aus Blender). Ziffern, Zeichen und die Punkte auf dem Rädchen werden darüber gezeichnet
// und perspektivisch auf Glas und Knopf gelegt. Drehen ändert die Zieltemperatur, ein Klick daneben öffnet das Fenster
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { zahl } from "./zahlen";

type Punkt = [number, number];
// Aus Blender: Ecken der Glasfläche und des Deckels auf dem Knopf, oben links, oben rechts, unten rechts, unten links
const GLAS: Punkt[] = [[166.92, 170.57], [797.83, 167.88], [792.5, 855.39], [172.49, 813.1]];
const KNOPF: Punkt[] = [[309.61, 602.76], [543.74, 613.02], [543.45, 864.06], [310.83, 847.55]];

/** Projektive Abbildung vom Einheitsquadrat auf vier Ecken */
function projektion([a, b, c, d]: Punkt[]) {
  const dx1 = b[0] - c[0], dx2 = d[0] - c[0], sx = a[0] - b[0] + c[0] - d[0], dy1 = b[1] - c[1], dy2 = d[1] - c[1], sy = a[1] - b[1] + c[1] - d[1];
  const n = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / n, h = (dx1 * sy - sx * dy1) / n;
  return (u: number, v: number): Punkt => {
    const w = g * u + h * v + 1;
    return [((b[0] - a[0] + g * b[0]) * u + (d[0] - a[0] + h * d[0]) * v + a[0]) / w, ((b[1] - a[1] + g * b[1]) * u + (d[1] - a[1] + h * d[1]) * v + a[1]) / w];
  };
}
const aufGlas = projektion(GLAS), aufKnopf = projektion(KNOPF), MITTE = aufKnopf(0.5, 0.5);

// ---------- Anzeige aus Leuchtpunkten ----------

const STRICHE: Record<string, string> = { 0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abfgcd", "-": "g", " ": "" };
const strich = (von: Punkt, nach: Punkt, n: number): Punkt[] => Array.from({ length: n }, (_, i) => [von[0] + ((nach[0] - von[0]) * i) / (n - 1), von[1] + ((nach[1] - von[1]) * i) / (n - 1)]);
const ORTE: Record<string, Punkt[]> = {
  a: strich([0.14, 0], [0.86, 0], 5), g: strich([0.14, 0.5], [0.86, 0.5], 5), d: strich([0.14, 1], [0.86, 1], 5),
  f: strich([0, 0.07], [0, 0.43], 4), b: strich([1, 0.07], [1, 0.43], 4), e: strich([0, 0.57], [0, 0.93], 4), c: strich([1, 0.57], [1, 0.93], 4),
};
const ziffer = (z: string, x: number, breit: number) => [...(STRICHE[z] ?? "")].flatMap((s) => ORTE[s].map(([u, v]) => aufGlas(x + u * breit, 0.14 + v * 0.33)));

/** Kleines Zeichen auf dem Glas, 24 Einheiten groß, um den Punkt u, v */
function Zeichen({ u, v, d, gefuellt }: { u: number; v: number; d: string; gefuellt?: boolean }) {
  const [x, y] = aufGlas(u, v), [x1, y1] = aufGlas(u + 0.01, v), [x2, y2] = aufGlas(u, v + 0.01), f = 0.0033 / 0.01;
  return <path d={d} transform={`matrix(${[(x1 - x) * f, (y1 - y) * f, (x2 - x) * f, (y2 - y) * f, x, y].join(" ")}) translate(-12 -12)`} fill={gefuellt ? "#fffbe8" : "none"} stroke="#fffbe8" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />;
}
const FLAMME = "M12 2.5c.6 3.6 5.9 6 5.9 11.3A5.9 5.9 0 0 1 12 20.5a5.9 5.9 0 0 1-5.9-6.2c0-2.7 1.5-4.2 2.6-6 .5 1.5 1.2 2.2 2 2.6-.3-3 .1-6 1.3-8.4Z";
const UHR = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7.5V12.5h4", FUNK = "M3.5 10a12 12 0 0 1 17 0M6.5 13.2a7.8 7.8 0 0 1 11 0M9.5 16.4a3.6 3.6 0 0 1 5 0";

function Anzeige({ wert, stellt, heizt, plan, dunkel }: { wert: number | null; stellt: boolean; heizt: boolean; plan: boolean; dunkel: boolean }) {
  const [a, b, c] = wert === null ? ["-", "-", "-"] : wert.toFixed(1).padStart(4, " ").replace(".", "").split("");
  const gross = [...ziffer(a, 0.1, 0.2), ...ziffer(b, 0.41, 0.2)], klein = ziffer(c, 0.79, 0.125);
  return (
    <g className="leuchtet">
      {[...gross.map((p) => [p, 7.6] as const), ...klein.map((p) => [p, 5] as const), ...(wert === null ? [] : [[aufGlas(0.7, 0.47), 6] as const])].map(([[x, y], r], i) => (
        <g key={i}><circle cx={x} cy={y} r={r * 2.1} fill={dunkel ? "#fff3c4" : "#fff"} opacity={dunkel ? 0.13 : 0.2} /><circle cx={x} cy={y} r={r} fill={dunkel ? "#fffbe8" : "#fff"} /></g>
      ))}
      <Zeichen u={0.86} v={0.065} d={FUNK} />
      {heizt && <Zeichen u={0.13} v={0.585} d={FLAMME} gefuellt />}
      {stellt && <text x={aufGlas(0.24, 0.61)[0]} y={aufGlas(0.24, 0.61)[1]} fontSize="38" fontWeight="650" fill="#fffbe8" textAnchor="middle">SET</text>}
      {plan && <Zeichen u={0.86} v={0.585} d={UHR} />}
    </g>
  );
}

const PUNKTE = 48, GRAD = 12;                                      // so weit dreht ein Schritt

export type Stellung = { ziel: number; min: number; max: number; schritt: number };

/** ist: gemessene Temperatur, stellung: null, wenn es hier keinen Thermostat gibt. onStelle kommt bei jedem Schritt */
export function Thermostat({ name, ist, stellung, heizt = false, an = true, plan = false, dunkel, onStelle, onKlick }: {
  name: string; ist: number | null; stellung: Stellung | null; heizt?: boolean; an?: boolean; plan?: boolean; dunkel: boolean; onStelle?: (ziel: number) => void; onKlick?: () => void;
}) {
  const svg = useRef<SVGSVGElement>(null), knopf = useRef<SVGGElement>(null), griff = useRef<{ winkel: number; rest: number } | null>(null);
  const [zeigt, setZeigt] = useState(false), [fasst, setFasst] = useState(false), uhr = useRef(0), aktuell = useRef(stellung);
  useEffect(() => { aktuell.current = stellung; });
  useEffect(() => () => clearTimeout(uhr.current), []);
  const zeige = () => { setZeigt(true); clearTimeout(uhr.current); uhr.current = window.setTimeout(() => setZeigt(false), 2600); };
  const um = (schritte: number) => {
    const s = aktuell.current;
    if (!s) return;
    const ziel = Math.min(s.max, Math.max(s.min, Math.round((s.ziel + schritte * s.schritt) / s.schritt) * s.schritt));
    zeige();
    if (ziel !== s.ziel) { aktuell.current = { ...s, ziel }; onStelle?.(ziel); }
  };
  const winkel = (e: PointerEvent) => { const r = svg.current!.getBoundingClientRect(); return (Math.atan2(e.clientY - r.top - (MITTE[1] / 1000) * r.height, e.clientX - r.left - (MITTE[0] / 1000) * r.width) * 180) / Math.PI; };

  // Mausrad nur, wenn der Zeiger bewusst auf dem Rädchen steht, sonst bliebe beim Blättern die Seite hängen
  const dreht = useRef(um);
  useEffect(() => { dreht.current = um; });
  useEffect(() => {
    const e = knopf.current;
    if (!e) return;
    let bereit = false, wo = "", summe = 0;
    const da = (p: globalThis.PointerEvent) => { const neu = `${p.screenX} ${p.screenY}`; if (wo && wo !== neu) bereit = true; wo = neu; }, weg = () => { bereit = false; wo = ""; };
    const rad = (r: WheelEvent) => { if (!bereit) return; r.preventDefault(); summe += r.deltaY; if (Math.abs(summe) >= 40) { dreht.current(summe < 0 ? 1 : -1); summe = 0; } };
    e.addEventListener("pointermove", da); e.addEventListener("pointerleave", weg); e.addEventListener("wheel", rad, { passive: false });
    return () => { e.removeEventListener("pointermove", da); e.removeEventListener("pointerleave", weg); e.removeEventListener("wheel", rad); };
  }, [!stellung]);                                                 // eslint-disable-line react-hooks/exhaustive-deps

  const taste = (e: KeyboardEvent) => {
    const s = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 4, PageDown: -4 }[e.key];
    if (s) { e.preventDefault(); um(s); }
  };
  const dreh = stellung ? (stellung.ziel / stellung.schritt) * GRAD : 0;
  return (
    <div className={`thermostat${fasst ? " fasst" : ""}${heizt ? " heizt" : ""}`}>
      <img src={`/haus/thermostat-${dunkel ? "dunkel" : "hell"}.webp`} alt="" draggable={false} width={1000} height={1000} />
      <button type="button" className="oeffnen" aria-label={`${name}: Verlauf und Einstellungen öffnen`} onClick={onKlick} />
      <svg ref={svg} viewBox="0 0 1000 1000">
        <g opacity={stellung ? (an || zeigt ? 1 : 0.8) : 0.22} aria-hidden><Anzeige wert={stellung && zeigt ? stellung.ziel : ist} stellt={!!stellung && zeigt} heizt={heizt} plan={plan} dunkel={dunkel} /></g>
        {stellung && (
          <g ref={knopf} className="raedchen" role="slider" tabIndex={0} aria-label={`Zieltemperatur ${name}`} aria-valuemin={stellung.min} aria-valuemax={stellung.max} aria-valuenow={stellung.ziel} aria-valuetext={`${zahl(stellung.ziel, 1)} Grad`}
            onKeyDown={taste}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); griff.current = { winkel: winkel(e), rest: 0 }; setFasst(true); zeige(); }}
            onPointerMove={(e) => {
              const g = griff.current;
              if (!g) return;
              const w = winkel(e), d = ((w - g.winkel + 540) % 360) - 180, ganz = Math.trunc((g.rest + d) / GRAD);
              g.winkel = w; g.rest += d - ganz * GRAD;
              if (ganz) um(ganz);
            }}
            onPointerUp={() => { griff.current = null; setFasst(false); zeige(); }} onPointerCancel={() => { griff.current = null; setFasst(false); }}>
            <ellipse cx={MITTE[0] + 18} cy={MITTE[1] - 6} rx="168" ry="166" fill="transparent" />
            {Array.from({ length: PUNKTE }, (_, i) => {
              const w = ((i / PUNKTE) * 360 + dreh) * (Math.PI / 180), [x, y] = aufKnopf(0.5 + 0.315 * Math.sin(w), 0.5 - 0.315 * Math.cos(w)), stark = 1 - i / PUNKTE;
              return <circle key={i} cx={x} cy={y} r={i === 0 ? 5.6 : 1.5 + 2.1 * stark} fill={i === 0 ? (heizt ? "#ff7a1a" : dunkel ? "#fff" : "#2b3338") : dunkel ? "#0c1013" : "#30383d"} opacity={i === 0 ? 1 : 0.25 + 0.6 * stark} />;
            })}
          </g>
        )}
      </svg>
    </div>
  );
}
