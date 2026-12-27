import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RUND, VIER, angaben, flaeche, halbeHoehe, kanten, mal, netz, plus, polytop, projiziere, schnitt, schnittName, tiefste, vielflach, type KoerperId, type Masse, type P3 } from '../../geometry/koerper';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Stage3D, useSchritt, type Blick } from '../Stage3D';
import type { Messwert, SimDefinition, SimProps } from '../types';

const NAMEN: [KoerperId, string][] = [['wuerfel', 'Würfel'], ['quader', 'Quader'], ['kugel', 'Kugel'], ['zylinder', 'Zylinder'], ['kegel', 'Kegel'], ['pyramide', 'Pyramide'], ['prisma', 'Prisma'], ['tetraeder', 'Tetraeder'], ['oktaeder', 'Oktaeder'], ['dodekaeder', 'Dodekaeder'], ['ikosaeder', 'Ikosaeder'], ['tesserakt', '4D-Würfel (Tesserakt)'], ['fuenfzeller', '4D-Tetraeder (Fünfzeller)'], ['sechzehnzeller', '4D-Oktaeder (Sechzehnzeller)']];
const FARBEN = [F.gelb, F.blau, F.gruen, F.violett, F.rot, '#e8d9a8'];
const masse = (p: any): Masse => ({ a: p.a, b: p.b, h: p.h, n: p.n });
const rund = (p: any) => RUND.has(p.koerper), vier = (p: any) => VIER.has(p.koerper), eckig = (p: any) => !rund(p) && !vier(p);

