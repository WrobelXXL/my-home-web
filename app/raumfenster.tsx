"use client";
// Das Fenster eines Raums: Temperatur, Ziel, Verlauf und die paar Zahlen, die man wirklich braucht
import { useEffect, useRef, useState } from "react";
import type { Zeitraum } from "./daten";
import { Fenstersensor } from "./fenstersensor";
import { sende } from "./karte/eltern";
import { grad, kurz, lage, stunde, useZiel, zeitenAm, type Display, type Raum, type Raumverlauf, type Zeiten } from "./raum";
import { Raumbild } from "./raumbild";
import { Thermostat } from "./thermostat";
import { datum, uhrzeit, zahl } from "./zahlen";
import { useZeitwahl, Zeitwahl } from "./zeitwahl";

const stunden = (h: number) => (h < 0.05 ? "0 Min." : h < 1 ? `${Math.round(h * 60)} Min.` : `${zahl(h, 1)} Std.`);

/** Höchste und tiefste Temperatur und wie lange geheizt wurde */
function werte(v: Raumverlauf) {
  if (v.zeitraum !== "tag") {
    const f = v.faecher.filter((x) => x.hoch !== null && x.tief !== null), h = v.faecher.filter((x) => x.heizung !== null);
    return { hoch: Math.max(...f.map((x) => x.hoch!)), tief: Math.min(...f.map((x) => x.tief!)), heizung: h.length ? h.reduce((s, x) => s + x.heizung!, 0) : null };
  }
  const l = v.linie, ist = l.map((p) => p.ist).filter((x) => x !== null), ende = Math.min(v.bis, Date.now() / 1000);
  return { hoch: Math.max(...ist), tief: Math.min(...ist), heizung: l.reduce((s, p, i) => s + (p.heizt ? (l[i + 1]?.zeit ?? ende) - p.zeit : 0), 0) / 3600 };
}

const spanne = (z: Zeiten) => `${stunde(z.von)} bis ${stunde(z.bis)} Uhr`;

function Tagesplan({ plan }: { plan: NonNullable<Raum["plan"]> }) {
  const j = new Date(), jetzt = j.getHours() + j.getMinutes() / 60, heute = zeitenAm(plan, j);
  return (
    <div className="kachel"><h3>{plan.frei ? "Zeitplan heute" : "Zeitplan"}</h3><p className="wert">{spanne(heute)}</p>
      <i className="tagesplan"><i style={{ left: `${(heute.von / 24) * 100}%`, right: `${100 - (heute.bis / 24) * 100}%` }} /><u style={{ left: `${(jetzt / 24) * 100}%` }} /></i>
      <p>{plan.ziel === null ? (plan.nacht === null ? "Danach ist die Heizung aus." : "Sonst ist es kühler.") : `Dann gelten ${kurz(plan.ziel)}, ${plan.nacht === null ? "nachts ist sie aus" : `sonst ${kurz(plan.nacht)}`}.`}</p>
      {plan.frei && <p>{heute === plan.frei ? `Montag bis Freitag ${spanne(plan)}` : `Am Wochenende ${spanne(plan.frei)}`}</p>}</div>
  );
}

const DISPLAY: Record<Display, [string, string]> = {
  immer: ["Immer", "Leuchtet durchgehend, in Ruhe etwas dunkler."],
  naehe: ["Bei Nähe", "Geht an, sobald jemand davor steht."],
  nutzung: ["Bei Nutzung", "Geht nur an, wenn jemand den Thermostat bedient."],
};

function Displaywahl({ nr, display, da, fehler }: { nr: number; display: Display; da: boolean; fehler?: string }) {
  const [wunsch, setWunsch] = useState<Display | null>(null), uhr = useRef(0), art = wunsch ?? display;
  if (wunsch === display) setWunsch(null);
  useEffect(() => () => clearTimeout(uhr.current), []);
  useEffect(() => { if (fehler) setWunsch(null); }, [fehler]);
  const waehle = (neu: Display) => {
    if (neu === art) return;
    setWunsch(neu);
    clearTimeout(uhr.current);
    uhr.current = window.setTimeout(() => setWunsch(null), 15_000);
    sende("display", { nr, art: neu });
  };
  return (
    <section className="glas">
      <h3>Display leuchtet</h3>
      <div className="wahl displaywahl" role="group" aria-label="Display leuchtet">
        {(Object.keys(DISPLAY) as Display[]).map((d) => <button key={d} type="button" aria-pressed={d === art} disabled={!da} onClick={() => waehle(d)}>{DISPLAY[d][0]}</button>)}
      </div>
      <p role="status">{fehler ?? DISPLAY[art][1]}</p>
    </section>
  );
}

