"use client";
// Das Haus aus einzelnen Ebenen: Bild je nach Stimmung, Auto, Balken der Batterie, Stromlinien, Wetter, Kameras.
// Es gibt zwei Ansichten, Straße und Garten. Alle Punkte sind in den Maßen des Originalbilds (2496 x 1664) angegeben.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Daten } from "./daten";
import { bild, stimmung, type Stimmung, type Umgebung } from "./stimmung";
import { Blitze, Niederschlag } from "./wetter";

type Rechteck = { x: number; y: number; b: number; h: number };
export type Ansicht = "strasse" | "garten";
type Seite = {
  szene: Rechteck; bild: Rechteck; blitz: Rechteck; boden: [number, number, number, number, number, number]; zeiger: string[];
  solar: number[]; haushalt: number[]; auto: number[]; netz: number; batterie: number;                    // Netz und Batterie stehen immer ganz unten
};
// szene = Haus mit Platz für die Anzeigen (Seitenverhältnis auch in globals.css und public/karte.js),
// bild = Ausschnitt in public/haus/<ansicht>-*.webp, zeiger = feine Linien von den Anzeigen zum Haus
const SEITEN: Record<Ansicht, Seite> = {
  strasse: {
    szene: { x: 48, y: -90, b: 2400, h: 1680 }, bild: { x: 320, y: 150, b: 2040, h: 1400 }, blitz: { x: 1480, y: 0, b: 800, h: 430 },
    boden: [1150, 1230, 1364, 1500, 2050, 1190],
    zeiger: ["M810 -70 V172", "M560 190 V640 H696", "M1900 300 V962", "M975 1336 V1575", "M1306 1124 L1680 1316 V1575"],
    solar: [810, -70], haushalt: [560, 190], auto: [1900, 300], netz: 975, batterie: 1680,
  },
  garten: {
    szene: { x: 25, y: -90, b: 2400, h: 1680 }, bild: { x: 280, y: 180, b: 1890, h: 1344 }, blitz: { x: 200, y: -90, b: 800, h: 430 },
    boden: [420, 1050, 1105, 1470, 1900, 1080],
    zeiger: ["M1173 -70 V400", "M1960 190 V676 H1756"],
    solar: [1173, -70], haushalt: [1960, 190], auto: [560, 190], netz: 860, batterie: 1590,
  },
};
const AUTO: Rechteck = { x: 1510, y: 885, b: 485, h: 380 };         // Ausschnitt in auto-*.webp
const KAMERAS = [{ nr: 1, name: "Kamera am Haus", x: 1177, y: 929 }, { nr: 2, name: "Kamera am Carport", x: 1962, y: 955 }];

const lage = (r: Rechteck, s: Rechteck): CSSProperties => ({
  left: `${((r.x - s.x) / s.b) * 100}%`, top: `${((r.y - s.y) / s.h) * 100}%`, width: `${(r.b / s.b) * 100}%`, height: `${(r.h / s.h) * 100}%`,
});
const ort = ([x, y]: number[], s: Rechteck): CSSProperties => ({ left: `${((x - s.x) / s.b) * 100}%`, top: `${((y - s.y) / s.h) * 100}%` });

const unten = (x: number, s: Rechteck): CSSProperties => ({ left: `${((x - s.x) / s.b) * 100}%`, bottom: "1%" });

/** Bilder einer Ebene. Wechselt die Stimmung, blendet das neue über das alte, sobald es geladen ist */
function Bilder({ art, stimmung: s }: { art: string; stimmung: Stimmung }) {
  const [stapel, setStapel] = useState([{ s, nr: 0 }]), [da, setDa] = useState(0);
  const oben = stapel.at(-1)!;
  if (oben.s !== s) setStapel([oben, { s, nr: oben.nr + 1 }]);
  return stapel.map((x) => (
    <img key={x.nr} src={`/haus/${art}-${x.s}.webp`} alt="" draggable={false} className={x.nr > da ? "wartet" : ""} onLoad={() => setDa((n) => Math.max(n, x.nr))} />
  ));
}

const kw = (v: number | null) =>
  v === null ? "–" : Math.abs(v) < 0.05 ? "0"
    : Math.abs(v).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: Math.abs(v) < 1 ? 2 : 1 });

// ---------- Batterie ----------

