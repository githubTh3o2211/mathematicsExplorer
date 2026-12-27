import { useEffect, useMemo, useRef } from 'react';
import { mittelwert, median, modalwerte, quantil, spannweite, standardabweichung, summe, varianz } from '../../mathe/statistik';
import { fmt } from '../../utils/format';
import { Canvas2D, F, kreis, pfeil, schrift } from '../Canvas2D';
import type { Messwert, SimDefinition, SimProps } from '../types';
import { fuss, teil, useGriffe, xAchse } from './binomial';

const DATEN: Record<string, { werte: number[]; achse: [number, number]; name: string }> = {
  noten: { werte: [1, 2, 2, 3, 3, 3, 4, 4, 5], achse: [1, 6], name: 'Note' },
  ausreisser: { werte: [2, 3, 3, 4, 4, 5, 18], achse: [0, 20], name: 'Wert' },
  symmetrisch: { werte: [4, 6, 7, 8, 9, 10, 10, 11, 12, 13, 14, 16], achse: [0, 20], name: 'Wert' },
};
/** Liest „1; 2,5; 3“. Komma ist Dezimalzeichen, getrennt wird mit Semikolon oder Leerzeichen. */
export function liesDaten(s: string): number[] | string {
  const t = s.trim().split(/[;\s]+/).filter(Boolean), z = t.map((c) => Number(c.replace(',', '.').replace('−', '-'))), i = z.findIndex((v) => !Number.isFinite(v));
  if (i >= 0) return `„${t[i]}“ ist keine Zahl.`;
  if (z.length < 2) return 'Gib mindestens zwei Werte ein, getrennt durch Semikolon.';
  if (z.length > 40) return 'Höchstens 40 Werte.';
  return z.some((v) => Math.abs(v) > 1000) ? 'Nur Werte zwischen −1000 und 1000.' : z;
}
const daten = (p: any) => { const e = String(p.werte ?? '').trim() ? liesDaten(String(p.werte)) : null; return Array.isArray(e) ? e : DATEN[p.datensatz]?.werte ?? DATEN.noten.werte; };
const exakt = (v: number) => { const r = Number(v.toFixed(6)); return Math.abs(v - Number(v.toPrecision(4))) < 1e-9 ? fmt(r, 5) : `≈ ${fmt(v, 4)}`; };

