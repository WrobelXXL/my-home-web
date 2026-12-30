"use client";
// Der Fenstersensor als 3D-Modell (Bilder aus Blender): zwei Teile, die auseinanderfahren, wenn das Fenster aufgeht
import type { Raum } from "./raum";
import { datum, uhrzeit } from "./zahlen";

const seit = (z: string) => `seit ${new Date(z).toDateString() === new Date().toDateString() ? "" : `${datum(z)}, `}${uhrzeit(z)} Uhr`;

export function Fenstersensor({ kontakt: k, dunkel }: { kontakt: NonNullable<Raum["kontakt"]>; dunkel: boolean }) {
  const art = dunkel ? "dunkel" : "hell", text = !k.da ? "Nicht erreichbar" : k.offen ? "Offen" : "Geschlossen";
  return (
    <section className="glas fensterfeld">
      <div className={`sensor${k.da ? (k.offen ? " offen" : "") : " weg"}`} role="img" aria-label={`Fenstersensor: ${k.da ? (k.offen ? "getrennt" : "verbunden") : "nicht erreichbar"}`}>
        <img src={`/haus/sensor-koerper-${art}.webp`} alt="" draggable={false} width={900} height={720} />
        <img src={`/haus/sensor-magnet-${art}.webp`} alt="" draggable={false} width={900} height={720} />
        <svg viewBox="0 0 900 720" aria-hidden><path d="M476 383H664M494 367l-18 16 18 16M646 367l18 16-18 16" /></svg>
      </div>
      <div>
        <h3>Fenster</h3>
        <p className="wert" role="status">{text}</p>
        {k.da && <p>{seit(k.seit)}</p>}
      </div>
      {k.da && (k.batterie !== null || k.manipuliert !== null) && (
        <dl className="liste">
          {k.batterie !== null && <div><dt>Batterie</dt><dd className={k.leer ? "warnt" : undefined}>{k.batterie} %{k.leer && ", bald leer"}</dd></div>}
          {k.manipuliert !== null && <div><dt>Manipulation</dt><dd className={k.manipuliert ? "warnt" : undefined}>{k.manipuliert ? "Manipuliert, Deckel offen" : "Nein"}</dd></div>}
        </dl>
      )}
    </section>
  );
}
