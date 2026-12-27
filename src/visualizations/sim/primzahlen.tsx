import { useEffect, useMemo, useRef, useState } from 'react';
import { istPrim, primfaktoren, primzahlenBis } from '../../mathe/zahlen';
import { fmt } from '../../utils/format';
import { Canvas2D, F, schrift } from '../Canvas2D';
import { Ebene, type Stift } from '../Ebene';
import type { SimDefinition, SimProps } from '../types';

const FARBEN = [F.rot, F.blau, F.gruen, F.violett];
/** Ulam-Spirale: Platz der Zahl n, die 1 liegt in der Mitte (0, 0), y zeigt nach oben */
export function spiralplatz(n: number): [number, number] {
  if (n === 1) return [0, 0];
  const r = Math.ceil((Math.sqrt(n) - 1) / 2), s = 2 * r, d = (2 * r + 1) ** 2 - n;
  if (d < s) return [r - d, -r];
  if (d < 2 * s) return [-r, -r + (d - s)];
  if (d < 3 * s) return [-r + (d - 2 * s), r];
  return [r, r - (d - 3 * s)];
}
const dauer = (k: number) => (k < 4 ? 2.4 : 0.7);

function Sieb({ n, laeuft, neustart, melde }: { n: number; laeuft: boolean; neustart: number; melde: SimProps['melde'] }) {
  const t = useRef(0), klein = useRef<Uint8Array>(new Uint8Array()), prims = useMemo(() => primzahlenBis(Math.floor(Math.sqrt(n))), [n]), [wahl, setWahl] = useState<number | null>(null), raster = useRef({ x: 0, y: 0, c: 1, sp: 10 });
  // Kleinster Primteiler jeder Zahl als Nummer der Primzahl, 0 heißt: wird nie gestrichen
  useMemo(() => { const a = new Uint8Array(n + 1); prims.forEach((p, i) => { for (let k = p * p; k <= n; k += p) if (!a[k]) a[k] = i + 1; }); klein.current = a; }, [n, prims]);
  useEffect(() => { t.current = 0; setWahl(null); }, [n, neustart]);
  const zahl = useMemo(() => primzahlenBis(n).length, [n]);
  return <Canvas2D laeuft={laeuft} beschreibung={`Sieb des Eratosthenes bis ${n}`}
    onZeiger={(art, x, y) => { if (art !== 'down') return; const r = raster.current, u = Math.floor((x - r.x) / r.c), v = Math.floor((y - r.y) / r.c), z = v * r.sp + u + 1; setWahl(u >= 0 && u < r.sp && z >= 1 && z <= n ? z : null); }}
    zeichne={(ctx, w, h, dt) => {
      t.current += dt; let k = 0, rest = t.current - 0.6; while (k < prims.length && rest > dauer(k)) { rest -= dauer(k); k++; }
      const p = prims[k], fertig = k >= prims.length, anteil = fertig || rest < 0 ? 0 : rest / dauer(k), bis = fertig ? 0 : p * p + (n - p * p) * Math.min(1, anteil * 1.15), oben = 60, unten = innerWidth <= 620 ? 10 : 62, H = h - oben - unten, W = w - 24;
      let sp = 10; if (n > 100 || W / 10 < 24) { sp = Math.max(10, Math.round(Math.sqrt((n * W) / H) / 10) * 10); while (Math.min(W / sp, H / Math.ceil(n / sp)) < Math.min(W / (sp + 10), H / Math.ceil(n / (sp + 10)))) sp += 10; } 
      const c = Math.min(W / sp, H / Math.ceil(n / sp), 54), x0 = (w - sp * c) / 2, y0 = oben + (H - Math.ceil(n / sp) * c) / 2; raster.current = { x: x0, y: y0, c, sp };
      ctx.textAlign = 'center'; const a = klein.current; ctx.font = schrift(Math.min(19, Math.max(13, c * 0.42)), 620); let uebrig = 0;
      for (let z = 1; z <= n; z++) {
        const x = x0 + ((z - 1) % sp) * c, y = y0 + Math.floor((z - 1) / sp) * c, i = a[z], weg = z === 1 || (i > 0 && (i - 1 < k || (i - 1 === k && z <= bis))), prim = z > 1 && !i && (fertig || z <= (prims[k - 1] ?? 0) || (!fertig && z === p && rest > 0)), jetzt = !fertig && rest > 0 && z % p === 0 && z >= p * p && Math.abs(z - bis) < Math.max(p, n / 60);
        if (!weg) uebrig++; const f = i ? FARBEN[Math.min(i - 1, 3)] : F.leise, l = Math.max(0.4, c * 0.05);
        ctx.fillStyle = prim ? F.gelb : weg ? (z === 1 ? 'rgb(19 48 58 / 0.5)' : `${f}${jetzt ? 'cc' : '3d'}`) : '#24505e'; ctx.fillRect(x + l, y + l, c - 2 * l, c - 2 * l);
        if (c >= 24) { ctx.fillStyle = prim ? F.grund : weg ? F.leise : F.text; ctx.fillText(String(z), x + c / 2, y + c / 2 + 6); if (weg && z > 1) { ctx.strokeStyle = f; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x + c * 0.18, y + c * 0.82); ctx.lineTo(x + c * 0.82, y + c * 0.18); ctx.stroke(); } }
        if (z === wahl) { ctx.strokeStyle = F.text; ctx.lineWidth = 3; ctx.strokeRect(x + 1, y + 1, c - 2, c - 2); }
      }
      const s = fertig ? `Fertig: ${fmt(zahl, 6)} Primzahlen bis ${n}` : rest < 0 ? 'Die 1 ist keine Primzahl.' : `Vielfache von ${p} streichen, ab ${p}² = ${p * p}`;
      ctx.font = schrift(w < 560 ? 18 : 24, 640); ctx.fillStyle = fertig ? F.gelb : F.text; ctx.fillText(s, w / 2, 38);
      melde([{ label: 'Noch nicht gestrichen', wert: String(uebrig) }, ...(wahl ? [{ label: `Zahl ${wahl}`, wert: wahl === 1 ? 'keine Primzahl' : istPrim(wahl) ? 'Primzahl' : primfaktoren(wahl).map(([q, e]) => Array(e).fill(q).join(' · ')).join(' · ') }] : [])]);
    }} />;
}

