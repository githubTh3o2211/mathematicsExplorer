import { Line } from '@react-three/drei';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { F } from '../Canvas2D';
import { Schild, Stage3D, type Blick } from '../Stage3D';
import type { SimDefinition, SimProps } from '../types';

type V3 = [number, number, number];
export type Flaeche = 'kugel' | 'torus' | 'doppeltorus' | 'moebius' | 'klein';
const PI = Math.PI, BLICKE: Blick[] = [{ name: 'Schräg', pos: [4.2, 4.2, 6.6] }, { name: 'Von oben', pos: [0, 9, 0.01] }, { name: 'Von der Seite', pos: [0, 0.6, 9] }];
const mische = (a: number, b: number, t: number) => a + (b - a) * t;

/** Flächenpunkt zu u, v in [−π, π]. t = 0 ist das Rechteck, t = 1 die fertige Fläche (nur Torus und Möbiusband) */
function punkt(art: Flaeche, u: number, v: number, t: number): V3 {
  if (art === 'kugel') { const w = (v + PI) / 2; return [2.2 * Math.sin(w) * Math.cos(u), -2.2 * Math.cos(w), 2.2 * Math.sin(w) * Math.sin(u)]; }
  if (art === 'torus') {
    // Zuerst rollt sich die kurze Seite zum Schlauch (s1), dann schließt sich der Schlauch zum Ring (s2). Beide Längen bleiben dabei gleich.
    const s1 = Math.max(1e-4, Math.min(1, 2 * t)), s2 = Math.max(1e-4, 2 * t - 1), r = 0.85, R = 2.75, k = mische(0.42, 1, Math.max(0, 2 * t - 1));
    const q = (r * Math.sin(s1 * v)) / s1, p = (r * (Math.cos(s1 * v) - 1)) / s1, rho = R / s2 + p;
    return [rho * Math.sin(s2 * u) * k, q * k, (rho * Math.cos(s2 * u) - R / s2 + mische(0, R - r, Math.max(0, 2 * t - 1))) * k];
  }
  if (art === 'moebius') {
    const s = Math.max(1e-4, t), R = 2, b = (v / PI) * 0.85, rho = R / s + b * Math.sin((t * u) / 2), k = mische(0.55, 1.35, t);
    return [rho * Math.sin(s * u) * k, b * Math.cos((t * u) / 2) * k, (rho * Math.cos(s * u) - R / s + mische(0, R, t)) * k];
  }
  // Kleinsche Flasche in der klassischen Form
  const a = (u + PI) / 2, c = Math.cos(a), s = Math.sin(a), cv = Math.cos(v), sv = Math.sin(v);
  const x = (-2 / 15) * c * (3 * cv - 30 * s + 90 * c ** 4 * s - 60 * c ** 6 * s + 5 * c * cv * s);
  const y = (-1 / 15) * s * (3 * cv - 3 * c ** 2 * cv - 48 * c ** 4 * cv + 48 * c ** 6 * cv - 60 * s + 5 * c * cv * s - 5 * c ** 3 * cv * s - 80 * c ** 5 * cv * s + 80 * c ** 7 * cv * s);
  return [x * 1.45, (y - 2.1) * 1.45, (2 / 15) * (3 + 5 * c * s) * sv * 1.45];
}

export interface Netz { ecken: number; kanten: number; flaechen: number }
export const euler = (n: Netz) => n.ecken - n.kanten + n.flaechen;
/** Zählt ein Vierecksnetz mit m × n Maschen nach dem Verkleben. `u`, `v`: nicht verklebt, gleichsinnig, gegensinnig verklebt */
export function zaehle(m: number, n: number, klebe: { u: 'offen' | 'gleich' | 'gegen'; v: 'offen' | 'gleich'; pole?: boolean }): Netz {
  const id = (i: number, j: number) => { if (klebe.pole && (j === 0 || j === n)) return j ? 'N' : 'S'; if (i === m && klebe.u !== 'offen') { i = 0; if (klebe.u === 'gegen') j = n - j; } if (klebe.v === 'gleich') j %= n; return `${i},${j}`; };
  const E = new Set<string>(), K = new Set<string>(); let f = 0;
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const e = [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)]; f++; e.forEach((a, q) => { E.add(a); const b = e[(q + 1) % 4]; if (a !== b) K.add([a, b].sort().join('|')); }); }
  return { ecken: E.size, kanten: K.size, flaechen: f };
}
const MASCHEN = { kugel: [24, 12], torus: [28, 14], moebius: [30, 4], klein: [32, 14] } as const;