const GRUEN = ["#1f9d4d", "#27b659", "#34cc68", "#4ade7b", "#7df0a0"];   // von unten nach oben immer heller
const ROT = "#ff3b30";
// Die dunkle Glasfront: oben links, oben rechts, unten rechts, unten links
const FRONT = [[1285, 967], [1326, 956], [1326, 1101], [1285, 1113]];

function punkt(u: number, v: number) {                              // u nach rechts, v nach unten, je 0 bis 1
  const [ol, or, ur, ul] = FRONT, m = (a: number[], b: number[], t: number) => a.map((x, i) => x + (b[i] - x) * t);
  return m(m(ol, or, u), m(ul, ur, u), v).map((x) => x.toFixed(1)).join(" ");
}

function balken(b: Daten["batterie"]) {
  const an = b.balken ?? 0;
  return Array.from({ length: b.balken_max }, (_, i) => ({
    farbe: i < an ? (b.leer ? ROT : GRUEN[Math.round((i / Math.max(1, b.balken_max - 1)) * (GRUEN.length - 1))]) : null,
    // Beim Laden pulsiert der nächste Balken, der oberste, wenn alle an sind
    art: b.zustand === "laedt" && i === Math.min(an, b.balken_max - 1) ? "kommt" : i === 0 && b.leer && b.zustand !== "laedt" ? "warnt" : "",
  }));
}

function Batterie({ b }: { b: Daten["batterie"] }) {
  const n = b.balken_max, hoch = 0.92 / n;
  return (
    <g>
      <path d={`M${punkt(0, 0)}L${punkt(1, 0)}L${punkt(1, 1)}L${punkt(0, 1)}Z`} fill="#0b0f10" />
      {balken(b).map(({ farbe, art }, i) => {
        const u = 0.96 - i * hoch, o = u - hoch + 0.03;
        const d = `M${punkt(0.1, o)}L${punkt(0.9, o)}L${punkt(0.9, u)}L${punkt(0.1, u)}Z`;
        return (
          <g key={i}>
            <path d={d} fill="#263033" />
            {farbe && <path d={d} fill={farbe} className={art} stroke={farbe} strokeWidth="6" strokeOpacity=".28" />}
            {!farbe && art && <path d={d} fill={b.leer ? ROT : GRUEN[i] ?? GRUEN[0]} className={art} />}
          </g>
        );
      })}
    </g>
  );
}

function BatterieZeichen({ b }: { b: Daten["batterie"] }) {
  const n = b.balken_max;
  return (
    <svg className="zeichen" viewBox="0 0 26 46" aria-hidden>
      <rect x="8.5" y="0" width="9" height="4" rx="1.6" fill="currentColor" opacity=".55" />
      <rect x="1.2" y="3.7" width="23.6" height="41" rx="5" fill="none" stroke="currentColor" strokeWidth="2" opacity=".55" />
      {balken(b).map(({ farbe, art }, i) => (
        <rect key={i} x="4.6" width="16.8" height={35 / n - 1.6} rx="1.5" y={41.6 - ((i + 1) * 35) / n + 0.8}
          fill={farbe ?? (art ? GRUEN[i] ?? GRUEN[0] : "currentColor")} opacity={farbe || art ? 1 : 0.14} className={art} />
      ))}
    </svg>
  );
}

// ---------- Wallbox ----------

const KABEL = "M1627 981 C1628 1012 1650 1022 1669 1004";             // verschwindet hinter dem Auto, dort ist die Ladebuchse

function Wallbox({ stecker }: { stecker: Daten["auto"]["stecker"] }) {
  const laedt = stecker === "laedt", farbe = laedt ? GRUEN[3] : stecker === "angesteckt" ? "#4aa8ff" : null;
  if (!farbe) return null;
  return (
    <g fill="none" strokeLinecap="round">
      <path d={KABEL} stroke="#101416" strokeWidth="6" />
      {laedt && <path d={KABEL} stroke={farbe} strokeWidth="4" />}
      <g className={laedt ? "puls" : ""} stroke={farbe}>
        <path d="M1625 943 L1633 941" strokeWidth="22" opacity=".25" /><path d="M1625 943 L1633 941" strokeWidth="7" />
      </g>
    </g>
  );
}

// ---------- Stromlinien ----------

