"use client";
// Server und Netzwerk mit dem Schrank in 3D, für die Karte "Mein Server" in Home Assistant (public/karten/server.js).
// Zurück geht { haus: "hoehe", px }, damit die Karte so hoch wird wie ihr Inhalt
import { useEffect, useRef, useState } from "react";
import { Schrankbild } from "../../schrankbild";
import { NAMEN, sorgen, spanne, useServer, type Geraet, type Id } from "../../serverdaten";
import { Geraetedetails, Pegel, Sicherung } from "../../serverfenster";
import { zahl } from "../../zahlen";
import { sende, useEltern } from "../eltern";
import "../../server.css";

const lage = (g: Geraet, zeit: number) => (!g.eingerichtet ? "noch nicht verbunden" : g.da === null ? "wird gefragt …" : !g.da ? "antwortet nicht" : g.seit ? `läuft seit ${spanne(zeit - g.seit)}` : "läuft");
const zustand = (g: Geraet) => (!g.eingerichtet || g.da === null ? "offen" : g.da ? "gut" : "weg");

function Zeile({ g, zeit, an, onWahl }: { g: Geraet; zeit: number; an: boolean; onWahl(): void }) {
  const da = g.eingerichtet && g.da;
  return (
    <li>
      <button type="button" aria-pressed={an} onClick={onWahl}>
        <i className={`lampe ${zustand(g)}`} aria-hidden />
        <span className="wer"><b>{NAMEN[g.id]}</b><small>{lage(g, zeit)}</small></span>
        {da && g.cpu !== null && g.cpu !== undefined && <span className="kurz"><small>CPU</small><b>{zahl(g.cpu)} %</b><Pegel prozent={g.cpu} name="CPU" /></span>}
        {da && g.ram && <span className="kurz"><small>RAM</small><b>{zahl(g.ram.prozent)} %</b><Pegel prozent={g.ram.prozent} name="RAM" /></span>}
        {da && !g.ram && g.ports && <span className="kurz"><small>Anschlüsse</small><b>{g.ports.filter((p) => p.an).length} / {g.ports.length}</b></span>}
        {da && !!g.temperatur && <span className="kurz grad"><small>Temp.</small><b>{zahl(g.temperatur)} °C</b></span>}
      </button>
    </li>
  );
}

export default function Serverseite() {
  const daten = useServer(), ref = useRef<HTMLElement>(null), [wahl, setWahl] = useState<Id | null>(null);
  useEltern();
  useEffect(() => {
    const o = new ResizeObserver(() => { const px = Math.ceil(ref.current!.getBoundingClientRect().height); if (px) sende("hoehe", { px }); });
    o.observe(ref.current!);
    return () => o.disconnect();
  }, []);
  const geraete = daten?.geraete ?? [], s = daten ? sorgen(daten) : [], fehlt = geraete.filter((g) => !g.eingerichtet).length, offen = geraete.find((g) => g.id === (wahl ?? "server"));
  return (
    <main className="serverseite" ref={ref}>
      <div className="oben">
        <Schrankbild geraete={geraete} wahl={wahl} onWahl={setWahl} />
        <div className="uebersicht">
          <header role="status">
            <h1 className={s.length ? "schlecht" : undefined}>{daten === undefined ? "Einen Moment" : daten === null ? "Keine Verbindung" : s[0] ?? (fehlt ? `${5 - fehlt} von 5 Geräten verbunden` : "Alles läuft")}</h1>
            {s.length > 1 ? <ul>{s.slice(1).map((x) => <li key={x}>{x}</li>)}</ul> : daten && !s.length && !fehlt && <p>Server, Speicher und Netzwerk antworten.</p>}
          </header>
          {daten && <ul className="geraeteliste">{geraete.map((g) => <Zeile key={g.id} g={g} zeit={daten.zeit} an={g.id === offen?.id} onWahl={() => setWahl(g.id)} />)}</ul>}
          {daten && <Sicherung backup={daten.backup} zeit={daten.zeit} nas={geraete.find((g) => g.id === "nas")} />}
        </div>
      </div>
      {daten && offen && <Geraetedetails g={offen} zeit={daten.zeit} />}
    </main>
  );
}
