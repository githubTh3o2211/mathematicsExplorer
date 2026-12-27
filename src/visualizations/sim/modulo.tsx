import { useRef } from 'react';
import { erweiterterEuklid, ggt, mod } from '../../mathe/zahlen';
import { Canvas2D, F, kreis, pfeil, schrift, type Ctx } from '../Canvas2D';
import type { Messwert, SimDefinition, SimProps } from '../types';
import { fuss } from './binomial';

const lies = (p: any) => { const m = Number(p.m); return { m, k: Number(p.k), a: mod(Number(p.start), m), mal: p.ansicht === 'multiplikation' }; };

function Ansicht({ p, setze }: SimProps) {
  const { m, k, a, mal } = lies(p), lage = useRef({ x: 0, y: 0, r: 1 }), zieht = useRef(false);
  const zeichne = (ctx: Ctx, w: number, h: number) => {
    const eng = w < 590, o = eng ? 62 : 14, u = h - (eng ? fuss(w) : 14), r = Math.min(w / 2 - 34, (u - o) / 2 - 28), cx = eng || w < 760 ? w / 2 : w * 0.56, cy = (o + u) / 2, W = (i: number) => (2 * Math.PI * i) / m - Math.PI / 2, X = (i: number, q = r) => cx + q * Math.cos(W(i)), Y = (i: number, q = r) => cy + q * Math.sin(W(i));
    lage.current = { x: cx, y: cy, r }; const pr = m <= 40 ? 5.5 : m <= 100 ? 3 : 2, innen = r - pr - 2;
    ctx.strokeStyle = F.linie; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
    if (mal) {
      ctx.strokeStyle = F.blau; ctx.lineWidth = m > 80 ? 1 : 1.6; ctx.globalAlpha = m > 80 ? 0.6 : 0.8;
      for (let i = 0; i < m; i++) { const j = mod(i * k, m); if (i === j) continue; if (m <= 24) pfeil(ctx, X(i, innen), Y(i, innen), X(j, innen), Y(j, innen), F.blau, 1.6); else { ctx.beginPath(); ctx.moveTo(X(i), Y(i)); ctx.lineTo(X(j), Y(j)); ctx.stroke(); } }
      ctx.globalAlpha = 1; const j = mod(a * k, m); if (j !== a) pfeil(ctx, X(a, innen), Y(a, innen), X(j, innen), Y(j, innen), F.gelb, 4);
    } else if (mod(k, m)) {
      ctx.globalAlpha = 0.75; const n = m / ggt(k, m);
      for (let i = 1; i < n; i++) { const x = mod(a + i * k, m), y = mod(x + k, m); if (m <= 40) pfeil(ctx, X(x, innen), Y(x, innen), X(y, innen), Y(y, innen), F.blau, 1.8); else { ctx.strokeStyle = F.blau; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(X(x), Y(x)); ctx.lineTo(X(y), Y(y)); ctx.stroke(); } }
      ctx.globalAlpha = 1; pfeil(ctx, X(a, innen), Y(a, innen), X(a + k, innen), Y(a + k, innen), F.gelb, 4);
    }
    const g = ggt(k, m) || m, ziel = mal ? mod(a * k, m) : mod(a + k, m), dichte = Math.max(1, ...[1, 2, 5, 10, 20, 50].filter((d) => (2 * Math.PI * (r + 18)) / (m / d) < 27).map((d) => ({ 1: 2, 2: 5, 5: 10, 10: 20, 20: 50, 50: 100 } as Record<number, number>)[d]));
    for (let i = 0; i < m; i++) {
      const drin = mal || mod(i - a, g) === 0, haupt = i === a || i === ziel; kreis(ctx, X(i), Y(i), haupt ? Math.max(7, pr) : pr, i === a ? F.gelb : i === ziel ? F.gruen : drin ? F.text : '#48707c');
      if (haupt || (i % dichte === 0 && (m - i >= dichte || i === 0) && [a, ziel].every((q) => { const d = Math.abs(i - q); return Math.min(d, m - d) * 2 * Math.PI * (r + 18) / m > 25; }))) { ctx.font = schrift(14, haupt ? 720 : 520); ctx.textAlign = 'center'; ctx.fillStyle = i === a ? F.gelb : i === ziel ? F.gruen : drin ? F.text : F.leise; ctx.fillText(String(i), X(i, r + 19), Y(i, r + 19) + 5); }
    }
    ctx.textAlign = 'left'; ctx.font = schrift(eng ? 18 : 20, 660); ctx.fillStyle = F.text; const t = mal ? `${k} · ${a} = ${k * a}` : `${a} + ${k} = ${a + k}`, q = `${mal ? k * a : a + k} ≡ ${ziel}  (mod ${m})`;
    ctx.fillText(t, 14, 30); ctx.fillStyle = F.gruen; if (eng) { const b = ctx.measureText(t).width; ctx.fillText(q, 14 + b + 18 > w - 170 ? 14 : 14 + b + 18, 14 + b + 18 > w - 170 ? 53 : 30); } else ctx.fillText(q, 14, 57);
  };
  const waehle = (x: number, y: number) => { const l = lage.current, i = mod(Math.round(((Math.atan2(y - l.y, x - l.x) + Math.PI / 2) / (2 * Math.PI)) * m), m); if (i !== Number(p.start)) setze({ start: i }); };
  return <Canvas2D laeuft={false} zeichne={zeichne} beschreibung={mal ? `Kreis mit ${m} Punkten. Von jeder Zahl i führt eine Sehne zu ${k} mal i modulo ${m}.` : `Kreis mit ${m} Punkten und Sprüngen der Weite ${k}`}
    onZeiger={(art, x, y) => { const l = lage.current; if (art === 'down') zieht.current = Math.abs(Math.hypot(x - l.x, y - l.y) - l.r) < 34; if (art === 'up') zieht.current = false; else if (zieht.current) waehle(x, y); }} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'ansicht', label: 'Rechnung', start: 'addition', optionen: [{ wert: 'addition', label: 'Immer k weiterzählen' }, { wert: 'multiplikation', label: 'Jede Zahl mal k' }] },
    { typ: 'regler', key: 'm', label: 'Modul m', min: 2, max: 200, schritt: 1, start: 12 },
    { typ: 'regler', key: 'k', label: 'k', min: 0, max: 20, schritt: 1, start: 2, name: (p) => (p.ansicht === 'multiplikation' ? 'Faktor k' : 'Schrittweite k') },
    { typ: 'regler', key: 'start', label: 'Betrachtete Zahl', min: 0, max: 199, schritt: 1, start: 7, hinweis: 'Ab m wird der Rest genommen' },
  ],
  werte: (p) => {
    const { m, k, a, mal } = lies(p), g = ggt(k, m) || m;
    if (!mal) return [{ label: `${a} + ${k} mod ${m}`, wert: String(mod(a + k, m)) }, { label: 'ggT(k, m)', wert: String(g) }, { label: 'Erreichte Reste m/ggT', wert: String(m / g) }, { label: 'Zurück am Start nach', wert: `${m / g} ${m / g === 1 ? 'Schritt' : 'Schritten'}` }];
    const r: Messwert[] = [{ label: `${k} · ${a} mod ${m}`, wert: String(mod(a * k, m)) }, { label: 'ggT(k, m)', wert: String(g) }];
    return [...r, { label: 'Kehrwert von k modulo m', wert: g === 1 ? String(mod(erweiterterEuklid(mod(k, m), m).s, m)) : 'gibt es nicht' }, { label: 'Zahlen, die liegen bleiben', wert: String(ggt(k - 1, m) || m) }];
  },
  modell: 'Jeder Punkt steht für eine ganze Restklasse: alle Zahlen mit demselben Rest bei Division durch m. Bei großem m sind nur einige Punkte beschriftet und Pfeilspitzen weggelassen. Die runden Bögen bei vielen Sehnen sind Hüllkurven, gezeichnet sind nur gerade Strecken.',
  hilfe: 'Ziehe am Kreis, um die betrachtete Zahl zu ändern. Gelb: Start, grün: Ergebnis.',
  Ansicht,
};
export default sim;