// Straße: Der Strom kommt über den First vom Garten herüber zum Wechselrichter im Technikraum
const LINIEN = {
  solar: "M810 178 L1163 874 Q1179 906 1179 930 L1179 978",
  haushalt: "M1146 1030 L1112 1036 Q1090 1040 1072 1032 L894 951 Q872 941 870 915 L862 722",
  netz: "M1165 1080 L1165 1150 Q1165 1166 1181 1174 L1222 1195 Q1240 1204 1222 1212 L975 1328",
  batterie: "M1180 1078 L1180 1094 Q1180 1102 1189 1100 L1262 1081",
  auto: "M1200 976 L1200 928 Q1200 910 1218 906 L1604 826 Q1624 822 1624 842 L1624 922",
  garten: "M1173 528 L1368 252",
};

function Linie({ pfad, wert, farbe, zurueck }: { pfad: string; wert: number | null; farbe: string; zurueck?: boolean }) {
  const an = wert !== null && Math.abs(wert) >= 0.05;
  const dauer = Math.max(0.7, 3.2 - Math.log2(1 + Math.abs(wert ?? 0)) * 0.8);     // mehr Strom, schneller
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={pfad} className="leitung" />
      {an && <path d={pfad} stroke={farbe} strokeWidth="6" opacity=".45" />}
      {an && <path d={pfad} stroke={farbe} strokeWidth="18" opacity=".14" />}
      {an && <path d={pfad} stroke={farbe} strokeWidth="8" className={`fluss${zurueck ? " zurueck" : ""}`}
        style={{ "--dauer": `${dauer.toFixed(2)}s` } as CSSProperties} />}
    </g>
  );
}

// ---------- Anzeigen ----------

function Anzeige({ ort: stelle, wert, einheit = "kW", text, farbe, links, children }: {
  ort: CSSProperties; wert: string; einheit?: string; text: string; farbe?: string; links?: boolean; children?: React.ReactNode;
}) {
  return (
    <div className={`anzeige${links ? " links" : ""}`} style={stelle}>
      {children}
      <div>
        <strong>{wert}<small> {einheit}</small></strong>
        <span>{farbe && <i style={{ background: farbe }} />}{text}</span>
      </div>
    </div>
  );
}

const LEER: Umgebung = {};
const BATTERIE_TEXT = { laedt: "lädt", entlaedt: "versorgt", ruht: "ruht" };
const FARBE = { solar: "#f7b500", haushalt: "#22c3d6", netz: "#7a8cff", batterie: "#34cc68" };

