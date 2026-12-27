import { Line } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Schild, Stage3D, type Blick } from '../Stage3D';
import type { SimDefinition, SimProps } from '../types';

type V3 = [number, number, number];
const GRAD = Math.PI / 180, R = 2.3, BLICKE: Blick[] = [{ name: 'Schräg', pos: [5.6, 4.4, -4.4] }, { name: 'Über dem Pol', pos: [0.01, 8.6, 0] }, { name: 'Am Äquator', pos: [7.4, 0.4, -4.2] }];

/** Kugeldreieck aus dem Winkel α am Pol und den Seiten b = AC, c = AB. Alles in Grad */
export function kugeldreieck(alpha: number, b: number, c: number): { a: number; beta: number; gamma: number; summe: number; exzess: number } {
  const A = alpha * GRAD, B = b * GRAD, C = c * GRAD, s = Math.sin, k = Math.cos, x = k(B) * k(C) + s(B) * s(C) * k(A), y = Math.hypot(s(A) * s(B), k(B) * s(C) - s(B) * k(C) * k(A));
  const a = Math.atan2(y, x) / GRAD, beta = Math.atan2(s(A) * s(B), k(B) * s(C) - s(B) * k(C) * k(A)) / GRAD, gamma = Math.atan2(s(A) * s(C), k(C) * s(B) - s(C) * k(B) * k(A)) / GRAD;
  return { a, beta, gamma, summe: alpha + beta + gamma, exzess: alpha + beta + gamma - 180 };
}
/** Abstand vom Pol und Länge in Grad, Pol nach oben */
const ort = (pol: number, laenge: number, r = 1): V3 => [r * Math.sin(pol * GRAD) * Math.cos(laenge * GRAD), r * Math.cos(pol * GRAD), -r * Math.sin(pol * GRAD) * Math.sin(laenge * GRAD)];
const vek = (p: V3) => new THREE.Vector3(...p);
/** Punkte auf dem kürzeren Großkreisbogen */
function bogen(p: V3, q: V3, r: number, n = 64): V3[] { const a = vek(p).normalize(), b = vek(q).normalize(), w = a.angleTo(b), s = Math.sin(w); return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, v = s < 1e-6 ? a.clone() : a.clone().multiplyScalar(Math.sin((1 - t) * w) / s).addScaledVector(b, Math.sin(t * w) / s); return v.multiplyScalar(r).toArray() as V3; }); }
/** Winkelbogen auf der Kugel an der Ecke p zwischen den Seiten nach q und s */
function winkelbogen(p: V3, q: V3, s: V3, groesse: number): V3[] {
  const m = vek(p).normalize(), richtung = (x: V3) => { const v = vek(x); return v.addScaledVector(m, -v.dot(m)).normalize(); }, u = richtung(q), z = richtung(s), w = u.angleTo(z), n = 24, quer = z.clone().addScaledVector(u, -z.dot(u)).normalize();
  return Array.from({ length: n + 1 }, (_, i) => { const t = (w * i) / n, d = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(quer, Math.sin(t)); return m.clone().multiplyScalar(Math.cos(groesse)).addScaledVector(d, Math.sin(groesse)).multiplyScalar(R * 1.012).toArray() as V3; });
}
const NETZ = (() => { const p: number[] = [], z = (f: (t: number) => V3) => { for (let i = 0; i < 72; i++) p.push(...f(i * 5), ...f(i * 5 + 5)); }; for (let l = 0; l < 180; l += 30) z((t) => ort(t, l, R * 1.002)); for (let b = 30; b < 180; b += 30) z((t) => ort(b, t, R * 1.002)); return p; })();

