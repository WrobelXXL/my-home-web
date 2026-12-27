// Zeichen für Wetter und Geräte, alle selbst gezeichnet
import { useId } from "react";

const WOLKE = "M9.4 24.5a6.1 6.1 0 0 1-.7-12.16 8.2 8.2 0 0 1 15.7 1.3 5.5 5.5 0 0 1-.4 10.86Z";
const STRAHLEN = Array.from({ length: 8 }, (_, i) => i * 45);

function Sonne({ x = 16, y = 16, r = 6 }) {
  return (
    <g fill="#ffcc1a" stroke="#ffcc1a" strokeWidth={r * 0.3} strokeLinecap="round">
      <circle cx={x} cy={y} r={r} stroke="none" />
      {STRAHLEN.map((w) => <path key={w} d={`M${x} ${y - r * 1.5}V${y - r * 1.95}`} transform={`rotate(${w} ${x} ${y})`} />)}
    </g>
  );
}
const Mond = ({ x = 0, y = 0, s = 1 }) => <path transform={`translate(${x} ${y}) scale(${s})`} fill="#ffe9a8" d="M20.5 19.2A9.2 9.2 0 0 1 12.6 6.4a9.8 9.8 0 1 0 13 12.1 9.2 9.2 0 0 1-5.1.7Z" />;
const tropfen = (orte: number[][], farbe = "#5ab8ff") => orte.map(([x, y]) => <path key={x} d={`M${x} ${y}l-1.3 3.9`} stroke={farbe} strokeWidth="2" strokeLinecap="round" />);
const flocken = (orte: number[][]) => orte.map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.5" fill="#fff" stroke="#8fb6dc" strokeWidth=".5" />);

export function WetterZeichen({ wetter, nacht }: { wetter?: string | null; nacht?: boolean }) {
  const id = useId(), w = wetter ?? "", dunkel = /rain|pouring|hail|lightning/.test(w);
  const unten = /rain|pouring|hail|snow|lightning|fog/.test(w);     // die Wolke rückt hoch, damit darunter Platz ist
  const wolke = <path d={WOLKE} fill={`url(#${id})`} />;
  let innen;
  if (w === "sunny" || w === "clear-night" || !w) innen = nacht || w === "clear-night" ? <Mond /> : <Sonne />;
  else if (w === "partlycloudy") innen = <>{nacht ? <Mond x={9} y={-1} s={0.8} /> : <Sonne x={21.5} y={11} r={4.7} />}<g transform="translate(-1.5 2.5) scale(.94)">{wolke}</g></>;
  else if (w.startsWith("windy")) innen = <g fill="none" stroke="#dbe6ee" strokeWidth="2.2" strokeLinecap="round"><path d="M4 12h14a3.5 3.5 0 1 0-3.4-4.4M4 17h21a3.6 3.6 0 1 1-3.5 4.6M4 22h10a3 3 0 1 1-2.8 3.8" stroke="#9fb4c4" /></g>;
  else innen = (
    <>
      <g transform={unten ? "translate(0 -4.5)" : ""}>{wolke}</g>
      {w === "rainy" && tropfen([[11, 23], [16.3, 23], [21.6, 23]])}
      {w === "pouring" && <>{tropfen([[9, 22.5], [13.6, 22.5], [18.2, 22.5], [22.8, 22.5]])}{tropfen([[10.6, 27.2], [15.2, 27.2], [19.8, 27.2]])}</>}
      {w === "hail" && <>{tropfen([[16.3, 23]])}{flocken([[11, 24.5], [21, 24.5]])}</>}
      {w === "snowy" && flocken([[11, 24], [16, 27], [21, 24]])}
      {w === "snowy-rainy" && <>{tropfen([[11, 23], [21, 23]])}{flocken([[16, 26]])}</>}
      {w === "lightning-rainy" && tropfen([[9.6, 23], [23.4, 23]])}
      {w.startsWith("lightning") && <path d="M17.6 18l-4.2 6h3l-1.4 5 5-6.8h-3.1Z" fill="#ffcc1a" />}
      {w === "fog" && <path d="M7 23.6h18M9.5 27.4h13" stroke="#aebdc9" strokeWidth="2" strokeLinecap="round" />}
    </>
  );
  return (
    <svg className="wetterzeichen" viewBox="0 0 32 32" aria-hidden>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop stopColor={dunkel ? "#d3dbe3" : "#fff"} /><stop offset="1" stopColor={dunkel ? "#94a4b3" : "#c3d1dd"} /></linearGradient>
      {innen}
    </svg>
  );
}

const LINIEN = {
  solar: "M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9ZM12 2v2.2M12 19.8V22M2 12h2.2M19.8 12H22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M19.1 4.9l-1.6 1.6M6.5 17.5l-1.6 1.6",
  haushalt: "M3.5 11.5 12 4l8.5 7.5M5.8 9.8V20h12.4V9.8M10 20v-5.5h4V20",
  netz: "M12 2.5 6.5 21.5M12 2.5l5.5 19M5 8h14M4 12.5h16M9.4 12.5l6.8 9M14.6 12.5l-6.8 9M9.9 8l4.7 4.5M14.1 8l-4.7 4.5",
  batterie: "M7 5.5h10a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 20V7A1.5 1.5 0 0 1 7 5.5ZM10 5.5v-3h4v3M12.8 9.5l-3 4.2h4.4l-3 4.2",
};
export const Zeichen = ({ art }: { art: keyof typeof LINIEN }) => <path d={LINIEN[art]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />;