/** Ebene des Schnitts: Normale um die z-Achse geneigt, Abstand vom Nullpunkt aus der Höhe zwischen unten (−1) und oben (1) */
function ebene(p: any): { n: P3; d: number } {
  const w = (p.neigung * Math.PI) / 180, m = masse(p), o = halbeHoehe(p.koerper, m), u = tiefste(p.koerper, m), y = (o + u) / 2 + (p.hoehe * (o - u)) / 2, n: P3 = [Math.sin(w), Math.cos(w), 0]; return { n, d: n[1] * y };
}
/** Dreiecksnetz aus ebenen Vielecken */
function geometrie(fl: P3[][], farben?: string[]): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], c = new THREE.Color();
  fl.forEach((f, k) => { for (let i = 1; i < f.length - 1; i++) for (const q of [f[0], f[i], f[i + 1]]) { pos.push(...q); if (farben) { c.set(farben[k % farben.length]); col.push(c.r, c.g, c.b); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (farben) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
function useGeo(mache: () => THREE.BufferGeometry, dep: unknown[]) { const g = useMemo(mache, dep); useEffect(() => () => g.dispose(), [g]); return g; }
const strecken = (s: [P3, P3][]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s.flat(2), 3)); return g; };
function Kanten({ s, farbe = F.text }: { s: [P3, P3][]; farbe?: string }) { const g = useGeo(() => strecken(s), [s]); return <lineSegments geometry={g}><lineBasicMaterial color={farbe} /></lineSegments>; }

/** Netz von Zylinder und Kegel: Der Mantel biegt sich auf, die Kreise klappen weg. Längen auf der Fläche bleiben dabei gleich. */
function rundNetz(id: KoerperId, { a: r, h }: Masse, t: number): { mantel: P3[][]; deckel: P3[][] } {
  const N = 72, kreis = (i: number) => (2 * Math.PI * i) / N;
  if (id === 'zylinder') {
    const krumm = 1 - t, ort = (i: number, y: number): P3 => { const s = r * (kreis(i) - Math.PI); if (krumm < 1e-4) return [s, y, r]; const R = r / krumm, w = s / R; return [R * Math.sin(w), y, r - R + R * Math.cos(w)]; };
    const scheibe = (oben: boolean): P3[] => Array.from({ length: N }, (_, i) => { const w = kreis(i), tief = r - r * Math.cos(w), auf = (t * Math.PI) / 2, v = oben ? 1 : -1; return [r * Math.sin(w), v * (h / 2 + tief * Math.sin(auf)), r - tief * Math.cos(auf)]; });
    return { mantel: Array.from({ length: N }, (_, i) => [ort(i, -h / 2), ort(i + 1, -h / 2), ort(i + 1, h / 2), ort(i, h / 2)]), deckel: [scheibe(true), scheibe(false)] };
  }
  const s = Math.hypot(r, h), sin0 = r / s, w0 = Math.asin(sin0), sinT = sin0 + (1 - sin0) * t, wT = Math.asin(Math.min(1, sinT)), voll = (2 * Math.PI * sin0) / sinT, spitze: P3 = [0, h / 2, 0], dreh = wT - w0;
  // Die vordere Mantellinie bleibt liegen, der Rest biegt sich um sie herum auf
  const ort = (i: number): P3 => { const f = (i / N - 0.5) * voll, x = s * sinT * Math.sin(f), y = -s * Math.cos(wT), z = s * sinT * Math.cos(f), c = Math.cos(dreh), q = Math.sin(dreh); return plus(spitze, [x, y * c - z * q, y * q + z * c]); };
  const B = plus(spitze, mal([0, -Math.cos(w0), Math.sin(w0)], s)), auf = t * (Math.PI / 2 + w0);
  return { mantel: Array.from({ length: N }, (_, i) => [spitze, ort(i), ort(i + 1)]), deckel: [Array.from({ length: N }, (_, i) => { const w = kreis(i), tief = r - r * Math.cos(w); return plus(B, [r * Math.sin(w), -tief * Math.sin(auf), -tief * Math.cos(auf)]); })] };
}

function Szene({ p, laeuft }: { p: any; laeuft: boolean }) {
  const id = p.koerper as KoerperId, m = masse(p), g = useRef<THREE.Group>(null), gl = useThree((s) => s.gl), key = JSON.stringify([id, p.a, p.b, p.h, p.n]), auf = p.netz > 0 && id !== 'kugel', geteilt = !auf && eckig(p) && p.zerlegt > 0;
  useEffect(() => { gl.localClippingEnabled = true; }, [gl]);
  // Nur der ruhende Körper dreht sich. Beim Schneiden und Aufklappen stört die Drehung.
  useSchritt(laeuft, (dt) => { if (!g.current) return; if (auf || p.schnitt) g.current.rotation.y *= 0.9; else g.current.rotation.y = (g.current.rotation.y + dt * 0.25) % (2 * Math.PI); });
  const k = useMemo(() => vielflach(id, m), [key]);
  const teile = useMemo((): { fl: P3[][]; bunt: boolean; rand: [P3, P3][] } => {
    const umriss = (fl: P3[][]) => fl.flatMap((f) => f.map((q, i): [P3, P3] => [q, f[(i + 1) % f.length]]));
    if (k) {
      if (geteilt) { const fl = k.flaechen.flatMap((f) => { const e = f.map((i) => k.ecken[i]), s = mal(e.reduce(plus, [0, 0, 0]), (p.zerlegt * 0.9) / e.length), q = e.map((v) => plus(v, s)); return [q, ...q.map((v, i) => [s, q[(i + 1) % q.length], v] as P3[])]; }); return { fl, bunt: true, rand: umriss(fl) }; }
      const fl = netz(k, auf ? p.netz : 0); return { fl, bunt: true, rand: auf ? umriss(fl) : kanten(k).map(([a, b]) => [k.ecken[a], k.ecken[b]]) };
    }
    const r = rundNetz(id, m, auf ? p.netz : 0), letzte = r.mantel[r.mantel.length - 1];
    return { fl: [...r.mantel, ...r.deckel], bunt: false, rand: [...umriss(r.deckel), ...(auf ? [...r.mantel.map((f): [P3, P3] => (id === 'zylinder' ? [f[0], f[1]] : [f[1], f[2]])), ...(id === 'zylinder' ? r.mantel.map((f): [P3, P3] => [f[2], f[3]]) : []), ...(id === 'zylinder' ? [[r.mantel[0][0], r.mantel[0][3]], [letzte[1], letzte[2]]] as [P3, P3][] : [[letzte[0], r.mantel[0][1]], [letzte[0], letzte[2]]] as [P3, P3][])] : [])] };
  }, [k, key, auf, geteilt, p.netz, p.zerlegt]);
  // Bei zerlegten Körpern gehört zu jeder Fläche eine Pyramide in derselben Farbe
  const farben = useMemo(() => { if (!k) return undefined; if (!geteilt) return teile.fl.map((_, i) => FARBEN[i % FARBEN.length]); return k.flaechen.flatMap((f, i) => Array(f.length + 1).fill(FARBEN[i % FARBEN.length]) as string[]); }, [k, geteilt, teile]);
  const geo = useGeo(() => (id === 'kugel' ? new THREE.SphereGeometry(m.a, 64, 40) : geometrie(teile.fl, farben)), [teile, farben, key]);
  const E = ebene(p), S = useMemo(() => (p.schnitt && !auf && !geteilt ? schnitt(id, m, E.n, E.d) : []), [key, p.schnitt, auf, geteilt, p.hoehe, p.neigung]);
  const unten = useMemo(() => new THREE.Plane(), []), oben = useMemo(() => new THREE.Plane(), []), sgeo = useGeo(() => geometrie(S.length > 2 ? [S] : []), [S]), srand = useMemo(() => S.map((q, i): [P3, P3] => [q, S[(i + 1) % S.length]]), [S]);
  const zeigeSchnitt = p.schnitt && !auf && !geteilt;
  // Schnittebenen gelten im Raum, der Körper dreht sich aber mit seiner Gruppe
  useFrame(() => { if (!g.current) return; g.current.updateMatrixWorld(); const n = new THREE.Vector3(...E.n); unten.set(n.clone().negate(), E.d + 1e-4).applyMatrix4(g.current.matrixWorld); oben.set(n, -E.d).applyMatrix4(g.current.matrixWorld); });
  const stoff = (durch: boolean, planes?: THREE.Plane[]) => <meshStandardMaterial vertexColors={!!farben} color={farben ? '#ffffff' : F.gelb} roughness={0.62} metalness={0.04} side={THREE.DoubleSide} transparent={durch} opacity={durch ? 0.16 : 1} depthWrite={!durch} polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} clippingPlanes={planes ?? null} key={`${durch}-${!!farben}-${!!planes}`} />;
  return (
    <group ref={g}>
      {zeigeSchnitt ? <><mesh geometry={geo}>{stoff(false, [unten])}</mesh><mesh geometry={geo}>{stoff(true, [oben])}</mesh>
        <mesh geometry={sgeo}><meshBasicMaterial color={F.text} side={THREE.DoubleSide} transparent opacity={0.92} /></mesh>{S.length > 1 && <Kanten s={srand} farbe={F.rot} />}</>
        : <mesh geometry={geo}>{stoff(false)}</mesh>}
      {p.kanten && <Kanten s={teile.rand} />}
    </group>
  );
}

function Vierdim({ p, laeuft }: { p: any; laeuft: boolean }) {
  const { ecken, kanten: K } = useMemo(() => polytop(p.koerper, p.a), [p.koerper, p.a]), w = useRef(0.5), geo = useGeo(() => strecken(K.map(() => [[0, 0, 0], [0, 0, 0]])), [K]), kugeln = useRef<THREE.InstancedMesh>(null), M = useMemo(() => new THREE.Matrix4(), []), farbe = useMemo(() => new THREE.Color(), []);
  useEffect(() => { geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(K.length * 6), 3)); }, [geo, K]);
  useSchritt(laeuft, (dt) => {
    w.current += dt * 0.45; const P = ecken.map((e) => projiziere(e, w.current, p.a)), tiefe = ecken.map((e) => (Math.sin(w.current) * e[0] + Math.cos(w.current) * e[3]) / p.a), pos = geo.attributes.position as THREE.BufferAttribute, col = geo.attributes.color as THREE.BufferAttribute;
    // Farbe zeigt die Lage in der vierten Richtung: gelb nah, blau fern
    const ton = (t: number) => farbe.set(F.blau).lerp(new THREE.Color(F.gelb), Math.min(1, Math.max(0, t + 0.5)));
    K.forEach(([a, b], i) => { [a, b].forEach((q, j) => { pos.setXYZ(2 * i + j, ...P[q]); if (col) { const c = ton(tiefe[q]); col.setXYZ(2 * i + j, c.r, c.g, c.b); } }); }); pos.needsUpdate = true; if (col) col.needsUpdate = true;
    P.forEach((q, i) => { M.setPosition(...q); kugeln.current?.setMatrixAt(i, M); kugeln.current?.setColorAt(i, ton(tiefe[i])); }); if (kugeln.current) { kugeln.current.instanceMatrix.needsUpdate = true; if (kugeln.current.instanceColor) kugeln.current.instanceColor.needsUpdate = true; }
  });
  return <><lineSegments geometry={geo} frustumCulled={false}><lineBasicMaterial vertexColors /></lineSegments><instancedMesh ref={kugeln} args={[undefined, undefined, ecken.length]} frustumCulled={false}><sphereGeometry args={[p.a * 0.045, 16, 12]} /><meshBasicMaterial /></instancedMesh></>;
}

