import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Canvas2D, F, linie, schrift } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';

type P = [number, number];
const FARBE: Record<string, string> = { gelb: F.gelb, blau: F.blau, rot: F.rot, gruen: F.gruen };
/** Halber Schmetterling als Anfang, damit gleich etwas zu sehen ist. Spalte und Zeile links oben von der Mitte. */
const ANFANG: [number, number, string][] = [[1, 1, 'gelb'], [1, 2, 'gelb'], [2, 2, 'blau'], [3, 3, 'blau'], [3, 2, 'blau'], [4, 3, 'blau'], [4, 4, 'blau'], [2, 3, 'blau'], [3, 4, 'blau'], [4, 2, 'rot'], [2, 1, 'blau'], [3, 1, 'blau'], [1, 4, 'gelb'], [2, 5, 'gelb'], [1, -1, 'gelb'], [2, -1, 'blau'], [3, -1, 'blau'], [1, -2, 'gelb'], [2, -2, 'blau'], [3, -2, 'rot'], [2, -3, 'blau']];

/** Achsen eines regelmäßigen n-Ecks mit einer Ecke oben: Winkel in Bogenmaß, Achse k = 0 … n − 1 */
export const achsenwinkel = (n: number, k: number) => Math.PI / 2 + (k * Math.PI) / n;
/** Teil des Vielecks links von der Achse durch den Mittelpunkt */
function haelfte(ecken: P[], w: number): P[] {
  const nx = -Math.sin(w), ny = Math.cos(w), d = (q: P) => { const v = q[0] * nx + q[1] * ny; return Math.abs(v) < 1e-9 ? 0 : v; }, out: P[] = [];
  ecken.forEach((a, i) => { const b = ecken[(i + 1) % ecken.length], u = d(a), v = d(b); if (u >= 0) out.push(a); if (u * v < 0) { const t = u / (u - v); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); } });
  return out;
}

function Zeichnen({ p, neustart, melde }: SimProps) {
  // Gespeichert wird nur das Urbild: Spalte und Zeile von der Mitte aus, ohne 0. Negativ heißt links oder unten.
  const felder = useRef<Map<string, string>>(null!), raster = useRef({ x: 0, y: 0, c: 1, sp: 8, ze: 5 }), zug = useRef<'malen' | 'weg' | null>(null), zeiger = useRef<{ s: number; z: number; an: boolean }>({ s: -1, z: 1, an: false });
  const anfang = () => { felder.current = new Map(ANFANG.map(([s, z, f]) => [`${-s},${z}`, f])); };
  if (!felder.current) anfang();
  useEffect(() => { anfang(); }, [neustart]);
  const senk = p.achse !== 'waagerecht', waag = p.achse !== 'senkrecht';
  const urbild = (s: number, z: number) => `${senk ? -Math.abs(s) : s},${waag ? Math.abs(z) : z}`;
  const male = (s: number, z: number, neu: boolean) => { const k = urbild(s, z), da = [...felder.current.keys()].filter((q) => { const [u, v] = q.split(',').map(Number); return urbild(u, v) === k; }); if (neu) zug.current = da.length && felder.current.get(da[da.length - 1]) === p.farbe ? 'weg' : 'malen'; da.forEach((q) => felder.current.delete(q)); if (zug.current === 'malen') felder.current.set(k, p.farbe); };
  const taste = (e: KeyboardEvent) => {
    const c = zeiger.current, r = raster.current, d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, P>)[e.key]; c.an = true;
    const weiter = (v: number, s: number, max: number) => { let n = v + s; if (n === 0) n += s; return Math.max(-max, Math.min(max, n)); };
    if (d) { if (d[0]) c.s = weiter(c.s, d[0], r.sp); else c.z = weiter(c.z, d[1], r.ze); } else if (e.key === ' ' || e.key === 'Enter') { male(c.s, c.z, true); zug.current = null; } else return;
    e.preventDefault();
  };
  return (
    <div style={{ position: 'absolute', inset: 0 }} tabIndex={0} role="application" aria-label="Zeichenfeld. Pfeiltasten bewegen den Rahmen, Leertaste malt ein Feld aus." onKeyDown={taste}>
      <Canvas2D laeuft beschreibung="Kästchenfeld mit Spiegelachse"
        onZeiger={(art, x, y) => {
          if (art === 'up') { zug.current = null; return; } if (art === 'move' && !zug.current) return;
          const r = raster.current, u = Math.floor((x - r.x) / r.c), v = Math.floor((r.y - y) / r.c), s = u >= 0 ? u + 1 : u, z = v >= 0 ? v + 1 : v; zeiger.current.an = false;
          if (Math.abs(s) <= r.sp && Math.abs(z) <= r.ze) male(s, z, art === 'down');
        }}
        zeichne={(ctx, w, h) => {
          const unten = innerWidth <= 620 ? 8 : 62, H = h - unten - 52, W = w - 20, sp = W > H * 1.2 ? 9 : 5, ze = sp === 9 ? 5 : 6, c = Math.min(W / (2 * sp), H / (2 * ze)), x0 = w / 2, y0 = 52 + H / 2; raster.current = { x: x0, y: y0, c, sp, ze };
          const X = (s: number) => x0 + (s > 0 ? s - 1 : s) * c, Y = (z: number) => y0 - (z > 0 ? z : z + 1) * c;
          for (let s = -sp; s <= sp; s++) for (let z = -ze; z <= ze; z++) if (s && z) { ctx.fillStyle = F.flaeche; ctx.fillRect(X(s) + 1, Y(z) + 1, c - 2, c - 2); }
          const bilder = new Map<string, string>(); for (const [k, f] of felder.current) { const [s, z] = k.split(',').map(Number); for (const a of senk ? [1, -1] : [1]) for (const b of waag ? [1, -1] : [1]) bilder.set(`${s * a},${z * b}`, f); }
          for (const [k, f] of bilder) { const [s, z] = k.split(',').map(Number); if (Math.abs(s) > sp || Math.abs(z) > ze) continue; ctx.fillStyle = FARBE[f]; ctx.beginPath(); ctx.roundRect(X(s) + 1, Y(z) + 1, c - 2, c - 2, c * 0.12); ctx.fill(); }
          ctx.setLineDash([12, 8]); if (senk) linie(ctx, [[x0, y0 - ze * c - 6], [x0, y0 + ze * c + 6]], '#ffffff', 4); if (waag) linie(ctx, [[x0 - sp * c - 4, y0], [x0 + sp * c + 4, y0]], '#ffffff', 4); ctx.setLineDash([]);
          const q = zeiger.current; if (q.an) { ctx.strokeStyle = F.text; ctx.lineWidth = 3; ctx.strokeRect(X(q.s) + 2, Y(q.z) + 2, c - 4, c - 4); }
          melde([{ label: 'Spiegelachsen', wert: senk && waag ? '2' : '1' }, { label: 'Bunte Kästchen', wert: String(bilder.size) }]);
        }} />
      <div style={{ position: 'absolute', top: '0.6rem', right: '0.7rem' }}><button type="button" className="knopf klein" onClick={() => { felder.current = new Map(); }}>Alles löschen</button></div>
    </div>
  );
}

