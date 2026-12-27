import { useMemo } from 'react';
import { Bruch, br } from '../../mathe/bruch';
import { loeseSystem } from '../../mathe/matrix';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Pfeil, Schild, Stage3D, type Blick } from '../Stage3D';
import type { Messwert, SimDefinition, SimProps } from '../types';
import { mitDezimal } from './lgs';
import { wurzelText } from './vektor2d';
import { Achsen, Flaeche, Griff, Kante, kreuz, plus, skalar, szene, type V3 } from './vektor3d';

type B3 = [Bruch, Bruch, Bruch];
const R = 5;
const exakt = (v: V3) => v.map((c) => Bruch.lies(String(c))) as B3;
const punktB = (a: B3, b: B3) => a.reduce((s, c, i) => s.plus(c.mal(b[i])), br(0));
const zahl = (b: Bruch) => b.text().replace('-', '−');
const tripel = (v: B3) => `(${v.map(zahl).join(' | ')})`;
const wert = (v: B3) => v.map((c) => c.wert()) as V3;

/** |z| / √q exakt und gerundet */
const abstandText = (z: Bruch, q: Bruch) => { const w = z.mal(z).durch(q), t = wurzelText(w); return /^\d+$/.test(t) ? t : `${t} ≈ ${fmt(Math.sqrt(w.wert()), 4)}`; };

/** Gerade x = p + t·u und Ebene n·x = d */
export function geradeEbene(p: V3, u: V3, n: V3, d: number) {
  const P = exakt(p), U = exakt(u), N = exakt(n), D = Bruch.lies(String(d)), nu = punktB(N, U), rest = D.minus(punktB(N, P)), q = punktB(N, N);
  if (nu.istNull) return { art: rest.istNull ? 'enthalten' as const : 'parallel' as const, rest, q };
  const t = rest.durch(nu);
  return { art: 'schnitt' as const, t, s: P.map((c, i) => c.plus(t.mal(U[i]))) as B3, winkel: (Math.asin(Math.min(1, Math.abs(nu.wert()) / Math.sqrt(q.wert() * punktB(U, U).wert()))) * 180) / Math.PI, rest, q };
}
/** Ebenen n·x = d und m·x = e */
export function zweiEbenen(n: V3, d: number, m: V3, e: number) {
  const N = exakt(n), M = exakt(m), l = loeseSystem([N, M], [Bruch.lies(String(d)), Bruch.lies(String(e))]), r = kreuz(n, m), par = r.every((c) => c === 0);
  if (!par) return { art: 'schnitt' as const, punkt: l.loesung as B3, richtung: r, winkel: (Math.acos(Math.min(1, Math.abs(skalar(n, m)) / Math.sqrt(skalar(n, n) * skalar(m, m)))) * 180) / Math.PI };
  // m = k·n: Abstand der Ebenen |e/k − d| / |n|
  const i = n.findIndex((c) => c !== 0), k = M[i].durch(N[i]);
  return { art: l.art === 'keine' ? 'parallel' as const : 'gleich' as const, diff: Bruch.lies(String(e)).durch(k).minus(Bruch.lies(String(d))), q: punktB(N, N) };
}
export function lotfuss(p: V3, n: V3, d: number) { const P = exakt(p), N = exakt(n), q = punktB(N, N), rest = punktB(N, P).minus(Bruch.lies(String(d))), k = rest.durch(q); return { fuss: P.map((c, i) => c.minus(k.mal(N[i]))) as B3, rest, q }; }

/** Schnitt der Ebene mit dem Würfel [−R, R]³. Liegt sie außerhalb, ein Quadrat um den Punkt, der dem Ursprung am nächsten ist */
export function ausschnitt(n: V3, d: number, r = R): V3[] {
  const q = skalar(n, n), o = n.map((c) => (c * d) / q) as V3, h: V3 = Math.abs(n[2]) < 0.9 * Math.sqrt(q) ? [0, 0, 1] : [1, 0, 0], u0 = kreuz(n, h), ul = Math.hypot(...u0), u = u0.map((c) => c / ul) as V3, v0 = kreuz(n, u), vl = Math.hypot(...v0), v = v0.map((c) => c / vl) as V3, ecken: V3[] = [];
  for (let k = 0; k < 3; k++) for (const s of [-r, r]) for (const t of [-r, r]) {
    if (Math.abs(n[k]) < 1e-9) continue;
    const e: V3 = [0, 0, 0], i = (k + 1) % 3, j = (k + 2) % 3; e[i] = s; e[j] = t; e[k] = (d - n[i] * s - n[j] * t) / n[k];
    if (Math.abs(e[k]) <= r + 1e-9 && !ecken.some((a) => Math.hypot(a[0] - e[0], a[1] - e[1], a[2] - e[2]) < 1e-6)) ecken.push(e);
  }
  if (ecken.length < 3) return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => plus(plus(o, u, 3 * a), v, 3 * b));
  const m = ecken.reduce((s, e) => plus(s, e, 1 / ecken.length), [0, 0, 0] as V3), w = (e: V3) => { const x = plus(e, m, -1); return Math.atan2(skalar(x, v), skalar(x, u)); };
  return ecken.sort((a, b) => w(a) - w(b));
}