/** Fläche F = 0 als wasserdichtes Dreiecksnetz (Marching Tetrahedra). Punkte auf gemeinsamen Kanten werden nur einmal angelegt. */
function gitterflaeche(f: (x: number, y: number, z: number) => number, g: V3, n: V3): { pos: V3[]; dreiecke: number[] } {
  const [nx, ny, nz] = n, o = (i: number, j: number, k: number) => (i * (ny + 1) + j) * (nz + 1) + k, ort = (q: number): V3 => { const k = q % (nz + 1), r = Math.floor(q / (nz + 1)), j = r % (ny + 1), i = Math.floor(r / (ny + 1)); return [g[0] * ((2 * i) / nx - 1), g[1] * ((2 * j) / ny - 1), g[2] * ((2 * k) / nz - 1)]; };
  const w = Array.from({ length: (nx + 1) * (ny + 1) * (nz + 1) }, (_, q) => f(...ort(q))), pos: V3[] = [], dreiecke: number[] = [], merk = new Map<string, number>();
  const kante = (a: number, b: number) => { const k = a < b ? `${a}|${b}` : `${b}|${a}`, da = merk.get(k); if (da !== undefined) return da; const t = w[a] / (w[a] - w[b]), p = ort(a), q = ort(b); pos.push([mische(p[0], q[0], t), mische(p[1], q[1], t), mische(p[2], q[2], t)]); merk.set(k, pos.length - 1); return pos.length - 1; };
  const TET = [[0, 5, 1, 6], [0, 1, 2, 6], [0, 2, 3, 6], [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6]];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
    const e = [o(i, j, k), o(i + 1, j, k), o(i + 1, j + 1, k), o(i, j + 1, k), o(i, j, k + 1), o(i + 1, j, k + 1), o(i + 1, j + 1, k + 1), o(i, j + 1, k + 1)];
    if (e.every((q) => w[q] < 0) || e.every((q) => w[q] >= 0)) continue;
    for (const t of TET) {
      const q = t.map((x) => e[x]), innen = q.filter((x) => w[x] < 0), aussen = q.filter((x) => w[x] >= 0);
      if (innen.length === 1 || innen.length === 3) { const [s, r] = innen.length === 1 ? [innen[0], aussen] : [aussen[0], innen]; dreiecke.push(kante(s, r[0]), kante(s, r[1]), kante(s, r[2])); }
      else if (innen.length === 2) { const a = kante(innen[0], aussen[0]), b = kante(innen[0], aussen[1]), c = kante(innen[1], aussen[1]), d = kante(innen[1], aussen[0]); dreiecke.push(a, b, c, a, c, d); }
    }
  }
  return { pos, dreiecke };
}
const LIEGENDE_ACHT = (x: number, y: number, z: number) => (x * x * (1 - x * x) - y * y) ** 2 + 0.34 * z * z - 0.01037;
let doppel: { geo: THREE.BufferGeometry; netz: Netz } | null = null;
/** Doppeltorus mit gezählten Ecken, Kanten und Dreiecken. Wird nur einmal gebaut. */
export function doppeltorus() {
  if (doppel) return doppel;
  const { pos, dreiecke } = gitterflaeche(LIEGENDE_ACHT, [1.16, 0.72, 0.24], [34, 22, 8]), S = 2.9, K = new Set<number>(), n = pos.length, H = 1e-4;
  const steigung = ([x, y, z]: V3): V3 => [LIEGENDE_ACHT(x + H, y, z) - LIEGENDE_ACHT(x - H, y, z), LIEGENDE_ACHT(x, y + H, z) - LIEGENDE_ACHT(x, y - H, z), LIEGENDE_ACHT(x, y, z + H) - LIEGENDE_ACHT(x, y, z - H)].map((v) => v / (2 * H)) as V3;
  // Linear eingeschätzte Punkte liegen neben der Fläche und machen sie wellig. Newton-Schritte längs des Gradienten ziehen sie darauf.
  for (const p of pos) for (let i = 0; i < 6; i++) { const g = steigung(p), q = LIEGENDE_ACHT(...p) / (g[0] ** 2 + g[1] ** 2 + g[2] ** 2 + 1e-9), L = Math.hypot(...g) * Math.abs(q), k = L > 0.02 ? 0.02 / L : 1; for (let j = 0; j < 3; j++) p[j] -= q * k * g[j]; }
  for (let i = 0; i < dreiecke.length; i += 3) for (let j = 0; j < 3; j++) { const a = dreiecke[i + j], b = dreiecke[i + ((j + 1) % 3)]; K.add(Math.min(a, b) * n + Math.max(a, b)); }
  // Alle Dreiecke nach außen drehen, sonst kippt die Beleuchtung von Dreieck zu Dreieck
  for (let i = 0; i < dreiecke.length; i += 3) {
    const [p, q, r] = [0, 1, 2].map((j) => new THREE.Vector3(...pos[dreiecke[i + j]])), g = new THREE.Vector3(...steigung(pos[dreiecke[i]]));
    // Die Achsen y und z werden unten vertauscht, das dreht den Umlaufsinn noch einmal um
    if (q.sub(p).cross(r.sub(p)).dot(g) > 0) [dreiecke[i + 1], dreiecke[i + 2]] = [dreiecke[i + 2], dreiecke[i + 1]];
  }
  const normal = pos.flatMap((p) => { const [x, y, z] = steigung(p), v = new THREE.Vector3(x, z / 1.5, y).normalize(); return [v.x, v.y, v.z]; });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos.flatMap(([x, y, z]) => [x * S, z * S * 1.5, y * S]), 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); geo.setIndex(dreiecke);
  return (doppel = { geo, netz: { ecken: n, kanten: K.size, flaechen: dreiecke.length / 3 } });
}