function Spirale({ n, laeuft, neustart, melde }: { n: number; laeuft: boolean; neustart: number; melde: SimProps['melde'] }) {
  const t = useRef(0), bild = useRef<{ c: HTMLCanvasElement; k: string; bis: number } | null>(null), prims = useMemo(() => new Set(primzahlenBis(n)), [n]); useEffect(() => { t.current = 0; }, [n, neustart]);
  return <Canvas2D laeuft={laeuft} beschreibung={`Ulam-Spirale bis ${n}, Primzahlen leuchten`} zeichne={(ctx, w, h, dt) => {
    t.current = Math.min(1, t.current + dt / 5); const unten = innerWidth <= 620 ? 8 : 58, seite = Math.ceil(Math.sqrt(n)) | 1, S = Math.min(w - 16, h - unten - 16), c = S / seite, dpr = Math.min(2, devicePixelRatio || 1), k = `${n}|${S}|${dpr}`, bis = Math.max(1, Math.floor(n * t.current ** 1.6));
    // Fertige Felder bleiben auf einer eigenen Fläche stehen, sonst wären es bis zu 20 000 Rechtecke je Bild
    if (!bild.current || bild.current.k !== k || bild.current.bis > bis) { const q = document.createElement('canvas'); q.width = q.height = Math.max(1, Math.round(S * dpr)); bild.current = { c: q, k, bis: 0 }; }
    const b = bild.current, g = b.c.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.textAlign = 'center'; g.font = schrift(Math.min(20, Math.max(13, c * 0.4)), 620);
    for (let z = b.bis + 1; z <= bis; z++) { const [u, v] = spiralplatz(z), x = S / 2 + (u - 0.5) * c, y = S / 2 - (v + 0.5) * c, pr = prims.has(z), l = c > 8 ? 1 : 0; g.fillStyle = pr ? F.gelb : c > 8 ? F.flaeche : 'rgb(19 48 58 / 0.6)'; g.fillRect(x + l, y + l, c - 2 * l, c - 2 * l); if (c >= 24) { g.fillStyle = pr ? F.grund : F.leise; g.fillText(String(z), x + c / 2, y + c / 2 + 6); } }
    b.bis = bis; ctx.drawImage(b.c, (w - S) / 2, 8, S, S); melde([{ label: 'Gelegt bis', wert: String(bis) }]);
  }} />;
}