function Ansicht({ p, setze }: SimProps) {
  const d = daten(p), k = d.join(';'), satz = DATEN[p.datensatz] ?? DATEN.noten;
  const vor = useRef({ satz: p.datensatz, werte: p.werte });
  // Ein neuer Datensatz verwirft die gezogenen Werte des alten.
  useEffect(() => { const v = vor.current; if (v.satz !== p.datensatz && p.werte && v.werte === p.werte) setze({ werte: '' }); vor.current = { satz: p.datensatz, werte: p.werte }; }, [p.datensatz, p.werte]);
  const w = useMemo(() => ({ m: mittelwert(d), med: median(d), q1: quantil(d, 0.25), q3: quantil(d, 0.75), s: standardabweichung(d), min: Math.min(...d), max: Math.max(...d) }), [k]);
  const u = Math.min(satz.achse[0], w.min), o = Math.max(satz.achse[1], w.max);
  const g = useGriffe((id, x) => { const n = [...d]; n[+id] = Math.max(u, Math.min(o, Math.round(x))); if (n[+id] !== d[+id]) setze({ werte: n.map((v) => String(v).replace('.', ',')).join('; ') }); });
  return <Canvas2D laeuft={false} onZeiger={g.onZeiger} beschreibung={`Datenpunkte auf einer Zahlengeraden: ${d.map((v) => fmt(v)).join(', ')}. Mittelwert ${fmt(w.m)}, Median ${fmt(w.med)}.`} zeichne={(ctx, W, H) => {
    g.neu();
    const rand = (o - u) * 0.06, unten = H - fuss(W) - (W < 590 ? 104 : 96), hoch = Math.max(...[...new Set(d)].map((v) => d.filter((c) => c === v).length)), oben = p.zeige === 'boxplot' ? 130 : 62;
    const R = Math.max(7, Math.min(p.zeige === 'streuung' ? 13 : 19, (unten - oben) / hoch / 2.3, ((W - 50) / (o - u + 2 * rand)) * 0.46));
    teil(ctx, { x: 24, y: oben, w: W - 48, h: unten - oben }, { x: [u - rand, o + rand], y: [0, 1] }, (s) => {
      const Y = s.h, stapel = new Map<number, number>();
      ctx.fillStyle = '#3f6a78'; ctx.fillRect(0, Y, s.w, 6);
      if (p.zeige === 'streuung') { ctx.fillStyle = 'rgb(147 208 140 / 0.14)'; ctx.fillRect(s.X(w.m - w.s), -8, 2 * w.s * s.ex, Y + 8); }
      const lage = d.map((v) => { const n = stapel.get(v) ?? 0; stapel.set(v, n + 1); return Y - R - 2 - n * (2 * R + 2); });
      // Eine Zeile je Punkt, damit sich die Abstandspfeile nicht verdecken
      if (p.zeige === 'streuung') { const st = Math.min(2 * R + 3, (Y - 2 * R) / d.length); d.forEach((_, i) => { lage[i] = Y - R - 3 - i * st; }); }
      if (p.zeige === 'streuung') d.forEach((v, i) => { if (Math.abs(v - w.m) * s.ex > R + 4) pfeil(ctx, s.X(w.m), lage[i], s.X(v) + Math.sign(w.m - v) * (R + 1), lage[i], 'rgb(127 208 230 / 0.75)', 2); });
      d.forEach((v, i) => { g.griff(s, String(i), v, 1 - (lage[i] / s.h), F.gelb, R - 0.5); });
      const marke = (x: number, farbe: string, t: string, zeile: number) => { s.ctx.setLineDash([6, 5]); ctx.strokeStyle = farbe; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.X(x), -7); ctx.lineTo(s.X(x), Y); ctx.stroke(); ctx.setLineDash([]); ctx.font = schrift(14, 620); const b = ctx.measureText(t).width / 2; ctx.textAlign = 'center'; ctx.fillStyle = farbe; ctx.fillText(t, Math.max(b, Math.min(s.w - b, s.X(x))), -13 - zeile * 19); };
      if (p.zeige === 'lage') marke(w.med, F.violett, `Median ${fmt(w.med, 4)}`, 1);
      if (p.zeige !== 'boxplot') marke(w.m, F.gruen, `Mittelwert ${exakt(w.m)}`, 0);
      if (p.zeige === 'streuung') { ctx.fillStyle = F.gruen; ctx.font = schrift(14, 600); ctx.textAlign = 'center'; ctx.fillText(`x̄ − s`, s.X(w.m - w.s), -13); ctx.fillText(`x̄ + s`, s.X(w.m + w.s), -13); }
      ctx.save(); ctx.translate(0, 6); xAchse(s, '', true); ctx.font = schrift(13); ctx.fillStyle = F.text; ctx.textAlign = 'right'; ctx.fillText(satz.name, s.w, Y + 40); ctx.restore();
      if (p.zeige === 'lage') {
        // Auflager: Beim Mittelwert ist der Balken im Gleichgewicht.
        const x = s.X(w.m), y = Y + 34; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 15, y + 26); ctx.lineTo(x + 15, y + 26); ctx.closePath(); ctx.fillStyle = F.gruen; ctx.fill();
        ctx.font = schrift(13); ctx.fillStyle = F.leise; ctx.textAlign = x > s.w / 2 ? 'right' : 'left'; ctx.fillText(W < 590 ? 'Gleichgewicht' : 'Hier ist der Balken im Gleichgewicht.', x + (x > s.w / 2 ? -22 : 22), y + 20);
      }
      if (p.zeige === 'boxplot') {
        const y = -62, X = s.X, h = 21; ctx.lineWidth = 2.5; ctx.strokeStyle = F.blau; ctx.fillStyle = 'rgb(127 208 230 / 0.2)';
        ctx.fillRect(X(w.q1), y - h, X(w.q3) - X(w.q1), 2 * h); ctx.strokeRect(X(w.q1), y - h, X(w.q3) - X(w.q1), 2 * h);
        ctx.beginPath(); for (const [a, b] of [[w.min, w.q1], [w.q3, w.max]]) { ctx.moveTo(X(a), y); ctx.lineTo(X(b), y); } for (const e of [w.min, w.max]) { ctx.moveTo(X(e), y - 12); ctx.lineTo(X(e), y + 12); } ctx.stroke();
        ctx.strokeStyle = F.violett; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(X(w.med), y - h); ctx.lineTo(X(w.med), y + h); ctx.stroke();
        ctx.setLineDash([3, 6]); ctx.strokeStyle = 'rgb(169 192 194 / 0.55)'; ctx.lineWidth = 1.3; ctx.beginPath(); for (const e of [w.min, w.q1, w.med, w.q3, w.max]) { ctx.moveTo(X(e), y + h + 3); ctx.lineTo(X(e), Y); } ctx.stroke(); ctx.setLineDash([]);
        kreis(ctx, X(w.m), y, 4.5, F.gruen);
        ctx.font = schrift(13, 580); ctx.textAlign = 'center'; let frei = -1e9;
        for (const [x, t] of [[w.min, 'Min'], [w.q1, 'Q₁'], [w.med, 'Median'], [w.q3, 'Q₃'], [w.max, 'Max']] as [number, string][]) { const b = ctx.measureText(t).width / 2 + 4, tief = X(x) - b < frei; ctx.fillStyle = t === 'Median' ? F.violett : F.text; ctx.fillText(t, Math.max(b, Math.min(s.w - b, X(x))), tief ? y + h + 17 : y - h - 8); if (!tief) frei = X(x) + b; }
      }
    });
  }} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'datensatz', label: 'Datensatz', start: 'noten', optionen: [{ wert: 'noten', label: 'Noten einer Lerngruppe' }, { wert: 'ausreisser', label: 'Mit Ausreißer' }, { wert: 'symmetrisch', label: 'Symmetrisch' }] },
    { typ: 'auswahl', key: 'zeige', label: 'Zeige', start: 'lage', optionen: [{ wert: 'lage', label: 'Mittelwert und Median' }, { wert: 'streuung', label: 'Streuung' }, { wert: 'boxplot', label: 'Boxplot' }] },
    { typ: 'eingabe', key: 'werte', label: 'Eigene Werte', start: '', leer: true, hinweis: 'Zum Beispiel 2; 3,5; 7. Leer: der Datensatz oben.', pruefe: (s) => { const d = liesDaten(s); return Array.isArray(d) ? null : d; } },
  ],
  werte: (p) => {
    const d = daten(p), m = mittelwert(d), mo = modalwerte(d), n = d.length, l = summe(d.filter((v) => v < m).map((v) => m - v));
    const lage: Messwert[] = [{ label: 'Anzahl', wert: String(n) }, { label: 'Mittelwert', wert: exakt(m) }, { label: 'Median', wert: exakt(median(d)) }];
    if (p.zeige === 'lage') return [...lage, { label: 'Modalwert', wert: mo.length ? mo.map((v) => fmt(v, 5)).join('; ') : 'keiner' }, { label: 'Abstände links, Summe', wert: exakt(l) }, { label: 'Abstände rechts, Summe', wert: exakt(l) }];
    if (p.zeige === 'streuung') return [...lage.slice(0, 2), { label: 'Varianz (÷ n)', wert: exakt(varianz(d)) }, { label: 'Standardabweichung s', wert: exakt(standardabweichung(d)) }, { label: 'mit ÷ (n − 1)', wert: exakt(standardabweichung(d, true)) }, { label: 'Spannweite', wert: exakt(spannweite(d)) }];
    const a = quantil(d, 0.25), b = quantil(d, 0.75);
    return [{ label: 'Minimum', wert: exakt(Math.min(...d)) }, { label: 'Q₁', wert: exakt(a) }, { label: 'Median', wert: exakt(median(d)) }, { label: 'Q₃', wert: exakt(b) }, { label: 'Maximum', wert: exakt(Math.max(...d)) }, { label: 'Quartilsabstand', wert: exakt(b - a) }];
  },
  modell: 'Die Punkte haben alle das gleiche Gewicht, der Balken wiegt nichts. Quartile werden zwischen den Rangplätzen linear interpoliert. Schulbücher und Programme nutzen auch andere Regeln, die Werte können dann leicht abweichen.',
  hilfe: 'Ziehe einen Datenpunkt nach links oder rechts. Er rastet auf ganze Zahlen ein.',
  Ansicht,
};
export default sim;