const EIGEN: Record<Flaeche, { name: string; seiten: string; rand: string; geschlecht: string }> = {
  kugel: { name: 'Kugelfläche', seiten: 'ja', rand: '0', geschlecht: '0 Löcher' }, torus: { name: 'Torus', seiten: 'ja', rand: '0', geschlecht: '1 Loch' }, doppeltorus: { name: 'Doppeltorus', seiten: 'ja', rand: '0', geschlecht: '2 Löcher' },
  moebius: { name: 'Möbiusband', seiten: 'nein', rand: '1', geschlecht: '' }, klein: { name: 'Kleinsche Flasche', seiten: 'nein', rand: '0', geschlecht: '' },
};
export function netzVon(art: Flaeche): Netz {
  if (art === 'doppeltorus') return doppeltorus().netz;
  const [m, n] = MASCHEN[art]; return art === 'kugel' ? kugelnetz(m, n) : zaehle(m, n, art === 'torus' ? { u: 'gleich', v: 'gleich' } : art === 'moebius' ? { u: 'gegen', v: 'offen' } : { u: 'gegen', v: 'gleich' });
}
const kugelnetz = (m: number, n: number) => zaehle(m, n, { u: 'gleich', v: 'offen', pole: true });

function Szene({ p }: { p: any }) {
  const art = p.flaeche as Flaeche, biegsam = art === 'torus' || art === 'moebius', t = biegsam ? p.t : 1;
  const d = useMemo(() => {
    if (art === 'doppeltorus') return null;
    const nu = 160, nv = art === 'moebius' ? 16 : 64, w = (i: number, n: number) => -PI + (2 * PI * i) / n, pos: number[] = [], index: number[] = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pos.push(...punkt(art, w(i, nu), w(j, nv), t));
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(index); geo.computeVertexNormals();
    const [m, n] = MASCHEN[art], netz: number[] = [], k = 128, kurve = (g: (s: number) => V3, teile: number) => Array.from({ length: teile + 1 }, (_, i) => g(w(i, teile)));
    const linien = [...Array.from({ length: m + 1 }, (_, i) => kurve((s) => punkt(art, w(i, m), s, t), 56)), ...Array.from({ length: n + 1 }, (_, j) => kurve((s) => punkt(art, s, w(j, n), t), k))];
    for (const l of linien) for (let i = 0; i + 1 < l.length; i++) netz.push(...l[i], ...l[i + 1]);
    return { geo, netz: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(netz, 3)), u: [-PI, PI].map((u) => kurve((s) => punkt(art, u, s, t), 40)), v: [-PI, PI].map((v) => kurve((s) => punkt(art, s, v, t), k)) };
  }, [art, t]);
  useEffect(() => () => { d?.geo.dispose(); d?.netz.dispose(); }, [d]);
  if (!d) { const { geo } = doppeltorus(); return <><mesh geometry={geo}><meshStandardMaterial color={F.blau} side={THREE.DoubleSide} roughness={0.45} polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} /></mesh>{p.netz && <mesh geometry={geo}><meshBasicMaterial color={F.grund} wireframe transparent opacity={0.35} /></mesh>}</>; }
  return (
    <>
      <mesh geometry={d.geo}><meshStandardMaterial color={F.blau} side={THREE.DoubleSide} roughness={0.45} transparent={art === 'klein'} opacity={art === 'klein' ? 0.55 : 1} depthWrite={art !== 'klein'} polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} /></mesh>
      {p.netz && <lineSegments geometry={d.netz}><lineBasicMaterial color={art === 'klein' ? F.text : F.grund} transparent opacity={art === 'klein' ? 0.5 : 0.65} /></lineSegments>}
      {biegsam && d.u.map((l, i) => <Line key={`u${i}`} points={l} color={F.gelb} lineWidth={5} />)}
      {biegsam && d.v.map((l, i) => <Line key={`v${i}`} points={l} color={art === 'torus' ? F.rot : F.gruen} lineWidth={4} />)}
      {biegsam && t < 0.02 && <Schild pos={[0, 1.6, 0]}>{art === 'torus' ? 'Gleiche Farben werden verklebt.' : 'Die gelben Seiten werden verdreht verklebt.'}</Schild>}
    </>
  );
}
const Ansicht = ({ p }: SimProps) => <Stage3D blicke={BLICKE} beschreibung={`Drehbares Modell: ${EIGEN[p.flaeche as Flaeche]?.name}`} minAbstand={3} maxAbstand={25}><Szene p={p} /></Stage3D>;
const zahl = (n: number) => n.toLocaleString('de-DE').replace('-', '−');

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'flaeche', label: 'Fläche', start: 'kugel', optionen: (Object.keys(EIGEN) as Flaeche[]).map((k) => ({ wert: k, label: EIGEN[k].name })) },
    { typ: 'schalter', key: 'netz', label: 'Netz aus Ecken, Kanten und Flächen', start: true },
    { typ: 'regler', key: 't', label: 'Vom Rechteck zur Fläche', min: 0, max: 1, schritt: 0.01, start: 1, wenn: (p) => p.flaeche === 'torus' || p.flaeche === 'moebius', zeige: (v) => `${Math.round(v * 100)} %` },
  ],
  werte: (p) => {
    const art = p.flaeche as Flaeche, n = netzVon(art), e = EIGEN[art];
    return [{ label: 'Ecken E', wert: zahl(n.ecken) }, { label: 'Kanten K', wert: zahl(n.kanten) }, { label: 'Flächen F', wert: zahl(n.flaechen) }, { label: 'Euler-Charakteristik E − K + F', wert: zahl(euler(n)) }, { label: 'Zwei Seiten (orientierbar)', wert: e.seiten }, { label: 'Randkurven', wert: e.rand }, ...(e.geschlecht ? [{ label: 'Geschlecht', wert: e.geschlecht }] : [])];
  },
  modell: 'Gezählt wird das Netz der fertigen, verklebten Fläche. Die Euler-Charakteristik hängt nicht davon ab, wie fein das Netz ist. Beim Torus muss die Fläche auf dem Weg gedehnt werden. Die Kleinsche Flasche durchdringt sich nur im Raum mit drei Dimensionen, als abstrakte Fläche tut sie das nicht.',
  hilfe: 'Ziehen dreht, das Mausrad zoomt. Bei Torus und Möbiusband kannst du zusehen, wie aus einem Rechteck die Fläche wird.',
  Ansicht,
};
export default sim;
