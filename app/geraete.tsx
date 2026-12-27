"use client";
// Was sich nach einem Klick auf ein Gerät am Haus öffnet: Augenblick, Verlauf und Zahlen
import { useState, type CSSProperties } from "react";
import { Balken, Kurve, type Reihe } from "./diagramm";
import { useVerlauf, type Daten, type Verlauf, type Zeitraum } from "./daten";
import { AUTO, BILD, lage as platz, type Ansicht, type Rechteck } from "./lage";
import { bild, himmelsbild, stimmung, type Umgebung } from "./stimmung";
import { dauer, datum, kw, kwh, uhrzeit, zahl } from "./zahlen";
import { Zeichen } from "./zeichen";

export const GERAETE = { solar: "Solaranlage", wechselrichter: "Wechselrichter", batterie: "Batterie", wallbox: "Wallbox", auto: "BMW iX3" };
export type Geraet = keyof typeof GERAETE;
type Punkt = Verlauf["punkte"][number];

const ZEIT: Record<Zeitraum, string> = { tag: "Heute", woche: "Woche", monat: "Monat" };
const reihe = (name: string, farbe: string, feld: keyof Punkt): Reihe<Punkt> => ({ name, farbe: `var(--${farbe})`, wert: (p) => p[feld] ?? null });
const REIHEN: Record<Geraet, { tag: Reihe<Punkt>[]; tage: Reihe<Punkt>[]; titel: string }> = {
  solar: { titel: "Erzeugung", tag: [reihe("Solar", "solar", "solar")], tage: [reihe("Solar", "solar", "solar")] },
  wechselrichter: {
    titel: "Erzeugt und verbraucht", tag: [reihe("Solar", "solar", "solar"), reihe("Haushalt", "haushalt", "haushalt")],
    tage: [reihe("Solar", "solar", "solar"), reihe("Haushalt", "haushalt", "haushalt")],
  },
  batterie: { titel: "Ladestand", tag: [reihe("Ladestand", "batterie", "prozent")], tage: [reihe("Geladen", "batterie", "geladen"), reihe("Entladen", "netz", "entladen")] },
  wallbox: { titel: "Geladen", tag: [reihe("Wallbox", "batterie", "auto")], tage: [reihe("Wallbox", "batterie", "auto")] },
  auto: { titel: "Ladestand", tag: [reihe("Ladestand", "batterie", "ladestand")], tage: [reihe("Geladen", "batterie", "auto")] },
};

// ---------- Oben im Fenster ----------

/** Nahaufnahme aus dem Bild vom Haus, vor dem Himmel von gerade */
function Nah({ ansicht, stelle, umgebung, auto, children }: { ansicht: Ansicht; stelle: Rechteck; umgebung: Umgebung; auto?: boolean; children?: React.ReactNode }) {
  const s = bild(stimmung(umgebung)), h = himmelsbild(umgebung);
  return (
    <div className="kopfbild nah" style={{ aspectRatio: `${stelle.b} / ${stelle.h}`, background: `linear-gradient(${h.oben}, ${h.unten})` }}>
      <img src={`/haus/${ansicht}-${s}.webp`} alt="" style={platz(BILD[ansicht], stelle)} />
      {auto && <img src={`/haus/auto-${s}.webp`} alt="" style={platz(AUTO, stelle)} />}
      {children}
    </div>
  );
}

function Batterieschrank({ b }: { b: Daten["batterie"] }) {
  const n = b.balken_max, an = b.balken ?? 0, h = 150 / n;
  return (
    <div className="kopfbild schrank">
      <svg viewBox="0 0 120 200" aria-hidden>
        <defs><linearGradient id="lack" x1="0" x2="1"><stop stopColor="#fdfdfd" /><stop offset="1" stopColor="#d9dde0" /></linearGradient></defs>
        <rect x="10" y="4" width="100" height="192" rx="9" fill="url(#lack)" />
        <rect x="30" y="20" width="60" height="160" rx="6" fill="#0b0f10" />
        {Array.from({ length: n }, (_, i) => {
          const y = 175 - (i + 1) * h, kommt = b.zustand === "laedt" && i === Math.min(an, n - 1);
          return (
            <g key={i}>
              <rect x="36" y={y + 2.5} width="48" height={h - 5} rx="2.5" fill="#232b2e" />
              {(i < an || kommt) && <rect x="36" y={y + 2.5} width="48" height={h - 5} rx="2.5" fill={b.leer ? "#ff3b30" : "#34cc68"} opacity={b.leer ? 1 : 0.72 + (0.28 * i) / n}
                className={kommt || (b.leer && b.zustand !== "laedt") ? "puls" : ""} />}
            </g>
          );
        })}
      </svg>
      <p className="gross">{b.prozent ?? "–"}<small>%</small></p>
    </div>
  );
}

