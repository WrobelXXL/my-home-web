"use client";
// Alles über ein Gerät: Auslastung, Verlauf, Platten, Buchsen und das Backup
import { useState } from "react";
import { Kurve, type Reihe } from "./diagramm";
import { groesse, mbit, NAMEN, rate, spanne, useSerververlauf, type Backup, type Geraet, type Messpunkt, type Zeitraum } from "./serverdaten";
import { datum, tagImMonat, uhrzeit, wochentag, zahl } from "./zahlen";

export const BAUART = { server: "im Rechenzentrum, über VPN verbunden", raspi: "Pironman 5, im Schrank links", nas: "Pironman 5 mit Festplatten", router: "MikroTik RB5009", switch: "Cisco Catalyst 1200" };
const EINTRAG = { server: "SERVER_HOST", raspi: "RASPI_HOST", nas: "NAS_HOST", router: "ROUTER_HOST", switch: "SWITCH_HOST" };
const ZEITEN: Record<Zeitraum, string> = { stunden: "24 Stunden", woche: "7 Tage", monat: "30 Tage" };

export function Pegel({ prozent, name }: { prozent: number | null | undefined; name: string }) {
  const p = prozent ?? 0;
  return <div className={p >= 90 ? "pegel voll" : "pegel"} role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p)}><i style={{ width: `${Math.min(100, p)}%` }} /></div>;
}

function Wert({ name, wert, einheit, dazu, prozent }: { name: string; wert: string; einheit?: string; dazu?: React.ReactNode; prozent?: number | null }) {
  return (
    <div className="messung">
      <dt>{name}</dt>
      <dd><strong>{wert}{einheit && <small>{einheit}</small>}</strong>{prozent !== undefined && <Pegel prozent={prozent} name={name} />}<span>{dazu}</span></dd>
    </div>
  );
}

/** Striche unter der Kurve: alle sechs Stunden, jeden Tag oder jede Woche */
function marken(von: number, bis: number, zeitraum: Zeitraum) {
  const liste: { zeit: number; text: string }[] = [], d = new Date(von * 1000);
  if (zeitraum === "stunden") d.setHours(Math.ceil((d.getHours() + 1) / 6) * 6, 0, 0, 0); else { d.setHours(24, 0, 0, 0); }
  while (d.getTime() / 1000 < bis) {
    liste.push({ zeit: d.getTime() / 1000, text: zeitraum === "stunden" ? `${d.getHours()} Uhr` : zeitraum === "woche" ? wochentag(d) : tagImMonat(d) });
    if (zeitraum === "stunden") d.setHours(d.getHours() + 6); else d.setDate(d.getDate() + (zeitraum === "woche" ? 1 : 7));
  }
  return liste;
}

const LAST: Reihe<Messpunkt>[] = [{ name: "CPU", farbe: "var(--haushalt)", wert: (p) => p.cpu }, { name: "RAM", farbe: "var(--solar)", wert: (p) => p.ram }];
const NETZ: Reihe<Messpunkt>[] = [{ name: "Empfangen", farbe: "var(--batterie)", wert: (p) => (p.rein === null ? null : mbit(p.rein)) }, { name: "Gesendet", farbe: "var(--direkt)", wert: (p) => (p.raus === null ? null : mbit(p.raus)) }];
const WARM: Reihe<Messpunkt>[] = [{ name: "Temperatur", farbe: "var(--netz)", wert: (p) => p.temperatur }];

