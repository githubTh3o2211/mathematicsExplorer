import { useRef } from 'react';
import { Canvas2D, F, kreis, linie, schrift, type Ctx } from '../Canvas2D';
import { rasterschritt } from '../Ebene';
import type { SimDefinition, SimProps } from '../types';

interface Einheit { kurz: string; name: string; /** Wert in der kleinsten Einheit */ f: number }
/** Von klein nach groß. Alle Faktoren sind ganzzahlig, die Umrechnung ist also exakt. */
const EINHEITEN: Record<string, Einheit[]> = {
  laenge: [{ kurz: 'mm', name: 'Millimeter', f: 1 }, { kurz: 'cm', name: 'Zentimeter', f: 10 }, { kurz: 'dm', name: 'Dezimeter', f: 100 }, { kurz: 'm', name: 'Meter', f: 1000 }, { kurz: 'km', name: 'Kilometer', f: 1e6 }],
  masse: [{ kurz: 'mg', name: 'Milligramm', f: 1 }, { kurz: 'g', name: 'Gramm', f: 1e3 }, { kurz: 'kg', name: 'Kilogramm', f: 1e6 }, { kurz: 't', name: 'Tonne', f: 1e9 }],
  volumen: [{ kurz: 'ml', name: 'Milliliter', f: 1 }, { kurz: 'cl', name: 'Zentiliter', f: 10 }, { kurz: 'dl', name: 'Deziliter', f: 100 }, { kurz: 'l', name: 'Liter', f: 1000 }, { kurz: 'm³', name: 'Kubikmeter', f: 1e6 }],
  zeit: [{ kurz: 's', name: 'Sekunde', f: 1 }, { kurz: 'min', name: 'Minute', f: 60 }, { kurz: 'h', name: 'Stunde', f: 3600 }, { kurz: 'd', name: 'Tag', f: 86400 }],
};
/** Bekannte Größen zum Vergleichen, gerundet */
const VERGLEICH: Record<string, [number, string][]> = {
  laenge: [[10, 'ein Fingernagel ist etwa 1 cm breit'], [150, 'ein Kugelschreiber ist etwa 15 cm lang'], [297, 'ein Blatt A4 ist 29,7 cm lang'], [2000, 'eine Zimmertür ist etwa 2 m hoch'], [4500, 'ein Auto ist etwa 4,5 m lang'], [25000, 'eine Bahn im Schwimmbad ist oft 25 m lang'], [105000, 'ein Fußballfeld ist etwa 105 m lang'], [330000, 'der Eiffelturm ist 330 m hoch'], [1e6, 'für 1 km gehst du etwa 15 Minuten'], [1e7, 'für 10 km brauchst du mit dem Rad etwa 40 Minuten']],
  masse: [[1000, 'eine Büroklammer wiegt etwa 1 g'], [7500, 'eine 1-Euro-Münze wiegt 7,5 g'], [100000, 'eine Tafel Schokolade wiegt 100 g'], [1e6, 'ein Liter Wasser wiegt etwa 1 kg'], [4e6, 'eine Katze wiegt etwa 4 kg'], [2.5e7, 'ein Kind in der 2. Klasse wiegt etwa 25 kg'], [1.4e9, 'ein Auto wiegt etwa 1,4 t'], [5e9, 'ein Elefant wiegt etwa 5 t']],
  volumen: [[5, 'ein Teelöffel fasst etwa 5 ml'], [200, 'ein Trinkglas fasst etwa 200 ml'], [1000, 'eine Packung Milch enthält 1 l'], [10000, 'ein Eimer fasst etwa 10 l'], [150000, 'eine Badewanne fasst etwa 150 l'], [1e6, '1 m³ sind 1000 Milchpackungen']],
  zeit: [[1, 'so lange dauert es, „einundzwanzig“ zu sagen: etwa 1 s'], [60, 'eine Minute hat 60 Sekunden'], [2700, 'eine Schulstunde dauert 45 min'], [5400, 'ein Fußballspiel dauert ohne Pause 90 min'], [86400, 'ein Tag hat 24 Stunden'], [604800, 'eine Woche hat 7 Tage']],
};
const zahl = (x: number) => { if (x === 0) return '0'; const a = Math.abs(x); return (a < 1e-6 ? x.toPrecision(4) : Number(x.toPrecision(12)).toLocaleString('de-DE', { maximumFractionDigits: 10, useGrouping: a >= 10000 })).replace('-', '−').replaceAll('.', '\u202f'); };
/** Umrechnungen dürfen runden: höchstens 6 geltende Ziffern, dann mit ≈ */
const gerundet = (x: number) => { const r = Number(x.toPrecision(6)); return (Math.abs(r - x) > Math.abs(x) * 1e-12 ? '≈ ' : '') + zahl(r); };
const wahl = (p: any): Einheit => { const l = EINHEITEN[p.groesse]; return l?.find((e) => e.kurz === p[p.groesse]) ?? l?.[0]; };
export const inKelvin = (w: number, e: string) => (e === '°F' ? ((w - 32) * 5) / 9 : e === 'K' ? w - 273.15 : w) + 273.15;