/** Wohin der Strom gerade fließt. In der Mitte der Wechselrichter */
function Fluss({ daten: { solar, haushalt, netz, batterie } }: { daten: Daten }) {
  const wege: { art: "solar" | "haushalt" | "netz" | "batterie"; name: string; x: number; y: number; pfad: string; wert: number | null; weg?: boolean }[] = [
    { art: "solar", name: "Solar", x: 180, y: 34, pfad: "M180 62V104", wert: solar.kw },
    { art: "netz", name: netz.zustand === "einspeisung" ? "Einspeisung" : "Netzbezug", x: 48, y: 130, pfad: "M76 130H148", wert: netz.kw, weg: netz.zustand === "einspeisung" },
    { art: "haushalt", name: "Haushalt", x: 312, y: 130, pfad: "M212 130H284", wert: haushalt.kw },
    { art: "batterie", name: batterie.zustand === "laedt" ? "Batterie lädt" : "Batterie", x: 180, y: 226, pfad: "M180 198V156", wert: batterie.kw, weg: batterie.zustand === "laedt" },
  ];
  return (
    <div className="kopfbild fluesse">
      <svg viewBox="0 0 360 262" role="img" aria-label="Stromfluss">
        {wege.map((w) => {
          const an = w.wert !== null && Math.abs(w.wert) >= 0.05, farbe = `var(--${w.art})`;
          return (
            <g key={w.art} opacity={an ? 1 : 0.45}>
              <path d={w.pfad} className="bahn" />
              {an && <path d={w.pfad} stroke={farbe} strokeWidth="3" strokeLinecap="round" className={`strom${w.weg ? " zurueck" : ""}`} style={{ "--dauer": `${Math.max(0.6, 2 - Math.log2(1 + Math.abs(w.wert!)) * 0.45).toFixed(2)}s` } as CSSProperties} />}
              <circle cx={w.x} cy={w.y} r="27" className="kreis" style={{ stroke: an ? farbe : undefined }} />
              <g transform={`translate(${w.x - 13} ${w.y - 13}) scale(1.08)`}><Zeichen art={w.art} /></g>
              <text x={w.art === "solar" || w.art === "batterie" ? w.x + 38 : w.x} y={w.art === "solar" || w.art === "batterie" ? w.y - 1 : w.y + 47} textAnchor={w.art === "solar" || w.art === "batterie" ? "start" : "middle"} className="zahl">{kw(w.wert)} kW</text>
              <text x={w.art === "solar" || w.art === "batterie" ? w.x + 38 : w.x} y={w.art === "solar" || w.art === "batterie" ? w.y + 16 : w.y + 63} textAnchor={w.art === "solar" || w.art === "batterie" ? "start" : "middle"}>{w.name}</text>
            </g>
          );
        })}
        <rect x="150" y="106" width="60" height="48" rx="9" className="geraet" /><path d="M162 119h20" className="licht" />
      </svg>
    </div>
  );
}

function Ladestation({ stecker }: { stecker: Daten["auto"]["stecker"] }) {
  const farbe = stecker === "laedt" ? "#4ade7b" : stecker === "angesteckt" ? "#4aa8ff" : "#5b666c";
  return (
    <div className="kopfbild schrank">
      <svg viewBox="0 0 120 190" aria-hidden>
        <defs><linearGradient id="lack2" x1="0" x2="1"><stop stopColor="#fdfdfd" /><stop offset="1" stopColor="#d5dadd" /></linearGradient></defs>
        <path d="M60 128c0 42 44 50 44 18V92" fill="none" stroke="#1b2023" strokeWidth="6" strokeLinecap="round" />
        <rect x="22" y="6" width="76" height="128" rx="18" fill="url(#lack2)" /><rect x="33" y="20" width="54" height="62" rx="11" fill="#0f1416" />
        <path d="M45 34h30" stroke={farbe} strokeWidth="4" strokeLinecap="round" className={stecker === "laedt" ? "puls" : ""} />
        <path d="M62 44 50 60h9l-3 13 13-17h-9Z" fill={farbe} /><circle cx="60" cy="110" r="12" fill="#12181a" />
      </svg>
    </div>
  );
}

