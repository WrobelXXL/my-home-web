"use client";
// Das Wetterfenster. Alle Werte kommen aus Home Assistant, public/karte.js schickt sie her
import { useEffect, useRef, type CSSProperties } from "react";
import { faellt, himmelsbild, WETTER_TEXT, type Umgebung } from "./stimmung";
import { Blitze, Himmel, Niederschlag, Sterne } from "./wetter";
import { uhrzeit, wochentag, zahl } from "./zahlen";
import { WetterZeichen } from "./zeichen";

type Eintrag = {
  datetime: string; condition: string; temperature: number; templow?: number | null; precipitation?: number | null; precipitation_probability?: number | null; wind_gust_speed?: number | null;
};
export type Vorhersage = {
  jetzt: { temperature?: number; humidity?: number; pressure?: number; dew_point?: number; cloud_coverage?: number; uv_index?: number; wind_speed?: number; wind_gust_speed?: number; wind_bearing?: number; wind_speed_unit?: string; pressure_unit?: string };
  stunden: Eintrag[]; tage: Eintrag[]; auf?: string | null; unter?: string | null;
};
const TAG = 86_400_000, STUNDE = 3_600_000;
const grad = (v?: number | null) => `${zahl(v)}°`;

/** Auf- und Untergang für heute. Home Assistant kennt nur die jeweils nächsten Zeiten, von Tag zu Tag ändern sie sich kaum */
function sonnenlauf(v: Vorhersage, jetzt: number) {
  if (!v.auf || !v.unter) return null;
  let auf = Date.parse(v.auf), unter = Date.parse(v.unter);
  const heute = new Date(jetzt).toDateString();
  if (new Date(auf).toDateString() !== heute) auf -= TAG;
  if (new Date(unter).toDateString() !== heute) unter -= TAG;
  return { auf, unter, nacht: (t: number) => { const s = (((t - auf) % TAG) + TAG) % TAG; return s > unter - auf; } };
}

function satz(v: Vorhersage, wetter?: string | null) {
  const nass = !!faellt(wetter), wechsel = v.stunden.slice(0, 24).find((s) => !!faellt(s.condition) !== nass), was = faellt(wetter) === "schnee" ? "Schnee" : "Regen";
  const boe = Math.max(0, ...v.stunden.slice(0, 24).map((s) => s.wind_gust_speed ?? 0));
  const um = wechsel && new Date(wechsel.datetime).getHours();
  const erst = wechsel ? (nass ? `${was} bis etwa ${um} Uhr.` : `Ab etwa ${um} Uhr ${faellt(wechsel.condition) === "schnee" ? "Schnee" : "Regen"}.`)
    : nass ? `${was} in den nächsten 24 Stunden.` : "Es bleibt in den nächsten 24 Stunden trocken.";
  return `${erst}${boe >= 40 ? ` Böen bis ${zahl(boe)} km/h.` : ""}`;
}

const FARBEN: [number, string][] = [[-10, "#7a8cff"], [0, "#5fb7ff"], [10, "#5fdcc0"], [18, "#a5dd5e"], [24, "#ffd23c"], [30, "#ff9330"], [36, "#ff5238"]];
const tempfarbe = (t: number) => {
  const i = Math.max(1, FARBEN.findIndex(([g]) => g >= t) === -1 ? FARBEN.length - 1 : FARBEN.findIndex(([g]) => g >= t)), [a, x] = FARBEN[i - 1], [b, y] = FARBEN[i];
  return `color-mix(in oklab, ${x}, ${y} ${Math.round(Math.min(1, Math.max(0, (t - a) / (b - a))) * 100)}%)`;
};

function Stunden({ v, lauf, jetzt, umgebung }: { v: Vorhersage; lauf: ReturnType<typeof sonnenlauf>; jetzt: number; umgebung: Umgebung }) {
  const ref = useRef<HTMLUListElement>(null);
  useEffect(() => {                                                 // mit dem Mausrad seitwärts
    const e = ref.current!, rad = (r: WheelEvent) => { if (Math.abs(r.deltaY) > Math.abs(r.deltaX) && e.scrollWidth > e.clientWidth) { e.scrollLeft += r.deltaY; r.preventDefault(); } };
    e.addEventListener("wheel", rad, { passive: false });
    return () => e.removeEventListener("wheel", rad);
  }, []);
  const reihe: { zeit: number; oben: string; mitte: React.ReactNode; unten: string; regen?: number }[] = [
    { zeit: jetzt, oben: "Jetzt", mitte: <WetterZeichen wetter={umgebung.wetter} nacht={lauf?.nacht(jetzt)} />, unten: grad(v.jetzt.temperature) },
    ...v.stunden.filter((s) => Date.parse(s.datetime) > jetzt).slice(0, 24).map((s) => {
      const t = Date.parse(s.datetime);
      return { zeit: t, oben: uhrzeit(t).slice(0, 2), mitte: <WetterZeichen wetter={s.condition} nacht={lauf?.nacht(t)} />, unten: grad(s.temperature), regen: faellt(s.condition) ? s.precipitation_probability ?? 0 : 0 };
    }),
  ];
  const ende = reihe.at(-1)!.zeit;
  for (const [t, name] of lauf ? [[lauf.auf, "Aufgang"], [lauf.unter, "Untergang"]] as const : []) {
    const w = t > jetzt ? t : t + TAG;
    if (w < ende) reihe.push({ zeit: w, oben: uhrzeit(w), mitte: <svg className="wetterzeichen" viewBox="0 0 32 32" aria-hidden><path d="M8 21a8 8 0 0 1 16 0Z" fill="#ffcc1a" /><path d={`M4 24.5h24M16 ${name === "Aufgang" ? "10V4M13 6.5 16 3.5l3 3" : "4v6M13 7.5l3 3 3-3"}`} fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>, unten: name });
  }
  reihe.sort((a, b) => a.zeit - b.zeit);
  return <ul className="stunden" ref={ref} tabIndex={0} aria-label="Nächste Stunden">{reihe.map((r) => <li key={r.zeit}><span>{r.oben}</span>{r.mitte}<em>{r.regen && r.regen >= 20 ? `${zahl(r.regen)} %` : ""}</em><b>{r.unten}</b></li>)}</ul>;
}

