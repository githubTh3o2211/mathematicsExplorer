import { useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Pfeil, Schild, Stage3D, type Blick } from '../Stage3D';
import type { Messwert, SimDefinition, SimProps } from '../types';
import { laenge } from './vektor2d';

export type V3 = [number, number, number];
/** Mathematische Koordinaten (z nach oben) in Szenenkoordinaten (y nach oben) und zurück; beides Drehungen, die Orientierung bleibt erhalten */
export const szene = ([x, y, z]: V3): V3 => [x, z, -y || 0];
export const kreuz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]].map((v) => v || 0) as V3;
export const skalar = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
const tripel = (v: V3) => `(${v.map((c) => fmt(c, 5)).join(' | ')})`;

/** Achsenkreuz mit Gitter in der x-y-Ebene */
export function Achsen({ l = 5 }: { l?: number }) {
  return (
    <>
      <gridHelper args={[2 * l, 2 * l, '#3f6a78', '#23434f']} />
      {(['x', 'y', 'z'] as const).map((n, i) => { const e: V3 = [0, 0, 0]; e[i] = 1; return <group key={n}><Pfeil von={szene(e.map((c) => -c * l) as V3)} richtung={szene(e.map((c) => c * (2 * l + 0.6)) as V3)} farbe="#8fa9ad" dicke={0.018} /><Schild pos={szene(e.map((c) => c * (l + 0.95)) as V3)}>{n}</Schild></group>; })}
    </>
  );
}
/** Durchscheinendes ebenes Vieleck in mathematischen Koordinaten */
export function Flaeche({ ecken, farbe, deckung = 0.3 }: { ecken: V3[]; farbe: string; deckung?: number }) {
  const k = JSON.stringify(ecken);
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(), e = (JSON.parse(k) as V3[]).map(szene); g.setAttribute('position', new THREE.Float32BufferAttribute(e.flat(), 3)); g.setIndex(e.slice(2).flatMap((_, i) => [0, i + 1, i + 2])); return g; }, [k]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo}><meshBasicMaterial color={farbe} transparent opacity={deckung} side={THREE.DoubleSide} depthWrite={false} /></mesh>;
}
export function Kante({ von, bis, farbe, dicke = 0.02 }: { von: V3; bis: V3; farbe: string; dicke?: number }) {
  const a = new THREE.Vector3(...szene(von)), b = new THREE.Vector3(...szene(bis)), L = a.distanceTo(b);
  if (L < 1e-6) return null;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()), m = a.add(b).multiplyScalar(0.5);
  return <mesh position={m} quaternion={q} scale={[1, L, 1]}><cylinderGeometry args={[dicke, dicke, 1, 8]} /><meshBasicMaterial color={farbe} /></mesh>;
}
/** Ziehbarer Punkt. Er bewegt sich in der Ebene parallel zum Bildschirm. */
export function Griff({ pos, farbe, onZug }: { pos: V3; farbe: string; onZug: (v: V3) => void }) {
  const controls = useThree((s) => s.controls) as { enabled: boolean } | null, camera = useThree((s) => s.camera), ebene = useRef<THREE.Plane | null>(null), h = useRef(new THREE.Vector3());
  const los = (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); (e.target as Element).setPointerCapture(e.pointerId); if (controls) controls.enabled = false; ebene.current = new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), new THREE.Vector3(...szene(pos))); };
  const ende = () => { ebene.current = null; if (controls) controls.enabled = true; };
  return (
    <group position={szene(pos)}>
      <mesh><sphereGeometry args={[0.15, 20, 14]} /><meshBasicMaterial color={farbe} /></mesh>
      <mesh onPointerDown={los} onPointerUp={ende} onPointerCancel={ende} onPointerMove={(e) => { if (!ebene.current) return; e.stopPropagation(); const t = e.ray.intersectPlane(ebene.current, h.current); if (t) onZug([t.x, -t.z, t.y]); }}>
        <sphereGeometry args={[0.42, 12, 10]} /><meshBasicMaterial transparent opacity={0.12} color={farbe} depthWrite={false} />
      </mesh>
    </group>
  );
}

const BLICKE: Blick[] = [{ name: 'Schräg', pos: [7.5, 7, 12], ziel: [0, 1.4, 0] }, { name: 'Von oben', pos: [0, 15, 0.01] }, { name: 'Von vorn', pos: [0, 1, 14] }, { name: 'Von der Seite', pos: [14, 1, 0] }];
const lies = (p: any) => (['a', 'b', 'c'] as const).map((n) => [p[`${n}x`], p[`${n}y`], p[`${n}z`]].map(Number) as V3);
const O: V3 = [0, 0, 0], GRENZE = 5;

