"use client";
// Das große Diagramm: oben Erzeugung, Verbrauch und Direktverbrauch, darunter der Ladestand der Batterie auf derselben Zeitachse
import { beschriftet, fachname, fachtitel, LINKS, RECHTS, skala, useBreite, useWahl } from "./diagramm";
import type { Verlauf } from "./daten";
import { uhrzeit, zahl } from "./zahlen";

type Punkt = Verlauf["punkte"][number];
const REIHEN = [["solar", "Erzeugung", "--solar"], ["haushalt", "Verbrauch", "--haushalt"], ["direkt", "Direktverbrauch", "--direkt"]] as const;
const OBEN = 12, TIEF = 222, LADEN = 268, BODEN = 336, HOCH = 362;           // Leistung von OBEN bis TIEF, Ladestand von LADEN bis BODEN

function Hinweis({ p, titel, einheit, x, breite }: { p: Punkt; titel: string; einheit: string; x: number; breite: number }) {
  const stand = p.prozent !== undefined ? (p.prozent === null ? null : `${zahl(p.prozent)} %`) : p.prozent_max == null ? null : `${zahl(p.prozent_min)} bis ${zahl(p.prozent_max)} %`;
  return (
    <div className="hinweis gross" style={x < breite / 2 ? { left: x + 12 } : { right: breite - x + 12 }}>
      <span>{titel}</span>
      <dl>
        {REIHEN.map(([feld, name, farbe]) => <div key={feld}><dt><i style={{ background: `var(${farbe})` }} />{name}</dt><dd>{zahl(p[feld], 1, einheit === "kW" ? 2 : 1)} {einheit}</dd></div>)}
        {stand && <div><dt><i style={{ background: "var(--batterie)" }} />Ladestand</dt><dd>{stand}</dd></div>}
      </dl>
    </div>
  );
}

/** Zusammenhängende Stücke, bei Lücken in der Aufzeichnung reißt die Fläche ab */
function stuecke(v: Verlauf, wert: (p: Punkt) => number | null | undefined) {
  const alle: { zeit: number; wert: number }[][] = [];
  let zuletzt = -Infinity;
  for (const p of v.punkte) {
    const w = wert(p);
    if (w == null) continue;
    if (p.zeit - zuletzt > v.schritt * 2.5) alle.push([]);
    alle.at(-1)!.push({ zeit: p.zeit, wert: w });
    zuletzt = p.zeit;
  }
  return alle;
}

