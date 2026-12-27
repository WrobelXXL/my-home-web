// Welche Stimmung das Haus zeigt: Wetter geht vor, sonst entscheidet der Stand der Sonne

export const STIMMUNGEN = {
  tag: "Tag", auf: "Sonnenaufgang", unter: "Sonnenuntergang", nacht: "Nacht",
  regen: "Regen", gewitter: "Gewitter", schnee: "Schnee", schneenacht: "Schnee bei Nacht",
};
export type Stimmung = keyof typeof STIMMUNGEN;

/** Was die Karte aus Home Assistant weiß, geht den Werten der API vor */
export type Umgebung = { wetter?: string | null; sonne?: number | null; steigt?: boolean | null };

// Zustände einer Wetter-Entität in Home Assistant
const GEWITTER = ["lightning", "lightning-rainy"], REGEN = ["rainy", "pouring", "hail"], SCHNEE = ["snowy", "snowy-rainy"];

export function stimmung({ wetter, sonne, steigt }: Umgebung): Stimmung {
  const h = sonne ?? 30, w = wetter ?? "";
  if (GEWITTER.includes(w)) return "gewitter";
  if (REGEN.includes(w)) return "regen";
  if (SCHNEE.includes(w)) return h > -2 ? "schnee" : "schneenacht";
  return h > 6 ? "tag" : h < -5 ? "nacht" : steigt ? "auf" : "unter";
}

/** Dunkel genug für helle Schrift auf der eigenen Seite */
export const dunkel = (s: Stimmung) => !["tag", "auf", "schnee"].includes(s);
/** Das Gewitter ist der Regen, dazu kommen die Blitze */
export const bild = (s: Stimmung) => (s === "gewitter" ? "regen" : s);
