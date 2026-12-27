import { Line } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { ableitung } from '../../mathe/numerik';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Pfeil, Schild, Stage3D, type Blick } from '../Stage3D';
import { fn2, type SimDefinition, type SimProps } from '../types';
import { seiten } from './ableitung';
import { hoehenlinie } from './optimierung';

type F2 = (x: number, y: number) => number; type V3 = [number, number, number];
const R = 3.5, H = 3, N = 100;
const BLICKE: Blick[] = [{ name: 'Schräg', pos: [-5.8, 7.4, 9.8], ziel: [0, -0.9, 0] }, { name: 'Von oben', pos: [0, 13, 0.01] }, { name: 'Von vorn', pos: [0, 0.6, 12.5] }, { name: 'Von rechts', pos: [12.5, 0.6, 0] }];

/** Partielle Ableitungen und ob f an der Stelle durch eine Ebene angenähert wird (total differenzierbar, numerisch geprüft) */
export function anStelle(f: F2, x: number, y: number) {
  const z = f(x, y), fx = seiten((t) => f(t, y), x).glatt ? ableitung((t) => f(t, y), x) : NaN, fy = seiten((t) => f(x, t), y).glatt ? ableitung((t) => f(x, t), y) : NaN, e = 1e-4;
  const eben = Number.isFinite(z + fx + fy) && Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4 + 0.2).every((w) => Math.abs(f(x + e * Math.cos(w), y + e * Math.sin(w)) - z - e * (fx * Math.cos(w) + fy * Math.sin(w))) < 0.02 * e * (1 + Math.abs(fx) + Math.abs(fy)));
  return { z, fx: rein(fx), fy: rein(fy), eben };
}
const rein = (x: number) => (Math.abs(x) < 1e-9 ? 0 : x);
/** Teiler der z-Achse (1, 2, 5, 10 …), damit auch hohe und sehr flache Flächen ins Bild passen */
function teiler(w: number[]): number {
  const s = w.filter(Number.isFinite).map(Math.abs).sort((a, b) => a - b), hoch = s[Math.floor(s.length * 0.75)] / H, q = hoch > 1 ? hoch : s[Math.floor(s.length * 0.99)] / H; if (!(q > 1 && hoch > 1) && !(q < 0.12) || !q) return 1;
  const e = 10 ** Math.floor(Math.log10(q)); return Number((([1, 2, 5, 10].find((k) => k * e >= q) ?? 10) * e).toPrecision(3));
}
const FARBTON = [[40, 90, 140], [90, 175, 205], [147, 208, 140], [245, 185, 74], [242, 132, 108]].map((c) => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace));

function baue(f: F2) {
  const xs = Array.from({ length: N + 1 }, (_, i) => -R + (2 * R * i) / N), w = xs.map((x) => xs.map((y) => f(x, y))), k = teiler(w.flat()), pos = new Float32Array((N + 1) ** 2 * 3), col = new Float32Array((N + 1) ** 2 * 3), index: number[] = [], c = new THREE.Color();
  const ok = (v: number) => Number.isFinite(v) && Math.abs(v) < 1e7;
  xs.forEach((x, i) => xs.forEach((y, j) => { const q = i * (N + 1) + j, z = w[i][j], h = ok(z) ? Math.max(-40, Math.min(40, z / k)) : 0; pos.set([x, h, -y], q * 3); const t = Math.max(0, Math.min(3.999, ((h / Math.min(H, 2)) * 0.5 + 0.5) * 4)); c.copy(FARBTON[Math.floor(t)]).lerp(FARBTON[Math.floor(t) + 1], t % 1); col.set([c.r, c.g, c.b], q * 3); }));
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const a = i * (N + 1) + j, b = a + N + 1, z = [w[i][j], w[i + 1][j], w[i][j + 1], w[i + 1][j + 1]]; if (!z.every(ok)) continue;
    // Über einen Pol hinweg wird nicht verbunden
    const u = Math.min(...z) / k, o = Math.max(...z) / k; if ((u < -H && o > H) || u > H || o < -H) continue;
    index.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(index); geo.computeVertexNormals();
  const auf: number[] = [], boden: number[] = [];
  for (let s = -H + 0.4; s < H; s += 0.4) for (const [x1, y1, x2, y2] of hoehenlinie(w, xs, xs, s * k)) { if (Math.abs(f((x1 + x2) / 2, (y1 + y2) / 2) / k - s) > 0.3) continue; auf.push(x1, s, -y1, x2, s, -y2); boden.push(x1, -H, -y1, x2, -H, -y2); }
  const l = (p: number[]) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return { geo, auf: l(auf), boden: l(boden), k, leer: !index.length };
}
/** Schnittkurve als einzelne Strecken, Lücken und Stellen außerhalb des Kastens fehlen */
function schnitt(k: (t: number) => V3): V3[] { const out: V3[] = [], n = 160; let vor: V3 | null = null; for (let i = 0; i <= n; i++) { const p = k(-R + (2 * R * i) / n), ok = Number.isFinite(p[1]) && Math.abs(p[1]) <= H; if (ok && vor && Math.abs(p[1] - vor[1]) < 2) out.push([vor[0], vor[1] + 0.015, vor[2]], [p[0], p[1] + 0.015, p[2]]); vor = ok ? p : null; } return out; }