/** Größter Abstand eines Punktes von der Mitte, auch für das ganz aufgeklappte Netz */
function ausdehnung(p: any, auf: boolean): number {
  const id = p.koerper as KoerperId, m = masse(p), k = vielflach(id, m); if (vier(p)) return m.a * 1.7; if (id === 'kugel') return m.a * 1.1;
  if (k) return 0.92 * Math.max(...(auf ? netz(k, 1).flat() : k.ecken).map((q) => Math.hypot(...q))) + 0.2;
  const r = rundNetz(id, m, auf ? 1 : 0); return 0.92 * Math.max(...[...r.mantel, ...r.deckel].flat().map((q) => Math.hypot(...q))) + 0.2;
}

function Ansicht({ p, laeuft }: SimProps) {
  // Abstand der Kamera aus der wirklichen Ausdehnung, in Stufen, damit das Bild beim Schieben nicht springt
  const auf = p.netz > 0 && p.koerper !== 'kugel', e = useMemo(() => Math.ceil(ausdehnung(p, auf) * 2) / 2 * 2.5, [p.koerper, p.a, p.b, p.h, p.n, auf]);
  const blicke = useMemo((): Blick[] => [{ name: 'Schräg', pos: !auf ? [e * 0.62, e * 0.55, e * 0.85] : rund(p) ? [e * 0.3, e * 0.3, e] : [e * 0.25, e * 0.95, e * 0.5] }, { name: 'Von vorn', pos: [0, 0, e * 1.2] }, { name: 'Von oben', pos: [0, e * 1.25, 0.01] }, { name: 'Von unten', pos: [0, -e * 1.25, 0.01] }], [e, auf, p.koerper]);
  const name = NAMEN.find(([i]) => i === p.koerper)![1];
  return <Stage3D key={`${p.koerper}-${p.netz > 0}`} blicke={blicke} beschreibung={`${name}${p.netz > 0 && p.koerper !== 'kugel' && !vier(p) ? ', zum Netz aufgeklappt' : ''}${p.schnitt && !vier(p) ? ', von einer Ebene geschnitten' : ''}. Ziehen dreht die Ansicht.`}>{vier(p) ? <Vierdim p={p} laeuft={laeuft} /> : <Szene p={p} laeuft={laeuft} />}</Stage3D>;
}

