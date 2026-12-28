"use client";
// Wolken, Sterne, Regen, Schnee und Blitze. Gezeichnet wird nur, solange man es sieht
import { useEffect, useRef, useState } from "react";
import type { Himmelsbild } from "./stimmung";

const ruhig = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Ruft male mit den Sekunden seit dem letzten Bild auf, höchstens bilder-mal je Sekunde. Pause, wenn nichts zu sehen ist.
    Wolken, Regen und Schnee sind leise Bewegung und laufen auch, wenn das Gerät Animationen reduziert, dann halb so schnell.
    Ganz weg bleiben dort nur die Blitze */
function schleife(c: HTMLCanvasElement, bilder: number, male: (dt: number) => void) {
  let nr = 0, zuletzt = 0, da = true;
  const tempo = ruhig() ? 0.5 : 1;
  const lauf = (t: number) => {
    nr = requestAnimationFrame(lauf);
    if (!da || t - zuletzt < 1000 / bilder - 2) return;
    male(Math.min(0.05, (t - zuletzt) / 1000) * tempo); zuletzt = t;
  };
  const blick = new IntersectionObserver((alle) => { da = alle.at(-1)!.isIntersecting; });      // es kommen mehrere auf einmal, der letzte Stand zählt
  blick.observe(c);
  nr = requestAnimationFrame(lauf);
  return () => { cancelAnimationFrame(nr); blick.disconnect(); };
}

// ---------- Wolken ----------

const ECKEN = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
// Wolken aus verwirbeltem Rauschen. Das Licht kommt von oben rechts: Wo es dorthin dichter wird, liegt Schatten
const WOLKEN = `precision highp float;
uniform vec2 g;uniform float zeit,menge,voll,sonne;uniform vec3 oben,unten,hell,schatten;
float z(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(z(i),z(i+vec2(1,0)),f.x),mix(z(i+vec2(0,1)),z(i+vec2(1,1)),f.x),f.y);}
float r(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
float d(vec2 p){vec2 q=vec2(r(p+zeit*.012),r(p+vec2(5.2,1.3)-zeit*.009));return r(p*vec2(.8,1.25)+1.5*q+vec2(zeit*.035,0.));}
void main(){
 vec2 u=gl_FragCoord.xy/g,p=vec2(u.x*g.x/g.y,u.y);
 float a=d(p*2.3),b=d(p*2.3+vec2(.09,.14));
 float k=smoothstep(.98-menge*.72,1.24-menge*.6,a+.18)*smoothstep(0.,.1,menge);
 float l=clamp(.62+(a-b)*3.4+(1.-a)*.35-menge*.12,0.,1.);
 vec3 w=mix(schatten,hell,l);
 float s=exp(-3.2*distance(p,vec2(g.x/g.y*.82,.92)))*sonne;
 w+=vec3(1.,.86,.6)*s*.35;
 if(voll>.5){vec3 h=mix(unten,oben,smoothstep(0.,1.,u.y))+vec3(.62,.42,.12)*s*.55;h=mix(h,vec3(1.,.96,.84),clamp(exp(-15.*distance(p,vec2(g.x/g.y*.8,.93)))*1.5,0.,1.)*sonne);
  gl_FragColor=vec4(mix(h,w,k*(.55+.45*smoothstep(-.1,.55,u.y))),1.);}
 else{float m=smoothstep(.0,.24,u.x)*smoothstep(1.,.76,u.x)*smoothstep(1.,.8,u.y)*smoothstep(.3,.66,u.y),f=k*m*.9;
  float t=s*m*(1.-k)*.34+(z(gl_FragCoord.xy)-.5)*.012*s;gl_FragColor=vec4(w*f+vec3(1.,.87,.58)*t,f+t);}
}`;
const farbe = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

