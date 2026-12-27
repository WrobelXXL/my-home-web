"use client";
// Regen, Schnee und Blitze über dem Haus. Alle Maße in den Punkten der Szene, siehe haus.tsx
import { useEffect, useRef } from "react";

type Flaeche = [number, number, number, number, number, number];     // Dreieck, auf dem Tropfen aufschlagen
const ruhig = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Niederschlag({ art, breite, hoehe, boden }: { art: "regen" | "schnee"; breite: number; hoehe: number; boden: Flaeche }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, g = c.getContext("2d")!, regen = art === "regen";
    const z = Math.random, rund = Math.PI * 2;
    // tief: 0 = weit weg, 1 = ganz vorn. Vorn ist alles größer und schneller
    const teile = Array.from({ length: regen ? 190 : 150 }, () => ({ x: z() * breite, y: z() * hoehe, tief: z() ** 1.6, s: z() * rund }));
    const ringe = Array.from({ length: regen ? 26 : 0 }, () => ({ x: 0, y: 0, t: z() }));
    const falle = (r: (typeof ringe)[0]) => {
      let a = z(), b = z();
      if (a + b > 1) { a = 1 - a; b = 1 - b; }
      const [x, y, x1, y1, x2, y2] = boden;
      r.x = x + a * (x1 - x) + b * (x2 - x); r.y = y + a * (y1 - y) + b * (y2 - y);
    };
    ringe.forEach(falle);

    const male = (dt: number) => {
      const k = c.width / breite;
      g.setTransform(k, 0, 0, k, 0, 0);
      g.clearRect(0, 0, breite, hoehe);
      g.lineCap = "round";
      for (const t of teile) {
        if (regen) {
          const v = 1500 + 1700 * t.tief, l = 34 + 66 * t.tief;
          t.y += v * dt; t.x -= v * 0.13 * dt;
          if (t.y > hoehe + l) { t.y = -l; t.x = z() * breite * 1.15; }
          g.strokeStyle = `rgb(158 184 210 / ${0.22 + 0.4 * t.tief})`;
          g.lineWidth = 1.6 + 2.4 * t.tief;
          g.beginPath(); g.moveTo(t.x, t.y); g.lineTo(t.x + l * 0.13, t.y - l); g.stroke();
        } else {
          t.s += dt * (0.6 + t.tief);
          t.y += (70 + 150 * t.tief) * dt; t.x += (Math.sin(t.s) * 34 - 14) * dt;
          if (t.y > hoehe + 12) { t.y = -12; t.x = z() * breite; }
          if (t.x < -12) t.x = breite + 10;
          g.fillStyle = `rgb(250 252 255 / ${0.5 + 0.5 * t.tief})`;
          g.shadowColor = "rgb(70 100 140 / .55)"; g.shadowBlur = 5 * k;                   // sonst auf Weiß nicht zu sehen
          g.beginPath(); g.arc(t.x, t.y, 3.2 + 7.5 * t.tief, 0, rund); g.fill();
        }
      }
      for (const r of ringe) {
        r.t += dt * 2.2;
        if (r.t > 1) { r.t = 0; falle(r); }
        g.strokeStyle = `rgb(200 220 238 / ${0.55 * (1 - r.t)})`; g.lineWidth = 2;
        g.beginPath(); g.ellipse(r.x, r.y, 4 + 22 * r.t, 2 + 10 * r.t, 0, 0, rund); g.stroke();
      }
    };

    let bild = 0, zuletzt = 0;
    const lauf = (t: number) => {
      bild = requestAnimationFrame(lauf);
      if (t - zuletzt < 15) return;                                 // höchstens 60 Bilder in der Sekunde
      male(Math.min(0.05, (t - zuletzt) / 1000)); zuletzt = t;
    };
    const groesse = new ResizeObserver(() => {
      const f = Math.min(devicePixelRatio || 1, 2, 1600 / Math.max(1, c.clientWidth));
      c.width = Math.round(c.clientWidth * f); c.height = Math.round(c.clientHeight * f);
      male(0);
    });
    groesse.observe(c);
    if (!ruhig()) bild = requestAnimationFrame(lauf);
    return () => { cancelAnimationFrame(bild); groesse.disconnect(); };
  }, [art, breite, hoehe, boden]);
  return <canvas ref={ref} className="niederschlag" aria-hidden />;
}

/** Lässt die Kinder in unregelmäßigen Abständen aufblitzen: kurz, hell nach, verglimmen */
export function Blitze({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ruhig()) return;
    let wecker = 0;
    const blitz = () => {
      const stark = 0.75 + Math.random() * 0.25;
      ref.current?.animate([
        { opacity: 0 }, { opacity: stark, offset: 0.05 }, { opacity: 0.3, offset: 0.2 }, { opacity: 1, offset: 0.36 }, { opacity: 0.55, offset: 0.55 }, { opacity: 0 },
      ], { duration: 950, easing: "ease-out" });
      wecker = window.setTimeout(blitz, 3500 + Math.random() * 6500);
    };
    wecker = window.setTimeout(blitz, 1200);
    return () => clearTimeout(wecker);
  }, []);
  return <div ref={ref} className="blitze">{children}</div>;
}
