import { useEffect, useRef, type PointerEvent } from 'react';
import { useFortschritt } from '../app/store';
import { zeit } from './types';

export const F = {
  text: '#ecf1ec', leise: '#a9c0c2', linie: '#2f5663', flaeche: '#13303a', grund: '#07161c',
  gelb: '#f5b94a', blau: '#7fd0e6', rot: '#f2846c', gruen: '#93d08c', violett: '#bba6f2',
};
export const schrift = (px = 14, w = 520) => `${w} ${px}px "Archivo Variable", system-ui, sans-serif`;
export type Ctx = CanvasRenderingContext2D;

interface Props {
  laeuft: boolean;
  /** dt in Sekunden, 0 bei Pause */
  zeichne: (ctx: Ctx, w: number, h: number, dt: number) => void;
  onZeiger?: (art: 'down' | 'move' | 'up', x: number, y: number, w: number, h: number) => void;
  beschreibung: string;
}

/** Zeichenfläche mit eigener Bildschleife. Ruht, wenn sie nicht zu sehen ist. */
export function Canvas2D({ laeuft, zeichne, onZeiger, beschreibung }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { qualitaet } = useFortschritt();
  const aktuell = useRef({ zeichne, laeuft });
  aktuell.current = { zeichne, laeuft };

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    let frame = 0, last = 0, sichtbar = true;
    const loop = (t: number) => {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      last = t;
      const dpr = Math.min(qualitaet === 'hoch' ? 2 : 1, devicePixelRatio || 1);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (w && h) {
        const W = Math.round(w * dpr), H = Math.round(h * dpr);
        if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = 1; ctx.setLineDash([]); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        aktuell.current.zeichne(ctx, w, h, aktuell.current.laeuft ? dt * zeit.tempo : 0);
      }
      frame = sichtbar ? requestAnimationFrame(loop) : 0;
    };
    const io = new IntersectionObserver(([e]) => {
      sichtbar = e.isIntersecting;
      if (sichtbar && !frame) { last = 0; frame = requestAnimationFrame(loop); }
    });
    io.observe(canvas);
    frame = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(frame); io.disconnect(); };
  }, [qualitaet]);

  const zeiger = (art: 'down' | 'move' | 'up') => (e: PointerEvent<HTMLCanvasElement>) => {
    if (!onZeiger) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (art === 'down') e.currentTarget.setPointerCapture(e.pointerId);
    onZeiger(art, e.clientX - r.left, e.clientY - r.top, r.width, r.height);
  };
  return (
    <canvas ref={ref} role="img" aria-label={beschreibung} className="zeichenflaeche"
      style={{ width: '100%', height: '100%', cursor: onZeiger ? 'grab' : 'default', touchAction: onZeiger ? 'none' : 'auto' }}
      onPointerDown={zeiger('down')} onPointerMove={zeiger('move')} onPointerUp={zeiger('up')} onPointerCancel={zeiger('up')} />
  );
}

/* Zeichenhilfen */
export function linie(ctx: Ctx, pts: [number, number][], farbe: string, breite = 2) {
  if (pts.length < 2) return;
  ctx.beginPath(); ctx.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i]);
  ctx.strokeStyle = farbe; ctx.lineWidth = breite; ctx.stroke();
}
export function kreis(ctx: Ctx, x: number, y: number, r: number, farbe: string) {
  ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, 7); ctx.fillStyle = farbe; ctx.fill();
}
export function pfeil(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, farbe: string, breite = 3) {
  const L = Math.hypot(x2 - x1, y2 - y1);
  if (L < 2) return;
  const a = Math.atan2(y2 - y1, x2 - x1), k = Math.min(12, L * 0.6);
  ctx.strokeStyle = ctx.fillStyle = farbe; ctx.lineWidth = breite;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(a) * k * 0.8, y2 - Math.sin(a) * k * 0.8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - k * Math.cos(a - 0.45), y2 - k * Math.sin(a - 0.45)); ctx.lineTo(x2 - k * Math.cos(a + 0.45), y2 - k * Math.sin(a + 0.45));
  ctx.fill();
}
export function text(ctx: Ctx, s: string, x: number, y: number, farbe = F.text, px = 14, align: CanvasTextAlign = 'left') {
  ctx.font = schrift(px); ctx.fillStyle = farbe; ctx.textAlign = align; ctx.fillText(s, x, y);
}

/** Einfaches Diagramm mit Achsen. Gibt die Umrechnung in Bildpunkte zurück. */
export function achsen(ctx: Ctx, r: { x: number; y: number; w: number; h: number }, x: [number, number], y: [number, number], lx: string, ly: string, lxTiefe = 18) {
  const X = (v: number) => r.x + ((v - x[0]) / (x[1] - x[0])) * r.w;
  const Y = (v: number) => r.y + r.h - ((v - y[0]) / (y[1] - y[0])) * r.h;
  ctx.strokeStyle = F.linie; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x, r.y + r.h); ctx.lineTo(r.x + r.w, r.y + r.h); ctx.stroke();
  if (y[0] < 0 && y[1] > 0) { ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(r.x, Y(0)); ctx.lineTo(r.x + r.w, Y(0)); ctx.stroke(); ctx.setLineDash([]); }
  text(ctx, lx, r.x + r.w, r.y + r.h + lxTiefe, F.leise, 13, 'right');
  text(ctx, ly, r.x, r.y - 8, F.leise, 13);
  return { X, Y };
}
