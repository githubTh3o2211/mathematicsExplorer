import { useRef } from 'react';
import { fmt } from '../../utils/format';
import { achsen, Canvas2D, F, linie, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';

const rund = (x: number, n = 2) => Number(x.toFixed(n));
/** Zahl mit höchstens n Nachkommastellen. Muss gerundet werden, steht ≈ davor. */
const z = (x: number, n = 2) => { const r = rund(x, n) || 0; return (Math.abs(r - x) > 1e-9 * Math.max(1, Math.abs(x)) ? '≈ ' : '') + r.toLocaleString('de-DE', { maximumFractionDigits: n }).replace('-', '−'); };
/** Term mit = oder ≈ */
const gleich = (links: string, x: number, einheit = '') => { const t = z(x); return t.startsWith('≈') ? `${links} ${t}${einheit}` : `${links} = ${t}${einheit}`; };
const euro = (x: number) => `${x.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
/** Kapital nach n Jahren bei p Prozent im Jahr */
export const kapital = (g: number, p: number, n: number, zinseszins = true) => (zinseszins ? g * (1 + p / 100) ** n : g * (1 + (p / 100) * n));
const gross = (ctx: Ctx, s: string, x: number, y: number, px: number, farbe: string = F.text, a: CanvasTextAlign = 'center', platz = Infinity) => { ctx.font = schrift(px, 640); const b = ctx.measureText(s).width; if (b > platz) ctx.font = schrift(Math.max(13, (px * platz) / b), 640); ctx.textAlign = a; ctx.fillStyle = farbe; ctx.fillText(s, x, y); };

function Ansicht({ p, setze }: SimProps) {
  const g: number = p.g, q = p.modus === 'anteil' ? Math.max(0, p.p) : p.p, W = (g * q) / 100, trifft = useRef<((x: number, y: number) => number | null) | null>(null), zieht = useRef(false);
  const zeichne = (ctx: Ctx, w: number, h: number) => {
    const breit = w > 640, unten = innerWidth <= 620 ? 12 : 64;
    if (p.modus === 'anteil') {
      const felder = q > 100 ? 2 : 1, platzW = breit ? w * 0.5 - 30 : w - 28, platzH = breit ? h - unten - 26 : h * 0.5, c = Math.min((platzW - (felder - 1) * 14) / (10 * felder), platzH / 10), x0 = breit ? 24 : (w - (10 * c * felder + 14 * (felder - 1))) / 2, y0 = breit ? (h - unten - 10 * c) / 2 + 12 : 14;
      for (let f = 0; f < felder; f++) for (let i = 0; i < 100; i++) {
        const x = x0 + f * (10 * c + 14) + (i % 10) * c, y = y0 + Math.floor(i / 10) * c, v = Math.max(0, Math.min(1, q - f * 100 - i));
        ctx.fillStyle = F.flaeche; ctx.fillRect(x + 1, y + 1, c - 2, c - 2); if (v) { ctx.fillStyle = f ? F.rot : F.gelb; ctx.fillRect(x + 1, y + 1, (c - 2) * v, c - 2); }
      }
      const sx0 = breit ? w * 0.5 + 34 : 22, sx1 = w - (breit ? 34 : 22), max = Math.max(100, q), X = (v: number) => sx0 + (v / max) * (sx1 - sx0), my = breit ? (h - unten) / 2 + 12 : y0 + 10 * c + 62, mitte = (sx0 + sx1) / 2;
      if (breit) { gross(ctx, `${fmt(q, 4)} % von ${fmt(g, 4)}`, mitte, my - 138, 26, F.leise); gross(ctx, z(W), mitte, my - 84, 44, F.gelb); }
      ctx.fillStyle = F.flaeche; ctx.fillRect(sx0, my, X(100) - sx0, 40); ctx.fillStyle = F.gelb; ctx.fillRect(sx0, my, X(Math.min(q, 100)) - sx0, 40); if (q > 100) { ctx.fillStyle = F.rot; ctx.fillRect(X(100), my, X(q) - X(100), 40); }
      ctx.strokeStyle = F.leise; ctx.lineWidth = 2; ctx.strokeRect(sx0, my, X(100) - sx0, 40);
      const marke = (v: number, farbe: string, a: CanvasTextAlign) => { linie(ctx, [[X(v), my - 9], [X(v), my + 49]], farbe, 2.5); gross(ctx, `${fmt(v, 4)} %`, X(v), my - 16, 16, farbe, a); gross(ctx, z(v === 100 ? g : (g * v) / 100), X(v), my + 68, 17, farbe, a); };
      marke(100, F.leise, q > 100 ? 'center' : 'right'); if (Math.abs(q - 100) > 9) marke(q, F.gelb, q < 12 ? 'left' : q > 100 ? 'right' : 'center');
      const dy = my + (breit ? 112 : 100);
      ([['100 %', gleich('', g).replace(' = ', '')], ['1 %', `${fmt(g, 4)} : 100${gleich('', g / 100)}`], [`${fmt(q, 4)} %`, `${z(g / 100, 4).replace('≈ ', '')} · ${fmt(q, 4)}${gleich('', W)}`]] as const).forEach(([a, b], i) => { gross(ctx, a, sx0 + 62, dy + i * 27, 17, i === 2 ? F.gelb : F.leise, 'right'); gross(ctx, '≙', sx0 + 82, dy + i * 27, 17, F.leise); gross(ctx, b, sx0 + 100, dy + i * 27, 17, i === 2 ? F.gelb : F.text, 'left', sx1 - sx0 - 100); });
      trifft.current = (x, y) => { for (let f = 0; f < felder; f++) { const u = Math.floor((x - x0 - f * (10 * c + 14)) / c), v = Math.floor((y - y0) / c); if (u >= 0 && u < 10 && v >= 0 && v < 10) return f * 100 + v * 10 + u + 1; } return y > my - 24 && y < my + 60 && x > sx0 - 12 && x < sx1 + 12 ? Math.round(((x - sx0) / (sx1 - sx0)) * max) : null; };
    } else if (p.modus === 'aenderung') {
      const neu = g + W, max = Math.max(g, neu, 1) * 1.08, y0 = h - unten - 38, hoch = y0 - 104, b = Math.min(130, w * 0.24), x1 = w / 2 - b - (breit ? 70 : 34), x2 = w / 2 + (breit ? 70 : 34), Y = (v: number) => y0 - (v / max) * hoch, farbe = W < 0 ? F.rot : F.gruen;
      gross(ctx, `${fmt(g, 4)} · ${z(1 + q / 100, 4)}${gleich('', neu)}`, w / 2, 42, breit ? 34 : 24, F.text, 'center', w - 24); gross(ctx, `${q >= 0 ? '+' : '−'} ${fmt(Math.abs(q), 4)} % heißt: mal ${z(1 + q / 100, 4)}`, w / 2, 70, 17, F.leise);
      ctx.fillStyle = F.blau; ctx.fillRect(x1, Y(g), b, y0 - Y(g)); ctx.fillRect(x2, Y(Math.min(g, neu)), b, y0 - Y(Math.min(g, neu)));
      if (W > 0) { ctx.fillStyle = F.gruen; ctx.fillRect(x2, Y(neu), b, Y(g) - Y(neu)); } if (W < 0) { ctx.strokeStyle = F.rot; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.strokeRect(x2, Y(g), b, Y(neu) - Y(g)); }
      ctx.setLineDash([4, 6]); linie(ctx, [[x1 + b, Y(g)], [x2, Y(g)]], F.leise, 1.5); ctx.setLineDash([]); linie(ctx, [[x1 - 20, y0], [x2 + b + 20, y0]], F.leise, 2);
      gross(ctx, z(g), x1 + b / 2, Y(g) - 9, 19, F.blau); gross(ctx, z(neu), x2 + b / 2, Math.min(Y(neu), Y(g)) - 9, 19, F.text); if (W) gross(ctx, `${W > 0 ? '+' : ''}${z(W).replace('≈ ', '')}`, x2 + b + 10, (Y(neu) + Y(g)) / 2 + 6, 17, farbe, 'left', w - x2 - b - 14);
      gross(ctx, 'vorher', x1 + b / 2, y0 + 24, 16, F.leise); gross(ctx, 'nachher', x2 + b / 2, y0 + 24, 16, F.leise);
      trifft.current = (x, y) => (x > x2 - 20 && x < x2 + b + 60 && y < y0 + 10 ? Math.round((((y0 - y) / hoch) * max - g) / g * 100) : null);
    } else {
      const n: number = p.jahre, wert = (i: number) => kapital(g, q, i, p.zinseszins), anders = (i: number) => kapital(g, q, i, !p.zinseszins), top = Math.max(...[0, n].flatMap((i) => [wert(i), anders(i), g])) * 1.06, r = { x: breit ? 84 : 64, y: 96, w: w - (breit ? 114 : 80), h: h - unten - 96 - 28 };
      const s = 10 ** Math.floor(Math.log10(top)), stufe = [0.1, 0.2, 0.5, 1, 2, 5].map((k) => k * s).find((k) => top / k <= 6)!;
      const { X, Y } = achsen(ctx, r, [-0.6, n + 0.6], [0, top], 'Jahre', '', 38);
      for (let v = 0; v <= top; v += stufe) { linie(ctx, [[r.x, Y(v)], [r.x + r.w, Y(v)]], 'rgb(47 86 99 / 0.55)', 1); gross(ctx, `${Math.round(v * 100) / 100 >= 10000 ? (v / 1000).toLocaleString('de-DE') + ' Tsd.' : v.toLocaleString('de-DE')}`, r.x - 8, Y(v) + 5, 13, F.leise, 'right'); }
      const b = Math.min(44, (r.w / (n + 1.2)) * 0.72), jede = Math.ceil(26 / (r.w / (n + 1.2)));
      for (let i = 0; i <= n; i++) { const v = Math.max(0, wert(i)); ctx.fillStyle = F.blau; ctx.fillRect(X(i) - b / 2, Y(Math.min(v, g)), b, Y(0) - Y(Math.min(v, g))); if (v > g) { ctx.fillStyle = F.gelb; ctx.fillRect(X(i) - b / 2, Y(v), b, Y(g) - Y(v)); } if (i % jede === 0) gross(ctx, String(i), X(i), Y(0) + 18, 13, F.leise); }
      ctx.setLineDash([6, 5]); linie(ctx, Array.from({ length: n + 1 }, (_, i) => [X(i), Y(Math.max(0, anders(i)))] as [number, number]), F.rot, 2.2); ctx.setLineDash([]);
      gross(ctx, `${n} ${n === 1 ? 'Jahr' : 'Jahre'}: ${euro(wert(n))}`, w / 2, 40, breit ? 32 : 24, F.text, 'center', w - 20);
      ctx.fillStyle = F.blau; gross(ctx, '■ Startkapital', breit ? w / 2 - 210 : 14, 68, breit ? 15 : 13, F.blau, 'left'); gross(ctx, '■ Zinsen', breit ? w / 2 - 90 : 118, 68, breit ? 15 : 13, F.gelb, 'left'); gross(ctx, `- - ${p.zinseszins ? 'ohne' : 'mit'} Zinseszins`, breit ? w / 2 + 4 : 196, 68, breit ? 15 : 13, F.rot, 'left'); trifft.current = null;
    }
  };
  return <Canvas2D laeuft={false} beschreibung={p.modus === 'zinsen' ? 'Säulen zeigen das Kapital Jahr für Jahr' : `${q} Prozent von ${g} als Hunderterfeld und Streifen`} zeichne={zeichne}
    onZeiger={p.modus === 'zinsen' ? undefined : (art, x, y) => { if (art === 'up') { zieht.current = false; return; } const v = trifft.current?.(x, y); if (art === 'down') zieht.current = v != null; if (zieht.current && v != null) setze({ p: Math.max(p.modus === 'anteil' ? 0 : -100, Math.min(200, v)) }); }} />;
}

const prozent = { typ: 'regler' as const, key: 'p', start: 15, einheit: '%', zeige: (v: number) => fmt(v, 4) };
const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'modus', label: 'Aufgabe', start: 'anteil', optionen: [{ wert: 'anteil', label: 'Prozente von einer Zahl' }, { wert: 'aenderung', label: 'Mehr oder weniger werden' }, { wert: 'zinsen', label: 'Zinsen über Jahre' }] },
    { typ: 'regler', key: 'g', label: 'Grundwert', name: (p) => (p.modus === 'zinsen' ? 'Startkapital in €' : p.modus === 'aenderung' ? 'Vorher' : 'Das Ganze (Grundwert)'), min: 1, max: 2000, schritt: 1, start: 240 },
    { ...prozent, label: 'Änderung', min: -100, max: 200, schritt: 1, wenn: (p) => p.modus === 'aenderung' },
    { ...prozent, label: 'Prozentsatz', min: 0, max: 200, schritt: 1, wenn: (p) => p.modus === 'anteil' },
    { ...prozent, label: 'Zinssatz im Jahr', min: -5, max: 20, schritt: 0.1, wenn: (p) => p.modus === 'zinsen' },
    { typ: 'regler', key: 'jahre', label: 'Jahre', min: 1, max: 50, schritt: 1, start: 10, wenn: (p) => p.modus === 'zinsen' },
    { typ: 'schalter', key: 'zinseszins', label: 'Zinseszins', hinweis: 'Zinsen bleiben auf dem Konto und bringen selbst Zinsen', start: true, wenn: (p) => p.modus === 'zinsen' },
  ],
  werte: (p) => {
    const { g, p: q, jahre: n } = p;
    if (p.modus === 'anteil') { const a = Math.max(0, q); return [{ label: 'Prozentwert', wert: z((g * a) / 100) }, { label: 'Als Dezimalzahl', wert: z(a / 100, 4) }, { label: 'Bleibt übrig', wert: a <= 100 ? z(g - (g * a) / 100) : 'nichts, mehr als das Ganze' }]; }
    if (p.modus === 'aenderung') return [{ label: 'Faktor', wert: z(1 + q / 100, 4) }, { label: 'Nachher', wert: z(g * (1 + q / 100)) }, { label: 'Zurück zum alten Wert', wert: q === -100 ? 'geht nicht' : `${z(100 / (1 + q / 100) - 100)} %` }];
    const k = kapital(g, q, n, p.zinseszins), d = q > 0 ? Math.log(2) / Math.log(1 + q / 100) : 0;
    return [{ label: 'Endkapital', wert: euro(k) }, { label: 'Zinsen insgesamt', wert: euro(k - g).replace('-', '−') }, { label: p.zinseszins ? 'Ohne Zinseszins' : 'Mit Zinseszins', wert: euro(kapital(g, q, n, !p.zinseszins)) }, ...(p.zinseszins && q > 0 ? [{ label: 'Verdoppelt nach', wert: `≈ ${fmt(d)} Jahren` }] : [])];
  },
  modell: 'Beim Zinseszins wird mit ungerundeten Beträgen weitergerechnet, erst die Anzeige rundet auf Cent. Echte Banken runden jedes Jahr, Steuern und Inflation fehlen hier.',
  hilfe: 'Tippe in das Hunderterfeld oder ziehe am Streifen. Ein Kästchen ist genau 1 %.',
  Ansicht,
};
export default sim;