function Vieleck({ p, setze, neustart }: SimProps) {
  const n: number = p.ecken, k = Math.min(p.nr, n) - 1, w = achsenwinkel(n, k), lage = useRef({ x: 0, y: 0, R: 1 }), t = useRef(0), ecken = Array.from({ length: n }, (_, i): P => { const a = Math.PI / 2 + (i * 2 * Math.PI) / n; return [Math.cos(a), Math.sin(a)]; });
  // Bei jeder neuen Achse klappt eine Hälfte einmal hinüber und zurück
  useEffect(() => { t.current = 2.6; }, [n, k, neustart]);
  return <Canvas2D laeuft beschreibung={`Regelmäßiges ${n}-Eck mit ${n} Spiegelachsen`}
    onZeiger={(art, x, y) => { if (art !== 'down') return; const l = lage.current, a = Math.atan2(l.y - y, x - l.x), i = ((Math.round(((a - Math.PI / 2) * n) / Math.PI) % n) + n) % n; if (Math.hypot(x - l.x, y - l.y) < l.R * 1.3) { setze({ nr: i + 1 }); t.current = 2.6; } }}
    zeichne={(ctx, W, h, dt) => {
      t.current = Math.max(0, t.current - dt); const f = p.falten > 0 ? p.falten : t.current > 0 ? (1 - Math.cos((t.current / 2.6) * 2 * Math.PI)) / 2 : 0, unten = innerWidth <= 620 ? 8 : 58, H = h - unten - 58, R = Math.min(H / 2 / 1.16, W * 0.38), x = W / 2, y = 56 + H / 2; lage.current = { x, y, R };
      const pfad = (q: P[]) => { ctx.beginPath(); q.forEach(([a, b]) => ctx.lineTo(x + a * R, y - b * R)); ctx.closePath(); };
      pfad(ecken); ctx.fillStyle = F.flaeche; ctx.fill(); ctx.strokeStyle = F.leise; ctx.lineWidth = 3; ctx.stroke();
      for (let i = 0; i < n; i++) if (i !== k) { const a = achsenwinkel(n, i), c = Math.cos(a) * R * 1.12, s = Math.sin(a) * R * 1.12; ctx.setLineDash([7, 7]); linie(ctx, [[x - c, y + s], [x + c, y - s]], F.leise, 1.6); ctx.setLineDash([]); }
      const halb = haelfte(ecken, w), nx = -Math.sin(w), ny = Math.cos(w), kl = Math.cos(Math.PI * f);
      pfad(haelfte(ecken, w + Math.PI)); ctx.fillStyle = `${F.blau}88`; ctx.fill();
      pfad(halb.map(([a, b]) => { const d = a * nx + b * ny; return [a + (kl - 1) * d * nx, b + (kl - 1) * d * ny]; })); ctx.fillStyle = `${F.gelb}cc`; ctx.fill(); ctx.strokeStyle = F.gelb; ctx.lineWidth = 2; ctx.stroke();
      const c = Math.cos(w) * R * 1.16, s = Math.sin(w) * R * 1.16; linie(ctx, [[x - c, y + s], [x + c, y - s]], '#ffffff', 4.5);
      for (const [a, b] of ecken) { ctx.beginPath(); ctx.arc(x + a * R, y - b * R, 5, 0, 7); ctx.fillStyle = F.text; ctx.fill(); }
      ctx.font = schrift(W < 560 ? 19 : 25, 660); ctx.textAlign = 'center'; ctx.fillStyle = F.text; ctx.fillText(`${n} Ecken, ${n} Spiegelachsen`, W / 2, 34);
    }} />;
}

