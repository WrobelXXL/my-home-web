"use client";
// Das Energiefenster: wie viel Strom vom Dach kam, wie viel das Haus gebraucht hat und woher
import { useVerlauf, type Daten, type Energien, type Schild, type Verlauf } from "./daten";
import { Energiebild } from "./energiebild";
import { datum, kw, kwh, monatJahr, uhrzeit, zahl } from "./zahlen";
import { useZeitwahl, Zeitwahl } from "./zeitwahl";

type Teil = { name: string; farbe: string; wert: number };
const prozent = (teil: number, von: number) => Math.round(Math.min(1, Math.max(0, teil / von)) * 100);

/** Woher der Strom fürs Haus kam und wohin der vom Dach ging. Was übrig bleibt, lief über die Batterie */
function aufteilung(s: Energien) {
  const haus = s.haushalt ?? 0, dach = s.solar ?? 0, direkt = Math.min(s.direkt ?? 0, haus, dach);
  const bezug = Math.min(s.bezug ?? 0, haus - direkt), weg = Math.min(s.einspeisung ?? 0, dach - direkt);
  return {
    haus, dach,
    woher: [{ name: "Direkt vom Dach", farbe: "--direkt", wert: direkt }, { name: "Aus der Batterie", farbe: "--batterie", wert: haus - direkt - bezug }, { name: "Aus dem Netz", farbe: "--netz", wert: bezug }] as Teil[],
    wohin: [{ name: "Direkt verbraucht", farbe: "--direkt", wert: direkt }, { name: "In die Batterie", farbe: "--batterie", wert: dach - direkt - weg }, { name: "Eingespeist", farbe: "--netz", wert: weg }] as Teil[],
  };
}

function Teile({ titel, summe, teile }: { titel: string; summe: number; teile: Teil[] }) {
  return (
    <section className="glas teile">
      <h3>{titel}</h3><p className="wert">{kwh(summe)} <small>kWh</small></p>
      <div className="streifen" aria-hidden>{summe >= 0.05 ? teile.filter((t) => t.wert / summe > 0.004).map((t) => <i key={t.name} style={{ flexGrow: t.wert, background: `var(${t.farbe})` }} />) : <i className="nichts" />}</div>
      <ul>{teile.map((t) => <li key={t.name}><i style={{ background: `var(${t.farbe})` }} /><span>{t.name}</span><b>{kwh(t.wert)} kWh</b><em>{summe >= 0.05 ? `${prozent(t.wert, summe)} %` : "–"}</em></li>)}</ul>
    </section>
  );
}

function spitze(v: Verlauf, feld: "solar" | "haushalt") {
  const p = v.punkte.reduce<Verlauf["punkte"][number] | null>((b, x) => ((x[feld] ?? 0) > (b?.[feld] ?? 0.05) ? x : b), null);
  if (!p) return { wert: "–", wann: "" };
  const t = p.zeit * 1000;
  return v.zeitraum === "tag" ? { wert: `${kw(p[feld])} kW`, wann: `um ${uhrzeit(t)} Uhr` } : { wert: `${kwh(p[feld])} kWh`, wann: v.zeitraum === "jahr" ? `im ${monatJahr(t)}` : datum(t) };
}

export function Energiefenster({ daten, schild }: { daten: Daten; schild?: Schild }) {
  const zeit = useZeitwahl(), v = useVerlauf(zeit.zeitraum, zeit.zurueck), s = v?.summen, a = s && aufteilung(s);
  const dach = v && spitze(v, "solar"), haus = v && spitze(v, "haushalt"), am = zeit.zeitraum === "tag";
  return (
    <article className="fenster glasfenster energiefenster">
      <div className="draussen"><div className="sonnenschein" style={{ opacity: Math.min(1, 0.25 + (daten.solar.kw ?? 0) / 6) }} /></div>
      <header>
        <h2>Energie</h2>
        <p className="riesig">{a ? kwh(a.dach) : "–"}<small>kWh</small></p>
        <p>vom Dach</p>
        <p className="spitzen">{a ? `${kwh(a.haus)} kWh verbraucht${a.haus >= 0.05 ? `, davon ${prozent(a.haus - a.woher[2].wert, a.haus)} % selbst erzeugt` : ""}` : " "}</p>
      </header>
      <Zeitwahl {...zeit} ende={!v?.seit || v.seit >= v.von} />
      <section className="glas">
        <h3>{am ? "Leistung in kW" : zeit.zeitraum === "jahr" ? "Energie je Monat in kWh" : "Energie je Tag in kWh"}</h3>
        {v && s ? <Energiebild v={v} /> : <p className="leer">{v === undefined ? "" : v === null ? "Der Verlauf lässt sich gerade nicht laden." : "Für diesen Zeitraum gibt es keine Werte."}</p>}
      </section>
      {v && a && dach && haus && (
        <>
          <div className="paar"><Teile titel="Woher der Strom kam" summe={a.haus} teile={a.woher} /><Teile titel="Wohin der Solarstrom ging" summe={a.dach} teile={a.wohin} /></div>
          <div className="kacheln">
            <div className="kachel"><h3>{am ? "Höchste Leistung" : "Meiste Erzeugung"}</h3><p className="wert">{dach.wert}</p><p>{dach.wann}</p></div>
            <div className="kachel"><h3>Höchster Verbrauch</h3><p className="wert">{haus.wert}</p><p>{haus.wann}</p></div>
            <div className="kachel"><h3>Batterie geladen</h3><p className="wert">{kwh(s!.geladen)} kWh</p><p>{kwh(s!.entladen)} kWh wieder abgegeben</p></div>
            <div className="kachel"><h3>Batterie jetzt</h3><p className="wert">{zahl(daten.batterie.prozent)} %</p><p>{zahl(daten.batterie.inhalt_kwh, 1)} von {zahl(schild?.kapazitaet ?? daten.batterie.groesse_kwh, 0, 1)} kWh</p></div>
          </div>
        </>
      )}
      {v?.seit && v.seit > v.von + 3600 && <p className="seit">Aufgezeichnet seit {datum(v.seit * 1000)}, {uhrzeit(v.seit * 1000)} Uhr.</p>}
    </article>
  );
}