function Szene({ p, setze }: Pick<SimProps, 'p' | 'setze'>) {
  const gl = useThree((s) => s.gl), f = useMemo(() => fn2(p.f), [p.f]), b = useMemo(() => baue(f), [f]), ebenen = useMemo(() => [new THREE.Plane(new THREE.Vector3(0, -1, 0), H), new THREE.Plane(new THREE.Vector3(0, 1, 0), H)], []);
  useEffect(() => { gl.localClippingEnabled = true; }, [gl]);
  useEffect(() => () => { b.geo.dispose(); b.auf.dispose(); b.boden.dispose(); }, [b]);
  const { k } = b, { x0, y0 } = p, s = useMemo(() => anStelle(f, x0, y0), [f, x0, y0]), h = s.z / k, drin = Number.isFinite(h) && Math.abs(h) <= H;
  const kurven = useMemo(() => ({ x: schnitt((t) => [t, f(t, y0) / k, -y0]), y: schnitt((t) => [x0, f(x0, t) / k, -t]) }), [f, k, x0, y0]);
  const tang = useMemo(() => { if (!s.eben) return null; const e = 1.1, q = (dx: number, dy: number): V3 => [x0 + dx, (s.z + s.fx * dx + s.fy * dy) / k + 0.01, -(y0 + dy)], e4 = [q(-e, -e), q(e, -e), q(e, e), q(-e, e)]; const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(e4.flat(), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return { g, rand: [...e4, e4[0]] }; }, [s, x0, y0, k]);
  useEffect(() => () => { tang?.g.dispose(); }, [tang]);
  const gL = Math.hypot(s.fx, s.fy), gk = gL > 0 ? Math.min(1.8, 0.35 + gL * 0.8) / gL : 0;
  return (
    <>
      <mesh geometry={b.geo} onClick={(e) => { if (e.delta > 5) return; e.stopPropagation(); const r = (v: number) => Math.max(-3, Math.min(3, Math.round(v * 20) / 20)); setze({ x0: r(e.point.x), y0: r(-e.point.z) }); }}>
        <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.75} metalness={0} clippingPlanes={ebenen} polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} />
      </mesh>
      {p.hoehenlinien && <><lineSegments geometry={b.auf}><lineBasicMaterial color="#07161c" transparent opacity={0.6} /></lineSegments><lineSegments geometry={b.boden}><lineBasicMaterial color={F.blau} transparent opacity={0.75} /></lineSegments></>}
      <gridHelper args={[2 * R, 7, F.linie, F.linie]} position={[0, -H - 0.01, 0]} />
      <Line points={[[-R, -H, -R], [-R, H, -R]]} color={F.leise} lineWidth={1.5} />
      {[-3, 0, 3].flatMap((v) => [<Schild key={`x${v}`} pos={[v, -H - 0.05, R + 0.35]}>{v === 0 ? 'x' : fmt(v)}</Schild>, <Schild key={`y${v}`} pos={[-R - 0.4, -H - 0.05, -v]}>{v === 0 ? 'y' : fmt(v)}</Schild>])}
      <Schild pos={[-R, H + 0.15, -R]}>{`z = ${fmt(H * k)}`}</Schild>
      {kurven.x.length > 0 && <Line points={kurven.x} segments color={F.text} lineWidth={2.6} />}
      {kurven.y.length > 0 && <Line points={kurven.y} segments color={F.violett} lineWidth={2.6} />}
      {drin && (
        <>
          <mesh position={[x0, h, -y0]}><sphereGeometry args={[0.1, 20, 14]} /><meshBasicMaterial color={F.gelb} /></mesh>
          <Line points={[[x0, h, -y0], [x0, -H, -y0]]} color={F.leise} lineWidth={1.4} dashed dashSize={0.12} gapSize={0.1} />
          {p.tangential && tang && <><mesh geometry={tang.g}><meshBasicMaterial color={F.gelb} side={THREE.DoubleSide} transparent opacity={0.34} depthWrite={false} clippingPlanes={ebenen} /></mesh><Line points={tang.rand} color={F.gelb} lineWidth={2} /></>}
        </>
      )}
      {gk > 0 && Number.isFinite(gk) && <Pfeil von={[x0, -H + 0.04, -y0]} richtung={[s.fx * gk, 0, -s.fy * gk]} farbe={F.rot} dicke={0.045} />}
      {b.leer && <Schild pos={[0, 0, 0]}>Hier gibt es keine Fläche zu sehen.</Schild>}
    </>
  );
}
const Ansicht = ({ p, setze }: SimProps) => <Stage3D blicke={BLICKE} beschreibung={`Fläche z = ${p.f} mit Punkt, Schnittkurven und Gradient`} minAbstand={4} maxAbstand={30}><Szene p={p} setze={setze} /></Stage3D>;
const ca = (x: number, d = 4) => (Math.abs(x - Number(x.toPrecision(d))) < 1e-9 ? '' : '≈ ') + fmt(Number(x.toPrecision(d)), d);

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'eingabe', key: 'f', label: 'f(x, y) =', start: 'sin(x)*cos(y)', vorschlaege: ['sin(x)*cos(y)', '(x^2+y^2)/4', '(x^2-y^2)/4', 'x*y/3', '3*e^(-x^2-y^2)', 'sqrt(9-x^2-y^2)', '1/(x^2+y^2)'] },
    { typ: 'regler', key: 'x0', label: 'Stelle x₀', min: -3, max: 3, schritt: 0.05, start: 0.6 },
    { typ: 'regler', key: 'y0', label: 'Stelle y₀', min: -3, max: 3, schritt: 0.05, start: 0.4 },
    { typ: 'schalter', key: 'tangential', label: 'Tangentialebene', start: true },
    { typ: 'schalter', key: 'hoehenlinien', label: 'Höhenlinien auf der Fläche und am Boden', start: true },
  ],
  werte: (p) => {
    const f = fn2(p.f), s = anStelle(f, p.x0, p.y0); if (!Number.isFinite(s.z)) return [{ label: 'f(x₀, y₀)', wert: 'nicht definiert' }];
    const d = (v: number) => (Number.isFinite(v) ? ca(v) : 'existiert nicht');
    return [{ label: 'f(x₀, y₀)', wert: ca(s.z) }, { label: '∂f/∂x', wert: d(s.fx) }, { label: '∂f/∂y', wert: d(s.fy) }, { label: 'Betrag des Gradienten', wert: d(Math.hypot(s.fx, s.fy)) }, { label: 'Tangentialebene', wert: s.eben ? 'vorhanden' : 'gibt es hier nicht' }];
  },
  modell: 'Die Fläche besteht aus 10 000 kleinen Vierecken über −3,5 ≤ x, y ≤ 3,5. Sie ist oben und unten abgeschnitten, bei großen Werten ist die z-Achse gestaucht (die Zahl oben an der Achse gilt). Stellen ohne Funktionswert bleiben frei. Ableitungen sind numerisch, der rote Pfeil am Boden zeigt die Richtung des Gradienten, seine Länge ist verkürzt.',
  hilfe: 'Ziehen dreht, das Mausrad zoomt. Tippe auf die Fläche, um den Punkt zu setzen. Weiß ist der Schnitt in x-Richtung, violett der in y-Richtung.',
  Ansicht,
};
export default sim;