const lies = (p: any) => { const v = (n: string) => ['x', 'y', 'z'].map((k) => Number(p[n + k])) as V3; return { P: v('p'), u: v('u'), n: v('n'), m: v('m'), d: Number(p.d), e: Number(p.e) }; };
const null3 = (v: V3) => v.every((c) => c === 0);
const BLICKE: Blick[] = [{ name: 'Schräg', pos: [8.5, 7, 15] }, { name: 'Von oben', pos: [0, 16, 0.01] }, { name: 'Von vorn', pos: [0, 1, 16] }, { name: 'Von der Seite', pos: [16, 1, 0] }];

function EbeneBild({ n, d, farbe, name }: { n: V3; d: number; farbe: string; name: string }) {
  const e = useMemo(() => ausschnitt(n, d), [JSON.stringify(n), d]), m = e.reduce((s, x) => plus(s, x, 1 / e.length), [0, 0, 0] as V3), L = Math.hypot(...n), oben = e.reduce((a, b) => (b[2] > a[2] ? b : a));
  return <><Flaeche ecken={e} farbe={farbe} deckung={0.3} />{e.map((v, i) => <Kante key={i} von={v} bis={e[(i + 1) % e.length]} farbe={farbe} />)}<Pfeil von={szene(m)} richtung={szene(n.map((c) => (c / L) * 1.8) as V3)} farbe={farbe} dicke={0.045} /><Schild pos={szene(plus(m, n, 2.2 / L))}>{name === 'E' ? 'n' : 'm'}</Schild><Schild pos={szene(plus(oben, m, 0).map((c, i) => c * 0.86 + m[i] * 0.14) as V3)}>{name}</Schild></>;
}
function Gerade({ p, r, farbe, name }: { p: V3; r: V3; farbe: string; name?: string }) {
  const L = Math.hypot(...r), k = 7.5 / L, nah = -skalar(p, r) / (L * L), m = plus(p, r, nah);
  return <><Kante von={plus(m, r, -k)} bis={plus(m, r, k)} farbe={farbe} dicke={0.045} />{name && <Schild pos={szene(plus(plus(m, r, k * 0.75), [0, 0, 0.45]))}>{name}</Schild>}</>;
}
const Punkt = ({ v, farbe, name }: { v: V3; farbe: string; name: string }) => <><mesh position={szene(v)}><sphereGeometry args={[0.16, 24, 16]} /><meshBasicMaterial color={farbe} /></mesh><Schild pos={szene(plus(v, [0, 0, 0.5]))}>{name}</Schild></>;

function Ansicht({ p, setze }: SimProps) {
  const { P, u, n, m, d, e } = lies(p), modus = p.modus, okN = !null3(n), okM = !null3(m), okU = !null3(u);
  const zug = (v: V3) => { const r = v.map((w) => Math.max(-4, Math.min(4, Math.round(w * 2) / 2)) || 0); setze({ px: r[0], py: r[1], pz: r[2] }); };
  const ge = modus === 'gerade-ebene' && okN && okU ? geradeEbene(P, u, n, d) : null, zw = modus === 'zwei-ebenen' && okN && okM ? zweiEbenen(n, d, m, e) : null, lf = modus === 'punkt-ebene' && okN ? lotfuss(P, n, d) : null;
  return (
    <Stage3D blicke={BLICKE} beschreibung="Geraden und Ebenen im Raum mit Schnittpunkt, Schnittgerade oder Lot">
      <Achsen l={R} />
      {okN && <EbeneBild n={n} d={d} farbe={F.blau} name="E" />}
      {modus === 'zwei-ebenen' && okM && <EbeneBild n={m} d={e} farbe={F.violett} name="F" />}
      {zw?.art === 'schnitt' && <Gerade p={wert(zw.punkt)} r={zw.richtung} farbe={F.gruen} name="Schnittgerade" />}
      {modus !== 'zwei-ebenen' && <><Griff pos={P} farbe={F.gelb} onZug={zug} /><Schild pos={szene(plus(P, [-0.5, 0, 0.4]))}>P</Schild></>}
      {modus === 'gerade-ebene' && okU && <><Gerade p={P} r={u} farbe={F.gelb} /><Pfeil von={szene(P)} richtung={szene(u)} farbe={F.rot} dicke={0.065} /><Schild pos={szene(plus(plus(P, u), [0, 0, 0.35]))}>u</Schild></>}
      {ge?.art === 'schnitt' && <Punkt v={wert(ge.s)} farbe={F.gruen} name="S" />}
      {lf && !lf.rest.istNull && <><Kante von={P} bis={wert(lf.fuss)} farbe={F.gruen} dicke={0.045} /><Punkt v={wert(lf.fuss)} farbe={F.gruen} name="L" /></>}
      {(!okN || (modus === 'zwei-ebenen' && !okM)) && <Schild pos={[0, 3, 0]}>Der Normalenvektor darf nicht null sein.</Schild>}
      {modus === 'gerade-ebene' && !okU && <Schild pos={[0, 2.3, 0]}>Der Richtungsvektor darf nicht null sein.</Schild>}
    </Stage3D>
  );
}

