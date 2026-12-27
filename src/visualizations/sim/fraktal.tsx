import { useEffect, useRef, useState } from 'react';
import { fmt } from '../../utils/format';
import { Canvas2D, F, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';

/**
 * Schritte bis |z| > 256 mit weichem Übergang zwischen den Stufen, −1 ohne Entkommen.
 * Die große Schranke macht den Übergang glatt, die Menge selbst ändert sich dadurch nicht: Ab |z| > 2 (bei |c| ≤ 2) entkommt jeder Punkt.
 */
export function flucht(x: number, y: number, cx: number, cy: number, max: number): number {
  let xx = x * x, yy = y * y, i = 0;
  while (i < max && xx + yy <= 65536) { y = 2 * x * y + cy; x = xx - yy + cx; xx = x * x; yy = y * y; i++; }
  return xx + yy <= 65536 ? -1 : Math.max(0, i + 1 - Math.log2(Math.log2(xx + yy) / 2));
}
/** Hauptkörper und größte Knospe der Mandelbrot-Menge, dort spart man sich alle Schritte */
export const sicherInnen = (x: number, y: number) => { const q = (x - 0.25) ** 2 + y * y; return q * (q + x - 0.25) <= 0.25 * y * y || (x + 1) ** 2 + y * y <= 0.0625; };

const STUFEN = [[7, 22, 28], [28, 74, 104], [127, 208, 230], [240, 244, 230], [245, 185, 74], [176, 74, 58], [60, 24, 52], [7, 22, 28]];
const FARBEN = (() => { const t = new Uint8Array(1024 * 3), n = STUFEN.length - 1; for (let i = 0; i < 1024; i++) { const u = (i / 1024) * n, k = Math.floor(u); for (let j = 0; j < 3; j++) t[i * 3 + j] = STUFEN[k][j] + (u - k) * (STUFEN[k + 1][j] - STUFEN[k][j]); } return t; })();
const BLOECKE = [8, 4, 2, 1], WEITE = 3.7, MAXZOOM = 1e12;
interface Auftrag { key: string; bild: ImageData; flaeche: HTMLCanvasElement; stufe: number; zeile: number; fertig: boolean }

/** Rechnet in Durchgängen mit immer kleineren Blöcken und hört nach `ms` auf. Liefert true, wenn sich etwas geändert hat */
function rechneWeiter(a: Auftrag, p: any, ms: number): boolean {
  if (a.fertig) return false;
  const { width: w, height: h, data } = a.bild, e = WEITE / p.zoom / Math.min(w, h), ende = performance.now() + ms, julia = p.art === 'julia', max = Math.round(p.iterationen);
  while (performance.now() < ende) {
    const b = BLOECKE[a.stufe], y = a.zeile;
    for (let x = 0; x < w; x += b) {
      // Punkte aus dem gröberen Durchgang stimmen schon
      if (a.stufe && x % (2 * b) === 0 && y % (2 * b) === 0) continue;
      const u = p.mx + (x + 0.5 - w / 2) * e, v = p.my - (y + 0.5 - h / 2) * e, n = julia ? flucht(u, v, p.cre, p.cim, max) : sicherInnen(u, v) ? -1 : flucht(0, 0, u, v, max);
      let r = 7, g = 22, bl = 28; if (n >= 0) { const k = (Math.floor(Math.sqrt(n + 1) * 118) % 1024) * 3; r = FARBEN[k]; g = FARBEN[k + 1]; bl = FARBEN[k + 2]; }
      const x2 = Math.min(w, x + b), y2 = Math.min(h, y + b);
      for (let j = y; j < y2; j++) for (let i = x, q = (j * w + x) * 4; i < x2; i++, q += 4) { data[q] = r; data[q + 1] = g; data[q + 2] = bl; data[q + 3] = 255; }
    }
    a.zeile += b;
    if (a.zeile >= h) { a.zeile = 0; a.stufe++; if (a.stufe === BLOECKE.length) { a.fertig = true; break; } }
  }
  a.flaeche.getContext('2d')!.putImageData(a.bild, 0, 0);
  return true;
}

type Sicht = { mx: number; my: number; zoom: number };
const GRUND = (art: string): Sicht => ({ mx: art === 'julia' ? 0 : -0.6, my: 0, zoom: 1 });

function Ansicht({ p, setze, neustart, melde }: SimProps) {
  const auftrag = useRef<Auftrag | null>(null), vorher = useRef<HTMLCanvasElement | null>(null), [verlauf, setVerlauf] = useState<Sicht[]>([]), start = useRef({ x: 0, y: 0 }), art = useRef(p.art);
  // Der Startwert der Bildmitte passt zur Mandelbrot-Menge, Julia-Mengen liegen um 0
  useEffect(() => { setVerlauf([]); if (p.art === 'julia' && p.mx === -0.6 && p.my === 0 && p.zoom === 1) setze({ mx: 0 }); }, [neustart]);
  // Mandelbrot- und Julia-Mengen liegen an verschiedenen Stellen, ein übernommener Ausschnitt wäre meist leer
  useEffect(() => { if (art.current !== p.art) { art.current = p.art; setVerlauf([]); setze({ ...GRUND(p.art) }); } }, [p.art]);
  const gehe = (s: Sicht) => { setVerlauf((v) => [...v, { mx: p.mx, my: p.my, zoom: p.zoom }]); setze({ ...s }); };
  const zurueck = () => { const s = verlauf[verlauf.length - 1]; if (!s) return; setVerlauf(verlauf.slice(0, -1)); setze({ ...s }); };
  const zeichne = (ctx: Ctx, w: number, h: number) => {
    const W = Math.round(w), H = Math.round(h), key = JSON.stringify([W, H, p.art, p.art === 'julia' && [p.cre, p.cim], p.iterationen, p.mx, p.my, p.zoom]);
    if (auftrag.current?.key !== key) {
      if (auftrag.current && auftrag.current.stufe > 0) vorher.current = auftrag.current.flaeche;
      const flaeche = document.createElement('canvas'); flaeche.width = W; flaeche.height = H; auftrag.current = { key, bild: new ImageData(W, H), flaeche, stufe: 0, zeile: 0, fertig: false };
    }
    const a = auftrag.current!; rechneWeiter(a, p, 11);
    // Bis der erste grobe Durchgang steht, bleibt das alte Bild stehen
    if (a.stufe === 0 && vorher.current) ctx.drawImage(vorher.current, 0, 0, w, h); else ctx.drawImage(a.flaeche, 0, 0, w, h);
    const e = WEITE / p.zoom / Math.min(w, h), s = 10 ** Math.floor(Math.log10(e * w * 0.3)), k = [5, 2, 1].find((q) => (q * s) / e < w * 0.3) ?? 1, L = (k * s) / e;
    ctx.fillStyle = 'rgb(7 22 28 / 0.75)'; ctx.fillRect(w - L - 34, 10, L + 24, 34); ctx.strokeStyle = F.text; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w - L - 22, 34); ctx.lineTo(w - 22, 34); ctx.stroke();
    ctx.font = '560 13px "Archivo Variable", system-ui, sans-serif'; ctx.fillStyle = F.text; ctx.textAlign = 'center'; ctx.fillText(fmt(k * s), w - 22 - L / 2, 27);
    const c: [number, number] = p.art === 'julia' ? [p.cre, p.cim] : [p.mx, p.my], frei = c[0] ** 2 + c[1] ** 2 > 4 ? 0 : sicherInnen(...c) ? -1 : flucht(0, 0, c[0], c[1], Math.round(p.iterationen));
    melde([
      { label: 'Vergrößerung', wert: `${fmt(p.zoom, 3)}-fach` }, { label: 'Breite des Ausschnitts', wert: `≈ ${fmt(e * w, 3)}` },
      p.art === 'julia' ? { label: 'Julia-Menge zu diesem c', wert: frei < 0 ? 'wohl zusammenhängend' : 'zerfällt in Staub' } : { label: 'Bildmitte', wert: frei < 0 ? `kein Entkommen in ${Math.round(p.iterationen)} Schritten` : `entkommt nach etwa ${Math.max(1, Math.round(frei))} Schritten` },
      { label: 'Bild', wert: a.fertig ? 'fertig' : `Durchgang ${a.stufe + 1} von ${BLOECKE.length}` },
    ]);
  };
  const naeher = p.zoom >= MAXZOOM * 0.99, faktor = (k: number): Sicht => ({ mx: p.mx, my: p.my, zoom: Math.max(1, Math.min(MAXZOOM, p.zoom * k)) });
  return (
    <>
      <Canvas2D laeuft zeichne={zeichne} beschreibung={p.art === 'julia' ? `Julia-Menge zu c = ${fmt(p.cre)} + ${fmt(p.cim)}i` : 'Mandelbrot-Menge'}
        onZeiger={(was, x, y, w, h) => {
          if (was === 'down') { start.current = { x, y }; return; }
          if (was !== 'up' || naeher || Math.hypot(x - start.current.x, y - start.current.y) > 8) return;
          const e = WEITE / p.zoom / Math.min(w, h), k = 3, u = p.mx + (x - w / 2) * e, v = p.my - (y - h / 2) * e;
          // Der angetippte Punkt bleibt unter dem Zeiger
          gehe({ mx: u - ((x - w / 2) * e) / k, my: v + ((y - h / 2) * e) / k, zoom: Math.min(MAXZOOM, p.zoom * k) });
        }} />
      <div className="ansichten" role="group" aria-label="Ausschnitt" style={{ right: '45%' }}>
        <button type="button" className="knopf klein" disabled={!verlauf.length} onClick={zurueck}>Zurück</button>
        <button type="button" className="knopf klein" aria-label="In die Bildmitte hineinzoomen" disabled={naeher} onClick={() => gehe(faktor(3))}>+</button>
        <button type="button" className="knopf klein" aria-label="Herauszoomen" disabled={p.zoom <= 1} onClick={() => gehe(faktor(1 / 3))}>−</button>
        <button type="button" className="knopf klein" onClick={() => { setVerlauf([]); setze({ ...GRUND(p.art) }); }}>Ganz</button>
      </div>
    </>
  );
}
const julia = (p: any) => p.art === 'julia';

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'art', label: 'Menge', start: 'mandelbrot', optionen: [{ wert: 'mandelbrot', label: 'Mandelbrot-Menge' }, { wert: 'julia', label: 'Julia-Menge' }] },
    { typ: 'regler', key: 'cre', label: 'Realteil von c', min: -1.5, max: 1.5, schritt: 0.005, start: -0.7, wenn: julia },
    { typ: 'regler', key: 'cim', label: 'Imaginärteil von c', min: -1.5, max: 1.5, schritt: 0.005, start: 0.27, wenn: julia },
    { typ: 'regler', key: 'iterationen', label: 'Höchste Schrittzahl', min: 50, max: 1000, schritt: 10, start: 200 },
    { typ: 'regler', key: 'mx', label: 'Bildmitte, Realteil', min: -2.5, max: 2.5, start: -0.6, zeige: (v) => fmt(v, 6) },
    { typ: 'regler', key: 'my', label: 'Bildmitte, Imaginärteil', min: -2, max: 2, start: 0, zeige: (v) => fmt(v, 6) },
    { typ: 'regler', key: 'zoom', label: 'Vergrößerung', min: 1, max: MAXZOOM, start: 1, log: true, zeige: (v) => `${fmt(v)}×` },
  ],
  modell: 'Wiederholt wird z → z² + c. Schwarzblaue Punkte sind in der höchsten Schrittzahl nicht entkommen. Ob sie wirklich zur Menge gehören, zeigt das nicht: Mehr Schritte können Punkte am Rand noch aussortieren. Die Farben zeigen nur, wie schnell ein Punkt entkommt. Bei etwa 10¹²-facher Vergrößerung endet die Rechengenauigkeit.',
  hilfe: 'Tippe auf eine Stelle, um dort dreifach zu vergrößern. „Zurück“ nimmt den letzten Schritt zurück. Bei tiefem Zoom hilft eine höhere Schrittzahl.',
  Ansicht,
};
export default sim;
