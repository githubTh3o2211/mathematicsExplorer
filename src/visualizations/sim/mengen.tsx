import { useRef } from 'react';
import { inWorten } from '../../mathe/zahlen';
import { zufall } from '../../mathe/statistik';
import { Canvas2D, F, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';

type Ort = [number, number];
interface Rahmen { x: number; y: number; w: number; h: number }
interface Platz { id: string; art: 'a' | 'b'; x: number; y: number; r: number; weg?: boolean; mehr?: boolean }

const BILD: Record<number, Ort[]> = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]] };
const FARBE = { a: F.gelb, b: F.blau };

/** k Zehnerfelder (2 mal 5) so groß wie möglich im Rahmen */
function zehnerfelder(k: number, r: Rahmen) {
  let best = { c: 0, sp: 1, ze: k };
  for (let sp = 1; sp <= k; sp++) { const ze = Math.ceil(k / sp), c = Math.min(r.w / (sp * 5.4), r.h / (ze * 2.4), 88); if (c > best.c + 0.01) best = { c, sp, ze }; }
  const { c, sp, ze } = best, felder: Rahmen[] = [], orte: Ort[] = [];
  for (let i = 0; i < k; i++) {
    const x = r.x + r.w / 2 + ((i % sp) - (sp - 1) / 2) * 5.4 * c - 2.5 * c, y = r.y + r.h / 2 + (Math.floor(i / sp) - (ze - 1) / 2) * 2.4 * c - c;
    felder.push({ x, y, w: 5 * c, h: 2 * c });
    for (let j = 0; j < 10; j++) orte.push([x + ((j % 5) + 0.5) * c, y + (Math.floor(j / 5) + 0.5) * c]);
  }
  return { felder, orte, r: c * 0.4, c };
}
/** Bis 6 ein Würfelbild, darüber Fünfer und ein Rest */
const gruppen = (n: number) => (n === 0 ? [] : n <= 6 ? [n] : [...Array(Math.floor(n / 5)).fill(5), ...(n % 5 ? [n % 5] : [])] as number[]);
function wuerfel(g: number[], r: Rahmen) {
  let s = 0, sp = 1; const k = Math.max(g.length, 1);
  for (let i = 1; i <= k; i++) { const t = Math.min(r.w / i, r.h / Math.ceil(k / i), 190); if (t > s + 0.01) { s = t; sp = i; } }
  const ze = Math.ceil(k / sp), felder: Rahmen[] = [], orte: Ort[] = [], c = (s * 0.8) / 3;
  g.forEach((n, i) => {
    const x = r.x + r.w / 2 + ((i % sp) - sp / 2) * s + s * 0.05, y = r.y + r.h / 2 + (Math.floor(i / sp) - ze / 2) * s + s * 0.05;
    felder.push({ x, y, w: s * 0.9, h: s * 0.9 });
    for (const [u, v] of BILD[n]) orte.push([x + s * 0.05 + (u + 0.5) * c, y + s * 0.05 + (v + 0.5) * c]);
  });
  return { felder, orte, r: Math.min(c * 0.42, 34) };
}
function bunt(platz: number, r: Rahmen, saat: number) {
  const sp = Math.max(1, Math.round(Math.sqrt((platz * r.w) / r.h))), ze = Math.ceil(platz / sp), cx = r.w / sp, cy = r.h / ze, z = zufall(saat), plaetze = Array.from({ length: sp * ze }, (_, i) => i);
  for (let i = plaetze.length - 1; i > 0; i--) { const j = Math.floor(z() * (i + 1)); [plaetze[i], plaetze[j]] = [plaetze[j], plaetze[i]]; }
  const rad = Math.min(cx, cy) * 0.36, orte = plaetze.map((q) => [r.x + ((q % sp) + 0.5 + (z() - 0.5) * Math.max(0, 1 - (2.1 * rad) / cx)) * cx, r.y + (Math.floor(q / sp) + 0.5 + (z() - 0.5) * Math.max(0, 1 - (2.1 * rad) / cy)) * cy] as Ort);
  return { felder: [] as Rahmen[], orte, r: rad };
}

