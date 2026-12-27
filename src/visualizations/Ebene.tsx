import { useEffect, useRef } from 'react';
import { fmt } from '../utils/format';
import { Canvas2D, F, kreis, linie, pfeil, schrift, type Ctx } from './Canvas2D';

export interface Feld { x: [number, number]; y: [number, number] }
export interface Zugpunkt { id: string; x: number; y: number; farbe?: string; label?: string; r?: number }

/** Schrittweite 1, 2 oder 5 mal Zehnerpotenz, sodass etwa alle `px` Bildpunkte eine Linie liegt */
export function rasterschritt(einheitenProPixel: number, px = 70) { const s = einheitenProPixel * px, e = 10 ** Math.floor(Math.log10(s)), m = s / e; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e; }

/** Zeichenstift in mathematischen Koordinaten */
export class Stift {
  constructor(public ctx: Ctx, public w: number, public h: number, public feld: Feld) {}
  X = (x: number) => ((x - this.feld.x[0]) / (this.feld.x[1] - this.feld.x[0])) * this.w;
  Y = (y: number) => this.h - ((y - this.feld.y[0]) / (this.feld.y[1] - this.feld.y[0])) * this.h;
  /** Bildpunkte je Einheit */
  get ex() { return this.w / (this.feld.x[1] - this.feld.x[0]); }
  get ey() { return this.h / (this.feld.y[1] - this.feld.y[0]); }
  achsen(opt: { gitter?: boolean; x?: string; y?: string; zahlen?: boolean; pi?: boolean } = {}) {
    const { ctx, feld, w, h } = this, sx = opt.pi ? Math.PI / 2 * Math.max(1, Math.round(rasterschritt(1 / this.ex, 80) / (Math.PI / 2))) : rasterschritt(1 / this.ex), sy = rasterschritt(1 / this.ey, 56), ox = Math.min(w - 4, Math.max(4, this.X(0))), oy = Math.min(h - 4, Math.max(4, this.Y(0)));
    ctx.lineWidth = 1;
    if (opt.gitter !== false) {
      ctx.strokeStyle = 'rgb(47 86 99 / 0.5)'; ctx.beginPath();
      for (let x = Math.ceil(feld.x[0] / sx) * sx; x <= feld.x[1]; x += sx) { ctx.moveTo(this.X(x), 0); ctx.lineTo(this.X(x), h); }
      for (let y = Math.ceil(feld.y[0] / sy) * sy; y <= feld.y[1]; y += sy) { ctx.moveTo(0, this.Y(y)); ctx.lineTo(w, this.Y(y)); }
      ctx.stroke();
    }
    ctx.strokeStyle = F.leise; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, this.Y(0)); ctx.lineTo(w, this.Y(0)); ctx.moveTo(this.X(0), 0); ctx.lineTo(this.X(0), h); ctx.stroke();
    if (opt.zahlen !== false) {
      ctx.font = schrift(12.5); ctx.fillStyle = F.leise; ctx.textAlign = 'center';
      const unten = oy + 17 > h - 4 ? oy - 8 : oy + 17;
      for (let x = Math.ceil(feld.x[0] / sx) * sx; x <= feld.x[1]; x += sx) if (Math.abs(x) > sx / 9 && this.X(x) > 14 && this.X(x) < w - 14) ctx.fillText(opt.pi ? piText(x) : fmt(Number(x.toPrecision(10)), 6), this.X(x), unten);
      const links = ox < 44; ctx.textAlign = links ? 'left' : 'right';
      for (let y = Math.ceil(feld.y[0] / sy) * sy; y <= feld.y[1]; y += sy) if (Math.abs(y) > sy / 9 && this.Y(y) > 12 && this.Y(y) < h - 8) ctx.fillText(fmt(Number(y.toPrecision(10)), 6), links ? ox + 7 : ox - 7, this.Y(y) + 4);
    }
    ctx.font = schrift(14, 600); ctx.fillStyle = F.text;
    if (opt.x) { ctx.textAlign = 'right'; ctx.fillText(opt.x, w - 10, oy - 9 < 14 ? oy + 32 : oy - 9); }
    if (opt.y) { ctx.textAlign = 'left'; ctx.fillText(opt.y, ox + 9 > w - 40 ? ox - 34 : ox + 9, 18); }
  }
  /** Graph von f. Polstellen und Lücken werden nicht überbrückt. */
  kurve(f: (x: number) => number, farbe: string = F.gelb, breite = 2.6, von = this.feld.x[0], bis = this.feld.x[1], strich: number[] = []) {
    const { ctx, h } = this; let an = false, vorY = 0;
    ctx.strokeStyle = farbe; ctx.lineWidth = breite; ctx.setLineDash(strich); ctx.beginPath();
    const a = Math.max(0, this.X(von)), b = Math.min(this.w, this.X(bis)), breiteX = this.feld.x[1] - this.feld.x[0];
    for (let px = a; px <= b + 1e-9; px += Math.min(0.75, Math.max(0.05, b - px || 1))) {
      const x = this.feld.x[0] + (px / this.w) * breiteX, y = f(x), Y = this.Y(y);
      if (!Number.isFinite(y)) { an = false; continue; }
      const yy = Math.max(-h * 4, Math.min(h * 5, Y));
      if (an && Math.abs(yy - vorY) > h * 1.2) { const m = f(x - (0.375 / this.w) * breiteX), M = this.Y(m); if (!(Number.isFinite(m) && (M - vorY) * (yy - M) >= 0 && Math.abs(M - vorY) > 2 && Math.abs(yy - M) > 2)) an = false; }
      if (an) ctx.lineTo(px, yy); else ctx.moveTo(px, yy);
      an = true; vorY = yy;
      if (px >= b) break;
    }
    ctx.stroke(); ctx.setLineDash([]);
  }
  /** Fläche zwischen f und g (Vorgabe: x-Achse) */
  flaeche(f: (x: number) => number, von: number, bis: number, farbe: string, g: (x: number) => number = () => 0) {
    const { ctx } = this, n = 240; ctx.beginPath();
    for (let i = 0; i <= n; i++) { const x = von + ((bis - von) * i) / n; ctx.lineTo(this.X(x), this.grenze(this.Y(f(x)))); }
    for (let i = n; i >= 0; i--) { const x = von + ((bis - von) * i) / n; ctx.lineTo(this.X(x), this.grenze(this.Y(g(x)))); }
    ctx.closePath(); ctx.fillStyle = farbe; ctx.fill();
  }
  private grenze = (y: number) => (Number.isFinite(y) ? Math.max(-this.h * 4, Math.min(this.h * 5, y)) : this.Y(0));
  strecke(x1: number, y1: number, x2: number, y2: number, farbe: string = F.leise, breite = 2, strich: number[] = []) { this.ctx.setLineDash(strich); linie(this.ctx, [[this.X(x1), this.Y(y1)], [this.X(x2), this.Y(y2)]], farbe, breite); this.ctx.setLineDash([]); }
  /** Gerade durch zwei Punkte, bis zum Bildrand */
  gerade(x1: number, y1: number, x2: number, y2: number, farbe: string = F.leise, breite = 2, strich: number[] = []) { const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy); if (L < 1e-12) return; const k = (Math.hypot(this.feld.x[1] - this.feld.x[0], this.feld.y[1] - this.feld.y[0]) + Math.hypot(x1 - this.feld.x[0], y1 - this.feld.y[0])) / L; this.strecke(x1 - dx * k, y1 - dy * k, x1 + dx * k, y1 + dy * k, farbe, breite, strich); }
  vektor(x: number, y: number, dx: number, dy: number, farbe: string = F.gelb, breite = 3) { pfeil(this.ctx, this.X(x), this.Y(y), this.X(x + dx), this.Y(y + dy), farbe, breite); }
  vieleck(p: [number, number][], fuellung?: string, rand?: string, breite = 2) { const { ctx } = this; if (!p.length) return; ctx.beginPath(); p.forEach(([x, y]) => ctx.lineTo(this.X(x), this.Y(y))); ctx.closePath(); if (fuellung) { ctx.fillStyle = fuellung; ctx.fill(); } if (rand) { ctx.strokeStyle = rand; ctx.lineWidth = breite; ctx.stroke(); } }
  /** Linienzug, NaN unterbricht */
  zug(p: [number, number][], farbe: string, breite = 2.4) { const { ctx } = this; ctx.beginPath(); let an = false; for (const [x, y] of p) { if (!Number.isFinite(x) || !Number.isFinite(y)) { an = false; continue; } if (an) ctx.lineTo(this.X(x), this.Y(y)); else ctx.moveTo(this.X(x), this.Y(y)); an = true; } ctx.strokeStyle = farbe; ctx.lineWidth = breite; ctx.stroke(); }
  kreis(x: number, y: number, r: number, farbe?: string, rand?: string, breite = 2) { const { ctx } = this; ctx.beginPath(); ctx.ellipse(this.X(x), this.Y(y), Math.abs(r * this.ex), Math.abs(r * this.ey), 0, 0, 7); if (farbe) { ctx.fillStyle = farbe; ctx.fill(); } if (rand) { ctx.strokeStyle = rand; ctx.lineWidth = breite; ctx.stroke(); } }
  /** Punkt mit fester Größe in Bildpunkten */
  punkt(x: number, y: number, farbe: string = F.gelb, r = 5.5) { if (Number.isFinite(x) && Number.isFinite(y)) kreis(this.ctx, this.X(x), this.Y(y), r, farbe); }
  /** Winkelbogen am Scheitel (x, y) von Winkel a nach b (Bogenmaß, gegen den Uhrzeigersinn) */
  winkel(x: number, y: number, a: number, b: number, farbe: string = F.gelb, r = 30, fuellung?: string) { const { ctx } = this; ctx.beginPath(); ctx.arc(this.X(x), this.Y(y), r, -a, -b, true); ctx.strokeStyle = farbe; ctx.lineWidth = 2; ctx.stroke(); if (fuellung) { ctx.lineTo(this.X(x), this.Y(y)); ctx.closePath(); ctx.fillStyle = fuellung; ctx.fill(); } }
  /** Text an einer mathematischen Stelle, um (dx, dy) Bildpunkte versetzt, mit dunklem Saum */
  text(t: string, x: number, y: number, farbe: string = F.text, dx = 9, dy = -9, px = 14, align: CanvasTextAlign = 'left') { const { ctx } = this; ctx.font = schrift(px, 580); ctx.textAlign = align; ctx.lineWidth = 4; ctx.strokeStyle = 'rgb(7 22 28 / 0.85)'; ctx.strokeText(t, this.X(x) + dx, this.Y(y) + dy); ctx.fillStyle = farbe; ctx.fillText(t, this.X(x) + dx, this.Y(y) + dy); }
}
export function piText(x: number): string { const h = Math.round((x / Math.PI) * 2), z = h % 2 ? h : h / 2, v = z < 0 ? '−' : '', b = Math.abs(z); return h === 0 ? '0' : `${v}${b === 1 ? '' : b}π${h % 2 ? '/2' : ''}`; }

