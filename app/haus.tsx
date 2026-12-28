"use client";
// Das Haus aus einzelnen Ebenen: Bild je nach Stimmung, Auto, Ring der Batterie, Stromlinien, Wetter, Kameras.
// Es gibt zwei Ansichten, Straße und Garten. Alle Punkte sind in den Maßen des Originalbilds (2496 x 1664) angegeben.
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import type { Daten } from "./daten";
import { GERAETE, type Geraet } from "./geraete";
import { AUTO, BILD, lage, type Ansicht, type Rechteck } from "./lage";
import { bild, faellt, himmelsbild, stimmung, WETTER_TEXT, type Stimmung, type Umgebung } from "./stimmung";
import { Blitze, Himmel, Niederschlag, Sterne, type Flaeche } from "./wetter";
import { kw, zahl } from "./zahlen";
import { WetterZeichen } from "./zeichen";

type Seite = {
  szene: Rechteck; blitz: Rechteck; boden: Flaeche[]; zeiger: string[];
  solar: number[]; haushalt: number[]; auto?: number[]; netz: number; batterie: number;                    // Netz und Batterie stehen immer ganz unten
};
// szene = Haus mit Platz für die Anzeigen (Seitenverhältnis auch in globals.css und public/karte.js),
// boden = Dreiecke auf Boden und Dach, zeiger = feine Linien von den Anzeigen zum Haus
const SEITEN: Record<Ansicht, Seite> = {
  strasse: {
    szene: { x: 48, y: -90, b: 2400, h: 1680 }, blitz: { x: 1480, y: 0, b: 800, h: 430 },
    boden: [[1150, 1230, 1364, 1500, 2050, 1190], [560, 1060, 1090, 1330, 1150, 1230], [710, 190, 1570, 235, 1100, 890], [1570, 235, 1920, 725, 1100, 890]],
    zeiger: ["M810 -70 V172", "M560 190 V640 H696", "M1900 300 V962", "M975 1336 V1575", "M1316 1126 L1680 1316 V1575"],
    solar: [810, -70], haushalt: [560, 190], auto: [1900, 300], netz: 975, batterie: 1680,
  },
  garten: {
    szene: { x: 25, y: -90, b: 2400, h: 1680 }, blitz: { x: 200, y: -90, b: 800, h: 430 },
    boden: [[400, 1030, 1105, 1470, 640, 1000], [1370, 1330, 1105, 1470, 2050, 990], [930, 250, 1700, 280, 580, 740], [1700, 280, 1360, 850, 580, 740]],
    zeiger: ["M1173 -70 V400", "M1960 190 V676 H1756"],
    solar: [1173, -70], haushalt: [1960, 190], netz: 860, batterie: 1590,
  },
};

// ---------- Was man anklicken kann ----------

export type Ziel = Geraet | "kamera1" | "kamera2" | "wetter" | "energie";
type Stelle = { ziel: Ziel; name: string; ecken: number[][]; rund?: number; punkt?: number[] };          // rund: ein Kreis um die einzige Ecke, punkt: Hinweis, dass man hier klicken kann
const STELLEN: Record<Ansicht, Stelle[]> = {
  strasse: [
    { ziel: "kamera1", name: "Kamera am Haus: Livebild zeigen", ecken: [[1177, 929]], rund: 38 },
    { ziel: "kamera2", name: "Kamera am Carport: Livebild zeigen", ecken: [[1962, 955]], rund: 38 },
    { ziel: "wechselrichter", name: GERAETE.wechselrichter, ecken: [[1142, 984], [1214, 972], [1216, 1064], [1144, 1082]], punkt: [1200, 992] },
    { ziel: "batterie", name: GERAETE.batterie, ecken: [[1246, 965], [1330, 944], [1355, 952], [1355, 1112], [1274, 1138], [1248, 1128]], punkt: [1338, 970] },
    { ziel: "auto", name: GERAETE.auto, ecken: [[1586, 1062], [1690, 966], [1800, 944], [1930, 966], [1956, 1010], [1952, 1110], [1770, 1192], [1590, 1142]], punkt: [1740, 1040] },
    { ziel: "wallbox", name: GERAETE.wallbox, ecken: [[1604, 930], [1636, 922], [1640, 976], [1608, 984]], punkt: [1622, 908] },
  ],
  garten: [{ ziel: "solar", name: GERAETE.solar, ecken: [[905, 293], [1615, 334], [1360, 759], [685, 603]], punkt: [1010, 500] }],
};