function plaettchen(ctx: Ctx, x: number, y: number, r: number, farbe: string, alpha = 1) {
  ctx.globalAlpha = alpha; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = farbe; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, 7); ctx.strokeStyle = 'rgb(7 22 28 / 0.22)'; ctx.lineWidth = Math.max(1.5, r * 0.09); ctx.stroke(); ctx.globalAlpha = 1;
}
const gross = (ctx: Ctx, s: string, x: number, y: number, px: number, farbe: string = F.text) => { ctx.font = schrift(px, 660); ctx.textAlign = 'center'; ctx.fillStyle = farbe; ctx.fillText(s, x, y); };

function Ansicht({ p, setze, neustart }: SimProps) {
  const orte = useRef(new Map<string, Ort>()), bild = useRef<{ plaetze: Platz[]; stapel: Platz[]; feld: Rahmen } | null>(null), zug = useRef<{ id: string; neu: boolean; art: 'a' | 'b'; x: number; y: number; x0: number; y0: number; weit: boolean } | null>(null);
  const a: number = p.a, b: number = p.modus === 'zaehlen' ? 0 : p.modus === 'minus' ? Math.min(p.a, p.b) : p.b;

  const plane = (w: number, h: number) => {
    const schmal = w < 560, rand = schmal ? 62 : 110, oben = schmal ? 92 : 108, unten = innerWidth <= 620 ? 12 : 64, feld: Rahmen = { x: 14, y: oben, w: w - rand - 26, h: h - oben - unten };
    const plaetze: Platz[] = [], felder: Rahmen[] = [], R = schmal ? 21 : 32;
    const lege = (n: { orte: Ort[]; r: number; felder: Rahmen[] }, art: 'a' | 'b', anzahl: number, ab = 0) => { for (let i = 0; i < anzahl; i++) { const o = n.orte[ab + i]; plaetze.push({ id: art + i, art, x: o[0], y: o[1], r: n.r }); } };
    if (p.modus === 'vergleichen') {
      const halb = { ...feld, h: feld.h / 2 - 8 }, zwei = { ...halb, y: feld.y + feld.h / 2 + 8 };
      const g = [gruppen(a), gruppen(b)], k = Math.max(a, b) > 10 ? 2 : 1;
      [halb, zwei].forEach((r, i) => { const n = [a, b][i], q = p.anordnung === 'zehnerfeld' ? zehnerfelder(k, r) : p.anordnung === 'wuerfel' ? wuerfel(g[i], r) : bunt(20, r, neustart * 2 + i); lege(q, i ? 'b' : 'a', n); felder.push(...q.felder); });
      const m = Math.min(a, b); for (const q of plaetze) q.mehr = Number(q.id.slice(1)) >= m;
    } else {
      const summe = p.modus === 'plus' ? a + b : a;
      if (p.anordnung === 'zehnerfeld') { const q = zehnerfelder(Math.max(summe > 10 || p.modus !== 'plus' ? 2 : 1, Math.ceil(summe / 10)), feld); lege(q, 'a', a); if (p.modus === 'plus') lege(q, 'b', b, a); felder.push(...q.felder); }
      else if (p.anordnung === 'wuerfel') { const q = wuerfel(p.modus === 'plus' ? [...gruppen(a), ...gruppen(b)] : gruppen(a), feld); lege(q, 'a', a); if (p.modus === 'plus') lege(q, 'b', b, a); felder.push(...q.felder); }
      else if (p.modus === 'plus') { const l = { ...feld, w: feld.w / 2 - 8 }, r = { ...l, x: feld.x + feld.w / 2 + 8 }; lege(bunt(20, l, neustart * 2), 'a', a); lege(bunt(20, r, neustart * 2 + 1), 'b', b); }
      else lege(bunt(20, feld, neustart * 2), 'a', a);
      if (p.modus === 'minus') for (const q of plaetze) q.weg = Number(q.id.slice(1)) >= a - b;
    }
    const sx = w - rand / 2 - 6, zweiStapel = p.modus === 'plus' || p.modus === 'vergleichen', my = feld.y + feld.h / 2;
    const stapel: Platz[] = zweiStapel ? [{ id: 'neu', art: 'a', x: sx, y: my - feld.h / 4, r: R }, { id: 'neu', art: 'b', x: sx, y: my + feld.h / 4, r: R }] : [{ id: 'neu', art: 'a', x: sx, y: my, r: R }];
    return { plaetze, stapel, felder, feld };
  };
  const mehr = (art: 'a' | 'b', d: number) => setze({ [art]: Math.max(0, Math.min(20, p[art] + d)) });

  return (
    <Canvas2D laeuft beschreibung={`Plättchen: ${a}${p.modus === 'zaehlen' ? '' : ` und ${p.b}`}`}
      onZeiger={(art, x, y) => {
        const s = bild.current; if (!s) return;
        if (art === 'down') {
          const treffer = [...s.plaetze, ...s.stapel].find((q) => Math.hypot(q.x - x, q.y - y) < Math.max(q.r, 20));
          if (treffer) zug.current = { id: treffer.id, neu: treffer.id === 'neu', art: treffer.art, x, y, x0: x, y0: y, weit: false };
        } else if (!zug.current) return;
        else if (art === 'move') { zug.current.x = x; zug.current.y = y; if (Math.hypot(x - zug.current.x0, y - zug.current.y0) > 8) zug.current.weit = true; }
        else {
          const z = zug.current, f = s.feld, drin = x > f.x && x < f.x + f.w && y > f.y - 20 && y < f.y + f.h + 20; zug.current = null;
          if (z.neu) { if (!z.weit || drin) { if (z.weit && p[z.art] < 20) orte.current.set(z.art + p[z.art], [x, y]); mehr(z.art, 1); } }
          else if (p.modus === 'minus') { if (!z.weit || !drin) setze({ b: Math.max(0, Math.min(a, b + (Number(z.id.slice(1)) >= a - b ? -1 : 1))) }); }
          else if (!z.weit || !drin) mehr(z.art, -1);
        }
      }}
      zeichne={(ctx, w, h, dt) => {
        const s = plane(w, h); bild.current = s; const m = orte.current, k = 1 - Math.exp(-dt * 9), z = zug.current, mx = (w - (w < 560 ? 0 : 90)) / 2, px = w < 560 ? 34 : 46;
        for (const f of s.felder) {
          ctx.strokeStyle = F.linie; ctx.lineWidth = 2; ctx.fillStyle = 'rgb(19 48 58 / 0.7)'; ctx.beginPath(); ctx.roundRect(f.x, f.y, f.w, f.h, p.anordnung === 'wuerfel' ? 16 : 8); ctx.fill(); ctx.stroke();
          if (p.anordnung === 'zehnerfeld') { const c = f.w / 5; ctx.beginPath(); for (let i = 1; i < 5; i++) { ctx.moveTo(f.x + i * c, f.y); ctx.lineTo(f.x + i * c, f.y + f.h); } ctx.moveTo(f.x, f.y + c); ctx.lineTo(f.x + f.w, f.y + c); ctx.stroke(); }
        }
        const da = new Set<string>();
        for (const q of s.plaetze) {
          da.add(q.id);
          const start = s.stapel.find((t) => t.art === q.art) ?? s.stapel[0], o = m.get(q.id) ?? (m.size ? [start.x, start.y] as Ort : [q.x, q.y] as Ort), gezogen = z && !z.neu && z.weit && z.id === q.id;
          const n: Ort = gezogen ? [z.x, z.y] : [o[0] + (q.x - o[0]) * k, o[1] + (q.y - o[1]) * k]; m.set(q.id, n);
          plaettchen(ctx, n[0], n[1], q.r, FARBE[q.art], q.weg ? 0.28 : 1);
          if (q.mehr && a !== b) { ctx.beginPath(); ctx.arc(n[0], n[1], q.r + 3, 0, 7); ctx.strokeStyle = F.gruen; ctx.lineWidth = 3.5; ctx.stroke(); }
          if (q.weg) { const t = q.r * 0.6; ctx.strokeStyle = F.rot; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(n[0] - t, n[1] - t); ctx.lineTo(n[0] + t, n[1] + t); ctx.moveTo(n[0] + t, n[1] - t); ctx.lineTo(n[0] - t, n[1] + t); ctx.stroke(); }
        }
        for (const id of m.keys()) if (!da.has(id)) m.delete(id);
        for (const t of s.stapel) { for (let i = 2; i >= 0; i--) plaettchen(ctx, t.x, t.y + i * 5, t.r, FARBE[t.art], i ? 0.45 : 1); gross(ctx, '+', t.x, t.y + t.r * 0.42, t.r * 1.25, F.grund); }
        if (z?.neu && z.weit) plaettchen(ctx, z.x, z.y, s.plaetze[0]?.r ?? 24, FARBE[z.art], 0.9);

        if (p.modus === 'zaehlen') { gross(ctx, String(a), mx, 54, px + 6, F.gelb); gross(ctx, inWorten(a), mx, 84, 18, F.leise); }
        else if (p.modus === 'vergleichen') { gross(ctx, `${a} ${a > b ? '>' : a < b ? '<' : '='} ${b}`, mx, 52, px); gross(ctx, a === b ? 'Es sind gleich viele.' : `${Math.max(a, b)} ist ${Math.abs(a - b)} mehr als ${Math.min(a, b)}.`, mx, 82, 17, F.leise); }
        else if (p.modus === 'plus') {
          gross(ctx, `${a} + ${b} = ${a + b}`, mx, 52, px); const rest = 10 - (a % 10);
          if (a % 10 && b > rest) gross(ctx, `Erst bis ${a + rest}: ${a} + ${rest} + ${b - rest}`, mx, 82, 17, F.leise);
        } else { gross(ctx, `${a} − ${b} = ${a - b}`, mx, 52, px); gross(ctx, p.b > a ? `Es liegen nur ${a}. Mehr kannst du nicht wegnehmen.` : b ? `${b} weg, ${a - b} bleiben.` : 'Tippe Plättchen an und nimm sie weg.', mx, 82, w < 560 ? 14 : 17, p.b > a ? F.rot : F.leise); }
      }} />
  );
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'modus', label: 'Das machen wir', start: 'zaehlen', optionen: [{ wert: 'zaehlen', label: 'Zählen' }, { wert: 'vergleichen', label: 'Vergleichen' }, { wert: 'plus', label: 'Plus: zusammenlegen' }, { wert: 'minus', label: 'Minus: wegnehmen' }] },
    { typ: 'regler', key: 'a', label: 'Gelb', name: (p) => (p.modus === 'zaehlen' ? 'Plättchen' : 'Gelbe Plättchen'), min: 0, max: 20, schritt: 1, start: 7 },
    { typ: 'regler', key: 'b', label: 'Blau', name: (p) => (p.modus === 'minus' ? 'Wegnehmen' : 'Blaue Plättchen'), min: 0, max: 20, schritt: 1, start: 5, wenn: (p) => p.modus !== 'zaehlen' },
    { typ: 'auswahl', key: 'anordnung', label: 'So liegen sie', start: 'zehnerfeld', optionen: [{ wert: 'zehnerfeld', label: 'Im Zehnerfeld' }, { wert: 'wuerfel', label: 'Wie auf dem Würfel' }, { wert: 'bunt', label: 'Durcheinander' }] },
  ],
  werte: (p) => {
    const a = p.a, b = p.b;
    if (p.modus === 'zaehlen') return [{ label: 'Anzahl', wert: String(a) }, { label: 'Zehner und Einer', wert: `${Math.floor(a / 10)} Z ${a % 10} E` }];
    if (p.modus === 'vergleichen') return [{ label: 'Vergleich', wert: `${a} ${a > b ? '>' : a < b ? '<' : '='} ${b}` }, { label: 'Unterschied', wert: String(Math.abs(a - b)) }];
    if (p.modus === 'plus') return [{ label: 'Zusammen', wert: `${a} + ${b} = ${a + b}` }, { label: 'Tauschaufgabe', wert: `${b} + ${a} = ${a + b}` }];
    return b > a ? [{ label: 'Rest', wert: 'geht nicht' }] : [{ label: 'Rest', wert: `${a} − ${b} = ${a - b}` }, { label: 'Probe', wert: `${a - b} + ${b} = ${a}` }];
  },
  modell: 'Ein Plättchen steht für ein Ding, egal für welches. Beim Umordnen bleibt die Anzahl gleich.',
  hilfe: 'Tippe auf den Stapel mit dem Plus oder ziehe ein Plättchen auf das Feld. Tippst du ein Plättchen an, kommt es weg.',
  Ansicht,
};
export default sim;