function Tage({ v }: { v: Vorhersage }) {
  const tief = (t: Eintrag) => t.templow ?? t.temperature, min = Math.min(...v.tage.map(tief)), max = Math.max(...v.tage.map((t) => t.temperature)), breit = Math.max(1, max - min), heute = new Date().toDateString();
  return (
    <ol className="tage">
      {v.tage.map((t) => {
        const a = tief(t), b = t.temperature, jetzt = new Date(t.datetime).toDateString() === heute;
        return (
          <li key={t.datetime}>
            <b>{jetzt ? "Heute" : wochentag(t.datetime)}</b>
            <span className="art"><WetterZeichen wetter={t.condition} />{(t.precipitation ?? 0) > 0.2 && (t.precipitation_probability ?? 0) >= 20 && <em>{zahl(t.precipitation_probability)} %</em>}</span>
            <span className="tief">{grad(a)}</span>
            <i className="spanne"><i style={{ left: `${((a - min) / breit) * 100}%`, right: `${((max - b) / breit) * 100}%`, background: `linear-gradient(90deg, ${tempfarbe(a)}, ${tempfarbe(b)})` }} />
              {jetzt && v.jetzt.temperature !== undefined && <u style={{ left: `${Math.min(100, Math.max(0, ((v.jetzt.temperature - min) / breit) * 100))}%` }} />}</i>
            <span className="hoch">{grad(b)}</span>
          </li>
        );
      })}
    </ol>
  );
}

const RICHTUNG = ["Nord", "Nordost", "Ost", "Südost", "Süd", "Südwest", "West", "Nordwest"];

function Wind({ j }: { j: Vorhersage["jetzt"] }) {
  const w = j.wind_bearing ?? 0;
  return (
    <div className="kachel wind"><h3>Wind</h3>
      <dl><div><dt>Stärke</dt><dd>{zahl(j.wind_speed)} {j.wind_speed_unit}</dd></div><div><dt>Böen</dt><dd>{zahl(j.wind_gust_speed)} {j.wind_speed_unit}</dd></div><div><dt>Aus</dt><dd>{RICHTUNG[Math.round(w / 45) % 8]}</dd></div></dl>
      <svg viewBox="0 0 120 120" aria-hidden>
        {Array.from({ length: 60 }, (_, i) => <path key={i} d="M60 6v7" transform={`rotate(${i * 6} 60 60)`} stroke="currentColor" strokeWidth="1.3" opacity={i % 15 ? 0.3 : 0.9} />)}
        {["N", "O", "S", "W"].map((t, i) => <text key={t} x={60 + 37 * Math.sin((i * Math.PI) / 2)} y={64 - 37 * Math.cos((i * Math.PI) / 2)} textAnchor="middle">{t}</text>)}
        <g transform={`rotate(${w + 180} 60 60)`} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" fill="none"><path d="M60 104V80M60 40V17M53 25l7-9 7 9" /><circle cx="60" cy="107" r="3.4" /></g>
        <circle cx="60" cy="60" r="19" fill="rgb(255 255 255 / .14)" /><text x="60" y="65" textAnchor="middle" className="mitte">{zahl(j.wind_speed)}</text>
      </svg>
    </div>
  );
}