function Szene({ p, setze }: Pick<SimProps, 'p' | 'setze'>) {
  const controls = useThree((s) => s.controls) as any, zieh = useRef<'B' | 'C' | null>(null), { a: alpha, b, c } = p, d = useMemo(() => kugeldreieck(alpha, b, c), [alpha, b, c]);
  const netz = useMemo(() => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(NETZ, 3)), []);
  const s = useMemo(() => {
    const A = ort(0, 0), B = ort(c, alpha), C = ort(b, 0), unten = bogen(C, B, 1, 48), pos: number[] = [], index: number[] = [], n = 40;
    for (const q of unten) for (const x of bogen(A, q, R * 1.004, n)) pos.push(...x);
    for (let i = 0; i < 48; i++) for (let j = 0; j < n; j++) { const u = i * (n + 1) + j, o = u + n + 1; index.push(u, o, u + 1, o, o + 1, u + 1); }
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(index); geo.computeVertexNormals();
    const g = Math.min(0.3, (Math.min(b, c, d.a) * GRAD) / 3);
    return { geo, A, B, C, seiten: [bogen(A, C, R * 1.012), bogen(A, B, R * 1.012), bogen(B, C, R * 1.012)], winkel: [winkelbogen(A, B, C, g), winkelbogen(B, A, C, g), winkelbogen(C, A, B, g)] };
  }, [alpha, b, c, d.a]);
  useEffect(() => () => { s.geo.dispose(); }, [s]);
  useEffect(() => () => { netz.dispose(); }, [netz]);
  useEffect(() => { const los = () => { zieh.current = null; if (controls) controls.enabled = true; }; window.addEventListener('pointerup', los); window.addEventListener('pointercancel', los); return () => { window.removeEventListener('pointerup', los); window.removeEventListener('pointercancel', los); }; }, [controls]);
  const g = (v: number) => Math.max(10, Math.min(170, Math.round(v))), schild = (q: V3): V3 => q.map((v) => v * R * 1.2) as V3;
  const greife = (id: 'B' | 'C') => (e: any) => { e.stopPropagation(); zieh.current = id; if (controls) controls.enabled = false; };
  return (
    <>
      <mesh onPointerMove={(e) => { if (!zieh.current) return; const v = e.point.clone().normalize(), pol = Math.acos(Math.max(-1, Math.min(1, v.y))) / GRAD, l = Math.atan2(-v.z, v.x) / GRAD; setze(zieh.current === 'C' ? { b: g(pol) } : { c: g(pol), a: g(l < -90 ? l + 360 : l) }); }}><sphereGeometry args={[R, 64, 40]} /><meshStandardMaterial color="#1d4a5a" roughness={0.8} /></mesh>
      <lineSegments geometry={netz}><lineBasicMaterial color={F.leise} transparent opacity={0.28} /></lineSegments>
      <mesh geometry={s.geo}><meshStandardMaterial color={F.gelb} side={THREE.DoubleSide} roughness={0.7} transparent opacity={0.72} /></mesh>
      {s.seiten.map((l, i) => <Line key={i} points={l} color={[F.blau, F.gruen, F.text][i]} lineWidth={4} />)}
      {s.winkel.map((l, i) => <Line key={i} points={l} color={F.rot} lineWidth={3.5} />)}
      {([['A', s.A, null], ['B', s.B, 'B'], ['C', s.C, 'C']] as const).map(([n, q, id]) => <mesh key={n} position={vek(q).multiplyScalar(R * 1.01)} onPointerDown={id ? greife(id) : undefined}><sphereGeometry args={[id ? 0.11 : 0.08, 20, 14]} /><meshBasicMaterial color={F.text} /></mesh>)}
      <Schild pos={schild(s.A)}>{`A ${grad(alpha)}`}</Schild><Schild pos={schild(s.B)}>{`B ${grad(d.beta)}`}</Schild><Schild pos={schild(s.C)}>{`C ${grad(d.gamma)}`}</Schild>
    </>
  );
}
const grad = (x: number) => { const r = Number(x.toFixed(1)); return `${Math.abs(r - x) < 1e-9 ? '' : '≈ '}${fmt(r, 4)}°`; };
const Ansicht = ({ p, setze }: SimProps) => <Stage3D blicke={BLICKE} beschreibung={`Kugeldreieck mit Winkelsumme ${grad(kugeldreieck(p.a, p.b, p.c).summe)}`} minAbstand={3.2} maxAbstand={20}><Szene p={p} setze={setze} /></Stage3D>;

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'regler', key: 'a', label: 'Winkel am Nordpol A', min: 10, max: 170, schritt: 1, start: 90, einheit: '°' },
    { typ: 'regler', key: 'b', label: 'Seite von A nach C (blau)', min: 10, max: 170, schritt: 1, start: 90, einheit: '°' },
    { typ: 'regler', key: 'c', label: 'Seite von A nach B (grün)', min: 10, max: 170, schritt: 1, start: 90, einheit: '°' },
  ],
  werte: (p) => {
    const d = kugeldreieck(p.a, p.b, p.c);
    return [{ label: 'Winkel bei B', wert: grad(d.beta) }, { label: 'Winkel bei C', wert: grad(d.gamma) }, { label: 'Seite von B nach C', wert: grad(d.a) }, { label: 'Winkelsumme', wert: grad(d.summe) }, { label: 'Überschuss über 180°', wert: grad(d.exzess) }, { label: 'Anteil an der Kugelfläche', wert: `${Math.abs(d.exzess / 7.2 - Number((d.exzess / 7.2).toPrecision(3))) < 1e-9 ? '' : '≈ '}${fmt(d.exzess / 7.2)} %` }, { label: 'Fläche auf der Erde', wert: `≈ ${fmt((d.exzess * GRAD * 6371 ** 2) / 1e6)} Mio. km²` }];
  },
  modell: 'Die Seiten sind Stücke von Großkreisen, den kürzesten Wegen auf der Kugel. Ihre Länge steht in Grad, 90° ist ein Viertel des Umfangs. Der Überschuss der Winkelsumme ist proportional zur Fläche. In der Ebene ist er immer 0. Die Erde ist hier eine Kugel mit 6371 km Radius.',
  hilfe: 'Ziehe die Punkte B und C auf der Kugel oder nutze die Regler. Ziehen neben den Punkten dreht die Kugel. Mache das Dreieck klein: Die Winkelsumme nähert sich 180°.',
  Ansicht,
};
export default sim;