function Verlaeufe({ g }: { g: Geraet }) {
  const [zeitraum, setZeitraum] = useState<Zeitraum>("stunden"), v = useSerververlauf(g.id, zeitraum);
  const hat = (r: Reihe<Messpunkt>[]) => r.filter((x) => v?.punkte.some((p) => x.wert(p) !== null));
  const bilder = ([["Auslastung", LAST, "%", 100], ["Netzwerk", NETZ, "Mbit/s", undefined], ["Temperatur", WARM, "°C", undefined]] as const).map(([name, r, einheit, hoechstens]) => ({ name, reihen: hat([...r]), einheit, hoechstens })).filter((b) => b.reihen.length);
  return (
    <section className="verlaeufe">
      <div className="wahl" role="group" aria-label="Zeitraum">{(Object.keys(ZEITEN) as Zeitraum[]).map((z) => <button key={z} type="button" aria-pressed={z === zeitraum} onClick={() => setZeitraum(z)}>{ZEITEN[z]}</button>)}</div>
      {v && bilder.length ? <div className="bilder">{bilder.map((b) => (
        <div key={b.name}>
          <h3>{b.name}<span>{b.einheit}</span></h3>
          <Kurve punkte={v.punkte} reihen={b.reihen} von={v.von} bis={v.bis} schritt={v.schritt} einheit={b.einheit} hoechstens={b.hoechstens} name={`${b.name} ${NAMEN[g.id]}, letzte ${ZEITEN[zeitraum]}`}
            marken={marken(v.von, v.bis, zeitraum)} titel={(t) => `${zeitraum === "stunden" ? "" : `${datum(t * 1000)}, `}${uhrzeit(t * 1000)} Uhr`} />
        </div>
      ))}</div> : <p className="leer">{v === undefined ? "Lädt …" : v === null ? "Der Verlauf lässt sich gerade nicht laden." : "Hier entsteht der Verlauf. Die ersten Werte kommen nach etwa zehn Minuten."}</p>}
    </section>
  );
}

function Platten({ g }: { g: Geraet }) {
  if (!g.platten?.length) return null;
  return (
    <section>
      <h3>Speicherplatz</h3>
      <ul className="platten">{g.platten.map((p) => <li key={p.name}><b>{p.name}</b><span>{groesse(p.gesamt - p.belegt)} frei von {groesse(p.gesamt)}</span><Pegel prozent={p.prozent} name={p.name} /></li>)}</ul>
      {g.raid && <p className={g.raid.gut ? "satz" : "satz schlecht"}>{g.raid.gut ? `Gespiegelt auf ${g.raid.soll} Platten, alle in Ordnung.` : g.raid.baut ? "Die Spiegelung wird gerade wiederhergestellt." : `Nur ${g.raid.aktiv} von ${g.raid.soll} gespiegelten Platten arbeiten. Die andere bald tauschen.`}</p>}
    </section>
  );
}

const tempo = (m: number | null) => (m === null ? "" : m >= 1000 ? `${zahl(m / 1000, 0, 1)} Gbit/s` : `${m} Mbit/s`);
function Buchsen({ g }: { g: Geraet }) {
  if (!g.ports?.length) return null;
  return (
    <section>
      <h3>Anschlüsse<span>{g.ports.filter((p) => p.an).length} von {g.ports.length} verbunden</span></h3>
      <ul className="buchsen">{g.ports.map((p, i) => {
        const text = `${p.name || `Anschluss ${i + 1}`}: ${p.an ? `verbunden mit ${tempo(p.mbit)}${p.rein !== null ? `, empfängt ${rate(p.rein)}, sendet ${rate(p.raus)}` : ""}` : "frei"}`;
        return <li key={p.name + i} className={p.an ? "an" : undefined} title={text}><i aria-hidden />{/sfp/i.test(p.name) ? "SFP" : i + 1}<span className="unsichtbar">{text}</span></li>;
      })}</ul>
    </section>
  );
}

export function Sicherung({ backup: b, zeit, nas }: { backup: Backup | null; zeit: number; nas?: Geraet }) {
  const platte = nas?.platten?.find((p) => /backup/i.test(p.name));
  if (!b && !platte) return null;
  const tag = (t: number) => new Date(t * 1000).toDateString(), heute = (t: number) => (tag(t) === tag(zeit) ? "heute" : tag(t) === tag(zeit - 86400) ? "gestern" : datum(t * 1000));
  return (
    <section className="sicherung">
      <h3>Server-Backup</h3>
      <p className="lage">{!b ? "Noch keine Meldung vom Server" : b.laeuft ? "Läuft gerade" : b.gelungen === 0 ? "Zuletzt fehlgeschlagen" : b.letzter_erfolg ? `Gesichert ${heute(b.letzter_erfolg)} um ${uhrzeit(b.letzter_erfolg * 1000)} Uhr` : "Noch keins fertig"}</p>
      {b && <dl>
        {b.gelungen === 0 && b.letzter_erfolg !== null && <div><dt>Letztes gutes</dt><dd>vor {spanne(zeit - b.letzter_erfolg)}</dd></div>}
        {b.groesse_bytes !== null && <div><dt>Umfang</dt><dd>{groesse(b.groesse_bytes)}</dd></div>}
        {b.neu_bytes !== null && <div><dt>Neu übertragen</dt><dd>{groesse(b.neu_bytes)}</dd></div>}
        {b.dauer_sekunden !== null && <div><dt>Dauer</dt><dd>{spanne(b.dauer_sekunden)}</dd></div>}
        {b.datenbanken_gut !== null && <div><dt>Datenbanken</dt><dd>{b.datenbanken_fehler ? `${b.datenbanken_gut} gut, ${b.datenbanken_fehler} fehlen` : `${b.datenbanken_gut}, alle gut`}</dd></div>}
      </dl>}
      {platte && <div className="platten"><b>Backup-Platte</b><span>{groesse(platte.gesamt - platte.belegt)} frei von {groesse(platte.gesamt)}</span><Pegel prozent={platte.prozent} name="Backup-Platte" /></div>}
    </section>
  );
}