const ca = (v: number) => { const g = Math.abs(Number(v.toFixed(3)) - v) < 1e-9; return `${g ? '' : '≈ '}${fmt(v, 4)}`; };
export function messwerte(p: any): Messwert[] {
  const id = p.koerper as KoerperId, m = masse(p);
  if (VIER.has(id)) { const { ecken, kanten: K } = polytop(id, 1), [f, z, zn] = id === 'tesserakt' ? [24, 8, 'Würfel'] : id === 'fuenfzeller' ? [10, 5, 'Tetraeder'] : [32, 16, 'Tetraeder']; return [{ label: 'Ecken', wert: String(ecken.length) }, { label: 'Kanten', wert: String(K.length) }, { label: 'Flächen', wert: String(f) }, { label: 'Zellen', wert: `${z} ${zn}` }, { label: 'E − K + F − Z', wert: String(ecken.length - K.length + Number(f) - Number(z)) }]; }
  const A = angaben(id, m)!, r: Messwert[] = [{ label: 'Volumen', wert: ca(A.V) }, { label: `V = ${A.formelV}`, wert: '' }, { label: 'Oberfläche', wert: ca(A.O) }, { label: `O = ${A.formelO}`, wert: '' }];
  if (A.E !== undefined) r.push({ label: 'Ecken', wert: String(A.E) }, { label: 'Kanten', wert: String(A.K) }, { label: 'Flächen', wert: String(A.F) }, { label: 'E − K + F', wert: String(A.E - A.K! + A.F!) });
  if (p.schnitt && !p.netz && !p.zerlegt) { const E = ebene(p), S = schnitt(id, m, E.n, E.d), rand = RUND.has(id) && S.some((q) => Math.abs(Math.abs(q[1]) - m.h / 2) < 1e-6), genau = id === 'kugel' ? Math.PI * Math.max(0, m.a ** 2 - E.d ** 2) : RUND.has(id) && !p.neigung ? Math.PI * (id === 'zylinder' ? m.a : (m.a * (m.h / 2 - E.d)) / m.h) ** 2 : S.length > 2 ? flaeche(S) : 0; r.push({ label: 'Schnittfigur', wert: genau < 1e-9 ? 'nur Berührung' : schnittName(id, S, !p.neigung, rand) }, { label: 'Schnittfläche', wert: ca(genau) }); }
  return r;
}