const Ansicht = (q: SimProps) => (q.p.modus === 'vieleck' ? <Vieleck {...q} /> : <Zeichnen {...q} />);
const vieleck = (p: any) => p.modus === 'vieleck';
const NAME: Record<number, string> = { 3: 'gleichseitiges Dreieck', 4: 'Quadrat' };
const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'modus', label: 'Aufgabe', start: 'zeichnen', optionen: [{ wert: 'zeichnen', label: 'Muster spiegeln' }, { wert: 'vieleck', label: 'Achsen im Vieleck' }] },
    { typ: 'auswahl', key: 'achse', label: 'Spiegelachse', start: 'senkrecht', optionen: [{ wert: 'senkrecht', label: 'Senkrecht' }, { wert: 'waagerecht', label: 'Waagerecht' }, { wert: 'beide', label: 'Beide' }], wenn: (p) => !vieleck(p) },
    { typ: 'auswahl', key: 'farbe', label: 'Malfarbe', start: 'gelb', optionen: [{ wert: 'gelb', label: 'Gelb' }, { wert: 'blau', label: 'Blau' }, { wert: 'rot', label: 'Rot' }, { wert: 'gruen', label: 'Grün' }], wenn: (p) => !vieleck(p) },
    { typ: 'regler', key: 'ecken', label: 'Ecken', min: 3, max: 12, schritt: 1, start: 5, wenn: vieleck },
    { typ: 'regler', key: 'nr', label: 'Achse Nummer', min: 1, max: 12, schritt: 1, start: 1, wenn: vieleck },
    { typ: 'regler', key: 'falten', label: 'Umklappen', min: 0, max: 1, schritt: 0.01, start: 0, zeige: (v) => `${Math.round(v * 100)} %`, wenn: vieleck },
  ],
  werte: (p) => { if (!vieleck(p)) return []; const n = p.ecken, i = Math.min(p.nr, n) - 1; return [{ label: 'Form', wert: NAME[n] ?? `regelmäßiges ${n}-Eck` }, { label: 'Spiegelachsen', wert: String(n) }, { label: 'Diese Achse geht durch', wert: n % 2 ? 'Ecke und Seitenmitte' : i % 2 ? 'zwei Seitenmitten' : 'zwei Ecken' }, { label: 'Passt nach Drehung um', wert: `${360 % n ? '≈ ' : ''}${(360 / n).toLocaleString('de-DE', { maximumFractionDigits: 1 })}°` }]; },
  modell: 'Jeder Punkt und sein Spiegelbild sind gleich weit von der Achse entfernt. So viele Achsen wie Ecken hat ein Vieleck nur, wenn es regelmäßig ist.',
  hilfe: 'Male mit Finger oder Maus Kästchen aus. Dieselbe Farbe noch einmal löscht. Im Vieleck wählst du eine Achse durch Antippen.',
  Ansicht,
};
export default sim;
