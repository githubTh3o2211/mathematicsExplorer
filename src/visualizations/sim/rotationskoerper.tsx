import { Line } from '@react-three/drei';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { type Fn, summenregel } from '../../mathe/numerik';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Schild, Stage3D, type Blick } from '../Stage3D';
import { fn, type SimDefinition, type SimProps } from '../types';
import { integralwert } from './integral';

type V3 = [number, number, number];
const BLICKE: Blick[] = [{ name: 'Schräg', pos: [4.6, 3.6, 7.6] }, { name: 'Von der Seite', pos: [0, 0.01, 9.6] }, { name: 'Längs der Achse', pos: [9.6, 0.01, 0.01] }];
const NX = 140, NT = 56;

/** Volumen aus n Zylinderscheiben, Radius jeweils in der Mitte der Scheibe */
export const scheibenvolumen = (f: Fn, a: number, b: number, n: number) => Math.PI * summenregel((x) => f(x) ** 2, a, b, n, 'mitte');

/** Stellen mit größerem Radius als `weit` bleiben offen, etwa neben einem Pol */
function mantel(f: Fn, a: number, b: number, weit: number) {
  const pos: number[] = [], index: number[] = [], ok: boolean[] = [];
  for (let i = 0; i <= NX; i++) { const x = a + ((b - a) * i) / NX, r = Math.abs(f(x)), g = Number.isFinite(r) && r <= weit; ok.push(g); for (let j = 0; j <= NT; j++) { const w = (2 * Math.PI * j) / NT; pos.push(x, g ? r * Math.cos(w) : 0, g ? r * Math.sin(w) : 0); } }
  for (let i = 0; i < NX; i++) if (ok[i] && ok[i + 1]) for (let j = 0; j < NT; j++) { const u = i * (NT + 1) + j, o = u + NT + 1; index.push(u, u + 1, o, o, u + 1, o + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}

function Koerper({ p }: { p: any }) {
  const f = useMemo(() => fn(p.f), [p.f]), a = Math.min(p.von, p.bis), b = Math.max(p.von, p.bis), n = Math.round(p.n);
  const d = useMemo(() => {
    const rs = Array.from({ length: 201 }, (_, i) => Math.abs(f(a + ((b - a) * i) / 200))).filter((r) => Number.isFinite(r)).sort((u, v) => u - v), rmax = Math.min(rs[rs.length - 1] ?? 1, (rs[Math.floor(rs.length * 0.9)] ?? 1) * 4) || 1;
    const linie = Array.from({ length: 161 }, (_, i): V3 => { const x = a + ((b - a) * i) / 160; return [x, f(x), 0]; }), seg: V3[] = [];
    for (let i = 0; i < 160; i++) if ([linie[i], linie[i + 1]].every((q) => Number.isFinite(q[1]) && Math.abs(q[1]) <= rmax * 1.001)) seg.push(linie[i], linie[i + 1]);
    const h = (b - a) / n, scheiben = Array.from({ length: n }, (_, i) => ({ x: a + (i + 0.5) * h, r: Math.abs(f(a + (i + 0.5) * h)) })).filter((s) => Number.isFinite(s.r) && s.r > 1e-6 && s.r <= rmax * 1.001);
    return { geo: mantel(f, a, b, rmax * 1.001), rmax, seg, h, scheiben, skala: 6 / Math.max(b - a, 2.2 * rmax, 0.5) };
  }, [f, a, b, n]);
  useEffect(() => () => d.geo.dispose(), [d]);
  if (b - a < 1e-9) return <Schild pos={[0, 0, 0]}>Wähle zwei verschiedene Grenzen.</Schild>;
  const k = d.skala, mitte = (a + b) / 2, rand = 0.7 / k, unten = (x: number) => Math.min(3, (Number.isFinite(f(x)) ? Math.abs(f(x)) : d.rmax) * k) + 0.35;
  return (
    <>
      <group scale={k} position={[-mitte * k, 0, 0]}>
        <mesh geometry={d.geo} renderOrder={2}><meshStandardMaterial color={F.blau} side={THREE.DoubleSide} roughness={0.6} transparent={p.scheiben} opacity={p.scheiben ? 0.2 : 1} depthWrite={!p.scheiben} /></mesh>
        {p.scheiben && d.scheiben.map((s, i) => <mesh key={i} position={[s.x, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[s.r, s.r, d.h * 0.97, 48]} /><meshStandardMaterial color={i % 2 ? '#6fb7cc' : '#93d08c'} roughness={0.7} /></mesh>)}
        <Line points={[[a - rand, 0, 0], [b + rand, 0, 0]]} color={F.text} lineWidth={2} />
        {d.seg.length > 0 && <Line points={d.seg} segments color={F.gelb} lineWidth={4} />}
      </group>
      <Schild pos={[(b + rand * 1.25 - mitte) * k, 0, 0]}>x</Schild>
      <Schild pos={[(a - mitte) * k, -unten(a), 0]}>{`x = ${fmt(a)}`}</Schild><Schild pos={[(b - mitte) * k, -unten(b), 0]}>{`x = ${fmt(b)}`}</Schild>
    </>
  );
}
const Ansicht = ({ p }: SimProps) => <Stage3D blicke={BLICKE} beschreibung={`Rotationskörper: f(x) = ${p.f} dreht sich um die x-Achse`} minAbstand={3} maxAbstand={30}><Koerper p={p} /></Stage3D>;

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'eingabe', key: 'f', label: 'f(x) =', start: 'sqrt(x)', vorschlaege: ['sqrt(x)', 'x/2', '2', 'sqrt(4-x^2)', 'sin(x)+1,5', '1/x'] },
    { typ: 'regler', key: 'von', label: 'Von', min: -4, max: 4, schritt: 0.1, start: 0 },
    { typ: 'regler', key: 'bis', label: 'Bis', min: -4, max: 6, schritt: 0.1, start: 4 },
    { typ: 'schalter', key: 'scheiben', label: 'Zylinderscheiben zeigen', start: true },
    { typ: 'regler', key: 'n', label: 'Anzahl der Scheiben', min: 3, max: 60, schritt: 1, start: 12, wenn: (p) => p.scheiben },
  ],
  werte: (p) => {
    const f = fn(p.f), a = Math.min(p.von, p.bis), b = Math.max(p.von, p.bis), I = integralwert(`(${p.f})^2`, a, b), n = Math.round(p.n), S = scheibenvolumen(f, a, b, n); if (!I) return [{ label: 'Volumen', wert: 'nicht bestimmbar, f hat hier Lücken' }];
    const V = Math.PI * I.zahl, br = I.text.startsWith('≈') ? null : I.text.split(' ')[0], exakt = br === null ? '' : br === '0' ? '0' : br.includes('/') ? br.replace(/^(\d+)\//, (_, z) => `${z === '1' ? '' : z}π/`) : `${br === '1' ? '' : br}π`;
    return [{ label: 'Volumen V = π ∫ f² dx', wert: exakt === '0' ? '0' : `${exakt && `${exakt} `}≈ ${fmt(V, 5)}` }, ...(p.scheiben ? [{ label: `Summe der ${n} Scheiben`, wert: `≈ ${fmt(S, 5)}` }, { label: 'Abweichung', wert: Math.abs(S - V) < 1e-9 ? '0' : `≈ ${fmt(S - V, 2)}` }] : [])];
  },
  modell: 'Jede Scheibe ist ein Zylinder, dessen Radius der Funktionswert in der Scheibenmitte ist. Wo f negativ ist, zählt der Betrag als Radius. Die gezeichnete Fläche besteht aus vielen kleinen Vierecken. Der Körper wird passend ins Bild skaliert.',
  hilfe: 'Ziehen dreht den Körper. Die gelbe Linie ist der Graph von f. Mehr Scheiben nähern das Volumen besser an.',
  Ansicht,
};
export default sim;