// ---------- Text und Zahlen ----------

/** Ein Satz, der sagt, was gerade los ist */
function lage(art: Geraet, d: Daten) {
  const { batterie: b, auto, solar, netz } = d;
  if (art === "batterie") {
    if (b.zustand === null) return "Die Batterie antwortet gerade nicht.";
    if (b.zustand === "laedt") return `Lädt mit ${kw(b.kw)} kW${b.stunden ? `, voll in etwa ${dauer(b.stunden)}` : ""}.`;
    if (b.zustand === "entlaedt") return `Versorgt das Haus mit ${kw(b.kw)} kW${b.stunden ? `, reicht noch etwa ${dauer(b.stunden)}` : ""}.`;
    return b.leer ? "Leer. Sie lädt wieder, sobald die Sonne scheint." : b.prozent === 100 ? "Voll geladen." : "Ruht gerade.";
  }
  if (art === "solar") return solar.kw === null ? "Gerade kommen keine Werte." : solar.kw < 0.05 ? (d.sonne < 0 ? "Nachts ruht die Anlage." : "Gerade scheint zu wenig Sonne.") : netz.zustand === "einspeisung" ? `${kw(netz.kw)} kW davon fließen ins Netz.` : "Alles davon wird im Haus genutzt.";
  if (art === "wechselrichter") return d.technik?.am_netz === false ? "Das Haus läuft ohne Stromnetz." : netz.zustand === "einspeisung" ? "Das Haus versorgt sich selbst und speist ein." : netz.zustand === "bezug" ? "Ein Teil des Stroms kommt aus dem Netz." : "Das Haus versorgt sich selbst.";
  if (auto.stecker === "laedt") return auto.kw ? `Lädt mit ${kw(auto.kw)} kW.` : "Lädt gerade.";
  if (auto.stecker === "angesteckt") return "Angesteckt, lädt gerade nicht.";
  if (auto.stecker === "frei" || auto.da_bekannt) return art === "wallbox" ? "Bereit, kein Auto angesteckt." : auto.da ? "Steht zu Hause." : "Unterwegs.";
  return "Noch nicht verbunden.";
}

const anteil = (teil: number, von: number) => (von < 0.1 ? "–" : `${Math.round(Math.min(1, Math.max(0, teil / von)) * 100)} %`);

function zahlen(art: Geraet, d: Daten, v: Verlauf | null | undefined): [string, string][] {
  const s = v?.summen, p = v?.punkte ?? [], tag = v?.zeitraum === "tag";
  const beste = p.reduce<Punkt | null>((b, x) => ((x.solar ?? 0) > (b?.solar ?? 0.05) ? x : b), null);
  const k = (w: number | null | undefined) => (w == null ? "–" : `${kwh(w)} kWh`);
  if (art === "solar") return [
    ["Erzeugt", k(s?.solar)], ["Eingespeist", k(s?.einspeisung)], ["Selbst genutzt", s ? anteil(s.solar! - s.einspeisung!, s.solar!) : "–"],
    tag ? ["Spitze", beste ? `${kw(beste.solar)} kW um ${uhrzeit(beste.zeit * 1000)}` : "–"] : ["Bester Tag", beste ? `${kwh(beste.solar)} kWh, ${datum(beste.zeit * 1000)}` : "–"],
  ];
  if (art === "wechselrichter") return [
    ["Verbraucht", k(s?.haushalt)], ["Aus dem Netz", k(s?.bezug)], ["Eingespeist", k(s?.einspeisung)], ["Selbst versorgt", s ? anteil(s.haushalt! - s.bezug!, s.haushalt!) : "–"],
    ["Netzspannung", d.technik?.volt ? `${zahl(d.technik.volt)} V` : "–"], ["Netzfrequenz", d.technik?.hertz ? `${zahl(d.technik.hertz, 2)} Hz` : "–"],
  ];
  if (art === "batterie") return [
    ["Geladen", k(s?.geladen)], ["Entladen", k(s?.entladen)], ["Gespeichert", `${zahl(d.batterie.inhalt_kwh, 1)} kWh`], ["Kapazität", `${zahl(d.batterie.groesse_kwh, 1)} kWh`],
  ];
  return [["Leistung", d.auto.kw === null ? "–" : `${kw(d.auto.kw)} kW`], ["Geladen", k(s?.auto)], ...(d.auto.ladestand === null ? [] : [["Ladestand", `${d.auto.ladestand} %`] as [string, string]])];
}