function Ansicht({ p, setze }: SimProps) {
  const [a, b, c] = lies(p), op = p.op, kr = kreuz(a, b), L = Math.hypot(...kr), f = L > GRENZE ? GRENZE / L : 1, sp = skalar(kr, c), s = plus(a, b);
  const zug = (n: string) => (v: V3) => { const r = v.map((w) => Math.max(-4, Math.min(4, Math.round(w * 2) / 2)) || 0); setze({ [`${n}x`]: r[0], [`${n}y`]: r[1], [`${n}z`]: r[2] }); };
  const mitte = (v: V3): V3 => [v[0] * 0.55, v[1] * 0.55, v[2] * 0.55 + 0.42];
  return (
    <Stage3D blicke={BLICKE} beschreibung={`Vektoren im Raum: a = ${tripel(a)}, b = ${tripel(b)}${op === 'spat' ? `, c = ${tripel(c)}` : ''}`}>
      <Achsen />
      <Pfeil von={O} richtung={szene(a)} farbe={F.gelb} /><Schild pos={szene(mitte(a))}>a</Schild><Griff pos={a} farbe={F.gelb} onZug={zug('a')} />
      <Pfeil von={O} richtung={szene(b)} farbe={F.blau} /><Schild pos={szene(mitte(b))}>b</Schild><Griff pos={b} farbe={F.blau} onZug={zug('b')} />
      <Flaeche ecken={[O, a, s, b]} farbe={op === 'plus' ? F.leise : F.gruen} deckung={op === 'plus' ? 0.14 : 0.34} />
      <Kante von={a} bis={s} farbe={F.blau} /><Kante von={b} bis={s} farbe={F.gelb} />
      {op === 'plus' && <><Pfeil von={O} richtung={szene(s)} farbe={F.gruen} dicke={0.065} /><Schild pos={szene(plus(s, [0, 0, 0.45]))}>a + b</Schild></>}
      {op === 'kreuz' && L > 0 && <><Pfeil von={O} richtung={szene(kr.map((v) => v * f) as V3)} farbe={F.rot} dicke={0.065} /><Schild pos={szene(plus(kr.map((v) => v * f) as V3, [0.3, 0, 0.35]))}>a × b</Schild></>}
      {op === 'spat' && <>
        <Pfeil von={O} richtung={szene(c)} farbe={F.violett} /><Schild pos={szene(mitte(c))}>c</Schild><Griff pos={c} farbe={F.violett} onZug={zug('c')} />
        {([[O, a, s, b], [O, a, plus(a, c), c], [O, b, plus(b, c), c]] as V3[][]).map((e, i) => { const g = [c, b, a][i]; return <group key={i}>{i > 0 && <Flaeche ecken={e} farbe={F.gruen} deckung={0.16} />}<Flaeche ecken={e.map((v) => plus(v, g))} farbe={F.gruen} deckung={0.16} /></group>; })}
        {([[a, c], [b, c], [s, c], [c, a], [c, b], [plus(a, c), b], [plus(b, c), a]] as [V3, V3][]).map(([v, r], i) => <Kante key={i} von={v} bis={plus(v, r)} farbe={i < 3 ? F.violett : i === 3 || i === 6 ? F.gelb : F.blau} />)}
        {sp === 0 && <Schild pos={[0, 3, 0]}>Die drei Vektoren liegen in einer Ebene.</Schild>}
      </>}
    </Stage3D>
  );
}

const komp = (n: string, start: V3, wenn?: (p: any) => boolean) => ['x', 'y', 'z'].map((k, i) => ({ typ: 'regler' as const, key: n + k, label: `${n}: ${k}`, min: -4, max: 4, schritt: 0.5, start: start[i], wenn }));
const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'op', label: 'Rechenart', start: 'plus', optionen: [{ wert: 'plus', label: 'Summe a + b' }, { wert: 'kreuz', label: 'Kreuzprodukt a × b' }, { wert: 'spat', label: 'Spatprodukt (a × b) · c' }] },
    ...komp('a', [3, 0, 1]), ...komp('b', [0, 3, 1]), ...komp('c', [1, 1, 3], (p) => p.op === 'spat'),
  ],
  werte: (p) => {
    const [a, b, c] = lies(p), kr = kreuz(a, b), s = plus(a, b), sp = skalar(kr, c), m: Messwert[] = [{ label: '|a|', wert: laenge(a) }, { label: '|b|', wert: laenge(b) }];
    if (p.op === 'plus') return [...m, { label: 'a + b', wert: tripel(s) }, { label: '|a + b|', wert: laenge(s) }];
    m.push({ label: 'a × b', wert: tripel(kr) }, { label: 'Fläche |a × b|', wert: laenge(kr) });
    if (p.op === 'kreuz') { const L = Math.hypot(...kr); if (L > GRENZE) m.push({ label: 'Pfeil a × b verkürzt auf', wert: `${fmt((GRENZE / L) * 100)} %` }); m.push({ label: '(a × b) · a', wert: fmt(skalar(kr, a)) }, { label: '(a × b) · b', wert: fmt(skalar(kr, b)) }); }
    if (p.op === 'spat') m.push({ label: '(a × b) · c', wert: fmt(sp, 7) }, { label: 'Volumen', wert: fmt(Math.abs(sp), 7) }, { label: 'a, b, c bilden', wert: sp === 0 ? 'keine Basis' : sp > 0 ? 'ein Rechtssystem' : 'ein Linkssystem' });
    return m;
  },
  modell: `Das Bild ist eine perspektivische Projektion, Längen und Winkel erscheinen verzerrt. Ist a × b länger als ${GRENZE} Einheiten, wird der Pfeil verkürzt gezeichnet. Der Zahlenwert von |a × b| ist der Flächeninhalt des Parallelogramms.`,
  hilfe: 'Ziehe an den Kugeln, sie bewegen sich parallel zum Bildschirm. Ziehen daneben dreht die Szene, das Mausrad zoomt.',
  Ansicht,
};
export default sim;