export function Geraetedetails({ g, zeit }: { g: Geraet; zeit: number }) {
  const jetzt = g.da ? g : { ...g, cpu: null, ram: undefined, temperatur: null, netz: null }, netzgeraet = g.id === "router" || g.id === "switch";
  return (
    <article className="einzeln" aria-label={NAMEN[g.id]}>
      <header>
        <h2>{NAMEN[g.id]}{g.hostname && <span>{g.hostname}</span>}</h2>
        <p>{[g.system, BAUART[g.id]].filter(Boolean).join(", ")}</p>
      </header>
      {!g.eingerichtet ? <p className="leer">Noch nicht verbunden. Dafür fehlt in Coolify bei my-home-api der Eintrag {EINTRAG[g.id]}.</p> : (
        <>
          <dl className="messungen">
            <Wert name="Läuft seit" wert={g.da === false ? "aus" : g.seit ? spanne(zeit - g.seit) : "–"} dazu={g.seit ? `Start am ${datum(g.seit * 1000)}` : netzgeraet && !g.snmp ? "kommt mit SNMP" : ""} />
            <Wert name="Erreichbar" wert={g.verfuegbar === null ? "–" : zahl(g.verfuegbar, 0, g.verfuegbar >= 99.995 ? 0 : 2)} einheit={g.verfuegbar === null ? undefined : "%"} dazu={g.gezaehlt_seit && zeit - g.gezaehlt_seit < 29 * 86400 ? `seit ${datum(g.gezaehlt_seit * 1000)}` : "letzte 30 Tage"} />
            {(!netzgeraet || g.snmp) && <Wert name="CPU" wert={zahl(jetzt.cpu)} einheit="%" prozent={jetzt.cpu ?? null} dazu={g.kerne ? `${g.kerne} Kerne${g.last !== null && g.last !== undefined ? `, Last ${zahl(g.last, 1)}` : ""}` : ""} />}
            {!netzgeraet && <Wert name="RAM" wert={zahl(jetzt.ram?.prozent)} einheit="%" prozent={jetzt.ram?.prozent ?? null} dazu={jetzt.ram ? `${groesse(jetzt.ram.belegt, true)} von ${groesse(jetzt.ram.gesamt, true)}` : ""} />}
            {(!netzgeraet || jetzt.temperatur) && <Wert name="Temperatur" wert={zahl(jetzt.temperatur)} einheit="°C" dazu={!jetzt.temperatur ? "" : jetzt.temperatur >= 80 ? "zu heiß" : jetzt.temperatur >= 70 ? "warm" : "in Ordnung"} />}
            {(!netzgeraet || g.snmp) && <Wert name={g.id === "router" ? "Internet" : "Netzwerk"} wert={jetzt.netz ? rate(jetzt.netz.rein) : "–"} dazu={jetzt.netz ? `empfangen, ${rate(jetzt.netz.raus)} gesendet` : ""} />}
            {netzgeraet && !g.snmp && <Wert name="Antwortet in" wert={zahl(g.antwort_ms, 0, 1)} einheit="ms" dazu="im Heimnetz" />}
          </dl>
          <Buchsen g={g} />
          <Platten g={g} />
          <Verlaeufe key={g.id} g={g} />
        </>
      )}
    </article>
  );
}