interface Props {
  feld: Feld;
  /** gleicher Maßstab auf beiden Achsen, Vorgabe ja */
  gleich?: boolean;
  zeichne: (s: Stift, dt: number) => void;
  punkte?: Zugpunkt[];
  onPunkt?: (id: string, x: number, y: number) => void;
  /** Klick auf eine freie Stelle */
  onKlick?: (x: number, y: number) => void;
  /** Ausschnitt lässt sich nicht verschieben und zoomen */
  fest?: boolean;
  laeuft?: boolean;
  beschreibung: string;
  onFeld?: (f: Feld) => void;
}

/**
 * Koordinatenebene. Punkte lassen sich ziehen, der freie Grund verschiebt den Ausschnitt, Strg und Mausrad oder die Knöpfe zoomen.
 * Ändert sich `feld`, springt der Ausschnitt dorthin zurück.
 */
export function Ebene({ feld, gleich = true, zeichne, punkte = [], onPunkt, onKlick, fest = false, laeuft = false, beschreibung, onFeld }: Props) {
  const sicht = useRef<Feld>(feld), box = useRef<HTMLDivElement>(null), zug = useRef<{ id: string | null; x: number; y: number; weit: boolean; start: Feld } | null>(null), letzte = useRef<Stift | null>(null), schluessel = JSON.stringify(feld);
  useEffect(() => { sicht.current = JSON.parse(schluessel); onFeld?.(sicht.current); }, [schluessel]);
  /** Sichtbarer Ausschnitt: bei gleichem Maßstab wird die zu kurze Richtung verlängert */
  const passend = (w: number, h: number): Feld => {
    const f = sicht.current; if (!gleich) return f;
    const bx = f.x[1] - f.x[0], by = f.y[1] - f.y[0], e = Math.max(bx / w, by / h), mx = (f.x[0] + f.x[1]) / 2, my = (f.y[0] + f.y[1]) / 2;
    return { x: [mx - (e * w) / 2, mx + (e * w) / 2], y: [my - (e * h) / 2, my + (e * h) / 2] };
  };
  const zoome = (k: number, cx?: number, cy?: number) => {
    const s = letzte.current; if (!s) return;
    const f = s.feld, mx = cx ?? (f.x[0] + f.x[1]) / 2, my = cy ?? (f.y[0] + f.y[1]) / 2, b = (f.x[1] - f.x[0]) * k;
    if (b < 1e-6 || b > 1e7) return;
    sicht.current = { x: [mx + (f.x[0] - mx) * k, mx + (f.x[1] - mx) * k], y: [my + (f.y[0] - my) * k, my + (f.y[1] - my) * k] }; onFeld?.(sicht.current);
  };
  const zoomRef = useRef(zoome); zoomRef.current = zoome;
  useEffect(() => {
    if (fest) return;
    const el = box.current!, rad = (e: WheelEvent) => { if (!e.ctrlKey && !e.metaKey && !document.fullscreenElement) return; e.preventDefault(); const r = el.getBoundingClientRect(), s = letzte.current; if (s) zoomRef.current(Math.exp(Math.sign(e.deltaY) * 0.16), s.feld.x[0] + ((e.clientX - r.left) / r.width) * (s.feld.x[1] - s.feld.x[0]), s.feld.y[1] - ((e.clientY - r.top) / r.height) * (s.feld.y[1] - s.feld.y[0])); };
    el.addEventListener('wheel', rad, { passive: false });
    return () => el.removeEventListener('wheel', rad);
  }, [fest]);
  const aktiv = !fest || !!onPunkt || !!onKlick;
  return (
    <div ref={box} className="zeichenflaeche">
      <Canvas2D laeuft={laeuft} beschreibung={beschreibung}
        onZeiger={!aktiv ? undefined : (art, px, py, w, h) => {
          const s = letzte.current; if (!s) return;
          const x = s.feld.x[0] + (px / w) * (s.feld.x[1] - s.feld.x[0]), y = s.feld.y[1] - (py / h) * (s.feld.y[1] - s.feld.y[0]);
          if (art === 'down') {
            let id: string | null = null, best = 26;
            if (onPunkt) for (const p of punkte) { const d = Math.hypot(s.X(p.x) - px, s.Y(p.y) - py); if (d < best) { best = d; id = p.id; } }
            zug.current = { id, x: px, y: py, weit: false, start: { x: [...s.feld.x], y: [...s.feld.y] } };
          } else if (art === 'move' && zug.current) {
            const z = zug.current; if (Math.hypot(px - z.x, py - z.y) > 4) z.weit = true;
            if (z.id) onPunkt?.(z.id, x, y);
            else if (!fest && z.weit) { const dx = ((px - z.x) / w) * (z.start.x[1] - z.start.x[0]), dy = ((py - z.y) / h) * (z.start.y[1] - z.start.y[0]); sicht.current = { x: [z.start.x[0] - dx, z.start.x[1] - dx], y: [z.start.y[0] + dy, z.start.y[1] + dy] }; onFeld?.(sicht.current); }
          } else if (art === 'up') { const z = zug.current; zug.current = null; if (z && !z.weit && !z.id) onKlick?.(x, y); }
        }}
        zeichne={(ctx, w, h, dt) => {
          const s = new Stift(ctx, w, h, passend(w, h)); letzte.current = s;
          zeichne(s, dt);
          for (const p of punkte) { if (onPunkt) { ctx.globalAlpha = 0.25; s.punkt(p.x, p.y, p.farbe ?? F.gelb, (p.r ?? 7) + 6); ctx.globalAlpha = 1; } s.punkt(p.x, p.y, p.farbe ?? F.gelb, p.r ?? 7); if (p.label) s.text(p.label, p.x, p.y, F.text, 11, -11); }
        }} />
      {!fest && <div className="zoom" role="group" aria-label="Ausschnitt"><button type="button" className="knopf klein" aria-label="Vergrößern" onClick={() => zoome(0.7)}>+</button><button type="button" className="knopf klein" aria-label="Verkleinern" onClick={() => zoome(1 / 0.7)}>−</button><button type="button" className="knopf klein" aria-label="Ausschnitt zurücksetzen" onClick={() => { sicht.current = feld; onFeld?.(feld); }}>1:1</button></div>}
    </div>
  );
}