const wert = (key: string, label: string, min: number, max: number, start: number, wenn?: (p: any) => boolean) => ({ typ: 'regler' as const, key, label, min, max, schritt: 0.1, start, wenn });
const sim: SimDefinition = {
  params: [
    { typ: 'auswahl', key: 'koerper', label: 'Körper', start: 'wuerfel', optionen: NAMEN.map(([wert, label]) => ({ wert, label })) },
    { ...wert('a', 'Kante a', 0.5, 4, 2), name: (p: any) => (rund(p) ? 'Radius r' : 'Kante a') },
    wert('b', 'Kante b', 0.5, 4, 2, (p) => p.koerper === 'quader'), wert('h', 'Höhe h', 0.5, 5, 2.5, (p) => ['quader', 'zylinder', 'kegel', 'pyramide', 'prisma'].includes(p.koerper)),
    { typ: 'regler', key: 'n', label: 'Ecken der Grundfläche', min: 3, max: 8, schritt: 1, start: 4, wenn: (p) => ['pyramide', 'prisma'].includes(p.koerper) },
    { typ: 'regler', key: 'netz', label: 'Netz auffalten', min: 0, max: 1, schritt: 0.01, start: 0, zeige: (v) => `${Math.round(v * 100)} %`, wenn: (p) => !vier(p) && p.koerper !== 'kugel' },
    { typ: 'regler', key: 'zerlegt', label: 'In Pyramiden zerlegen', min: 0, max: 1, schritt: 0.01, start: 0, zeige: (v) => `${Math.round(v * 100)} %`, hinweis: 'Zu jeder Fläche gehört eine Pyramide mit der Spitze in der Mitte.', wenn: (p) => eckig(p) && !p.netz },
    { typ: 'schalter', key: 'schnitt', label: 'Mit einer Ebene schneiden', start: false, wenn: (p) => !vier(p) && !p.zerlegt && (!p.netz || p.koerper === 'kugel') },
    { typ: 'regler', key: 'hoehe', label: 'Lage der Ebene', min: -1, max: 1, schritt: 0.02, start: 0, zeige: (v) => (v === 0 ? 'Mitte' : `${fmt(v * 100)} %`), wenn: (p) => p.schnitt && !vier(p) && !p.zerlegt && (!p.netz || p.koerper === 'kugel') },
    { typ: 'regler', key: 'neigung', label: 'Neigung der Ebene', min: 0, max: 80, schritt: 1, start: 0, einheit: '°', wenn: (p) => p.schnitt && !vier(p) && !p.zerlegt && (!p.netz || p.koerper === 'kugel') },
    { typ: 'schalter', key: 'kanten', label: 'Kanten zeigen', start: true, wenn: (p) => !vier(p) },
  ],
  werte: messwerte,
  modell: 'Längen sind Einheiten ohne Maß. Runde Körper sind für das Bild aus vielen kleinen ebenen Stücken gebaut, ihr Volumen und ihre Oberfläche folgen aus der Formel. Schräge Schnitte runder Körper sind auf vier Stellen genähert. Eine Kugel hat kein ebenes Netz. Vom 4D-Körper siehst du nur den Schatten in unserem Raum, darum ändern sich dort Längen und Winkel.',
  hilfe: 'Ziehen dreht, das Mausrad zoomt, mit der rechten Taste verschiebst du. Pause hält die Drehung an.',
  Ansicht,
};
export default sim;