function Anzahl({ n }: { n: number }) {
  const prims = useMemo(() => primzahlenBis(n), [n]);
  const zeichne = (s: Stift) => {
    const { ctx } = s; s.achsen({ x: 'x', y: 'Anzahl' });
    s.kurve((x) => (x > 1.6 ? x / Math.log(x) : NaN), F.blau, 2.6, 2, n);
    ctx.beginPath(); ctx.moveTo(s.X(0), s.Y(0)); prims.forEach((p, i) => { ctx.lineTo(s.X(p), s.Y(i)); ctx.lineTo(s.X(p), s.Y(i + 1)); }); ctx.lineTo(s.X(n), s.Y(prims.length)); ctx.strokeStyle = F.gelb; ctx.lineWidth = 2.6; ctx.stroke();
    s.text('π(x)', n, prims.length, F.gelb, -8, -12, 18, 'right'); s.text('x / ln x', n, n / Math.log(n), F.blau, -8, 26, 18, 'right');
  };
  return <Ebene gleich={false} feld={{ x: [-n * 0.07, n * 1.03], y: [-prims.length * 0.18, prims.length * 1.12] }} zeichne={zeichne} beschreibung={`Anzahl der Primzahlen bis ${n} als Treppe, dazu x durch ln x`} />;
}

const N = (p: any) => Math.max(50, Math.min(20000, Math.round(p.n)));
function Ansicht({ p, laeuft, neustart, melde }: SimProps) {
  const n = N(p); useEffect(() => { if (p.ansicht === 'anzahl') melde([]); }, [p.ansicht]);
  return p.ansicht === 'spirale' ? <Spirale n={n} laeuft={laeuft} neustart={neustart} melde={melde} /> : p.ansicht === 'anzahl' ? <Anzahl n={n} /> : <Sieb n={n} laeuft={laeuft} neustart={neustart} melde={melde} />;
}

const sim: SimDefinition = {
  params: [
    { typ: 'auswahl', key: 'ansicht', label: 'Ansicht', start: 'sieb', optionen: [{ wert: 'sieb', label: 'Sieb des Eratosthenes' }, { wert: 'spirale', label: 'Ulam-Spirale' }, { wert: 'anzahl', label: 'Wie viele gibt es?' }] },
    { typ: 'regler', key: 'n', label: 'Zahlen bis', min: 50, max: 20000, schritt: 1, start: 100, zeige: String },
  ],
  werte: (p) => { const n = N(p), k = primzahlenBis(n).length, l = n / Math.log(n); return [{ label: `Primzahlen bis ${n}`, wert: String(k) }, { label: 'Anteil', wert: `${Number.isInteger((100000 * k) / n) ? '' : '≈ '}${fmt((100 * k) / n)} %` }, ...(p.ansicht === 'anzahl' ? [{ label: 'n / ln n', wert: `≈ ${fmt(l, 4)}` }, { label: 'π(n) : (n / ln n)', wert: `≈ ${fmt(k / l, 4)}` }] : [])]; },
  modell: 'Das Sieb ist exakt: Es genügt, die Vielfachen aller Primzahlen bis √n zu streichen. x / ln x ist nur eine Näherung. Dass das Verhältnis gegen 1 geht, sagt der Primzahlsatz.',
  hilfe: 'Zahlen antippen zeigt ihre Zerlegung. „Zurücksetzen“ startet das Sieb neu.',
  Ansicht,
};
export default sim;
