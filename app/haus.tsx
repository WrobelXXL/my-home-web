// Das Haus aus einzelnen Ebenen: Bild je nach Licht, Auto, Wallbox mit Kabel, Balken der Batterie, Stromlinien.
// Alle Punkte sind in den Maßen des großen Originalbilds (2352 x 1760) angegeben.
import type { CSSProperties } from "react";
import type { Daten } from "./daten";

const SZENE = { x: 0, y: 20, b: 2400, h: 1680 };                    // Haus mit Platz für die Anzeigen
const BILD = { x: 30, y: 310, b: 2280, h: 1050 };                   // Ausschnitt in public/haus/haus-*.webp
const AUTO = { x: 290, y: 900, b: 440, h: 310 };                    // und in auto-*.webp

const lage = (r: { x: number; y: number; b: number; h: number }): CSSProperties => ({
  left: `${((r.x - SZENE.x) / SZENE.b) * 100}%`, top: `${((r.y - SZENE.y) / SZENE.h) * 100}%`,
  width: `${(r.b / SZENE.b) * 100}%`, height: `${(r.h / SZENE.h) * 100}%`,
});
const ort = (x: number, y: number): CSSProperties => ({
  left: `${((x - SZENE.x) / SZENE.b) * 100}%`, top: `${((y - SZENE.y) / SZENE.h) * 100}%`,
});

const zwischen = (v: number, von: number, bis: number) => Math.min(1, Math.max(0, (v - von) / (bis - von)));
/** Wie sichtbar Dämmerung und Nacht über dem Tagbild liegen */
export const licht = (sonne: number) => ({ daemmer: zwischen(sonne, 7, 0), nacht: zwischen(sonne, -3, -9) });

const kw = (v: number | null) =>
  v === null ? "–" : Math.abs(v) < 0.05 ? "0"
    : Math.abs(v).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: Math.abs(v) < 1 ? 2 : 1 });

// ---------- Batterie ----------

const GRUEN = ["#1f9d4d", "#27b659", "#34cc68", "#4ade7b", "#7df0a0"];   // von unten nach oben immer heller
const ROT = "#ff3b30";
// Die dunkle Glasfront: oben links, oben rechts, unten rechts, unten links
const FRONT = [[1779, 958], [1841, 948], [1837, 1117], [1776, 1130]];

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
            {farbe && <path d={d} fill={farbe} className={art} stroke={farbe} strokeWidth="5" strokeOpacity=".3" />}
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

function Wallbox({ stecker, dunkel }: { stecker: Daten["auto"]["stecker"]; dunkel: number }) {
  const led = stecker === "laedt" ? GRUEN[3] : stecker === "angesteckt" ? "#4aa8ff" : "#dfe7ea";
  return (
    <g transform="translate(748 926) skewY(11)">
      <g>
        <rect x="3" y="3" width="68" height="104" rx="16" fill="#000" opacity=".1" />
        <rect x="4" y="4" width="63" height="99" rx="14" fill="#000" opacity=".16" />
        <rect x="0" y="0" width="62" height="98" rx="13" fill="#c9ced1" />
        <rect x="0" y="0" width="57" height="98" rx="12" fill="#fbfcfc" />
        <rect x="8" y="9" width="41" height="80" rx="8" fill="#15191b" />
        <circle cx="28.5" cy="66" r="10" fill="#0a0c0d" stroke="#3a4246" strokeWidth="2.5" />
        <rect x="0" y="0" width="62" height="98" rx="13" fill="#1a2436" opacity={dunkel * 0.5} />
      </g>
      {stecker && stecker !== "frei" && <rect x="10" y="15" width="37" height="18" rx="9" fill={led} opacity=".3" />}
      <rect x="15" y="20" width="27" height="8" rx="4" fill={led} className={stecker === "laedt" ? "puls" : ""} />
    </g>
  );
}

const KABEL = "M777 998 C778 1068 768 1140 716 1142 C672 1143 664 1098 634 1062";

function Kabel({ laedt }: { laedt: boolean }) {
  return (
    <g fill="none" strokeLinecap="round">
      <path d={KABEL} stroke="#000" strokeWidth="13" opacity=".2" transform="translate(3 6)" />
      <path d={KABEL} stroke="#14181a" strokeWidth="9.5" />
      <path d={KABEL} stroke="#6b767b" strokeWidth="2" transform="translate(-1.5 -1.8)" opacity=".8" />
      <path d="M642 1072 L630 1057" stroke="#0b0d0e" strokeWidth="17" />
      {laedt && <path d={KABEL} stroke={GRUEN[3]} className="fluss" strokeWidth="5" style={{ "--dauer": "1.1s" } as CSSProperties} />}
    </g>
  );
}

// ---------- Stromlinien ----------

