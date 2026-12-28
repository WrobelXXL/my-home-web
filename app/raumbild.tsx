"use client";
// Temperatur eines Raums: am Tag als Linie mit Ziel, sonst je Tag die Spanne von tief bis hoch. Darunter, wann geheizt wurde
import { beschriftet, fachname, fachtitel, RECHTS, useBreite, useWahl } from "./diagramm";
import { grad, type Raumverlauf } from "./raum";
import { uhrzeit, zahl } from "./zahlen";

const LINKS = 42, OBEN = 12, TIEF = 178, HEIZ = 214, BODEN = 250, HOCH = 276;

/** 4 bis 6 Teilstriche in ganzen oder halben Grad, mit etwas Luft */
function striche(werte: number[]) {
  const a = Math.min(...werte) - 0.3, b = Math.max(...werte) + 0.3, s = [0.5, 1, 2, 5, 10].find((x) => (b - a) / x <= 5) ?? 20;
  const erster = Math.floor(a / s) * s, n = Math.max(2, Math.ceil((b - erster) / s));
  return Array.from({ length: n + 1 }, (_, i) => erster + i * s);
}

export function Raumbild({ v }: { v: Raumverlauf }) {
  const [ref, breite] = useBreite(), tag = v.zeitraum === "tag", l = v.linie, n = tag ? l.length : v.faecher.length;
  const jetzt = Math.min(v.bis, Date.now() / 1000), innen = Math.max(1, breite - LINKS - RECHTS), fach = innen / Math.max(1, n);
  const werte = tag ? l.flatMap((p) => [p.ist, p.ziel]) : v.faecher.flatMap((f) => [f.tief, f.hoch]), s = striche(werte.filter((w) => w !== null));
  const x = (z: number) => LINKS + ((z - v.von) / (v.bis - v.von)) * innen, y = (w: number) => TIEF - ((w - s[0]) / (s.at(-1)! - s[0])) * (TIEF - OBEN), mitte = (i: number) => LINKS + (i + 0.5) * fach;
  const [wahl, griff] = useWahl(n, (px) => (tag ? Math.max(0, l.findLastIndex((p) => x(p.zeit) <= px)) : Math.min(n - 1, Math.max(0, Math.floor((px - LINKS) / fach)))));
  /** Stufen: Ein Wert gilt, bis der nächste kommt. Ohne Wert reißt die Linie ab */
  const pfad = (feld: "ist" | "ziel") => {
    let d = "", offen = false;
    l.forEach((p, i) => {
      const w = p[feld], bis = l[i + 1]?.zeit ?? jetzt;
      if (w === null) { offen = false; return; }
      d += `${offen ? (feld === "ist" ? "L" : "H" + x(p.zeit).toFixed(1) + "V") : "M"}${feld === "ist" || !offen ? `${x(p.zeit).toFixed(1)} ` : ""}${y(w).toFixed(1)}`;
      if (i === l.length - 1 || l[i + 1][feld] === null) d += `H${x(bis).toFixed(1)}`;
      offen = true;
    });
    return d;
  };
  const max = Math.max(1, ...v.faecher.map((f) => f.heizung ?? 0)), dick = Math.max(3, Math.min(16, fach * 0.5)), p = wahl === null ? null : tag ? l[wahl] : v.faecher[wahl], px = wahl === null ? 0 : tag ? x(l[wahl].zeit) : mitte(wahl);
  return (
    <figure className="diagramm raumbild">
      <ul className="legende"><li><i style={{ background: "var(--ist)" }} />{tag ? "Temperatur" : "Tiefste bis höchste Temperatur"}</li>{tag && l.some((q) => q.ziel !== null) && <li><i className="strichel" />Ziel</li>}<li><i style={{ background: "var(--heizen)" }} />{tag ? "Heizung an" : "Geheizt"}</li></ul>
      <div ref={ref} className="flaeche" style={{ height: HOCH }} role="img" aria-label="Verlauf der Temperatur" {...griff}>
        {breite > 0 && (
          <svg width={breite} height={HOCH}>
            <defs><linearGradient id="waerme" x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--ist)" stopOpacity=".38" /><stop offset="1" stopColor="var(--ist)" stopOpacity="0" /></linearGradient></defs>
            {s.map((w) => <g key={w}><line x1={LINKS} x2={breite - RECHTS} y1={y(w)} y2={y(w)} className="raster" /><text x={LINKS - 8} y={y(w) + 4} textAnchor="end">{zahl(w, 0, 1)}°</text></g>)}
            <line x1={LINKS} x2={breite - RECHTS} y1={BODEN} y2={BODEN} className="grund" />
            {tag ? (
              <>
                {pfad("ist").split("M").filter(Boolean).map((d, i) => { const von = d.split(" ")[0], bis = d.split("H").at(-1); return <path key={i} d={`M${d}V${TIEF}H${von}Z`} fill="url(#waerme)" data-bis={bis} />; })}
                <path d={pfad("ziel")} fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="5 5" opacity=".75" />
                <path d={pfad("ist")} fill="none" stroke="var(--ist)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
                {l.map((q, i) => q.heizt && <rect key={i} x={x(q.zeit)} width={Math.max(1.5, x(l[i + 1]?.zeit ?? jetzt) - x(q.zeit) + 0.4)} y={HEIZ} height={BODEN - HEIZ} fill="var(--heizen)" />)}
                {[0, 6, 12, 18, 24].map((h) => <text key={h} x={LINKS + (h / 24) * innen} y={HOCH - 6} textAnchor={h === 0 ? "start" : h === 24 ? "end" : "middle"}>{h} Uhr</text>)}
              </>
            ) : v.faecher.map((f, i) => (
              <g key={f.zeit} opacity={wahl === null || wahl === i ? 1 : 0.45}>
                {f.hoch !== null && f.tief !== null && <rect x={mitte(i) - dick / 2} width={dick} y={y(f.hoch)} height={Math.max(4, y(f.tief) - y(f.hoch))} rx={Math.min(5, dick / 2)} fill="var(--ist)" />}
                {!!f.heizung && <path d={`M${mitte(i) - dick / 2} ${BODEN}V${BODEN - (f.heizung / max) * (BODEN - HEIZ)}h${dick}V${BODEN}Z`} fill="var(--heizen)" />}
                {beschriftet(n, i) && <text x={mitte(i)} y={HOCH - 6} textAnchor="middle">{fachname(n, f.zeit)}</text>}
              </g>
            ))}
            {tag && p && <g><line x1={px} x2={px} y1={OBEN} y2={BODEN} className="faden" />{l[wahl!].ist !== null && <circle cx={px} cy={y(l[wahl!].ist!)} r="5" fill="var(--ist)" className="knopf" />}</g>}
          </svg>
        )}
        {p && (
          <div className="hinweis gross" style={px < breite / 2 ? { left: px + 12 } : { right: breite - px + 12 }}>
            <span>{tag ? `${uhrzeit(p.zeit * 1000)} Uhr` : fachtitel(n, p.zeit)}</span>
            {"ist" in p ? <dl><div><dt>Temperatur</dt><dd>{grad(p.ist)}</dd></div>{p.ziel !== null && <div><dt>Ziel</dt><dd>{grad(p.ziel)}</dd></div>}<div><dt>Heizung</dt><dd>{p.heizt ? "an" : "aus"}</dd></div></dl>
              : <dl><div><dt>Höchste</dt><dd>{grad(p.hoch)}</dd></div><div><dt>Tiefste</dt><dd>{grad(p.tief)}</dd></div><div><dt>Geheizt</dt><dd>{p.heizung === null ? "–" : `${zahl(p.heizung, 1)} Std.`}</dd></div></dl>}
          </div>
        )}
      </div>
    </figure>
  );
}