/** Abstand eines Punkts zur Fläche, innen ist er 0 */
function abstand([x, y]: number[], { ecken: e, rund = 0 }: Stelle) {
  let innen = false, d = Infinity;
  for (let i = 0, j = e.length - 1; i < e.length; j = i++) {
    const [x1, y1] = e[i], [x2, y2] = e[j], dx = x2 - x1, dy = y2 - y1;
    if (y1 > y !== y2 > y && x < (dx * (y - y1)) / dy + x1) innen = !innen;
    const t = Math.min(1, Math.max(0, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
    d = Math.min(d, Math.hypot(x - x1 - t * dx, y - y1 - t * dy));
  }
  return innen ? 0 : Math.max(0, d - rund);
}
const umriss = (e: number[][]) => ({ x: Math.min(...e.map((p) => p[0])), y: Math.min(...e.map((p) => p[1])), b: Math.max(...e.map((p) => p[0])) - Math.min(...e.map((p) => p[0])), h: Math.max(...e.map((p) => p[1])) - Math.min(...e.map((p) => p[1])) });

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

// ---------- Batterie ----------

const GRUEN = ["#1f9d4d", "#27b659", "#34cc68", "#4ade7b", "#7df0a0"];   // von unten nach oben immer heller
const ROT = "#ff3b30";
function balken(b: Daten["batterie"]) {
  const an = b.balken ?? 0;
  return Array.from({ length: b.balken_max }, (_, i) => ({
    farbe: i < an ? (b.leer ? ROT : GRUEN[Math.round((i / Math.max(1, b.balken_max - 1)) * (GRUEN.length - 1))]) : null,
    // Beim Laden pulsiert der nächste Balken, der oberste, wenn alle an sind
    art: b.zustand === "laedt" && i === Math.min(an, b.balken_max - 1) ? "kommt" : i === 0 && b.leer && b.zustand !== "laedt" ? "warnt" : "",
  }));
}

/** Der Ring auf der Front der sonnenBatterie zeigt den Ladestand. Gezeichnet auf 100 x 150, die Matrix legt es schräg auf die Front */
function Batterie({ b }: { b: Daten["batterie"] }) {
  const umfang = 2 * Math.PI * 25, farbe = b.leer ? ROT : GRUEN[2], an = b.leer ? 0.06 : (b.prozent ?? 0) / 100;
  return (
    <g transform="matrix(.824 -.198 0 1.06 1272.3 971.5)" fill="none">
      <circle cx="50" cy="60" r="25" stroke="#8d918b" strokeWidth="8" opacity=".5" />
      {an > 0 && (
        <g stroke={farbe} strokeLinecap="round" strokeDasharray={umfang} strokeDashoffset={umfang * (1 - an)} className={b.leer ? "warnt" : b.zustand === "laedt" ? "kommt" : ""}>
          <circle cx="50" cy="60" r="25" strokeWidth="17" opacity=".25" transform="rotate(-90 50 60)" /><circle cx="50" cy="60" r="25" strokeWidth="9" transform="rotate(-90 50 60)" />
        </g>
      )}
      <text x="51" y="107" textAnchor="middle" fontSize="13" letterSpacing="2.4" fill="#5d5f5a">sonnen</text>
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
  batterie: "M1180 1078 L1180 1094 Q1180 1102 1189 1100 L1248 1085",
  auto: "M1200 976 L1200 928 Q1200 910 1218 906 L1604 826 Q1624 822 1624 842 L1624 922",
  garten: "M1173 528 L1368 252",
};

function Linie({ pfad, wert, farbe, zurueck }: { pfad: string; wert: number | null; farbe: string; zurueck?: boolean }) {
  if (wert === null || Math.abs(wert) < 0.05) return null;          // ohne Strom ist auch keine Leitung zu sehen
  const dauer = Math.max(0.7, 3.2 - Math.log2(1 + Math.abs(wert)) * 0.8);     // mehr Strom, schneller
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={pfad} stroke={farbe} strokeWidth="6" opacity=".45" />
      <path d={pfad} stroke={farbe} strokeWidth="18" opacity=".14" />
      <path d={pfad} stroke={farbe} strokeWidth="8" className={`fluss${zurueck ? " zurueck" : ""}`}
        style={{ "--dauer": `${dauer.toFixed(2)}s` } as CSSProperties} />
    </g>
  );
}

// ---------- Anzeigen ----------

function Anzeige({ ort: stelle, wert, einheit = "kW", text, farbe, links, children, onClick }: {
  ort: CSSProperties; wert: string; einheit?: string; text: string; farbe?: string; links?: boolean; children?: React.ReactNode; onClick?: () => void;
}) {
  const Art = onClick ? "button" : "div";
  return (
    <Art className={`anzeige${links ? " links" : ""}`} style={stelle} {...(onClick && { type: "button" as const, onClick })}>
      {children}
      <span className="werte">
        <strong>{wert}<small> {einheit}</small></strong>
        <span>{farbe && <i style={{ background: farbe }} />}{text}</span>
      </span>
    </Art>
  );
}

const LEER: Umgebung = {};
const BATTERIE_TEXT = { laedt: "lädt", entlaedt: "versorgt", ruht: "ruht" };
const FARBE = { solar: "#f7b500", haushalt: "#22c3d6", netz: "#7a8cff", batterie: "#34cc68" };

/** kameras: nur Home Assistant kann ihr Bild zeigen. onZiel: was angeklickt wurde */
export function Haus({ daten, weg, umgebung = LEER, kameras, onZiel }: { daten: Daten; weg?: boolean; umgebung?: Umgebung; kameras?: boolean; onZiel: (z: Ziel) => void }) {
  const { solar, haushalt, netz, batterie, auto } = daten;
  const wetter = umgebung.wetter ?? daten.wetter, draussen = { wetter, sonne: umgebung.sonne ?? daten.sonne, steigt: umgebung.steigt ?? daten.steigt };
  const s = stimmung(draussen), himmel = himmelsbild(draussen);
  const [ansicht, setAnsicht] = useState<Ansicht>("strasse"), drehung = useRef<HTMLDivElement>(null), erste = useRef(true);
  const [nah, setNah] = useState<Ziel | null>(null);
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
  const fall = faellt(wetter), stark = wetter === "pouring", box = v.szene;
  const stellen = STELLEN[ansicht].filter((x) => (kameras || !x.ziel.startsWith("kamera")) && (auto.da || x.ziel !== "auto"));
  // Auf dem Handy sind die Geräte winzig: Es zählt das nächste im Umkreis eines Fingers
  const finde = (e: MouseEvent<HTMLElement>, umkreis: number) => {
    const r = e.currentTarget.getBoundingClientRect(), f = box.b / r.width, p = [(e.clientX - r.left) * f + box.x, (e.clientY - r.top) * f + box.y];
    const [d, x] = stellen.map((y) => [abstand(p, y), y] as const).reduce((a, b) => (b[0] < a[0] ? b : a), [Infinity, null as Stelle | null] as readonly [number, Stelle | null]);
    return d <= umkreis * f ? x!.ziel : null;
  };
  const knopf = (e: MouseEvent) => !!(e.target as Element).closest("button:not(.stelle)");

  return (
    <div className="haus" role="group" aria-label="Energie im Haus" data-stimmung={s} data-ansicht={ansicht} data-nah={nah ?? undefined}
      onMouseMove={(e) => setNah(knopf(e) ? null : finde(e, 6))} onMouseLeave={() => setNah(null)}
      onClick={(e) => { if (!e.detail || knopf(e)) return; const z = finde(e, 26); if (z) onZiel(z); }}>
      <Himmel bild={himmel} />
      {himmel.sterne && <Sterne />}
      {fall && <Niederschlag art={fall} breite={box.b} hoehe={box.h} stark={stark} hinten />}
      <div className="drehung" ref={drehung} key={ansicht}>
        <div className="schatten" />
        <div className="ebene" style={lage(BILD[ansicht], box)}>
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
        {fall && <Niederschlag art={fall} breite={box.b} hoehe={box.h} stark={stark} boden={v.boden} />}
        {s === "gewitter" && <Blitze><img className="strahl" src="/haus/blitz-strahl.webp" alt="" draggable={false} style={{ ...lage(v.blitz, box), scale: strasse ? undefined : "-1 1" }} /></Blitze>}
      </div>
      <svg className="umrisse" viewBox={`${box.x} ${box.y} ${box.b} ${box.h}`} aria-hidden>
        {stellen.filter((x) => !x.rund).map((x) => <path key={x.ziel} d={`M${x.ecken.map((p) => p.join(" ")).join("L")}Z`} className={nah === x.ziel ? "an" : ""} />)}
      </svg>
      {stellen.map((x) => {
        const r = x.rund ? { x: x.ecken[0][0] - x.rund, y: x.ecken[0][1] - x.rund, b: x.rund * 2, h: x.rund * 2 } : umriss(x.ecken);
        return (
          <button key={x.ziel} type="button" className={`stelle${x.rund ? " kamera" : ""}${nah === x.ziel ? " an" : ""}`} data-ziel={x.ziel} style={lage(r, box)} aria-label={x.name} title={x.name}
            onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setNah(x.ziel); }} onBlur={() => setNah(null)} onClick={(e) => { if (!e.detail) onZiel(x.ziel); }}>{x.punkt ? <u style={ort(x.punkt, r)} /> : <i />}</button>
        );
      })}
      {umgebung.temperatur != null && wetter && (
        <button type="button" className="wetterlage" aria-label={`Wetter: ${zahl(umgebung.temperatur)} Grad, ${WETTER_TEXT[wetter] ?? ""}. Vorhersage zeigen`} onClick={() => onZiel("wetter")}>
          <WetterZeichen wetter={wetter} nacht={draussen.sonne < -1} /><strong>{zahl(umgebung.temperatur)}°</strong><span>{WETTER_TEXT[wetter]}</span>
        </button>
      )}
      <Anzeige ort={ort(v.solar, box)} wert={kw(solar.kw)} text="Solar" farbe={FARBE.solar} onClick={() => onZiel("solar")} />
      <Anzeige ort={ort(v.haushalt, box)} links={strasse} wert={kw(haushalt.kw)} text="Haushalt" farbe={FARBE.haushalt} onClick={() => onZiel("wechselrichter")} />
      {v.auto && <Anzeige ort={ort(v.auto, box)} text={autoText} onClick={() => onZiel("auto")}
        {...(laedt && auto.kw !== null ? { wert: kw(auto.kw) }
          : auto.da && auto.ladestand !== null ? { wert: String(auto.ladestand), einheit: "%" }
          : { wert: !auto.da ? "Unterwegs" : laedt ? "Lädt" : amKabel ? "Am Kabel" : auto.da_bekannt ? "Zu Hause" : "BMW iX3", einheit: "" })} />}
      <Anzeige ort={unten(v.netz, box)} links wert={kw(netz.kw)} farbe={FARBE.netz} text={netz.zustand === "einspeisung" ? "Einspeisung" : netz.zustand === "ruht" ? "Netz" : "Netzbezug"} onClick={() => onZiel("wechselrichter")} />
      <Anzeige ort={unten(v.batterie, box)} wert={batterie.prozent === null ? "–" : String(batterie.prozent)} einheit="%"
        text={batterie.zustand === null ? "Batterie" : batterie.zustand === "ruht" ? (batterie.leer ? "Batterie leer" : "Batterie ruht")
          : `${BATTERIE_TEXT[batterie.zustand]} ${kw(batterie.kw)} kW`} onClick={() => onZiel("batterie")}>
        <BatterieZeichen b={batterie} />
      </Anzeige>
      <button type="button" className="wenden" aria-label={strasse ? "Gartenseite zeigen" : "Straßenseite zeigen"} title={strasse ? "Gartenseite" : "Straßenseite"}
        onClick={() => setAnsicht(strasse ? "garten" : "strasse")}>
        <svg viewBox="0 0 24 24" aria-hidden><path d="M20 11A8 8 0 0 0 5.8 7L4 9M4 4.5V9h4.5M4 13a8 8 0 0 0 14.2 4l1.8-2M20 19.5V15h-4.5" /></svg><span>{strasse ? "Garten" : "Straße"}</span>
      </button>
      <button type="button" className="mehr" aria-label="Energie: Tag, Woche, Monat und Jahr zeigen" title="Energie" onClick={() => onZiel("energie")}>
        <svg viewBox="0 0 24 24" aria-hidden><path d="M4 20V13.5M9.3 20V8M14.7 20V11M20 20V4" /></svg><span>Statistik</span>
      </button>
      {meldung && <p className="meldung" role="status">{meldung}</p>}
    </div>
  );
}