const LINIEN = {
  solar: "M1590 446 L1748 432 Q1772 430 1772 456 L1772 800 Q1772 836 1806 840 L1906 852 Q1934 856 1934 884 L1934 946",
  haushalt: "M1908 946 L1908 890 Q1908 868 1884 864 L1784 849 Q1742 843 1742 806 L1742 702 Q1742 682 1722 685 L1533 713 L1470 700",
  netz: "M1925 1062 L1925 1392",
  batterie: "M1894 1062 Q1892 1079 1876 1080 L1846 1084",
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

function Anzeige({ x, y, wert, einheit = "kW", text, farbe, links, children }: {
  x: number; y: number; wert: string; einheit?: string; text: string; farbe?: string; links?: boolean; children?: React.ReactNode;
}) {
  return (
    <div className={`anzeige${links ? " links" : ""}`} style={ort(x, y)}>
      {children}
      <div>
        <strong>{wert}<small> {einheit}</small></strong>
        <span>{farbe && <i style={{ background: farbe }} />}{text}</span>
      </div>
    </div>
  );
}

const BATTERIE_TEXT = { laedt: "lädt", entlaedt: "versorgt", ruht: "ruht" };
const FARBE = { solar: "#f7b500", haushalt: "#22c3d6", netz: "#7a8cff", batterie: "#34cc68" };

export function Haus({ daten, weg }: { daten: Daten; weg?: boolean }) {
  const { solar, haushalt, netz, batterie, auto } = daten;
  const l = licht(daten.sonne), dunkel = Math.max(l.daemmer * 0.6, l.nacht);
  const amKabel = auto.da && (auto.stecker === "laedt" || auto.stecker === "angesteckt");
  const laedt = auto.stecker === "laedt";
  const autoText = laedt ? "BMW X3 lädt" : amKabel && auto.ladestand !== null ? "BMW X3 bereit" : auto.da_bekannt ? "BMW X3" : "unbekannt";
  const ebenen = (art: "haus" | "auto") => (
    <>
      <img src={`/haus/${art}-tag.webp`} alt="" draggable={false} />
      <img src={`/haus/${art}-daemmer.webp`} alt="" draggable={false} style={{ opacity: l.daemmer }} />
      <img src={`/haus/${art}-nacht.webp`} alt="" draggable={false} style={{ opacity: l.nacht }} />
    </>
  );
  const meldung = weg ? "Keine Verbindung" : !daten.verbunden ? "Die Batterie antwortet nicht" : "";

  return (
    <div className="haus" role="group" aria-label="Energie im Haus">
      <div className="schatten" />
      <div className="ebene" style={lage(BILD)}>{ebenen("haus")}</div>
      <div className="ebene auto" style={{ ...lage(AUTO), opacity: auto.da ? 1 : 0 }}>{ebenen("auto")}</div>
      <svg viewBox={`${SZENE.x} ${SZENE.y} ${SZENE.b} ${SZENE.h}`} aria-hidden>
        <g className="zeiger">
          <path d="M1180 50 V392" /><path d="M1690 50 V690" />
          <path d="M400 1130 V1392" /><path d="M1746 1140 V1392" />
        </g>
        <Linie pfad={LINIEN.solar} wert={solar.kw} farbe={FARBE.solar} />
        <Linie pfad={LINIEN.haushalt} wert={haushalt.kw} farbe={FARBE.haushalt} />
        <Linie pfad={LINIEN.batterie} wert={batterie.kw} farbe={FARBE.batterie} zurueck={batterie.zustand === "entlaedt"} />
        <Linie pfad={LINIEN.netz} wert={netz.kw} farbe={FARBE.netz} zurueck={netz.zustand === "bezug"} />
        <Batterie b={batterie} />
        <Wallbox stecker={auto.stecker} dunkel={dunkel} />
        <g style={{ opacity: amKabel ? 1 : 0, transition: "opacity .8s" }}><Kabel laedt={laedt} /></g>
      </svg>
      <Anzeige x={1180} y={50} wert={kw(solar.kw)} text="Solar" farbe={FARBE.solar} />
      <Anzeige x={1690} y={50} wert={kw(haushalt.kw)} text="Haushalt" farbe={FARBE.haushalt} />
      <Anzeige x={400} y={1392} text={autoText}
        {...(laedt && auto.kw !== null ? { wert: kw(auto.kw) }
          : auto.da && auto.ladestand !== null ? { wert: String(auto.ladestand), einheit: "%" }
          : { wert: !auto.da ? "Unterwegs" : laedt ? "Lädt" : amKabel ? "Am Kabel" : auto.da_bekannt ? "Zu Hause" : "BMW X3", einheit: "" })} />
      <Anzeige x={1746} y={1392} links wert={batterie.prozent === null ? "–" : String(batterie.prozent)} einheit="%"
        text={batterie.zustand === null ? "Batterie" : batterie.zustand === "ruht" ? (batterie.leer ? "Batterie leer" : "Batterie ruht")
          : `${BATTERIE_TEXT[batterie.zustand]} ${kw(batterie.kw)} kW`}>
        <BatterieZeichen b={batterie} />
      </Anzeige>
      <Anzeige x={1925} y={1392} wert={kw(netz.kw)} farbe={FARBE.netz} text={netz.zustand === "einspeisung" ? "Einspeisung" : netz.zustand === "ruht" ? "Netz" : "Netzbezug"} />
      {meldung && <p className="meldung" role="status">{meldung}</p>}
    </div>
  );
}
