// Welche Stimmung das Haus zeigt: Wetter geht vor, sonst entscheidet der Stand der Sonne

export const STIMMUNGEN = {
  tag: "Tag", auf: "Sonnenaufgang", unter: "Sonnenuntergang", nacht: "Nacht",
  regen: "Regen", gewitter: "Gewitter", schnee: "Schnee", schneenacht: "Schnee bei Nacht",
};
export type Stimmung = keyof typeof STIMMUNGEN;

/** Was die Karte aus Home Assistant weiß, geht den Werten der API vor */
export type Umgebung = { wetter?: string | null; sonne?: number | null; steigt?: boolean | null; temperatur?: number | null };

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

// ---------- Himmel ----------

// Bewölkung je Zustand, von 0 bis 1
const WOLKEN: Record<string, number> = {
  partlycloudy: 0.42, windy: 0.36, "windy-variant": 0.6, cloudy: 0.74, exceptional: 0.5, fog: 0.6, rainy: 0.8, "snowy-rainy": 0.84, snowy: 0.78,
  pouring: 0.94, hail: 0.9, "lightning-rainy": 0.96, lightning: 0.9,
};
export type Himmelsbild = { oben: string; unten: string; hell: string; schatten: string; wolken: number; sterne: boolean; sonne: number; wind: number };

/** Farben wie draußen: oben und unten der Himmel, hell und schatten die Wolken. sonne = wie stark sie durchkommt */
export function himmelsbild({ wetter, sonne, steigt }: Umgebung): Himmelsbild {
  const h = sonne ?? 30, w = wetter ?? "", wolken = WOLKEN[w] ?? 0, nass = REGEN.includes(w), gewitter = GEWITTER.includes(w);
  const nacht = h < -5, rand = !nacht && h <= 6, wind = w.startsWith("windy") ? 2.6 : gewitter || w === "pouring" ? 1.7 : 1;
  const rest = { wolken, wind, sterne: nacht && wolken < 0.7, sonne: nacht ? 0 : Math.max(0, 1 - wolken * 1.25) };
  if (gewitter) return { ...rest, oben: nacht ? "#0a0e18" : "#1c2430", unten: nacht ? "#1a2232" : "#465261", hell: nacht ? "#39445a" : "#66727f", schatten: nacht ? "#0d1220" : "#232c37" };
  if (nacht) return { ...rest, oben: "#070c1a", unten: wolken > 0.7 ? "#1d2636" : "#1f2f52", hell: "#49566e", schatten: "#131a29" };
  if (rand && !nass) return steigt
    ? { ...rest, oben: "#4a6fa5", unten: "#f3b795", hell: "#ffe3cf", schatten: "#93879f" }
    : { ...rest, oben: "#2d3a6d", unten: "#e0855c", hell: "#ffc6a0", schatten: "#66506f" };
  if (nass) return { ...rest, oben: "#3f4d5c", unten: "#7d8b98", hell: "#a4afba", schatten: "#4a5663" };
  if (SCHNEE.includes(w)) return { ...rest, oben: "#5f7388", unten: "#9dadbc", hell: "#c0ccd7", schatten: "#718396" };
  if (wolken >= 0.7) return { ...rest, oben: "#55697e", unten: "#93a4b4", hell: "#bcc8d3", schatten: "#66788a" };
  if (w === "fog") return { ...rest, oben: "#6b7a89", unten: "#9ba8b4", hell: "#b7c1ca", schatten: "#7d8b98" };
  return { ...rest, oben: "#2a6fc4", unten: "#8cc0ea", hell: "#eaf1f8", schatten: "#8fabc8" };
}

export const WETTER_TEXT: Record<string, string> = {
  "clear-night": "Klar", sunny: "Sonnig", partlycloudy: "Teils bewölkt", cloudy: "Bewölkt", fog: "Nebel", rainy: "Regen", pouring: "Starkregen", hail: "Hagel",
  lightning: "Gewitter", "lightning-rainy": "Gewitter mit Regen", snowy: "Schnee", "snowy-rainy": "Schneeregen", windy: "Windig", "windy-variant": "Windig und bewölkt",
  exceptional: "Unwetter",
};
/** Fällt gerade etwas vom Himmel? */
export const faellt = (w?: string | null) => (!w ? null : REGEN.includes(w) || w === "lightning-rainy" ? "regen" : SCHNEE.includes(w) ? "schnee" : null);