const gross = (ctx: Ctx, s: string, x: number, y: number, px: number, farbe: string = F.text, a: CanvasTextAlign = 'center') => { ctx.font = schrift(px, 640); ctx.textAlign = a; ctx.fillStyle = farbe; ctx.fillText(s, x, y); };
/** Skala von 0 bis zu einem glatten Höchstwert knapp über w */
function bereich(w: number) { if (w <= 0) return 1; const e = 10 ** Math.floor(Math.log10(w)); for (const k of [1, 2, 3, 5, 10, 20]) if (w <= k * e * 0.98) return k * e; return 20 * e; }

function Ansicht({ p, setze }: SimProps) {
  const e = wahl(p), w: number = p.wert, zug = useRef<{ max: number } | null>(null), lage = useRef<((x: number, y: number) => number) | null>(null), temp = p.groesse === 'temperatur';
  const K = inKelvin(w, p.temperatur), C = K - 273.15;
  const skala = () => zug.current?.max ?? bereich(w);
  const zeichne = (ctx: Ctx, W: number, H: number) => {
    const schmal = W < 560, einheit = temp ? p.temperatur : e.kurz; ctx.textBaseline = 'alphabetic';
    if (p.groesse === 'laenge') {
      const max = skala(), x0 = 26, x1 = W - 34, y = H * 0.5, px = (x1 - x0) / max, s = rasterschritt(1 / px, 64), X = (v: number) => x0 + v * px;
      ctx.fillStyle = F.gelb; ctx.beginPath(); ctx.roundRect(x0 - 14, y, x1 - x0 + 34, 62, 6); ctx.fill();
      ctx.strokeStyle = F.grund; ctx.fillStyle = F.grund; ctx.textAlign = 'center'; ctx.font = schrift(15, 640);
      for (let i = 0; i * s <= max * 10.0001; i++) { const v = (i * s) / 10; if (v > max * 1.0001) break; const g = i % 10 === 0; ctx.lineWidth = g ? 2.5 : 1.2; ctx.beginPath(); ctx.moveTo(X(v), y); ctx.lineTo(X(v), y + (g ? 26 : i % 5 === 0 ? 18 : 11)); ctx.stroke(); if (g) ctx.fillText(zahl(Number(v.toPrecision(6))), X(v), y + 46); }
      linie(ctx, [[X(0), y - 16], [X(w), y - 16]], F.blau, 12); ctx.setLineDash([4, 5]); linie(ctx, [[X(w), y - 16], [X(w), y + 62]], F.blau, 2); ctx.setLineDash([]); kreis(ctx, X(w), y - 16, 12, F.blau);
      gross(ctx, `${zahl(w)} ${einheit}`, Math.max(60, Math.min(W - 60, X(w / 2))), y - 42, schmal ? 28 : 34, F.blau); lage.current = (x) => (x - x0) / px;
    } else if (p.groesse === 'masse') {
      const max = skala(), R = Math.min(H * 0.41, W * 0.32), x = W / 2, y = H * 0.55, winkel = (v: number) => -2.2 + (v / max) * 4.4, s = rasterschritt(4.4 / max < 1e-12 ? 1 : max / (4.4 * R), 46);
      ctx.fillStyle = F.leise; ctx.beginPath(); ctx.roundRect(x - R * 1.15, y - R - 22, R * 2.3, 12, 5); ctx.fill();
      ctx.fillStyle = F.flaeche; ctx.strokeStyle = F.leise; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x - R * 1.04, y - R * 1.02 - 6, R * 2.08, R * 2.08, 22); ctx.fill(); ctx.stroke();
      kreis(ctx, x, y, R * 0.94, F.grund);
      for (let i = 0; ; i++) { const v = (i * s) / 5; if (v > max * 1.0001) break; const a = winkel(v), g = i % 5 === 0, r0 = R * (g ? 0.8 : 0.86); linie(ctx, [[x + Math.sin(a) * r0, y - Math.cos(a) * r0], [x + Math.sin(a) * R * 0.91, y - Math.cos(a) * R * 0.91]], g ? F.text : F.leise, g ? 2.5 : 1.3); if (g) { ctx.textBaseline = 'middle'; gross(ctx, zahl(Number(v.toPrecision(6))), x + Math.sin(a) * R * 0.66, y - Math.cos(a) * R * 0.66, 14, F.leise); ctx.textBaseline = 'alphabetic'; } }
      const a = winkel(w); linie(ctx, [[x, y], [x + Math.sin(a) * R * 0.84, y - Math.cos(a) * R * 0.84]], F.rot, 5); kreis(ctx, x, y, 9, F.rot);
      gross(ctx, `${zahl(w)} ${einheit}`, x, y + R * 0.62, schmal ? 24 : 30, F.gelb);
      lage.current = (mx, my) => { const b = Math.atan2(mx - x, -(my - y)); return ((Math.max(-2.2, Math.min(2.2, b)) + 2.2) / 4.4) * max; };
    } else if (p.groesse === 'volumen') {
      const max = skala(), b = Math.min(W * 0.42, 230), x = W / 2 - b / 2 - (schmal ? 20 : 40), y0 = H - 18, hoch = H - 74, Y = (v: number) => y0 - (v / max) * hoch, s = rasterschritt(max / hoch, 38);
      ctx.fillStyle = 'rgb(127 208 230 / 0.55)'; ctx.fillRect(x, Y(w), b, y0 - Y(w)); linie(ctx, [[x, Y(w)], [x + b, Y(w)]], F.blau, 4);
      ctx.strokeStyle = F.leise; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 12, y0 - hoch - 26); ctx.lineTo(x, y0 - hoch - 12); ctx.lineTo(x, y0); ctx.lineTo(x + b, y0); ctx.lineTo(x + b, y0 - hoch - 22); ctx.stroke(); ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x + b, y0 - hoch * 0.8); ctx.bezierCurveTo(x + b + 52, y0 - hoch * 0.8, x + b + 52, y0 - hoch * 0.25, x + b, y0 - hoch * 0.25); ctx.stroke();
      for (let i = 1; ; i++) { const v = (i * s) / 5; if (v > max * 1.0001) break; const g = i % 5 === 0; linie(ctx, [[x, Y(v)], [x + (g ? 34 : 18), Y(v)]], F.text, g ? 2.5 : 1.2); if (g) gross(ctx, zahl(Number(v.toPrecision(6))), x + 40, Y(v) + 5, 15, F.text, 'left'); }
      gross(ctx, `${zahl(w)} ${einheit}`, x + b - 14, Y(w) > y0 - 50 ? Y(w) - 14 : Y(w) + 36, schmal ? 24 : 30, F.text, 'right'); lage.current = (_, my) => ((y0 - my) / hoch) * max;
    } else if (temp) {
      const min = Math.min(-30, Math.floor(C / 10) * 10 - 10), max = Math.max(60, Math.ceil(C / 10) * 10 + 10), x = W / 2, y0 = H - 48, y1 = 26, Y = (c: number) => y0 - ((c - min) / (max - min)) * (y0 - y1), s = rasterschritt((max - min) / (y0 - y1), 26), warm = C > 25 ? F.rot : C < 5 ? F.blau : F.gelb;
      ctx.fillStyle = F.flaeche; ctx.strokeStyle = F.leise; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x - 13, y1 - 14, 26, y0 - y1 + 30, 13); ctx.fill(); ctx.stroke(); kreis(ctx, x, y0 + 20, 25, F.leise); kreis(ctx, x, y0 + 20, 21, warm);
      ctx.fillStyle = warm; ctx.beginPath(); ctx.roundRect(x - 6, Y(C), 12, y0 + 14 - Y(C), 6); ctx.fill();
      const fah = p.temperatur === '°F', kel = p.temperatur === 'K';
      for (let c = Math.ceil(min / s) * s; c <= max; c += s) { linie(ctx, [[x + 18, Y(c)], [x + 32, Y(c)]], c === 0 ? F.text : F.leise, 2); gross(ctx, `${zahl(c)} °C`, x + 40, Y(c) + 5, 15, c === 0 ? F.text : F.leise, 'left'); linie(ctx, [[x - 18, Y(c)], [x - 32, Y(c)]], F.leise, 2); gross(ctx, kel ? `${zahl(c + 273.15)} K` : `${zahl(c * 1.8 + 32)} °F`, x - 40, Y(c) + 5, 15, F.leise, 'right'); }
      for (const [c, t] of [[0, 'Wasser gefriert'], [37, 'Körper'], [100, 'Wasser siedet']] as const) if (c > min && c < max && W > 620) { gross(ctx, t, x + 112, Y(c) + 5, 15, F.gruen, 'left'); }
      gross(ctx, `${zahl(w)} ${einheit}`, Math.max(fah || kel ? 76 : 70, x - (schmal ? 130 : 290)), 40, schmal ? 24 : 34, warm);
      lage.current = (_, my) => { const c = min + ((y0 - my) / (y0 - y1)) * (max - min); return fah ? c * 1.8 + 32 : kel ? c + 273.15 : c; };
    } else {
      // Zeit: jede volle Einheit ist eine Uhr, die einmal ganz herumgelaufen ist
      const teil = e.kurz === 'd' ? 24 : 60, unter = { s: 'Zehntel', min: 's', h: 'min', d: 'h' }[e.kurz as 's'], n = Math.min(12, Math.max(1, Math.ceil(w - 1e-9))), mehr = Math.ceil(w - 1e-9) - n; let sp = 1, r = 0;
      const h0 = 62, HH = H - h0 - 30; for (let k = 1; k <= n; k++) { const q = Math.min((W - 30) / k, HH / Math.ceil(n / k)) * 0.44; if (q > r) { r = q; sp = k; } } r = Math.min(r, 105);
      for (let i = 0; i < n; i++) {
        const ze = Math.ceil(n / sp), inZeile = Math.min(sp, n - Math.floor(i / sp) * sp), x = W / 2 + ((i % sp) - (inZeile - 1) / 2) * r * 2.25, y = h0 + HH / 2 + (Math.floor(i / sp) - (ze - 1) / 2) * r * 2.25, v = Math.max(0, Math.min(1, w - i));
        kreis(ctx, x, y, r, F.flaeche); if (v > 0) { ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + v * 2 * Math.PI); ctx.closePath(); ctx.fillStyle = v === 1 ? F.gelb : F.blau; ctx.fill(); }
        ctx.strokeStyle = F.leise; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
        if (r > 26) for (let k = 0; k < (e.kurz === 's' ? 10 : teil); k += teil === 60 && e.kurz !== 's' ? 5 : 1) { const a = (k / (e.kurz === 's' ? 10 : teil)) * 2 * Math.PI; linie(ctx, [[x + Math.sin(a) * r * 0.86, y - Math.cos(a) * r * 0.86], [x + Math.sin(a) * r * 0.97, y - Math.cos(a) * r * 0.97]], v === 1 ? F.grund : F.leise, 2); }
      }
      const ganz = Math.floor(w + 1e-9), rest = (w - ganz) * (e.kurz === 's' ? 10 : teil), plural = e.kurz === 'd' ? (w === 1 ? 'Tag' : 'Tage') : einheit;
      gross(ctx, `${zahl(w)} ${plural}`, W / 2, 40, schmal ? 28 : 34, F.gelb);
      gross(ctx, `${mehr > 0 ? `und ${zahl(mehr)} weitere Kreise. ` : ''}${rest > 1e-6 && e.kurz !== 's' ? `${ganz} ${e.kurz === 'd' ? (ganz === 1 ? 'Tag' : 'Tage') : einheit} und ${gerundet(rest)} ${unter}` : `Ein voller Kreis ist 1 ${e.name}.`}`, W / 2, H - 8, 15, F.leise); lage.current = null;
    }
  };
  const l = EINHEITEN[p.groesse], klein = temp ? 0 : w * e.f, nah = temp || !w ? null : VERGLEICH[p.groesse].reduce((a, b) => (Math.abs(Math.log(b[0] / klein)) < Math.abs(Math.log(a[0] / klein)) ? b : a));
  const feld = (aktiv: boolean) => ({ border: `${aktiv ? 2 : 1}px solid ${aktiv ? F.gelb : F.linie}`, borderRadius: 10, padding: '0.45rem 0.7rem', background: F.flaeche, textAlign: 'center' as const, minWidth: 74, flex: '0 1 auto' });
  return (
    <div style={{ display: 'grid', gap: '0.9rem' }}>
      <div style={{ position: 'relative', height: 'clamp(17rem, 42vh, 24rem)' }}>
        <Canvas2D laeuft beschreibung={`Messgerät zeigt ${zahl(w)} ${temp ? p.temperatur : e.kurz}`} zeichne={zeichne}
          onZeiger={p.groesse === 'zeit' ? undefined : (art, x, y) => {
            // Während des Ziehens steht die Skala fest, danach passt sie sich neu an
            if (art === 'down') zug.current = { max: bereich(w) };
            if (art === 'up') zug.current = null;
            else if (zug.current && lage.current) { const max = zug.current.max, s = temp || max > 5 ? 10 : 100; setze({ wert: Math.round(Math.max(temp ? -90 : 0, Math.min(temp ? 400 : Math.min(1000, max), lage.current(x, y))) * s) / s }); }
          }} />
      </div>
      {nah && <p style={{ color: F.leise, textAlign: 'center' }}>Zum Vergleich: {nah[1]}.</p>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 0.35rem', justifyContent: 'center', alignItems: 'center' }} aria-label="Umrechnung">
        {temp ? [['°C', C], ['°F', C * 1.8 + 32], ['K', K]].map(([k, v]) => <div key={k} style={feld(k === p.temperatur)}><div style={{ fontSize: '1.35rem', fontWeight: 660, color: k === p.temperatur ? F.gelb : F.text }}>{gerundet(Number((v as number).toPrecision(12)))}</div><div style={{ color: F.leise }}>{k}</div></div>)
          : [...l].reverse().map((u, i, alle) => [
            i > 0 && <span key={`f${i}`} style={{ color: F.gruen, fontWeight: 600, fontSize: '0.95rem', whiteSpace: 'nowrap' }}>· {zahl(alle[i - 1].f / u.f)} →</span>,
            <div key={u.kurz} style={feld(u === e)} title={u.name}><div style={{ fontSize: '1.2rem', fontWeight: 660, color: u === e ? F.gelb : F.text }}>{gerundet((w * e.f) / u.f)}</div><div style={{ color: F.leise }}>{u.kurz}</div></div>])}
      </div>
      {!temp && <p style={{ color: F.leise, textAlign: 'center' }}>Nach rechts malnehmen, nach links durch dieselbe Zahl teilen.</p>}
      {temp && <p style={{ color: F.leise, textAlign: 'center' }}>°F = °C · 1,8 + 32 und K = °C + 273,15. {K < 0 ? 'So kalt kann es nicht werden: Bei 0 K ist Schluss.' : ''}</p>}
    </div>
  );
}

