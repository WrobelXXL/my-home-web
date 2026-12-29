// Der Netzwerkschrank nach dem echten Vorbild: oben zwei Pironman mit Raspberry Pi und die Festplatten, darunter
// Router, Switch, Bürstenblende und Steckdosenleiste. Alle Maße in Zentimetern, die Vorderkante der Geräte liegt bei z = 0
import * as T from "three";
import { Bau, druck, platte, schein, type V3 } from "./bau";

export type Platz = "raspi" | "nas" | "platten" | "router" | "switch" | "strom";
/** Was die Lampen und Anzeigen im Modell zeigen. ports: Verbindung je Buchse, null = unbekannt */
export type Leben = Partial<Record<Platz, { da: boolean | null; cpu?: number | null; ram?: number | null; temperatur?: number | null; ports?: (boolean | null)[]; last?: number }>>;

const HE = 4.445;                                                   // eine Höheneinheit
const mitte = (he: number) => (he - 0.5) * HE;                      // Mitte der Höheneinheit, von unten gezählt
const BODEN = -2.4, DECKE = 34.2, BREIT = 60, TIEF = 42, VORN = 7;

const M = (o: T.MeshStandardMaterialParameters) => new T.MeshStandardMaterial(o);

export function baueModell() {
  const alles = new T.Group(), teile = {} as Record<Platz, T.Group>;
  for (const p of ["raspi", "nas", "platten", "router", "switch", "strom"] as Platz[]) { teile[p] = new T.Group(); teile[p].userData.platz = p; alles.add(teile[p]); }

  const blech = M({ color: "#a9adae", roughness: 0.58, metalness: 0.15 });
  const innen = M({ color: "#7f868c", roughness: 0.7, metalness: 0.15, side: T.DoubleSide });
  const zink = M({ color: "#b9bec2", roughness: 0.38, metalness: 0.85 });
  const schraube = M({ color: "#d9dcde", roughness: 0.25, metalness: 0.95 });
  const schwarz = M({ color: "#17191c", roughness: 0.55, metalness: 0.35 });
  const matt = M({ color: "#101214", roughness: 0.9 });
  const loch = M({ color: "#040506", roughness: 1 });
  const weiss = M({ color: "#b9bec2", roughness: 0.5, metalness: 0.15 });
  const buchse = M({ color: "#8f969b", roughness: 0.35, metalness: 0.8 });
  const gold = M({ color: "#d8a94a", roughness: 0.3, metalness: 0.9 });
  const kabelweiss = M({ color: "#c4c7c9", roughness: 0.6 });
  const kabelschwarz = M({ color: "#141619", roughness: 0.55 });
  const faser = M({ color: "#5fd0c6", roughness: 0.45 });
  const gelb = M({ color: "#e0a01c", roughness: 0.5 });
  const alu = M({ color: "#c3c8cc", roughness: 0.34, metalness: 0.75 });
  const platine = M({ color: "#0e3b2c", roughness: 0.6 });
  const chip = M({ color: "#1c1f22", roughness: 0.4, metalness: 0.3 });
  const netzteil = M({ color: "#212428", roughness: 0.6 });

  // ---------- Gehäuse ----------
  const g = new Bau();
  const hoch = DECKE - BODEN, my = (DECKE + BODEN) / 2, rand = 3.6;
  g.form(blech, platte(BREIT, hoch + 2 * rand, 2, [[0, 0, BREIT - 2 * rand, hoch]], 0.8), [0, my, VORN]);
  for (const s of [-1, 1]) {
    g.kasten(blech, [0.5, hoch + 2 * rand - 0.6, TIEF], [s * (BREIT / 2 - 0.25), my, VORN - 2 - TIEF / 2]);
    g.kasten(innen, [0.2, hoch, TIEF], [s * (BREIT / 2 - rand - 0.1), my, VORN - 2 - TIEF / 2]);
  }
  g.kasten(blech, [BREIT, 0.5, TIEF], [0, DECKE + rand - 0.25, VORN - 2 - TIEF / 2]);
  g.kasten(blech, [BREIT, 0.5, TIEF], [0, BODEN - rand + 0.25, VORN - 2 - TIEF / 2]);
  g.kasten(innen, [BREIT - 2 * rand, 0.2, TIEF], [0, DECKE + 0.1, VORN - 2 - TIEF / 2]);
  g.kasten(innen, [BREIT - 2 * rand, 0.2, TIEF], [0, BODEN - 0.1, VORN - 2 - TIEF / 2]);
  g.kasten(innen, [BREIT - 2 * rand, hoch, 0.3], [0, my, VORN - 2 - TIEF]);
  // Kabeleinlass hinten und die zwei Lüfter in der Decke
  g.kasten(loch, [13, 2, 0.2], [2, DECKE - 6, VORN - 1.8 - TIEF]);
  for (const s of [-1, 1]) {
    g.form(matt, new T.CylinderGeometry(6.2, 6.2, 0.1, 48), [s * 11.5, DECKE - 0.02, -14]);
    for (let i = 0; i < 22; i++) { const w = (i / 22) * Math.PI * 2; g.kasten(innen, [3.4, 0.08, 0.62], [s * 11.5 + Math.cos(w) * 3.9, DECKE - 0.1, -14 - Math.sin(w) * 3.9], 0, [0, w + 0.55, 0]); }
    g.form(innen, new T.CylinderGeometry(1.9, 1.9, 0.12, 32), [s * 11.5, DECKE - 0.12, -14]);
  }
  // Schienen mit den Käfigmuttern
  for (const s of [-1, 1]) {
    const loecher: [number, number, number, number][] = [];
    for (let i = 0; i < 21; i++) loecher.push([0, -hoch / 2 + 2.4 + 0.75 + i * (HE / 3), 0.95, 0.95]);
    g.form(zink, platte(2, hoch, 0.2, loecher), [s * 23.3, my, -0.35]);
    g.kasten(zink, [0.2, hoch, 3], [s * 24.3, my, -1.9]);
    g.kasten(matt, [1.6, hoch, 0.1], [s * 23.3, my, -1.2]);
    g.kasten(innen, [1.6, hoch, 0.4], [s * 25.4, my, -2.6]);
  }
  const ohren = (he: number, m: T.Material, b = g) => {
    for (const s of [-1, 1]) {
      b.kasten(m, [1.9, HE - 0.12, 0.25], [s * 23.25, mitte(he), -0.1], 0.06);
      for (const d of [-1, 1]) { b.scheibe(schraube, 0.5, 0.28, [s * 23.3, mitte(he) + d * 1.5, 0.14], 20); b.kasten(matt, [0.52, 0.11, 0.06], [s * 23.3, mitte(he) + d * 1.5, 0.28]); b.kasten(matt, [0.11, 0.52, 0.06], [s * 23.3, mitte(he) + d * 1.5, 0.28]); }
    }
  };
  const blende = (he: number, m: T.Material, b: Bau, loecher: [number, number, number, number][] = [], tief = 0.25) => b.form(m, platte(44.8, HE - 0.12, tief, loecher), [0, mitte(he), 0]);

  // ---------- Fachboden ----------
  const boden = mitte(5) - HE / 2;
  g.kasten(schwarz, [44.8, 1.1, 26], [0, boden + 0.55, -13], 0.1);
  ohren(5, schwarz);
  const oben = boden + 1.1;

  // ---------- Bürstenblende ----------
  blende(2, schwarz, g, [[0, 0, 38, 2.1]]);
  ohren(2, schwarz);
  for (let i = 0; i < 150; i++) g.kasten(matt, [0.16, 2.2, 0.16], [-18.9 + i * 0.254, mitte(2) + Math.sin(i * 7.3) * 0.05, -0.35 + Math.sin(i * 3.1) * 0.12]);
  g.kasten(loch, [38, 2.4, 0.1], [0, mitte(2), -0.7]);

  // ---------- Router: MikroTik ----------
  const r = new Bau(), ry = mitte(4), lampen: { art: Platz; nr: number; netz: T.Mesh; licht: T.Sprite; an: boolean | null; takt: number }[] = [];
  const RP = [7.7, 9.15, 10.6, 12.05, 13.9, 15.35, 16.8, 18.25];
  blende(4, schwarz, r, [[-13, 0, 15, 3], ...RP.map((x) => [x, 0.05, 1.28, 1.15] as [number, number, number, number]), [4.1, 0.05, 1.42, 1.1], [5.8, 0, 1.3, 0.55]]);
  ohren(4, schwarz, r);
  r.kasten(schwarz, [22, 3.4, 13], [10.5, ry, -7.2], 0.2);
  r.kasten(matt, [21, 3.4, 0.2], [-12.5, ry, -16]);
  r.kasten(weiss, [11.5, 1.9, 9], [-14.4, ry - 0.45, -6.4], 0.3);                    // der weiße Glasfaserkasten daneben
  const rj = (b: Bau, x: number, y: number, unten: boolean) => {
    b.kasten(buchse, [1.36, 0.08, 1.4], [x, y + 0.6, -0.7]); b.kasten(buchse, [1.36, 0.08, 1.4], [x, y - 0.6, -0.7]);
    b.kasten(loch, [1.3, 1.16, 0.1], [x, y, -1.25]);
    for (let i = 0; i < 8; i++) b.kasten(gold, [0.045, 0.05, 0.6], [x - 0.35 + i * 0.1, y + (unten ? -0.42 : 0.42), -0.75]);
  };
  RP.forEach((x) => rj(r, x, ry + 0.05, true));
  r.kasten(buchse, [1.42, 1.1, 1.6], [4.1, ry + 0.05, -0.9]); r.kasten(loch, [1.3, 0.55, 0.05], [5.8, ry, -0.4]); r.kasten(M({ color: "#2c66b8", roughness: 0.5 }), [1.1, 0.2, 0.3], [5.8, ry + 0.08, -0.3]);
  const lampe = (art: Platz, nr: number, ort: V3, farbe: string, g2: T.Group, gross = 0.085) => {
    const netz = new T.Mesh(new T.CircleGeometry(gross, 14), new T.MeshBasicMaterial({ color: farbe, toneMapped: false })), licht = schein(farbe, gross * 13, 0.85);
    netz.position.set(...ort); licht.position.set(ort[0], ort[1], ort[2] + 0.12);
    netz.userData.farbe = new T.Color(farbe);
    g2.add(netz, licht);
    lampen.push({ art, nr, netz, licht, an: null, takt: Math.random() * 10 });
  };
  RP.forEach((x, i) => lampe("router", i + 1, [x - 0.45, ry + 0.86, 0.02], "#4dff7a", teile.router, 0.09));
  lampe("router", 0, [4.1, ry + 0.86, 0.02], "#4dff7a", teile.router, 0.09);
  const rd = druck(44, HE, 40, (c) => {
    c.fillStyle = "#c9ced2"; c.font = "600 .62px Figtree Variable, sans-serif"; c.textAlign = "left"; c.fillText("MikroTik", -3.6, 0.1);
    c.font = "500 .36px Figtree Variable, sans-serif"; c.fillStyle = "#8d959b"; c.fillText("RB5009", -3.6, 0.62);
    c.textAlign = "center"; RP.forEach((x, i) => c.fillText(String(i + 1), x + 0.1, -0.78)); c.fillText("SFP+", 4.3, 1.15);
  });
  rd.netz.position.set(0, ry, 0.03); teile.router.add(rd.netz);
  r.fertig(teile.router);

  // ---------- Switch: Cisco Catalyst 1200 ----------
  const s = new Bau(), sy = mitte(3), SX = [...Array(6)].map((_, i) => -4.2 + i * 1.45).concat([...Array(6)].map((_, i) => 5.6 + i * 1.45)), SFP = [15.4, 17.05, 18.7, 20.35];
  const paare = SX.flatMap((x, i) => [{ nr: i * 2 + 1, x, y: 0.62 }, { nr: i * 2 + 2, x, y: -0.72 }]);
  blende(3, weiss, s, [...paare.map(({ x, y }) => [x, y, 1.3, 1.12] as [number, number, number, number]), ...SFP.map((x) => [x, -0.6, 1.4, 1.0] as [number, number, number, number]), [-17.7, 0.65, 1.4, 0.62], [-17.7, -0.62, 1.3, 1.12], [-19.4, -1.05, 0.85, 0.3]]);
  ohren(3, zink, s);
  s.kasten(weiss, [43.6, HE - 0.3, 22], [0, sy, -12.6], 0.15);
  paare.forEach(({ x, y }) => rj(s, x, sy + y, y < 0));
  rj(s, -17.7, sy - 0.62, true);
  s.kasten(loch, [1.4, 0.6, 0.05], [-17.7, sy + 0.65, -0.4]); s.kasten(matt, [1.15, 0.18, 0.3], [-17.7, sy + 0.72, -0.25]); s.kasten(loch, [0.9, 0.3, 0.05], [-19.4, sy - 1.05, -0.2]);
  SFP.forEach((x) => { s.kasten(buchse, [1.45, 0.07, 1.6], [x, sy - 0.08, -0.7]); s.kasten(buchse, [1.45, 0.07, 1.6], [x, sy - 1.12, -0.7]); s.kasten(loch, [1.4, 1, 0.1], [x, sy - 0.6, -1.3]); });
  paare.forEach(({ nr, x }) => lampe("switch", nr, [x + (nr % 2 ? -0.36 : 0.36), sy - 1.62, 0.02], "#4dff7a", teile.switch, 0.075));
  SFP.forEach((x, i) => lampe("switch", 25 + i, [x, sy - 1.62, 0.02], "#4dff7a", teile.switch, 0.075));
  lampe("switch", 0, [-20.6, sy - 1.05, 0.02], "#4dff7a", teile.switch, 0.12);
  const sd = druck(44, HE, 40, (c) => {
    c.fillStyle = "#3f474c"; c.font = "700 .7px Figtree Variable, sans-serif"; c.fillText("cisco", -21.2, -0.95);
    c.font = "500 .4px Figtree Variable, sans-serif"; c.textAlign = "right"; c.fillText("Catalyst 1200 Series", 21.4, -1.3);
    c.fillStyle = "#5d666c"; c.textAlign = "center"; c.font = "500 .34px Figtree Variable, sans-serif";
    SX.forEach((x, i) => c.fillText(`${i * 2 + 1}  ${i * 2 + 2}`, x, -1.42)); SFP.forEach((x, i) => c.fillText(String(25 + i), x, -0.02)); c.fillText("USB", -17.7, -1.3);
  });
  sd.netz.position.set(0, sy, 0.03); teile.switch.add(sd.netz);
  s.fertig(teile.switch);

  // ---------- Steckdosenleiste mit Überspannungsschutz ----------
  const p = new Bau(), py = mitte(1);
  p.kasten(schwarz, [44.4, HE - 0.3, 4.6], [0, py, -2.4], 0.12);
  ohren(1, schwarz, p);
  for (const d of [-1, 1]) p.kasten(alu, [43.6, 0.12, 0.3], [0, py + d * 2.02, -0.02]);
  for (let i = 0; i < 7; i++) { const x = -7.6 + i * 4.55; p.scheibe(matt, 1.95, 0.1, [x, py, -0.06], 32); p.form(matt, new T.TorusGeometry(1.95, 0.09, 8, 32), [x, py, 0]); for (const d of [-1, 1]) { p.scheibe(loch, 0.26, 0.05, [x + d * 0.95, py, 0.01], 12); p.kasten(zink, [0.3, 0.4, 0.06], [x, py + d * 1.8, 0.02]); } }
  const stein = (x: number, b: number, h: number, w: number) => p.kasten(netzteil, [b, h, 3.4], [x, py + 0.1, 1.9], 0.35, [0, 0, w]);
  stein(-10, 4.6, 10.5, 0.72); stein(2.4, 5, 5.6, -0.72); stein(11.4, 5, 5.6, -0.72); stein(20, 3.8, 10, -0.75);
  p.scheibe(netzteil, 1.75, 2.6, [15.2, py + 0.1, 1.3], 24);
  const pd = druck(44, HE, 40, (c) => {
    c.fillStyle = "#aab1b6"; c.font = "500 .4px Figtree Variable, sans-serif"; c.textAlign = "left";
    c.fillText("SURGE PROTECTION", -15.8, -0.85); c.fillText("FOR POWER SUPPLY SYSTEMS", -15.8, 1.35);
    c.save(); c.translate(-20.2, 0); c.rotate(-Math.PI / 2); c.textAlign = "center"; c.font = "700 .62px Figtree Variable, sans-serif"; c.strokeStyle = "#8d959b"; c.lineWidth = 0.05; c.strokeRect(-1.5, -0.52, 3, 0.9); c.fillText("DIGITUS", 0, 0.13); c.restore();
  });
  pd.netz.position.set(0, py, 0.02); teile.strom.add(pd.netz);
  [["#ffb52e", 1.1], ["#43f06a", 0], ["#ff4a36", -1.1]].forEach(([f, y], i) => lampe("strom", i, [-17.4, py + (y as number), 0.05], f as string, teile.strom, 0.2));
  p.fertig(teile.strom);

  // ---------- Zwei Pironman mit Raspberry Pi ----------
  const raeder: T.Object3D[] = [], anzeigen: { art: Platz; neu: (m: (c: CanvasRenderingContext2D) => void) => void }[] = [], blau: { art: Platz; teile: (T.Sprite | T.PointLight)[] }[] = [];
  const fluegel = new T.Shape(); fluegel.moveTo(0.5, -0.25); fluegel.quadraticCurveTo(1.1, -0.75, 1.62, -0.25); fluegel.lineTo(1.6, 0.35); fluegel.quadraticCurveTo(1.05, 0.1, 0.5, 0.25);
  const rad = (gross: number, material: T.Material) => {
    const b = new Bau(), k = new T.Group();
    b.scheibe(material, 0.62, 0.7, [0, 0, 0], 24);
    for (let i = 0; i < 7; i++) b.form(material, new T.ExtrudeGeometry(fluegel, { depth: 0.12, bevelEnabled: false, curveSegments: 5 }).rotateX(0.45), [0, 0, 0], [0, 0, (i / 7) * Math.PI * 2]);
    b.fertig(k, { schatten: false }); k.scale.setScalar(gross); raeder.push(k);
    return k;
  };
  const rechner = (art: "raspi" | "nas", x: number, dunkel: boolean) => {
    const k = teile[art], b = new Bau(), y0 = oben, H = 11.2, B = 7.7, D = 11.7, z = -2.2, huelle = dunkel ? schwarz : alu;
    // Aluminium links und hinten, vorn rechts klares Acryl
    b.kasten(huelle, [2.75, H, D], [x - B / 2 + 1.375, y0 + H / 2, z - D / 2], 0.22);
    b.kasten(huelle, [B, 0.25, D], [x, y0 + 0.13, z - D / 2]); b.kasten(huelle, [B, 0.25, D], [x, y0 + H - 0.13, z - D / 2]);
    b.kasten(huelle, [B, H, 0.25], [x, y0 + H / 2, z - D]);
    const rx = x + 1.4;
    b.kasten(platine, [4.4, 5.2, 0.16], [rx, y0 + 7.6, z - 5.4]); b.kasten(platine, [4.4, 4.6, 0.16], [rx, y0 + 2.7, z - 3.6]);
    for (const [cx, cy, cb, ch] of [[-1.5, 9.2, 0.7, 0.7], [-0.4, 9.5, 1, 0.5], [1.2, 9.3, 0.9, 0.9], [-1.6, 4, 0.6, 0.9], [-1.55, 1.6, 0.9, 1.4]]) b.kasten(chip, [cb, ch, 0.35], [rx + cx, y0 + cy, z - (cy > 5 ? 5.2 : 3.4)], 0.05);
    for (let i = 0; i < 9; i++) b.kasten(alu, [3.7, 0.05, 2.2], [rx, y0 + 5.7 + i * 0.36, z - 4]);            // Kühlrippen hinter dem Rad
    for (const [ry2, rz, gr] of [[7.3, 2.3, 1.12], [2.7, 1.5, 1.18]] as const) {
      b.form(matt, new T.TorusGeometry(1.68 * gr, 0.12, 8, 40), [rx, y0 + ry2, z - rz]);
      const f = rad(gr, new T.MeshStandardMaterial({ color: dunkel ? "#3a4a66" : "#a9c6de", roughness: 0.35, transparent: true, opacity: 0.86 })); f.position.set(rx, y0 + ry2, z - rz); k.add(f);
    }
    b.scheibe(alu, 0.62, 0.35, [x - 2.5, y0 + 1.7, z + 0.12], 28); b.scheibe(schraube, 0.46, 0.4, [x - 2.5, y0 + 1.7, z + 0.13], 28);      // Einschalter
    if (!dunkel) { b.kasten(loch, [0.18, 1.6, 0.1], [x - 2.7, y0 + 7.1, z + 0.01]); }
    b.kasten(loch, [2.5, 1.75, 0.12], [x - 2.4, y0 + 10, z + 0.03], 0.05);
    b.fertig(k);
    const glas = new T.Mesh(new T.BoxGeometry(B - 2.75, H, 0.3), new T.MeshPhysicalMaterial({ color: dunkel ? "#8fa6d8" : "#dff1ff", roughness: 0.06, metalness: 0, transparent: true, opacity: dunkel ? 0.16 : 0.12, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false }));
    glas.position.set(x + 1.375, y0 + H / 2, z - 0.15); k.add(glas);
    const seite = glas.clone(); seite.geometry = new T.BoxGeometry(0.3, H, D - 0.4); seite.position.set(x + B / 2 - 0.15, y0 + H / 2, z - D / 2); k.add(seite);
    // OLED-Anzeige mit echten Werten
    const o = druck(2.3, 1.55, 110, () => {}, true); o.netz.position.set(x - 2.4, y0 + 10, z + 0.1); k.add(o.netz); anzeigen.push({ art, neu: o.neu });
    const n = druck(5, 1, 60, (c) => { c.fillStyle = dunkel ? "#9db4ff" : "#eaf8ff"; c.font = "800 .72px Figtree Variable, sans-serif"; c.textAlign = "center"; c.fillText("PIRONMAN 5", 0, 0.25); }, true);
    if (dunkel) { n.netz.rotation.z = Math.PI / 2; n.netz.scale.setScalar(1.35); n.netz.position.set(x + 3.1, y0 + 4.7, z + 0.05); } else n.netz.position.set(x + 1.4, y0 + 0.5, z + 0.05);
    k.add(n.netz);
    const farbe = dunkel ? "#2b49ff" : "#1f9bff", l = new T.PointLight(farbe, dunkel ? 260 : 420, 46, 1.9), l2 = new T.PointLight(farbe, dunkel ? 60 : 90, 16, 1.6);
    l.position.set(x + 1.5, y0 + 6, z + 1.5); l2.position.set(rx, y0 + 5, z - 1.2);
    const s1 = schein(farbe, 9, 0.75), s2 = schein(dunkel ? "#3f6bff" : "#7fe2ff", 7.5, 0.8), s3 = schein("#ffffff", 1.6, 0.8), s4 = schein("#ffffff", 1.3, 0.7);
    s1.position.set(rx, y0 + 7.4, z - 1.1); s2.position.set(rx, y0 + 2.7, z - 0.9); s3.position.set(rx - 0.9, y0 + 10, z - 0.4); s4.position.set(rx + 1.1, y0 + 9.8, z - 0.4);
    k.add(l, l2, s1, s2, s3, s4); blau.push({ art, teile: [l, l2, s1, s2, s3, s4] });
  };
  rechner("raspi", -17.2, false);
  rechner("nas", -9.1, true);

  // ---------- Festplatten in ihrem Halter ----------
  const h = new Bau(), hx = 9.5, hz = -11;
  h.kasten(schwarz, [15.5, 0.6, 13], [hx, oben + 0.3, hz], 0.1);
  h.kasten(schwarz, [15.5, 7.4, 0.5], [hx, oben + 3.7, hz - 6.4], 0.1);
  for (let i = 0; i < 5; i++) h.kasten(schwarz, [0.55, i % 4 ? 5 : 7.4, 12.4], [hx - 7.4 + i * 3.7, oben + (i % 4 ? 2.5 : 3.7), hz], 0.08);
  for (let i = 0; i < 3; i++) { h.kasten(i === 2 ? zink : chip, [2.6, i === 2 ? 10 : 10.2, 11], [hx - 5.55 + i * 3.7, oben + 5.6, hz + 0.3], 0.15); h.kasten(weiss, [1.7, 5.6, 0.05], [hx - 5.55 + i * 3.7, oben + 6.4, hz + 5.84]); }
  const hd = druck(12, 6, 40, (c) => { for (let i = 0; i < 3; i++) { const x = -3.7 + i * 3.7; c.fillStyle = i === 2 ? "#2f6db3" : "#b3372f"; c.fillRect(x - 0.8, -2.7, 1.6, 1.1); c.fillStyle = "#fff"; c.font = "700 .62px Figtree Variable, sans-serif"; c.textAlign = "center"; c.fillText("WD", x, -1.92); c.fillStyle = "#30373c"; c.font = "700 .62px Figtree Variable, sans-serif"; c.fillText(i === 2 ? "2 TB" : "5 TB", x, 0); c.fillStyle = "#8a9399"; for (let j = 0; j < 5; j++) c.fillRect(x - 0.7, 0.8 + j * 0.32, 1.4 - (j % 3) * 0.3, 0.1); } });
  hd.netz.position.set(hx - 1.85, oben + 6.4, hz + 5.9); teile.platten.add(hd.netz);
  for (let i = 0; i < 3; i++) lampe("platten", i, [hx - 5.55 + i * 3.7, oben + 1.6, hz + 5.9], "#6fb4ff", teile.platten, 0.12);
  h.fertig(teile.platten);

  // ---------- Kabel ----------
  const k = new Bau(), stecker = (x: number, y: number, m: T.Material) => { k.kasten(m, [1.18, 1.0, 1.9], [x, y, 0.7], 0.12); };
  const lan = (m: T.Material, x: number, y: number, weg: V3[], dick = 0.3) => { stecker(x, y, m); k.kabel(m, [[x, y, 1.4], [x, y - 0.15, 2.7], ...weg], dick, 60); };
  // Switch links: das weiße Bündel zur Bürstenblende
  [[0, 0.62], [1, 0.62], [0, -0.72], [1, -0.72]].forEach(([i, y], n) => lan(kabelweiss, SX[i], sy + y, [[SX[i] - 4, sy - 1.2 - n * 0.25, 4.3 - n * 0.25], [-13, sy - 3.4 - n * 0.22, 4 - n * 0.35], [-16.6, sy - 4.7 + n * 0.1, 2.4 - n * 0.2], [-15.6, mitte(2) + 0.1, 0.4], [-15, mitte(2), -2.5]], 0.31));
  // Switch rechts: vier weiße im Bogen
  [2, 3, 4, 5].forEach((i, n) => lan(kabelweiss, SX[6 + i], sy + 0.62, [[SX[6 + i] - 0.2, sy - 2, 4.4], [SX[6 + i] - 2.6, sy - 4.7 - n * 0.12, 4.2 - n * 0.2], [5.4 + n * 0.6, sy - 5.5 + n * 0.12, 2.6], [2 + n * 0.4, mitte(2), 0.6], [1.5, mitte(2), -2.5]], 0.31));
  // Schwarze Kabel vom Fachboden zum Switch
  [[2, 0.62, -5], [3, 0.62, -3.6], [2, -0.72, -5.6], [3, -0.72, -4.2]].forEach(([i, y, x], n) => { stecker(SX[i], sy + y, kabelschwarz); k.kabel(kabelschwarz, n < 2 ? [[SX[i], sy + y, 1.4], [SX[i], sy + y + 0.5, 3], [SX[i] - 0.5, ry, 3.2], [x, oben + 0.6, 1.6], [x - 0.6, oben + 1.6, -3], [x, oben + 1, -9]] : [[SX[i], sy + y, 1.4], [SX[i], sy + y - 0.5, 3], [SX[i] - 1.6, sy - 3.4, 4], [SX[i] - 5, sy - 6.5, 4.4], [-7, mitte(1) - 1.6, 5], [-12.5, BODEN + 0.5, 3], [-14, BODEN + 0.4, -6], [-14, BODEN + 0.4, -28]], 0.3); });
  // Router Anschluss 1 zum Switch, Glasfaser von SFP zu SFP
  stecker(RP[0], ry + 0.05, kabelweiss); k.kabel(kabelweiss, [[RP[0], ry, 1.4], [RP[0] + 0.1, ry - 0.4, 3.2], [RP[0] - 0.4, sy + 1, 4.8], [RP[0] - 2.2, sy - 2.6, 5], [3, mitte(2) + 0.4, 3.4], [-0.2, mitte(2) + 0.1, 1.2], [-1.2, mitte(2), -2.5]], 0.32, 60);
  k.kasten(alu, [1.3, 0.95, 1.6], [4.1, ry + 0.05, 0.4], 0.08); k.kasten(alu, [1.3, 0.9, 1.6], [SFP[0], sy - 0.6, 0.4], 0.08);
  for (const d of [-0.28, 0.28]) {
    k.kasten(kabelweiss, [0.4, 0.5, 1.1], [4.1 + d, ry + 0.05, 1.5], 0.06); k.kasten(gelb, [0.4, 0.45, 1], [SFP[0] + d, sy - 0.6, 1.5], 0.06);
    k.kabel(faser, [[4.1 + d, ry, 2], [4.5 + d, ry - 0.3, 3.4], [6.6 + d, sy + 1.2 + d * 0.4, 5.4], [9.4, sy - 1.1 + d * 0.5, 6], [13, sy - 2.1 + d * 0.5, 5.4], [SFP[0] + 0.5 + d, sy - 1.5, 3.8], [SFP[0] + d, sy - 0.6, 2]], 0.13, 80);
  }
  // Stromkabel: links herum nach unten, vom Fachboden zu den Netzteilen
  k.kabel(kabelschwarz, [[-10.4, ry - 0.3, -2.2], [-11, ry - 0.2, 1.4], [-15, ry - 0.7, 3.4], [-20.4, sy - 1.5, 3.8], [-22, mitte(2) - 1, 3.4], [-21.4, mitte(1), 3.4], [-19.6, BODEN + 0.5, 2.4], [-18, BODEN + 0.4, -6], [-17, BODEN + 0.4, -28]], 0.36, 80);
  k.kabel(kabelschwarz, [[15.2, py + 0.1, 2.6], [15.4, py - 0.6, 4], [14.6, BODEN + 0.8, 3.4], [13, BODEN + 0.4, -3], [12, BODEN + 0.4, -28]], 0.35);
  for (const [a, z2] of [[4, -9], [12, -13], [18, -8]]) k.kabel(kabelschwarz, [[-5, oben + 0.4, -8], [a * 0.4, oben + 2.2, z2 + 5], [a, oben + 1.4 + a * 0.12, z2 + 4], [a + 4, oben + 4.6, z2 + 1], [22.4, oben + 6, z2], [24, oben + 3, z2 - 4]], 0.2, 60);
  k.fertig(alles);
  g.fertig(alles);
  const schild = druck(7, 1.7, 40, (c) => { c.strokeStyle = "#6d7579"; c.lineWidth = 0.07; c.strokeRect(-2.9, -0.62, 5.8, 1.24); c.fillStyle = "#5c6468"; c.font = "800 1px Figtree Variable, sans-serif"; c.textAlign = "center"; c.fillText("DIGITUS", 0, 0.36); });
  schild.netz.position.set(BREIT / 2 - 7.5, DECKE + rand / 2, VORN + 0.03); alles.add(schild.netz);

  // ---------- Glastür, öffnet sich beim Laden ----------
  const tuer = new T.Group(), t = new Bau(), TH = hoch + 2 * rand - 1, tb = blech.clone(), tm = matt.clone();
  t.form(tb, platte(BREIT - 0.6, TH, 1.2, [[0, 0, BREIT - 8, TH - 7]], 0.8), [(BREIT - 0.6) / 2, 0, 1.3]);
  t.kasten(tm, [1, 4, 0.7], [BREIT - 2.6, 0, 1.6], 0.2);
  for (const d of [-1, 1]) t.kasten(tm, [1.8, 5, 1.8], [0, d * (TH / 2 - 5), 0.6], 0.3);
  t.fertig(tuer);
  const scheibe = new T.Mesh(new T.BoxGeometry(BREIT - 8, TH - 7, 0.4), new T.MeshPhysicalMaterial({ color: "#9fb4c6", roughness: 0.04, transparent: true, opacity: 0.13, clearcoat: 1, depthWrite: false, side: T.DoubleSide }));
  scheibe.position.set((BREIT - 0.6) / 2, 0, 0.7); tuer.add(scheibe);
  tuer.position.set(-BREIT / 2 + 0.3, my, VORN + 0.2); alles.add(tuer);

  alles.position.y = -my;                                           // Mitte des Schranks im Ursprung
  return { alles, teile, tuer, raeder, anzeigen, lampen, blau, mitteY: my };
}
export type Modell = ReturnType<typeof baueModell>;