function Sonnenbogen({ lauf, jetzt }: { lauf: NonNullable<ReturnType<typeof sonnenlauf>>; jetzt: number }) {
  // Kosinuskurve über den ganzen Tag, am Horizont die Auf- und Untergänge
  const mitte = (lauf.auf + lauf.unter) / 2, halb = Math.cos((((lauf.unter - lauf.auf) / 2) / TAG) * 2 * Math.PI);
  const x = (t: number) => 80 + ((t - mitte) / TAG) * 152, y = (t: number) => 38 - (Math.cos(((t - mitte) / TAG) * 2 * Math.PI) - halb) * 22;
  const kurve = Array.from({ length: 49 }, (_, i) => mitte - TAG / 2 + (i / 48) * TAG).map((t) => `${x(t).toFixed(1)} ${y(t).toFixed(1)}`).join("L");
  const t = ((((jetzt - mitte + TAG / 2) % TAG) + TAG) % TAG) + mitte - TAG / 2, tag = !lauf.nacht(jetzt), als = tag ? "Untergang" : "Aufgang";
  return (
    <div className="kachel"><h3>{als}</h3><p className="wert">{uhrzeit(tag ? lauf.unter : lauf.auf)}</p>
      <svg viewBox="0 0 160 76" className="bogen" aria-hidden><path d={`M${kurve}`} fill="none" stroke="currentColor" strokeWidth="2.6" opacity=".4" /><path d="M2 38h156" stroke="currentColor" strokeWidth="1" opacity=".6" />
        <circle cx={x(t)} cy={y(t)} r="9" fill="#fff" opacity={tag ? 0.25 : 0.12} /><circle cx={x(t)} cy={y(t)} r="4.6" fill={tag ? "#fff" : "#8fa3b8"} /></svg>
      <p>{tag ? `Aufgang ${uhrzeit(lauf.auf)}` : `Untergang ${uhrzeit(lauf.unter)}`} Uhr</p></div>
  );
}

const UV = (u: number) => (u < 3 ? "Niedrig" : u < 6 ? "Mäßig" : u < 8 ? "Hoch" : "Sehr hoch");

export function Wetterfenster({ umgebung, vorhersage: v }: { umgebung: Umgebung; vorhersage: Vorhersage }) {
  const jetzt = Date.now(), lauf = sonnenlauf(v, jetzt), b = himmelsbild(umgebung), fall = faellt(umgebung.wetter), w = umgebung.wetter ?? "", heute = v.tage[0], j = v.jetzt;
  const menge = v.stunden.slice(0, 24).reduce((s, x) => s + (x.precipitation ?? 0), 0);
  return (
    <article className="fenster wetterfenster" style={{ "--oben": b.oben, "--unten": b.unten } as CSSProperties}>
      <div className="draussen">
        <Himmel bild={b} voll />
        {b.sterne && <Sterne />}
        {fall && <Niederschlag art={fall} breite={1100} hoehe={1500} stark={w === "pouring"} />}
        {w.startsWith("lightning") && <Blitze><div className="schein" /></Blitze>}
      </div>
      <header><h2>Zuhause</h2><p className="temperatur">{grad(j.temperature)}</p><p>{WETTER_TEXT[w] ?? ""}</p>{heute && <p className="spitzen">H: {grad(heute.temperature)}  T: {grad(heute.templow)}</p>}</header>
      {v.stunden.length > 0 && <section className="glas"><p className="satz">{satz(v, w)}</p><Stunden v={v} lauf={lauf} jetzt={jetzt} umgebung={umgebung} /></section>}
      {v.tage.length > 0 && <section className="glas"><h3>Nächste {v.tage.length} Tage</h3><Tage v={v} /></section>}
      <div className="kacheln">
        {j.wind_speed !== undefined && <Wind j={j} />}
        <div className="kachel"><h3>Niederschlag</h3><p className="wert">{zahl(menge, menge < 10 ? 1 : 0)} mm</p><p>In den nächsten 24 Stunden</p></div>
        {lauf && <Sonnenbogen lauf={lauf} jetzt={jetzt} />}
        {j.humidity !== undefined && <div className="kachel"><h3>Luftfeuchtigkeit</h3><p className="wert">{zahl(j.humidity)} %</p>{j.dew_point !== undefined && <p>Der Taupunkt liegt bei {grad(j.dew_point)}.</p>}</div>}
        {j.pressure !== undefined && <div className="kachel"><h3>Luftdruck</h3><p className="wert">{zahl(j.pressure)} <small>{j.pressure_unit}</small></p><p>{j.pressure < 1000 ? "Tiefdruck, oft unbeständig" : j.pressure > 1022 ? "Hochdruck, meist beständig" : "Durchschnittlich"}</p></div>}
        {j.cloud_coverage !== undefined && <div className="kachel"><h3>Bewölkung</h3><p className="wert">{zahl(j.cloud_coverage)} %</p><p>{j.cloud_coverage < 20 ? "Fast klarer Himmel" : j.cloud_coverage < 60 ? "Der Himmel ist teils frei" : "Fast alles zugezogen"}</p></div>}
        {j.uv_index !== undefined && <div className="kachel"><h3>UV-Index</h3><p className="wert">{zahl(j.uv_index)}</p><p>{UV(j.uv_index)}</p><i className="uv"><u style={{ left: `${Math.min(100, (j.uv_index / 11) * 100)}%` }} /></i></div>}
      </div>
    </article>
  );
}
