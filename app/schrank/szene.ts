// Zeigt das Modell: Licht, Kamera, Drehen mit Finger oder Maus, blinkende Lampen und laufende Lüfter
import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { baueModell, type Leben, type Platz } from "./modell";

const TAU = Math.PI * 2, RUHE = { w: 0.34, n: 0.12 };                  // Blick von rechts und leicht von oben
const klemme = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Nähert sich dem Ziel weich an, gleich schnell bei jeder Bildrate */
const weich = (ist: number, soll: number, dt: number, tempo = 5) => soll + (ist - soll) * Math.exp(-dt * tempo);

export type Szene = { setze(l: Leben): void; waehle(p: Platz | null): void; schwebe(p: Platz | null): void; ende(): void };

export function baueSzene(leinwand: HTMLCanvasElement, { onWahl, onSchweben, onOrte, sofort }: {
  onWahl(p: Platz | null): void; onSchweben(p: Platz | null): void; onOrte(orte: Record<Platz, { x: number; y: number }>): void; sofort?: boolean;
}): Szene {
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches || !!sofort;
  const bild = new T.WebGLRenderer({ canvas: leinwand, alpha: true, antialias: true, powerPreference: "high-performance" });
  bild.setClearColor(0, 0);
  bild.toneMapping = T.ACESFilmicToneMapping; bild.toneMappingExposure = 1.05;
  bild.shadowMap.enabled = true; bild.shadowMap.type = T.PCFShadowMap;
  const szene = new T.Scene(), kamera = new T.PerspectiveCamera(26, 1, 10, 600), m = baueModell();
  const pmrem = new T.PMREMGenerator(bild), raum = new RoomEnvironment();
  szene.environment = pmrem.fromScene(raum, 0.04).texture; szene.environmentIntensity = 0.3;
  pmrem.dispose();
  szene.add(m.alles);

  const sonne = new T.DirectionalLight("#fff0dc", 1.75);
  sonne.position.set(46, 62, 92); sonne.castShadow = true; sonne.shadow.mapSize.set(2048, 2048); sonne.shadow.bias = -0.0006; sonne.shadow.normalBias = 0.05; sonne.shadow.radius = 5;
  Object.assign(sonne.shadow.camera, { left: -42, right: 42, top: 34, bottom: -34, near: 20, far: 200 });
  const kante = new T.DirectionalLight("#9cc0ff", 0.7); kante.position.set(-70, 30, 20);
  szene.add(sonne, kante);

  // Anfassen: die Geräte als einfache Kästen, das ist genauer als ihre vielen Einzelteile
  const griffe = {} as Record<Platz, T.Mesh>, rahmen = {} as Record<Platz, T.LineSegments>;
  m.alles.updateMatrixWorld(true);
  for (const [p, teil] of Object.entries(m.teile) as [Platz, T.Group][]) {
    const kasten = new T.Box3();
    teil.traverse((o) => { if ((o as T.Mesh).isMesh) kasten.expandByObject(o); });
    if (p === "strom") { kasten.max.z = 2; kasten.min.y = -19.6; kasten.max.y = -14.8; kasten.min.x = -24; kasten.max.x = 24; }
    const g = kasten.getSize(new T.Vector3()).addScalar(0.3), o = kasten.getCenter(new T.Vector3());
    const griff = new T.Mesh(new T.BoxGeometry(g.x, g.y, g.z), new T.MeshBasicMaterial({ visible: false }));
    griff.position.copy(o); griff.userData.platz = p; griffe[p] = griff; szene.add(griff);
    const linie = new T.LineSegments(new T.EdgesGeometry(griff.geometry), new T.LineBasicMaterial({ color: "#6cc4ff", transparent: true, opacity: 0, toneMapped: false }));
    linie.position.copy(o); rahmen[p] = linie; szene.add(linie);
  }

  const tuerteile: T.Material[] = [];
  m.tuer.traverse((o) => { if ((o as T.Mesh).isMesh) tuerteile.push((o as T.Mesh).material as T.Material); });

  const blick = { w: ruhig ? RUHE.w : -0.1, n: RUHE.n, weit: 1, x: 0, y: 0, z: 0, tuer: ruhig ? 1 : 0 }, ziel = { ...RUHE, weit: 1, x: 0, y: 0, z: 0 };
  let gewaehlt: Platz | null = null, ueber: Platz | null = null, leben: Leben = {}, grund = 150, sichtbar = true, lauf = 0, zuletzt = 0, beginn = 0, tot = false;

  const male = () => {
    for (const a of m.anzeigen) {
      const l = leben[a.art], z = (v?: number | null, e = "") => (v === null || v === undefined ? "–" : `${Math.round(v)}${e}`);
      a.neu((c) => {
        c.fillStyle = "#cfeaff"; c.textBaseline = "middle";
        if (l?.da === false) { c.textAlign = "center"; c.font = "700 .34px Figtree Variable, sans-serif"; c.fillText("offline", 0, 0); return; }
        [["CPU", z(l?.cpu, " %")], ["RAM", z(l?.ram, " %")], ["TEMP", z(l?.temperatur, " °C")]].forEach(([n, w], i) => {
          const y = -0.47 + i * 0.47; c.textAlign = "left"; c.font = "600 .27px Figtree Variable, sans-serif"; c.fillText(n, -1.02, y); c.textAlign = "right"; c.font = "700 .34px Figtree Variable, sans-serif"; c.fillText(w, 1.02, y);
        });
      });
    }
    for (const x of m.blau) { const an = leben[x.art]?.da !== false; x.teile.forEach((t) => { t.visible = an; }); }
    for (const x of m.lampen) {
      const l = leben[x.art];
      x.an = x.art === "strom" ? true : x.art === "platten" || x.nr === 0 ? l?.da ?? null : l?.ports ? l.ports[x.nr - 1] ?? null : null;
    }
  };

  const zeichne = (jetzt: number) => {
    lauf = 0;
    if (tot) return;
    beginn ||= jetzt;
    const dt = Math.min(0.05, (jetzt - zuletzt) / 1000 || 0.016), s = jetzt / 1000; zuletzt = jetzt;
    if (ruhig) Object.assign(blick, ziel, { tuer: 1 });
    else {
      for (const k of ["w", "n", "weit", "x", "y", "z"] as const) blick[k] = weich(blick[k], ziel[k], dt, gewaehlt || ziel.weit !== 1 ? 4 : 5);
      if (jetzt - beginn > 350) blick.tuer = weich(blick.tuer, 1, dt, 2.2);
    }
    m.tuer.rotation.y = -blick.tuer * 1.9;
    // Offen löst sich die Tür auf, sonst nähme sie dem Schrank den halben Platz weg
    const klar = klemme((0.97 - blick.tuer) / 0.35, 0, 1);
    m.tuer.visible = klar > 0;
    if (klar < 1) tuerteile.forEach((x) => { x.transparent = true; x.opacity = klar * (x.userData.voll ??= x.opacity); });
    const w = blick.w + (ruhig || gewaehlt ? 0 : Math.sin(s * 0.35) * 0.025), d = grund * blick.weit;
    kamera.position.set(blick.x + Math.sin(w) * Math.cos(blick.n) * d, blick.y + Math.sin(blick.n) * d, blick.z + Math.cos(w) * Math.cos(blick.n) * d);
    kamera.lookAt(blick.x, blick.y, blick.z);
    if (!ruhig) m.raeder.forEach((r, i) => { const l = leben[i < 2 ? "raspi" : "nas"]; if (l?.da !== false) r.rotation.z -= dt * (7 + klemme((l?.temperatur ?? 45) - 35, 0, 40) * 0.35); });
    for (const x of m.lampen) {
      // Ein Anschluss flackert umso mehr, je mehr Daten gerade durchs Gerät laufen
      const last = leben[x.art]?.last ?? 0.25, daten = x.nr > 0 && (x.art === "switch" || x.art === "router");
      const h = !x.an ? 0 : daten && !ruhig && Math.sin(s * (9 + (x.takt % 5)) + x.takt * 7) + Math.sin(s * 23 + x.takt * 3) > 1.5 - last * 1.4 ? 0.25 : x.art === "platten" && !ruhig && Math.sin(s * 5 + x.takt) > 0.6 ? 0.35 : 1;
      (x.netz.material as T.MeshBasicMaterial).color.copy(x.netz.userData.farbe).multiplyScalar(0.08 + 0.92 * h);
      x.licht.material.opacity = 0.85 * h; x.licht.visible = h > 0;
    }
    for (const [p, l] of Object.entries(rahmen) as [Platz, T.LineSegments][]) {
      const mat = l.material as T.LineBasicMaterial; mat.opacity = weich(mat.opacity, p === ueber ? 0.9 : p === gewaehlt ? 0.55 : 0, dt, ruhig ? 1e3 : 12); l.visible = mat.opacity > 0.01;
    }
    bild.render(szene, kamera);
    const orte = {} as Record<Platz, { x: number; y: number }>, v = new T.Vector3();
    for (const [p, g] of Object.entries(griffe) as [Platz, T.Mesh][]) { v.copy(g.position).project(kamera); orte[p] = { x: (v.x + 1) / 2, y: (1 - v.y) / 2 }; }
    onOrte(orte);
    if (!ruhig || Math.abs(blick.w - ziel.w) > 1e-4) plane();
  };
  const plane = () => { if (!lauf && sichtbar && !document.hidden && !tot) lauf = requestAnimationFrame(zeichne); };

  const groesse = new ResizeObserver(([e]) => {
    const { width: b, height: h } = e.contentRect;
    if (!b || !h) return;
    bild.setPixelRatio(Math.min(devicePixelRatio, 2)); bild.setSize(b, h, false);
    kamera.aspect = b / h; kamera.updateProjectionMatrix();
    // Der ganze Schrank passt immer hinein
    const halb = Math.tan(T.MathUtils.degToRad(kamera.fov / 2)); grund = Math.max(25 / halb, 34 / (halb * kamera.aspect)) + 8;
    plane();
  });
  groesse.observe(leinwand);
  const schau = new IntersectionObserver(([e]) => { sichtbar = e.isIntersecting; plane(); }); schau.observe(leinwand);
  document.addEventListener("visibilitychange", plane);

  // ---------- Finger und Maus ----------
  const strahl = new T.Raycaster();
  const unter = (e: PointerEvent) => {
    const r = leinwand.getBoundingClientRect();
    strahl.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), kamera);
    return (strahl.intersectObjects(Object.values(griffe))[0]?.object.userData.platz as Platz) ?? null;
  };
  let zug: { x: number; y: number; w: number; n: number; weit: boolean } | null = null;
  const runter = (e: PointerEvent) => { if (e.button) return; zug = { x: e.clientX, y: e.clientY, w: ziel.w, n: ziel.n, weit: false }; };
  const bewegt = (e: PointerEvent) => {
    if (zug) {
      const dx = e.clientX - zug.x, dy = e.clientY - zug.y;
      if (!zug.weit && Math.hypot(dx, dy) > 6) { zug.weit = true; leinwand.setPointerCapture(e.pointerId); leinwand.style.cursor = "grabbing"; }
      if (zug.weit) { ziel.w = klemme(zug.w - (dx / leinwand.clientWidth) * 2.6, -0.95, 1.1); if (e.pointerType === "mouse") ziel.n = klemme(zug.n + (dy / leinwand.clientHeight) * 1.2, -0.12, 0.6); plane(); return; }
    }
    if (e.pointerType !== "mouse") return;
    const p = unter(e);
    leinwand.style.cursor = p ? "pointer" : "grab";
    if (p !== ueber) { ueber = p; onSchweben(p); plane(); }
  };
  const hoch = (e: PointerEvent) => { const war = zug; zug = null; leinwand.style.cursor = "grab"; if (war && !war.weit) { const p = unter(e); onWahl(p === gewaehlt ? null : p); } };
  const abbruch = () => { zug = null; };
  const raus = () => { if (ueber) { ueber = null; onSchweben(null); } };
  leinwand.addEventListener("pointerdown", runter); leinwand.addEventListener("pointermove", bewegt); leinwand.addEventListener("pointerup", hoch); leinwand.addEventListener("pointercancel", abbruch); leinwand.addEventListener("pointerleave", raus);

  male();
  void document.fonts?.ready.then(() => { male(); plane(); });
  return {
    setze(l) { leben = l; male(); plane(); },
    schwebe(p) { ueber = p; plane(); },
    waehle(p) {
      gewaehlt = p;
      if (p) { const o = griffe[p].position, g = (griffe[p].geometry as T.BoxGeometry).parameters; Object.assign(ziel, { x: o.x * 0.75, y: o.y * 0.8, z: 0, weit: klemme(Math.max(g.width / 62, g.height / 26), 0.52, 0.8), w: klemme(-o.x * 0.012 + 0.12, -0.3, 0.4), n: 0.1 }); }
      else Object.assign(ziel, RUHE, { x: 0, y: 0, z: 0, weit: 1 });
      plane();
    },
    ende() {
      tot = true; cancelAnimationFrame(lauf); groesse.disconnect(); schau.disconnect(); document.removeEventListener("visibilitychange", plane);
      leinwand.removeEventListener("pointerdown", runter); leinwand.removeEventListener("pointermove", bewegt); leinwand.removeEventListener("pointerup", hoch); leinwand.removeEventListener("pointercancel", abbruch); leinwand.removeEventListener("pointerleave", raus);
      szene.traverse((o) => { const n = o as T.Mesh; n.geometry?.dispose(); for (const x of [n.material].flat()) { (x as T.MeshStandardMaterial | undefined)?.map?.dispose(); x?.dispose(); } });
      szene.environment?.dispose(); bild.dispose();
    },
  };
}
