// Wo was im Bild liegt, in den Maßen des Originalbilds (2496 x 1664)
import type { CSSProperties } from "react";

export type Rechteck = { x: number; y: number; b: number; h: number };
export type Ansicht = "strasse" | "garten";
/** Ausschnitt in public/haus/<ansicht>-*.webp */
export const BILD: Record<Ansicht, Rechteck> = { strasse: { x: 320, y: 150, b: 2040, h: 1400 }, garten: { x: 280, y: 180, b: 1890, h: 1344 } };
/** Ausschnitt in auto-*.webp */
export const AUTO: Rechteck = { x: 1510, y: 885, b: 485, h: 380 };

export const lage = (r: Rechteck, s: Rechteck): CSSProperties => ({
  left: `${((r.x - s.x) / s.b) * 100}%`, top: `${((r.y - s.y) / s.h) * 100}%`, width: `${(r.b / s.b) * 100}%`, height: `${(r.h / s.h) * 100}%`,
});
