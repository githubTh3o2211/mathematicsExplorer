import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import type { SimDefinition, SimProps } from '../types';

const R = 3, FELD: Feld = { x: [-3.9, 3.9], y: [-1.15, 4] };
const g = (x: number) => `${fmt(x, 4)}°`;

function Ansicht({ p, setze }: SimProps) {
  // w ist der Winkel BMC am Mittelpunkt. Daraus folgen die Winkel bei A und B exakt.
  const w: number = p.winkel, r = (w * Math.PI) / 180, C: [number, number] = [R * Math.cos(r), R * Math.sin(r)], al = w / 2, be = 90 - w / 2, a = (al * Math.PI) / 180, b = (be * Math.PI) / 180, vonC = (x: number, y: number) => Math.atan2(y - C[1], x - C[0]);
  const zeichne = (s: Stift) => {
    const klein = s.w < 560;
    s.ctx.beginPath(); s.ctx.arc(s.X(0), s.Y(0), R * s.ex, 0, Math.PI, true); s.ctx.strokeStyle = F.leise; s.ctx.lineWidth = 2.5; s.ctx.stroke();
    if (p.hilfslinie) { s.vieleck([[-R, 0], [0, 0], C], `${F.gelb}2e`); s.vieleck([[R, 0], [0, 0], C], `${F.blau}2e`); } else s.vieleck([[-R, 0], [R, 0], C], 'rgb(147 208 140 / 0.14)');
    s.vieleck([[-R, 0], [R, 0], C], undefined, F.text, 3);
    const wa = vonC(-R, 0), wb = vonC(R, 0), text = (t: string, x: number, y: number, richtung: number, abst: number, farbe: string) => s.text(t, x, y, farbe, Math.cos(richtung) * abst, -Math.sin(richtung) * abst + 5, klein ? 14 : 16, 'center');
    s.winkel(-R, 0, 0, a, F.gelb, 46, `${F.gelb}55`); s.winkel(R, 0, Math.PI - b, Math.PI, F.blau, 46, `${F.blau}55`);
    text(`α = ${g(al)}`, -R, 0, a / 2, klein ? 78 : 92, F.gelb); text(`β = ${g(be)}`, R, 0, Math.PI - b / 2, klein ? 78 : 92, F.blau);
    if (p.hilfslinie) {
      s.strecke(0, 0, ...C, F.rot, 3); s.winkel(...C, wa, wa + a, F.gelb, 42, `${F.gelb}55`); s.winkel(...C, wa + a, wa + a + b, F.blau, 42, `${F.blau}55`); text('α', ...C, wa + a / 2, 58, F.gelb); text('β', ...C, wa + a + b / 2, 58, F.blau);
      // Gleich lange Strecken bekommen denselben Strich
      for (const [x, y] of [[-R, 0], [R, 0], C]) { const L = Math.hypot(x, y), nx = -y / L, ny = x / L, k = 7 / s.ex; s.strecke(x / 2 - nx * k, y / 2 - ny * k, x / 2 + nx * k, y / 2 + ny * k, F.rot, 3); }
      s.text('MA = MB = MC = r', 0, 0, F.rot, 0, klein ? 46 : 44, 16, 'center');
    } else {
      const k = 24 / s.ex, u = [Math.cos(wa) * k, Math.sin(wa) * k], v = [Math.cos(wb) * k, Math.sin(wb) * k]; s.zug([[C[0] + u[0], C[1] + u[1]], [C[0] + u[0] + v[0], C[1] + u[1] + v[1]], [C[0] + v[0], C[1] + v[1]]], F.gruen, 3); s.punkt(C[0] + (u[0] + v[0]) / 2, C[1] + (u[1] + v[1]) / 2, F.gruen, 2.8);
    }
    text('C', ...C, Math.atan2(C[1], C[0]), 28, F.text); s.punkt(0, 0, F.leise, 5); s.text('M', 0, 0, F.leise, 0, 22, 16, 'center'); s.punkt(-R, 0, F.gelb, 6); s.punkt(R, 0, F.blau, 6); s.text('A', -R, 0, F.text, -4, 24, 18, 'right'); s.text('B', R, 0, F.text, 4, 24, 18);
    s.text(p.hilfslinie ? 'α + β + (α + β) = 180°, also α + β = 90°' : 'Der Winkel bei C ist immer 90°.', 0, s.feld.y[1], F.gruen, 0, klein ? 28 : 34, klein ? 16 : 23, 'center');
  };
  return <Ebene fest feld={FELD} zeichne={zeichne} beschreibung={`Halbkreis über AB mit dem Punkt C, bei C ein rechter Winkel, α = ${g(al)}, β = ${g(be)}`} punkte={[{ id: 'c', x: C[0], y: C[1], farbe: F.rot, r: 10 }]}
    onPunkt={(_, x, y) => { const v = (Math.atan2(y, x) * 180) / Math.PI; setze({ winkel: Math.max(5, Math.min(175, Math.round(y < 0 ? (x > 0 ? 5 : 175) : v))) }); }} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'regler', key: 'winkel', label: 'Lage von C (Winkel BMC)', min: 5, max: 175, schritt: 1, start: 65, zeige: (v) => g(v) },
    { typ: 'schalter', key: 'hilfslinie', label: 'Hilfslinie MC: Warum ist das so?', start: false },
  ],
  werte: (p) => [{ label: 'α bei A', wert: g(p.winkel / 2) }, { label: 'β bei B', wert: g(90 - p.winkel / 2) }, { label: 'α + β', wert: '90°' }, { label: 'γ bei C', wert: '90°' }],
  modell: 'C liegt genau auf dem Kreis mit dem Durchmesser AB, aber nie auf A oder B selbst. Die Winkel sind exakt. Liegt C innerhalb des Kreises, ist der Winkel größer als 90°, außerhalb ist er kleiner.',
  hilfe: 'Ziehe C über den Halbkreis. Mit der Hilfslinie entstehen zwei gleichschenklige Dreiecke.',
  Ansicht,
};
export default sim;