const OHNE = {
  wallbox: "Sobald die Wallbox verbunden ist, siehst du hier, wie schnell und wie viel sie lädt, heute, in der Woche und im Monat.",
  auto: "Sobald das Auto verbunden ist, siehst du hier den Ladestand, ob es lädt und ob es zu Hause ist.",
};

export function Geraetefenster({ art, daten, umgebung }: { art: Geraet; daten: Daten; umgebung?: Umgebung }) {
  const [zeitraum, setZeitraum] = useState<Zeitraum>("tag"), v = useVerlauf(zeitraum);
  const fremd = art === "wallbox" || art === "auto", ohne = fremd && daten.auto.stecker === null && daten.auto.kw === null && daten.auto.ladestand === null;
  const r = REIHEN[art], reihen = zeitraum === "tag" ? r.tag : r.tage, prozent = zeitraum === "tag" && (art === "batterie" || art === "auto");
  const draussen = { wetter: umgebung?.wetter ?? daten.wetter, sonne: umgebung?.sonne ?? daten.sonne, steigt: umgebung?.steigt ?? daten.steigt };
  const leer = !v || !v.punkte.some((p) => reihen.some((x) => x.wert(p) !== null));
  return (
    <article className={`fenster ${art}`}>
      <header><h2>{GERAETE[art]}</h2><p>{lage(art, daten).replace("..", ".")}</p></header>
      {art === "solar" ? <Nah ansicht="garten" stelle={{ x: 620, y: 235, b: 1060, h: 560 }} umgebung={draussen}><p className="gross">{kw(daten.solar.kw)}<small>kW</small></p></Nah> : art === "batterie" ? <Batterieschrank b={daten.batterie} /> : art === "wechselrichter" ? <Fluss daten={daten} />
        : art === "auto" ? <Nah ansicht="strasse" stelle={{ x: 1470, y: 895, b: 620, h: 330 }} umgebung={draussen} auto={daten.auto.da}>{daten.auto.ladestand !== null && <p className="gross">{daten.auto.ladestand}<small>%</small></p>}</Nah> : <Ladestation stecker={daten.auto.stecker} />}
      {ohne ? <p className="ohne">{OHNE[art as "auto"]}</p> : (
        <>
          <div className="wahl" role="group" aria-label="Zeitraum">
            {(Object.keys(ZEIT) as Zeitraum[]).map((z) => <button key={z} type="button" aria-pressed={z === zeitraum} onClick={() => setZeitraum(z)}>{ZEIT[z]}</button>)}
          </div>
          <section>
            <h3>{zeitraum !== "tag" && art === "batterie" ? "Geladen und entladen" : r.titel}<span>{prozent ? "%" : zeitraum === "tag" ? "kW" : "kWh je Tag"}</span></h3>
            {leer ? <p className="leer">{v === undefined ? "" : v === null ? "Der Verlauf lässt sich gerade nicht laden." : "Für diesen Zeitraum gibt es noch keine Werte."}</p>
              : zeitraum === "tag" ? <Kurve punkte={v.punkte} reihen={reihen} von={v.von} bis={v.bis} schritt={v.schritt} einheit={prozent ? "%" : "kW"} hoechstens={prozent ? 100 : undefined} name={r.titel} />
              : <Balken punkte={v.punkte} reihen={reihen} einheit="kWh" name={r.titel} />}
          </section>
          <dl>{zahlen(art, daten, v).map(([n, w]) => <div key={n}><dt>{n}</dt><dd>{w}</dd></div>)}</dl>
          {v?.seit && v.seit > v.von + 3600 && <p className="seit">Aufgezeichnet seit {datum(v.seit * 1000)}, {uhrzeit(v.seit * 1000)} Uhr.</p>}
        </>
      )}
    </article>
  );
}
