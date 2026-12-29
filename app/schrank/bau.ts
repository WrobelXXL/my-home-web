// Werkzeug für das 3D-Modell: Formen sammeln und je Material zu einem Netz verschmelzen, damit auch ein Handy flüssig bleibt.
// Alle Maße in Zentimetern
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type V3 = [number, number, number];

export class Bau {
  private teile = new Map<T.Material, T.BufferGeometry[]>();

  form(material: T.Material, g: T.BufferGeometry, ort: V3 = [0, 0, 0], drehung: V3 = [0, 0, 0]) {
    const f = g.index ? g.toNonIndexed() : g;
    f.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...ort), new T.Quaternion().setFromEuler(new T.Euler(...drehung)), new T.Vector3(1, 1, 1)));
    for (const n of Object.keys(f.attributes)) if (!["position", "normal", "uv"].includes(n)) f.deleteAttribute(n);
    this.teile.set(material, [...(this.teile.get(material) ?? []), f]);
    return this;
  }
  /** Quader um seine Mitte, mit runder Kante r */
  kasten(m: T.Material, [b, h, t]: V3, ort: V3, r = 0, drehung?: V3) {
    return this.form(m, r ? new RoundedBoxGeometry(b, h, t, 2, Math.min(r, b / 2.01, h / 2.01, t / 2.01)) : new T.BoxGeometry(b, h, t), ort, drehung);
  }
  /** Zylinder, der nach vorn zeigt */
  scheibe(m: T.Material, r: number, tief: number, ort: V3, ecken = 24) {
    return this.form(m, new T.CylinderGeometry(r, r, tief, ecken), ort, [Math.PI / 2, 0, 0]);
  }
  kabel(m: T.Material, punkte: V3[], r: number, fein = 48) {
    return this.form(m, new T.TubeGeometry(new T.CatmullRomCurve3(punkte.map((p) => new T.Vector3(...p)), false, "centripetal"), fein, r, 10));
  }
  fertig(ziel: T.Object3D, { schatten = true } = {}) {
    for (const [m, g] of this.teile) {
      const netz = new T.Mesh(mergeGeometries(g)!, m);
      g.forEach((x) => x.dispose());
      const klar = (m as T.MeshStandardMaterial).transparent;
      netz.castShadow = schatten && !klar;
      netz.receiveShadow = !klar;
      ziel.add(netz);
    }
    this.teile.clear();
  }
}

/** Rahmen: ein Rechteck mit Löchern, nach hinten ausgezogen. Löcher als [x, y, breit, hoch] um ihre Mitte */
export function platte(b: number, h: number, tief: number, loecher: [number, number, number, number][], r = 0) {
  const f = new T.Shape(), x = b / 2, y = h / 2;
  if (r) { f.moveTo(-x + r, -y); f.lineTo(x - r, -y); f.quadraticCurveTo(x, -y, x, -y + r); f.lineTo(x, y - r); f.quadraticCurveTo(x, y, x - r, y); f.lineTo(-x + r, y); f.quadraticCurveTo(-x, y, -x, y - r); f.lineTo(-x, -y + r); f.quadraticCurveTo(-x, -y, -x + r, -y); }
  else { f.moveTo(-x, -y); f.lineTo(x, -y); f.lineTo(x, y); f.lineTo(-x, y); f.closePath(); }
  for (const [lx, ly, lb, lh] of loecher) {
    const p = new T.Path();
    p.moveTo(lx - lb / 2, ly - lh / 2); p.lineTo(lx - lb / 2, ly + lh / 2); p.lineTo(lx + lb / 2, ly + lh / 2); p.lineTo(lx + lb / 2, ly - lh / 2); p.closePath();
    f.holes.push(p);
  }
  return new T.ExtrudeGeometry(f, { depth: tief, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -tief);
}

/** Aufdruck: gemalte Fläche mit durchsichtigem Grund. px = Bildpunkte je Zentimeter */
export function druck(b: number, h: number, px: number, male: (c: CanvasRenderingContext2D) => void, leuchtet = false) {
  const leinwand = document.createElement("canvas");
  leinwand.width = Math.round(b * px); leinwand.height = Math.round(h * px);
  const c = leinwand.getContext("2d")!, bild = new T.CanvasTexture(leinwand);
  bild.colorSpace = T.SRGBColorSpace; bild.anisotropy = 8;
  const neu = (m = male) => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, leinwand.width, leinwand.height); c.setTransform(px, 0, 0, px, leinwand.width / 2, leinwand.height / 2); m(c); bild.needsUpdate = true; };
  neu();
  const netz = new T.Mesh(new T.PlaneGeometry(b, h), leuchtet ? new T.MeshBasicMaterial({ map: bild, transparent: true, toneMapped: false }) : new T.MeshStandardMaterial({ map: bild, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }));
  return { netz, neu };
}

let scheinbild: T.Texture | undefined;
/** Weicher Lichtschein um eine Lampe */
export function schein(farbe: T.ColorRepresentation, groesse: number, staerke = 1) {
  if (!scheinbild) {
    const l = document.createElement("canvas"); l.width = l.height = 128;
    const c = l.getContext("2d")!, v = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    v.addColorStop(0, "rgba(255,255,255,1)"); v.addColorStop(0.12, "rgba(255,255,255,.62)"); v.addColorStop(0.35, "rgba(255,255,255,.18)"); v.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = v; c.fillRect(0, 0, 128, 128);
    scheinbild = new T.CanvasTexture(l);
  }
  const s = new T.Sprite(new T.SpriteMaterial({ map: scheinbild, color: farbe, transparent: true, opacity: staerke, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
  s.scale.setScalar(groesse);
  return s;
}