/** Ziehende Wolken. voll: mit Himmel dahinter, sonst durchsichtig für das Haus auf dem Dashboard */
export function Himmel({ bild, voll }: { bild: Himmelsbild; voll?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), jetzt = useRef(bild), [neu, setNeu] = useState(0);
  useEffect(() => { jetzt.current = bild; }, [bild]);
  useEffect(() => {
    const c = ref.current!, gl = c.getContext("webgl", { premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
    if (!gl) return;                                                // ohne WebGL bleibt der Verlauf dahinter
    // Handys werfen die Grafik weg, wenn die App länger im Hintergrund war. Danach fängt der Himmel mit neuer Leinwand von vorn an
    const weg = () => setNeu((n) => n + 1);
    if (gl.isContextLost()) { const uhr = setTimeout(weg, 1000); return () => clearTimeout(uhr); }
    c.addEventListener("webglcontextlost", weg);
    const prog = gl.createProgram()!;
    for (const [art, text] of [[gl.VERTEX_SHADER, ECKEN], [gl.FRAGMENT_SHADER, WOLKEN]] as const) {
      const s = gl.createShader(art)!;
      gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, "p"); gl.vertexAttribPointer(gl.getAttribLocation(prog, "p"), 2, gl.FLOAT, false, 0, 0);
    const u = (n: string) => gl.getUniformLocation(prog, n), stelle = Object.fromEntries(["g", "zeit", "menge", "voll", "sonne", "oben", "unten", "hell", "schatten"].map((n) => [n, u(n)]));
    let zeit = 40 + Math.random() * 400;
    const w = { ...jetzt.current, oben: farbe(jetzt.current.oben), unten: farbe(jetzt.current.unten), hell: farbe(jetzt.current.hell), schatten: farbe(jetzt.current.schatten) };
    const male = (dt: number) => {
      const b = jetzt.current, t = dt ? 1 - Math.exp(-dt / 1.2) : 1;    // neues Wetter zieht langsam auf
      zeit += dt * b.wind;
      w.wolken += (b.wolken - w.wolken) * t; w.sonne += (b.sonne - w.sonne) * t;
      for (const n of ["oben", "unten", "hell", "schatten"] as const) { const z = farbe(b[n]); w[n] = w[n].map((x, i) => x + (z[i] - x) * t); gl.uniform3fv(stelle[n], w[n]); }
      gl.uniform2f(stelle.g, c.width, c.height); gl.uniform1f(stelle.zeit, zeit); gl.uniform1f(stelle.menge, w.wolken);
      gl.uniform1f(stelle.voll, voll ? 1 : 0); gl.uniform1f(stelle.sonne, w.sonne);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    // Wolken sind weich, ein kleines Bild reicht und schont den Akku
    const groesse = new ResizeObserver(() => {
      const f = Math.min(1, 520 / Math.max(1, c.clientWidth));
      c.width = Math.max(1, Math.round(c.clientWidth * f)); c.height = Math.max(1, Math.round(c.clientHeight * f));
      gl.viewport(0, 0, c.width, c.height); male(0);
    });
    groesse.observe(c);
    const halt = schleife(c, 30, male);
    return () => { c.removeEventListener("webglcontextlost", weg); halt(); groesse.disconnect(); gl.deleteProgram(prog); };
  }, [voll, neu]);
  return <canvas key={neu} ref={ref} className={`himmelsbild${voll ? " voll" : ""}`} aria-hidden />;
}

// Immer dieselben Sterne, damit Server und Browser dasselbe zeichnen
const zufall = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const STERNE = Array.from({ length: 90 }, (_, i) => ({ x: zufall(i + 1) * 100, y: zufall(i + 200) ** 1.3 * 62, r: 0.5 + zufall(i + 400) ** 3 * 1.1, t: 2 + zufall(i + 600) * 5 }));

export function Sterne() {
  return <div className="sterne" aria-hidden>{STERNE.map((s, i) => <i key={i} style={{ left: `${s.x.toFixed(2)}%`, top: `${s.y.toFixed(2)}%`, width: `${(s.r * 2).toFixed(2)}px`, animationDuration: `${s.t.toFixed(2)}s` }} />)}</div>;
}

// ---------- Regen und Schnee ----------

export type Flaeche = [number, number, number, number, number, number];     // Dreieck, auf dem Tropfen aufschlagen
type Fall = { art: "regen" | "schnee"; breite: number; hoehe: number; stark?: boolean; hinten?: boolean; boden?: Flaeche[] };
const SCHRAEG = 0.13;                                                // so weit treibt der Wind den Regen

/** Vorlagen, die danach nur noch gestempelt werden: ein Tropfen mit auslaufendem Schweif, eine weiche Flocke */
function stempel(art: Fall["art"]) {
  const c = document.createElement("canvas"), g = c.getContext("2d")!;
  if (art === "regen") {
    c.width = 8; c.height = 128;
    const v = g.createLinearGradient(0, 0, 0, 128);
    v.addColorStop(0, "rgb(205 222 240 / 0)"); v.addColorStop(0.75, "rgb(205 222 240 / .55)"); v.addColorStop(1, "rgb(235 244 255 / .95)");
    g.fillStyle = v; g.beginPath(); g.roundRect(1.5, 0, 5, 128, 2.5); g.fill();
  } else {
    c.width = c.height = 64;
    const v = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    v.addColorStop(0, "#fff"); v.addColorStop(0.45, "rgb(250 252 255 / .92)"); v.addColorStop(0.62, "rgb(150 175 205 / .35)"); v.addColorStop(1, "rgb(120 150 190 / 0)");
    g.fillStyle = v; g.fillRect(0, 0, 64, 64);
  }
  return c;
}

/** Fällt in mehreren Tiefen. hinten: der feine Teil hinter dem Haus. boden: Dreiecke, auf denen es aufspritzt */
export function Niederschlag({ art, breite, hoehe, stark, hinten, boden }: Fall) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, g = c.getContext("2d")!, regen = art === "regen", z = Math.random, bild = stempel(art), rund = Math.PI * 2;
    const flaeche = (breite * hoehe) / (2400 * 1680);                // auf kleinen Flächen entsprechend weniger
    const menge = (regen ? (hinten ? 320 : 170) * (stark ? 1.8 : 1) : hinten ? 170 : 110) * (hinten || boden ? Math.max(0.35, flaeche) : 1);     // im Wetterfenster fällt er überall
    // tief: 0 = weit weg, 1 = ganz vorn. Vorn ist alles größer und schneller
    const teile = Array.from({ length: Math.round(menge) }, () => ({ x: z() * breite * 1.2, y: z() * hoehe, tief: hinten ? z() * 0.45 : 0.25 + 0.75 * z() ** 2.2, s: z() * rund }));
    const tropfen: { x: number; y: number; vx: number; vy: number; t: number }[] = [], ringe: { x: number; y: number; t: number }[] = [];
    let rest = 0;
    const spritze = () => {
      const [x, y, x1, y1, x2, y2] = boden![Math.floor(z() * boden!.length)];
      let a = z(), b = z();
      if (a + b > 1) { a = 1 - a; b = 1 - b; }
      const px = x + a * (x1 - x) + b * (x2 - x), py = y + a * (y1 - y) + b * (y2 - y);
      ringe.push({ x: px, y: py, t: 0 });
      for (let i = 0; i < 3; i++) tropfen.push({ x: px, y: py, vx: (z() - 0.55) * 130, vy: -70 - z() * 130, t: 0 });
    };

    const male = (dt: number) => {
      const k = c.width / breite;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.width, c.height);                          // alles, denn die Leinwand kann höher sein als hoehe
      const hoehe = Math.max(1, c.height / k);
      for (const t of teile) {
        if (regen) {
          const v = 1500 + 2300 * t.tief, l = 40 + 150 * t.tief ** 1.4, b = 1.8 + 3.4 * t.tief;
          t.y += v * dt; t.x -= v * SCHRAEG * dt;
          if (t.y > hoehe + l) { t.y = -z() * 200; t.x = z() * breite * 1.2; }
          g.globalAlpha = 0.16 + 0.5 * t.tief;
          g.setTransform(k, 0, -SCHRAEG * k, k, t.x * k, t.y * k);
          g.drawImage(bild, -b / 2, -l, b, l);
        } else {
          t.s += dt * (0.5 + t.tief);
          t.y += (55 + 190 * t.tief) * dt; t.x += (Math.sin(t.s) * 40 - 26) * dt;
          if (t.y > hoehe + 30) { t.y = -30; t.x = z() * breite * 1.2; }
          if (t.x < -30) t.x = breite + 20;
          const r = 5 + 17 * t.tief ** 2;
          g.globalAlpha = t.tief > 0.85 ? 0.55 : 0.5 + 0.45 * t.tief;    // ganz vorn unscharf und zart
          g.drawImage(bild, t.x - r, t.y - r, r * 2, r * 2);
        }
      }
      g.setTransform(k, 0, 0, k, 0, 0);
      if (!regen || !boden) return;
      for (rest += dt * (stark ? 95 : 55); rest > 1; rest--) spritze();
      g.fillStyle = "#e4eefa"; g.strokeStyle = "#cfe0f2"; g.lineWidth = 1.3;
      for (let i = tropfen.length - 1; i >= 0; i--) {
        const t = tropfen[i];
        t.t += dt; t.vy += 900 * dt; t.x += t.vx * dt; t.y += t.vy * dt;
        if (t.t > 0.34) { tropfen.splice(i, 1); continue; }
        g.globalAlpha = 0.75 * (1 - t.t / 0.34);
        g.beginPath(); g.arc(t.x, t.y, 1.9, 0, rund); g.fill();
      }
      for (let i = ringe.length - 1; i >= 0; i--) {
        const r = ringe[i];
        r.t += dt * 3.4;
        if (r.t > 1) { ringe.splice(i, 1); continue; }
        g.globalAlpha = 0.3 * (1 - r.t) ** 2;
        g.beginPath(); g.ellipse(r.x, r.y, 2 + 11 * r.t, 1 + 4.5 * r.t, 0, 0, rund); g.stroke();
      }
    };
    const groesse = new ResizeObserver(() => {
      const f = Math.min(devicePixelRatio || 1, 2, 1600 / Math.max(1, c.clientWidth));
      c.width = Math.round(c.clientWidth * f); c.height = Math.round(c.clientHeight * f);
      male(0);
    });
    groesse.observe(c);
    const halt = schleife(c, 60, male);
    return () => { halt(); groesse.disconnect(); };
  }, [art, breite, hoehe, stark, hinten, boden]);
  return <canvas ref={ref} className="niederschlag" aria-hidden />;
}

// ---------- Gewitter ----------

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