const G = { laenge: 'Länge', masse: 'Masse', volumen: 'Volumen', temperatur: 'Temperatur', zeit: 'Zeit' };
const einheitWahl = (g: string, start: string) => ({ typ: 'auswahl' as const, key: g, label: 'Einheit', start, wenn: (p: any) => p.groesse === g, optionen: g === 'temperatur' ? [{ wert: '°C', label: 'Grad Celsius (°C)' }, { wert: '°F', label: 'Grad Fahrenheit (°F)' }, { wert: 'K', label: 'Kelvin (K)' }] : EINHEITEN[g].map((e) => ({ wert: e.kurz, label: `${e.name} (${e.kurz})` })) });
const zeige = (v: number) => zahl(Math.round(v * 1000) / 1000);
const sim: SimDefinition = {
  statisch: true, frei: true,
  params: [
    { typ: 'auswahl', key: 'groesse', label: 'Was messen wir?', start: 'laenge', optionen: Object.entries(G).map(([wert, label]) => ({ wert, label })) },
    { typ: 'regler', key: 'wert', label: 'Wert', min: 0, max: 1000, schritt: 0.01, start: 2.5, zeige, wenn: (p) => p.groesse !== 'temperatur' },
    { typ: 'regler', key: 'wert', label: 'Wert', min: -90, max: 400, schritt: 0.1, start: 2.5, zeige, wenn: (p) => p.groesse === 'temperatur' },
    einheitWahl('laenge', 'm'), einheitWahl('masse', 'kg'), einheitWahl('volumen', 'l'), einheitWahl('temperatur', '°C'), einheitWahl('zeit', 'h'),
  ],
  werte: (p) => {
    if (p.groesse === 'temperatur') { const c = inKelvin(p.wert, p.temperatur) - 273.15; return [{ label: 'Celsius', wert: `${gerundet(Number(c.toPrecision(12)))} °C` }, { label: 'Fahrenheit', wert: `${gerundet(Number((c * 1.8 + 32).toPrecision(12)))} °F` }]; }
    const e = wahl(p), l = EINHEITEN[p.groesse], i = l.indexOf(e), z = [l[i + 1], l[i - 1]].filter(Boolean);
    return z.map((u) => ({ label: `In ${u.name}`, wert: `${gerundet((p.wert * e.f) / u.f)} ${u.kurz}` }));
  },
  modell: 'Die Umrechnung zwischen den Einheiten ist exakt. Hat ein Ergebnis zu viele Stellen, wird es gerundet und trägt ein ≈. Die Vergleichsgrößen sind gerundete Alltagswerte.',
  hilfe: 'Ziehe am Messgerät oder stelle den Wert ein. Darunter siehst du dieselbe Größe in allen Einheiten.',
  Ansicht,
};
export default sim;