export function Haus({ daten, weg, umgebung = LEER, onKamera }: { daten: Daten; weg?: boolean; umgebung?: Umgebung; onKamera?: (nr: number) => void }) {
  const { solar, haushalt, netz, batterie, auto } = daten;
  const s = stimmung({ wetter: umgebung.wetter ?? daten.wetter, sonne: umgebung.sonne ?? daten.sonne, steigt: umgebung.steigt ?? daten.steigt });
  const [ansicht, setAnsicht] = useState<Ansicht>("strasse"), drehung = useRef<HTMLDivElement>(null), erste = useRef(true);
  const v = SEITEN[ansicht], strasse = ansicht === "strasse";
  useEffect(() => {
    if (erste.current) { erste.current = false; return; }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const von = strasse ? -70 : 70;
    drehung.current?.animate([{ transform: `perspective(160cqw) rotateY(${von}deg) scale(.9)`, opacity: 0 }, { transform: "none", opacity: 1 }],
      { duration: 520, easing: "cubic-bezier(.2, .8, .2, 1)" });
  }, [strasse]);

  const amKabel = auto.da && (auto.stecker === "laedt" || auto.stecker === "angesteckt"), laedt = auto.stecker === "laedt";
  const autoText = laedt ? "BMW iX3 lädt" : amKabel && auto.ladestand !== null ? "BMW iX3 bereit" : auto.da_bekannt ? "BMW iX3" : "unbekannt";
  const meldung = weg ? "Keine Verbindung" : !daten.verbunden ? "Die Batterie antwortet nicht" : "";
  const fall = s === "regen" || s === "gewitter" ? "regen" : s === "schnee" || s === "schneenacht" ? "schnee" : null;
  const box = v.szene;

  return (
    <div className="haus" role="group" aria-label="Energie im Haus" data-stimmung={s} data-ansicht={ansicht}>
      <div className="drehung" ref={drehung} key={ansicht}>
        <div className="schatten" />
        <div className="ebene" style={lage(v.bild, box)}>
          <Bilder art={ansicht} stimmung={bild(s)} />
          {s === "gewitter" && <Blitze><img src={`/haus/${ansicht}-blitz.webp`} alt="" draggable={false} /></Blitze>}
        </div>
        {strasse && (
          <div className="ebene auto" style={{ ...lage(AUTO, box), opacity: auto.da ? 1 : 0 }}>
            <Bilder art="auto" stimmung={bild(s)} />
            {s === "gewitter" && <Blitze><img src="/haus/auto-blitz.webp" alt="" draggable={false} /></Blitze>}
          </div>
        )}
        <svg viewBox={`${box.x} ${box.y} ${box.b} ${box.h}`} aria-hidden>
          <g className="zeiger">{v.zeiger.map((d) => <path key={d} d={d} />)}</g>
          {strasse ? (
            <>
              <Linie pfad={LINIEN.solar} wert={solar.kw} farbe={FARBE.solar} />
              <Linie pfad={LINIEN.haushalt} wert={haushalt.kw} farbe={FARBE.haushalt} />
              <Linie pfad={LINIEN.batterie} wert={batterie.kw} farbe={FARBE.batterie} zurueck={batterie.zustand === "entlaedt"} />
              <Linie pfad={LINIEN.netz} wert={netz.kw} farbe={FARBE.netz} zurueck={netz.zustand === "bezug"} />
              {laedt && auto.da && <Linie pfad={LINIEN.auto} wert={auto.kw ?? 1} farbe={GRUEN[3]} />}
              <Batterie b={batterie} />
              {auto.da && <Wallbox stecker={auto.stecker} />}
            </>
          ) : <Linie pfad={LINIEN.garten} wert={solar.kw} farbe={FARBE.solar} />}
        </svg>
        {fall && <Niederschlag art={fall} breite={box.b} hoehe={box.h} boden={v.boden} />}
        {s === "gewitter" && <Blitze><img className="strahl" src="/haus/blitz-strahl.webp" alt="" draggable={false} style={{ ...lage(v.blitz, box), scale: strasse ? undefined : "-1 1" }} /></Blitze>}
      </div>
      <Anzeige ort={ort(v.solar, box)} wert={kw(solar.kw)} text="Solar" farbe={FARBE.solar} />
      <Anzeige ort={ort(v.haushalt, box)} links={strasse} wert={kw(haushalt.kw)} text="Haushalt" farbe={FARBE.haushalt} />
      <Anzeige ort={ort(v.auto, box)} links={!strasse} text={autoText}
        {...(laedt && auto.kw !== null ? { wert: kw(auto.kw) }
          : auto.da && auto.ladestand !== null ? { wert: String(auto.ladestand), einheit: "%" }
          : { wert: !auto.da ? "Unterwegs" : laedt ? "Lädt" : amKabel ? "Am Kabel" : auto.da_bekannt ? "Zu Hause" : "BMW iX3", einheit: "" })} />
      <Anzeige ort={unten(v.netz, box)} links wert={kw(netz.kw)} farbe={FARBE.netz} text={netz.zustand === "einspeisung" ? "Einspeisung" : netz.zustand === "ruht" ? "Netz" : "Netzbezug"} />
      <Anzeige ort={unten(v.batterie, box)} wert={batterie.prozent === null ? "–" : String(batterie.prozent)} einheit="%"
        text={batterie.zustand === null ? "Batterie" : batterie.zustand === "ruht" ? (batterie.leer ? "Batterie leer" : "Batterie ruht")
          : `${BATTERIE_TEXT[batterie.zustand]} ${kw(batterie.kw)} kW`}>
        <BatterieZeichen b={batterie} />
      </Anzeige>
      {strasse && onKamera && KAMERAS.map((k) => (
        <button key={k.nr} type="button" className="kamera" style={ort([k.x, k.y], box)} aria-label={`${k.name}: Livebild zeigen`} title={k.name}
          onClick={(e) => { e.stopPropagation(); onKamera(k.nr); }}><i /></button>
      ))}
      <button type="button" className="wenden" aria-label={strasse ? "Gartenseite zeigen" : "Straßenseite zeigen"} title={strasse ? "Gartenseite" : "Straßenseite"}
        onClick={(e) => { e.stopPropagation(); setAnsicht(strasse ? "garten" : "strasse"); }}>
        <svg viewBox="0 0 24 24" aria-hidden><path d="M20 11A8 8 0 0 0 5.8 7L4 9M4 4.5V9h4.5M4 13a8 8 0 0 0 14.2 4l1.8-2M20 19.5V15h-4.5" /></svg><span>{strasse ? "Garten" : "Straße"}</span>
      </button>
      {meldung && <p className="meldung" role="status">{meldung}</p>}
    </div>
  );
}