export function Raumfenster({ raum, verlauf, dunkel, fehler }: { raum: Raum; verlauf?: Raumverlauf; dunkel: boolean; fehler?: string }) {
  const { ziel, wunsch, stelle, stellung } = useZiel(raum), zeit = useZeitwahl(), { zeitraum, zurueck } = zeit, k = raum.klima, [gewuenscht, setGewuenscht] = useState<boolean | null>(null);
  const [frage, setFrage] = useState<{ zeitraum: Zeitraum; zurueck: number }>();
  if (gewuenscht !== null && k?.an === gewuenscht) setGewuenscht(null);
  useEffect(() => {
    if (!k) return;
    const hole = () => { setFrage({ zeitraum, zurueck }); sende("verlauf", { nr: raum.nr, zeitraum, zurueck }); };
    hole();
    const uhr = setInterval(hole, 60_000);
    return () => clearInterval(uhr);
  }, [raum.nr, zeitraum, zurueck, !k]);                             // eslint-disable-line react-hooks/exhaustive-deps

  if (!k) return (
    <article className="fenster glasfenster raumfenster">
      <header><h2>{raum.name}</h2><p>{lage(raum, null)}</p></header>
      <div className="modell"><Thermostat name={raum.name} ist={null} stellung={null} dunkel={dunkel} /></div>
      {raum.kontakt && <Fenstersensor kontakt={raum.kontakt} dunkel={dunkel} />}
      <section className="glas"><p className="satz">Sobald hier ein Thermostat angelernt ist, siehst du Temperatur und Verlauf und kannst am Rädchen drehen.</p>
        {raum.antenne && <dl className="liste"><div><dt>Zigbee-Antenne</dt><dd>{raum.antenne.an ? "Verbunden" : "Getrennt"}</dd></div><div><dt>{raum.antenne.an ? "Ohne Unterbrechung seit" : "Getrennt seit"}</dt><dd>{datum(raum.antenne.seit)}, {uhrzeit(raum.antenne.seit)} Uhr</dd></div></dl>}
        {raum.seite && <button type="button" className="glasknopf" onClick={() => sende("seite", { nr: raum.nr })}>Neues Gerät anlernen</button>}</section>
    </article>
  );

  const v = verlauf && verlauf.nr === raum.nr && verlauf.zeitraum === zeitraum && verlauf.zurueck === zurueck ? verlauf : undefined, an = gewuenscht ?? (k.an || wunsch !== null);
  const voll = !!v && (zeitraum === "tag" ? v.linie.some((p) => p.ist !== null) : v.faecher.some((f) => f.hoch !== null)), w = v && voll ? werte(v) : null;
  const text = wunsch !== null ? `Stellt ${grad(wunsch)} ein` : gewuenscht !== null ? (gewuenscht ? "Schaltet ein" : "Schaltet aus") : lage(raum, ziel);
  return (
    <article className={`fenster glasfenster raumfenster${k.heizt ? " warm" : ""}`}>
      <header>
        <h2>{raum.name}</h2>
        <p className="riesig">{zahl(k.ist, 1)}<small>°</small></p>
        <p role="status">{fehler ?? text}</p>
      </header>
      <div className="steuern">
        <div className="modell"><Thermostat name={raum.name} ist={k.ist} stellung={stellung} heizt={k.heizt} an={an} plan={!!raum.plan} dunkel={dunkel} onStelle={stelle} /></div>
        <section className="glas">
          <h3>Zieltemperatur</h3>
          <div className="zielwahl">
            <button type="button" aria-label="Kühler" disabled={!stellung || ziel === null || ziel <= k.min} onClick={() => stelle(ziel! - k.schritt)}><svg viewBox="0 0 24 24" aria-hidden><path d="M5 12h14" /></svg></button>
            <strong>{grad(ziel)}</strong>
            <button type="button" aria-label="Wärmer" disabled={!stellung || ziel === null || ziel >= k.max} onClick={() => stelle(ziel! + k.schritt)}><svg viewBox="0 0 24 24" aria-hidden><path d="M5 12h14M12 5v14" /></svg></button>
          </div>
          <div className="wahl zwei" role="group" aria-label="Heizung">
            {([[true, "Heizen"], [false, "Aus"]] as const).map(([m, t]) => <button key={t} type="button" aria-pressed={an === m} disabled={!k.da} onClick={() => { if (an !== m) { setGewuenscht(m); setTimeout(() => setGewuenscht(null), 15_000); sende("modus", { nr: raum.nr, an: m }); } }}>{t}</button>)}
          </div>
        </section>
      </div>
      {raum.kontakt && <Fenstersensor kontakt={raum.kontakt} dunkel={dunkel} />}
      <Zeitwahl {...zeit} ende={!!v && !voll && zurueck > 0} />
      <section className="glas">
        <h3>Temperatur</h3>
        {voll && v ? <Raumbild v={v} /> : <p className="leer">{!v || !frage ? "" : "Für diesen Zeitraum gibt es keine Werte."}</p>}
      </section>
      <div className="kacheln">
        {w && <div className="kachel"><h3>Geheizt</h3><p className="wert">{w.heizung === null ? "–" : stunden(w.heizung)}</p><p>{zeitraum === "tag" ? (zurueck ? "an diesem Tag" : "heute") : "in diesem Zeitraum"}</p></div>}
        {w && <div className="kachel"><h3>Spanne</h3><p className="wert">{grad(w.tief)} <small>bis</small> {grad(w.hoch)}</p><p>Tiefste und höchste Temperatur</p></div>}
        {raum.plan && <Tagesplan plan={raum.plan} />}
        {raum.aussen !== null && <div className="kachel"><h3>Draußen</h3><p className="wert">{grad(raum.aussen)}</p><p>{k.ist !== null && `Drinnen ${zahl(Math.abs(k.ist - raum.aussen))}° ${k.ist >= raum.aussen ? "wärmer" : "kühler"}`}</p></div>}
        {k.feuchte !== null && <div className="kachel"><h3>Luftfeuchtigkeit</h3><p className="wert">{zahl(k.feuchte)} %</p><p>{k.feuchte < 40 ? "Eher trocken" : k.feuchte > 60 ? "Hoch, lüften hilft" : "Angenehm"}</p></div>}
        {k.fenster !== null && !raum.kontakt && <div className="kachel"><h3>Fenster</h3><p className="wert">{k.fenster ? "Offen" : "Zu"}</p><p>{k.fenster ? "Die Heizung macht Pause." : "Alles geschlossen"}</p></div>}
      </div>
      {raum.display && <Displaywahl nr={raum.nr} display={raum.display} da={k.da} fehler={fehler} />}
    </article>
  );
}