const gl = (n: V3, d: number) => { let t = ''; n.forEach((c, i) => { if (c) t += `${t ? (c < 0 ? ' − ' : ' + ') : c < 0 ? '−' : ''}${Math.abs(c) === 1 ? '' : fmt(Math.abs(c))}${'xyz'[i]}`; }); return `${t || '0'} = ${fmt(d)}`; };
const komp = (n: string, art: string, r: number, start: V3, wenn: (p: any) => boolean) => ['x', 'y', 'z'].map((k, i) => ({ typ: 'regler' as const, key: n + k, label: `${art} ${n === 'p' ? 'P' : n}: ${k}`, min: -r, max: r, schritt: n === 'p' ? 0.5 : 1, start: start[i], wenn }));
const zwei = (p: any) => p.modus === 'zwei-ebenen';
const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'modus', label: 'Lage untersuchen', start: 'gerade-ebene', optionen: [{ wert: 'gerade-ebene', label: 'Gerade und Ebene' }, { wert: 'zwei-ebenen', label: 'Zwei Ebenen' }, { wert: 'punkt-ebene', label: 'Punkt und Ebene' }] },
    ...komp('p', 'Punkt', 4, [0, 0, 3], (p) => !zwei(p)), ...komp('u', 'Richtung', 3, [1, 1, -2], (p) => p.modus === 'gerade-ebene'), ...komp('n', 'Normale', 3, [1, 1, 2], () => true),
    { typ: 'regler', key: 'd', label: 'd in n · x = d', min: -8, max: 8, schritt: 0.5, start: 2 },
    ...komp('m', 'Normale', 3, [1, -1, 1], zwei),
    { typ: 'regler', key: 'e', label: 'e in m · x = e', min: -8, max: 8, schritt: 0.5, start: 0, wenn: zwei },
  ],
  werte: (p) => {
    const { P, u, n, m, d, e } = lies(p), w: Messwert[] = [{ label: 'Ebene E', wert: gl(n, d) }];
    if (p.modus === 'zwei-ebenen') w.push({ label: 'Ebene F', wert: gl(m, e) });
    if (null3(n) || (zwei(p) && null3(m)) || (p.modus === 'gerade-ebene' && null3(u))) return [...w, { label: 'Lage', wert: 'nicht erklärt' }];
    if (p.modus === 'punkt-ebene') { const l = lotfuss(P, n, d); return [...w, { label: 'Lotfußpunkt L', wert: tripel(l.fuss) }, { label: 'Abstand', wert: abstandText(l.rest, l.q) }]; }
    if (zwei(p)) {
      const z = zweiEbenen(n, d, m, e);
      if (z.art === 'schnitt') return [...w, { label: 'Lage', wert: 'Schnittgerade' }, { label: 'Punkt darauf', wert: tripel(z.punkt) }, { label: 'Richtung n × m', wert: tripel(exakt(z.richtung)) }, { label: 'Schnittwinkel', wert: `≈ ${fmt(z.winkel, 4)}°` }];
      return [...w, { label: 'Lage', wert: z.art === 'gleich' ? 'dieselbe Ebene' : 'parallel' }, { label: 'Abstand', wert: abstandText(z.diff, z.q) }];
    }
    const g = geradeEbene(P, u, n, d);
    if (g.art === 'schnitt') return [...w, { label: 'Lage', wert: 'ein Schnittpunkt' }, { label: 't', wert: mitDezimal(g.t) }, { label: 'Schnittpunkt S', wert: tripel(g.s) }, { label: 'Winkel', wert: `≈ ${fmt(g.winkel, 4)}°` }];
    return [...w, { label: 'Lage', wert: g.art === 'enthalten' ? 'Gerade liegt in E' : 'parallel' }, { label: 'Abstand', wert: abstandText(g.rest, g.q) }];
  },
  modell: 'Ebenen und Geraden sind unendlich groß. Gezeichnet ist nur der Teil in der Nähe des Ursprungs, die Normalenvektoren haben im Bild immer die gleiche Länge. Punkte und Abstände sind exakt gerechnet, Winkel gerundet.',
  hilfe: 'Ziehe am Punkt P oder ändere die Regler. Ziehen daneben dreht die Szene, das Mausrad zoomt.',
  Ansicht,
};
export default sim;
