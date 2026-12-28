// Zahlen und Zeiten, so wie man sie auf Deutsch schreibt
export const zahl = (v: number | null | undefined, stellen = 0, hoechstens = stellen) =>
  v === null || v === undefined ? "–" : (Math.abs(v) < 10 ** -hoechstens / 2 ? 0 : v).toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: hoechstens }).replace("-", "−");

/** Leistung ohne Vorzeichen, die Richtung steht daneben */
export const kw = (v: number | null) => (v === null ? "–" : Math.abs(v) < 0.05 ? "0" : zahl(Math.abs(v), 1, Math.abs(v) < 1 ? 2 : 1));
export const kwh = (v: number | null | undefined) => (v === null || v === undefined ? "–" : v < 0.05 ? "0" : zahl(v, 1));

const zeit = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat("de-DE", o); return (d: Date | number | string) => f.format(new Date(d)); };
export const uhrzeit = zeit({ hour: "2-digit", minute: "2-digit" });
export const wochentag = zeit({ weekday: "short" });
export const datum = zeit({ weekday: "short", day: "numeric", month: "long" });
export const tagImMonat = zeit({ day: "numeric", month: "numeric" });
export const kurzdatum = zeit({ day: "numeric", month: "short" });
export const monat = zeit({ month: "short" });
export const monatJahr = zeit({ month: "long", year: "numeric" });

export function dauer(stunden: number) {
  const m = Math.round((stunden * 60) / 10) * 10, h = Math.floor(m / 60);
  return h ? `${h} Std.${m % 60 && h < 6 ? ` ${m % 60} Min.` : ""}` : `${Math.max(10, m)} Min.`;
}