export function Energiebild({ v }: { v: Verlauf }) {
  const [ref, breite] = useBreite(), tag = v.zeitraum === "tag", n = v.punkte.length, einheit = tag ? "kW" : "kWh";
  const striche = skala(Math.max(tag ? 1 : 0, ...v.punkte.flatMap((p) => [p.solar ?? 0, p.haushalt ?? 0])));
  const innen = Math.max(1, breite - LINKS - RECHTS), fach = innen / Math.max(1, n);
  const x = (z: number) => LINKS + ((z + v.schritt / 2 - v.von) / (v.bis - v.von)) * innen, mitte = (i: number) => (tag ? x(v.punkte[i].zeit) : LINKS + (i + 0.5) * fach);
  const y = (w: number) => TIEF - (w / striche.at(-1)!) * (TIEF - OBEN), stand = (w: number) => BODEN - (w / 100) * (BODEN - LADEN);
  const [wahl, griff] = useWahl(n, (px) => (tag ? v.punkte.reduce((b, p, i) => (Math.abs(x(p.zeit) - px) < Math.abs(x(v.punkte[b].zeit) - px) ? i : b), 0) : Math.min(n - 1, Math.max(0, Math.floor((px - LINKS) / fach)))));
  const dick = Math.max(2, Math.min(22, (fach * 0.74 - 2) / 2));
  const linie = (s: { zeit: number; wert: number }[], hoehe: (w: number) => number) => `M${s.map((q) => `${x(q.zeit).toFixed(1)} ${hoehe(q.wert).toFixed(1)}`).join("L")}`;
  const flaeche = (s: { zeit: number; wert: number }[], hoehe: (w: number) => number) => (s.length < 2 ? `M${x(s[0].zeit) - 1} ${hoehe(0)}V${hoehe(s[0].wert)}h2V${hoehe(0)}Z` : `${linie(s, hoehe)}L${x(s.at(-1)!.zeit)} ${hoehe(0)}L${x(s[0].zeit)} ${hoehe(0)}Z`);
  /** Säule von unten bis oben, die obere Kante ist rund, wenn dort nichts mehr folgt */
  const saeule = (l: number, unten: number, oben: number, rund: boolean) => { const h = unten - oben, k = rund ? Math.min(4, h, dick / 2) : 0; return `M${l} ${unten}V${oben + k}q0 ${-k} ${k} ${-k}h${dick - 2 * k}q${k} 0 ${k} ${k}V${unten}Z`; };

  return (
    <figure className="diagramm energiebild">
      <ul className="legende">{REIHEN.map(([feld, name, farbe]) => <li key={feld}><i style={{ background: `var(${farbe})` }} />{name}</li>)}<li><i style={{ background: "var(--batterie)" }} />Ladestand</li></ul>
      <div ref={ref} className="flaeche" style={{ height: HOCH }} role="img" aria-label="Erzeugung, Verbrauch, Direktverbrauch und Ladestand" {...griff}>
        {breite > 0 && (
          <svg width={breite} height={HOCH}>
            {striche.map((s) => <g key={s}><line x1={LINKS} x2={breite - RECHTS} y1={y(s)} y2={y(s)} className={s ? "raster" : "grund"} /><text x={LINKS - 8} y={y(s) + 4} textAnchor="end">{zahl(s, 0, 2)}</text></g>)}
            <text x={LINKS} y={LADEN - 14} className="unterschrift">Ladestand in %</text>
            {[0, 50, 100].map((s) => <g key={s}><line x1={LINKS} x2={breite - RECHTS} y1={stand(s)} y2={stand(s)} className={s ? "raster" : "grund"} /><text x={LINKS - 8} y={stand(s) + 4} textAnchor="end">{s}</text></g>)}
            {tag ? (
              <>
                {(["haushalt", "solar"] as const).map((feld) => stuecke(v, (p) => p[feld]).map((s, i) => (
                  <g key={feld + i}><path d={flaeche(s, y)} fill={`var(--${feld})`} opacity=".62" /><path d={linie(s, y)} fill="none" stroke={`var(--${feld})`} strokeWidth="1.5" strokeLinejoin="round" /></g>
                )))}
                {stuecke(v, (p) => p.direkt).map((s, i) => <path key={i} d={flaeche(s, y)} fill="var(--direkt)" />)}
                {stuecke(v, (p) => p.prozent).map((s, i) => <g key={i}><path d={flaeche(s, stand)} fill="var(--batterie)" opacity=".28" /><path d={linie(s, stand)} fill="none" stroke="var(--batterie)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /></g>)}
                {[0, 6, 12, 18, 24].map((h) => <text key={h} x={LINKS + (h / 24) * innen} y={HOCH - 6} textAnchor={h === 0 ? "start" : h === 24 ? "end" : "middle"}>{h} Uhr</text>)}
              </>
            ) : v.punkte.map((p, i) => (
              <g key={p.zeit} opacity={wahl === null || wahl === i ? 1 : 0.45}>
                {(["solar", "haushalt"] as const).map((feld, j) => {
                  const w = p[feld] ?? 0, d = Math.min(p.direkt ?? 0, w), l = mitte(i) + (j ? 1 : -1 - dick), knick = y(d), rest = y(w) < knick - 3;
                  return <g key={feld}>{y(0) - knick > 0.4 && <path d={saeule(l, y(0), knick, !rest)} fill="var(--direkt)" />}{y(0) - y(w) > 0.4 && (rest || d === 0) && <path d={saeule(l, d > 0 ? knick - 1.5 : y(0), y(w), true)} fill={`var(--${feld})`} />}</g>;
                })}
                {p.prozent_max != null && <rect x={mitte(i) - Math.min(8, dick)} width={Math.min(8, dick) * 2} y={stand(p.prozent_max) - 1.5} height={Math.max(3, stand(p.prozent_min ?? 0) - stand(p.prozent_max) + 1.5)} rx={Math.min(4, dick)} fill="var(--batterie)" />}
                {beschriftet(n, i) && <text x={mitte(i)} y={HOCH - 6} textAnchor="middle">{fachname(n, p.zeit)}</text>}
              </g>
            ))}
            {wahl !== null && (
              <g>
                {tag && <line x1={mitte(wahl)} x2={mitte(wahl)} y1={OBEN} y2={BODEN} className="faden" />}
                {tag && REIHEN.map(([feld, , farbe]) => { const w = v.punkte[wahl][feld]; return w === null ? null : <circle key={feld} cx={mitte(wahl)} cy={y(w)} r="4.5" fill={`var(${farbe})`} className="knopf" />; })}
                {tag && v.punkte[wahl].prozent != null && <circle cx={mitte(wahl)} cy={stand(v.punkte[wahl].prozent!)} r="4.5" fill="var(--batterie)" className="knopf" />}
              </g>
            )}
          </svg>
        )}
        {wahl !== null && <Hinweis p={v.punkte[wahl]} einheit={einheit} titel={tag ? `${uhrzeit(v.punkte[wahl].zeit * 1000)} Uhr` : fachtitel(n, v.punkte[wahl].zeit)} x={mitte(wahl)} breite={breite} />}
      </div>
      {!tag && (
        <table className="unsichtbar">
          <caption>Energie in kWh</caption>
          <thead><tr><th>Zeit</th>{REIHEN.map(([f, name]) => <th key={f}>{name}</th>)}<th>Ladestand</th></tr></thead>
          <tbody>{v.punkte.map((p) => <tr key={p.zeit}><th>{fachtitel(n, p.zeit)}</th>{REIHEN.map(([f]) => <td key={f}>{zahl(p[f], 1)} kWh</td>)}<td>{zahl(p.prozent_min)} bis {zahl(p.prozent_max)} %</td></tr>)}</tbody>
        </table>
      )}
    </figure>
  );
}
