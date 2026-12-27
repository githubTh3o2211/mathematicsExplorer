import type { ReactNode } from 'react';
import { Tex } from '../../components/Text';
import { Bruch, br } from '../../mathe/bruch';
import { ggt, kgv } from '../../mathe/zahlen';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';

type Art = 'kreis' | 'rechteck' | 'strahl' | 'menge';
interface P { op: string; z1: number; n1: number; z2: number; n2: number; faktor: number; bild: Art; schritt: number }
const A = F.gelb, B = F.blau, C = F.gruen;
const tf = (z: number, n: number) => `\\frac{${z}}{${n}}`, wert = (z: number, n: number) => { const w = z / n, g = Number(w.toFixed(4)); return `${Math.abs(g - w) < 1e-12 ? '' : '≈ '}${fmt(w, 4)}`; };

/* ---------- Bilder ---------- */
/** Farbe des i-ten Teils. Bei Summen liegen beide Anteile hintereinander. */
type Faerbung = (i: number) => string | null;
const bis = (z: number, farbe: string): Faerbung => (i) => (i < z ? farbe : null);
const summe = (a: number, b: number): Faerbung => (i) => (i < a ? A : i < a + b ? B : null);
/** weggenommen: gestrichelte Teile */
const rest = (a: number, b: number): Faerbung => (i) => (i < a - b ? C : i < a ? 'weg' : null);

function Ganzes({ n, von, farbe, bild }: { n: number; von: number; farbe: Faerbung; bild: Art }) {
  const teile = Array.from({ length: n }, (_, i) => farbe(von + i)), rand = n > 72 ? 0 : n > 30 ? 0.7 : 1.6, voll = (f: string | null) => (f === 'weg' ? 'url(#weg)' : (f ?? F.flaeche));
  if (bild === 'menge') { const s = Math.ceil(Math.sqrt(n * 1.3)), d = 112 / Math.max(s, Math.ceil(n / s)); return <g>{teile.map((f, i) => <circle key={i} cx={4 + d * ((i % s) + 0.5)} cy={4 + d * (Math.floor(i / s) + 0.5)} r={d * 0.39} fill={voll(f)} stroke={f && f !== 'weg' ? 'none' : F.leise} strokeWidth="1.2" />)}</g>; }
  if (bild === 'rechteck') return <g>{teile.map((f, i) => <rect key={i} x={2 + (116 * i) / n} y="14" width={116 / n} height="92" fill={voll(f)} stroke={F.grund} strokeWidth={rand} />)}<rect x="2" y="14" width="116" height="92" fill="none" stroke={F.leise} strokeWidth="2" /></g>;
  const ort = (i: number, r = 56): [number, number] => [60 + r * Math.sin((2 * Math.PI * i) / n), 60 - r * Math.cos((2 * Math.PI * i) / n)];
  return <g>{n === 1 ? <circle cx="60" cy="60" r="56" fill={voll(teile[0])} /> : teile.map((f, i) => <path key={i} d={`M60 60 L${ort(i)} A56 56 0 ${n < 2 ? 1 : 0} 1 ${ort(i + 1)}Z`} fill={voll(f)} stroke={F.grund} strokeWidth={rand} />)}<circle cx="60" cy="60" r="56" fill="none" stroke={F.leise} strokeWidth="2" /></g>;
}
const Muster = () => <defs><pattern id="weg" width="7" height="7" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill={F.flaeche} /><rect width="2.4" height="7" fill={F.rot} /></pattern></defs>;
/** So viele Ganze, wie der Zähler braucht, höchstens sechs */
function Bild({ z, n, bild, farbe = bis(z, A), name, ganze }: { z: number; n: number; bild: Art; farbe?: Faerbung; name?: ReactNode; ganze?: number }) {
  const k = Math.min(6, ganze ?? Math.max(1, Math.ceil(z / n))), mehr = Math.ceil(z / n) > k;
  return (
    <figure className="bruchbild">
      <svg viewBox={`0 0 ${k * 126 - 6} 120`} style={{ maxWidth: `${k === 1 ? 17 : k * 9.5}rem` }} role="img" aria-label={`${z} von ${n} gleichen Teilen${k > 1 ? `, verteilt auf ${k} Ganze` : ''}`}><Muster />{Array.from({ length: k }, (_, g) => <g key={g} transform={`translate(${g * 126} 0)`}><Ganzes n={n} von={g * n} farbe={farbe} bild={bild} /></g>)}</svg>
      <figcaption>{name ?? <Tex>{tf(z, n)}</Tex>}{mehr && <small className="leise"> und noch mehr Ganze</small>}</figcaption>
    </figure>
  );
}
const Zeichen = ({ children }: { children: string }) => <span className="rechenzeichen"><Tex>{children}</Tex></span>;

/** Zahlenstrahl mit Unterteilung, Sprüngen und Punkten */
function Strahl({ n, spruenge = [], punkte = [] }: { n: number; spruenge?: { von: number; bis: number; farbe: string; text: string }[]; punkte?: { w: number; farbe: string; text: string; unten?: boolean }[] }) {
  const max = Math.max(1, Math.ceil(Math.max(...spruenge.flatMap((s) => [s.von, s.bis]), ...punkte.map((p) => p.w)) - 1e-9)), X = (v: number) => 40 + (v / max) * 820, fein = n * max <= 120;
  return (
    <svg viewBox="0 0 900 190" className="bruchstrahl" role="img" aria-label={`Zahlenstrahl von 0 bis ${max}, jedes Ganze in ${n} Teile geteilt. ${punkte.map((p) => p.text).join(', ')}`}>
      <line x1="20" x2="885" y1="120" y2="120" stroke={F.leise} strokeWidth="2.5" />
      {fein && Array.from({ length: n * max + 1 }, (_, i) => <line key={i} x1={X(i / n)} x2={X(i / n)} y1={i % n ? 113 : 106} y2={i % n ? 127 : 134} stroke={F.leise} strokeWidth={i % n ? 1.3 : 2.5} />)}
      {Array.from({ length: max + 1 }, (_, i) => <text key={i} x={X(i)} y="158" textAnchor="middle" fontSize="19" fontWeight="600" fill={F.text}>{i}</text>)}
      {spruenge.map((s, i) => { const a = X(s.von), b = X(s.bis), h = Math.min(70, Math.max(18, Math.abs(b - a) * 0.4)); return <g key={i}><path d={`M${a} 118 Q${(a + b) / 2} ${118 - 2 * h} ${b} 118`} fill="none" stroke={s.farbe} strokeWidth="3.5" /><path d={`M${b} 118 l${b > a ? -6 : 6} -11 M${b} 118 l${b > a ? -12 : 12} -4`} stroke={s.farbe} strokeWidth="3.5" strokeLinecap="round" />{Math.abs(b - a) > 34 && <text x={(a + b) / 2} y={118 - h - 8} textAnchor="middle" fontSize="18" fontWeight="600" fill={s.farbe}>{s.text}</text>}</g>; })}
      {punkte.map((p, i) => <g key={i}><circle cx={X(p.w)} cy="120" r="8" fill={p.farbe} /><text x={X(p.w)} y={p.unten ? 182 : 92} textAnchor="middle" fontSize="19" fontWeight="650" fill={p.farbe}>{p.text}</text></g>)}
    </svg>
  );
}
/** Malnehmen als Fläche: Spalten für den einen, Zeilen für den anderen Bruch */
function Flaeche({ z1, n1, z2, n2, zeile, produkt }: { z1: number; n1: number; z2: number; n2: number; zeile: boolean; produkt: boolean }) {
  const gx = Math.max(1, Math.ceil(z1 / n1)), gy = Math.max(1, Math.ceil(z2 / n2)), e = Math.min(260, 620 / gx, 330 / gy), dx = e / n1, dy = e / n2, H = gy * e, W = gx * e;
  return (
    <svg viewBox={`-4 -34 ${W + 100} ${H + 42}`} style={{ width: '100%', maxWidth: `${(W + 100) / 14}rem` }} role="img" aria-label={`Rechteck mit ${n1} Spalten und ${zeile ? n2 : 1} Zeilen je Ganzem. ${produkt ? `${z1 * z2} Felder gehören zu beiden Brüchen.` : ''}`}>
      <rect width={W} height={H} fill={F.flaeche} />
      <rect width={z1 * dx} height={H} fill={A} opacity={produkt ? 0.35 : 0.85} />
      {zeile && <rect y={H - z2 * dy} width={W} height={z2 * dy} fill={B} opacity={produkt ? 0.35 : 0.6} />}
      {produkt && <rect y={H - z2 * dy} width={z1 * dx} height={z2 * dy} fill={C} />}
      {Array.from({ length: n1 * gx + 1 }, (_, i) => <line key={`x${i}`} x1={i * dx} x2={i * dx} y1="0" y2={H} stroke={i % n1 ? F.grund : F.text} strokeWidth={i % n1 ? 1.3 : 2.5} />)}
      {Array.from({ length: (zeile ? n2 : 1) * gy + 1 }, (_, i) => { const k = zeile ? n2 : 1; return <line key={`y${i}`} y1={H - (i * e) / k} y2={H - (i * e) / k} x1="0" x2={W} stroke={i % k ? F.grund : F.text} strokeWidth={i % k ? 1.3 : 2.5} />; })}
      <text x={(z1 * dx) / 2} y="-11" textAnchor="middle" fontSize="19" fontWeight="650" fill={A}>{z1}/{n1}</text>
      {zeile && <text x={W + 12} y={H - (z2 * dy) / 2 + 6} fontSize="19" fontWeight="650" fill={B}>{z2}/{n2}</text>}
    </svg>
  );
}

/* ---------- Ablauf ---------- */
interface Schritt { titel: string; text: string; tex: string; bild: ReactNode }
const reihe = (...k: ReactNode[]) => <div className="bruchreihe">{k.map((x, i) => <div key={i} style={{ display: 'contents' }}>{x}</div>)}</div>;
const gemischt = (z: number, n: number) => { const g = Math.floor(z / n), r = z % n; return z > n && r ? `${g}\\,${tf(r, n)}` : ''; };
function gekuerzt(z: number, n: number, bild: Art, farbe: string): Schritt[] {
  const g = ggt(z, n), K: Schritt[] = [];
  if (z === 0) return [];
  if (g > 1) K.push({ titel: 'Kürzen', text: `Zähler und Nenner lassen sich beide durch ${g} teilen. Je ${g} kleine Stücke werden zu einem größeren, die Menge bleibt gleich.`, tex: `${tf(z, n)} = \\frac{${z} : ${g}}{${n} : ${g}} = ${n / g === 1 ? z / g : tf(z / g, n / g)}`, bild: bild === 'strahl' ? <Strahl n={n / g} punkte={[{ w: z / n, farbe, text: n / g === 1 ? `${z / g}` : `${z / g}/${n / g}` }]} /> : reihe(<Bild z={z} n={n} bild={bild} farbe={bis(z, farbe)} />, <Zeichen>=</Zeichen>, <Bild z={z / g} n={n / g} bild={bild} farbe={bis(z / g, farbe)} />) });
  return K;
}
export function ablauf(p: P): Schritt[] {
  const { z1, n1, z2, n2, bild } = p, H = kgv(n1, n2), e1 = H / n1, e2 = H / n2, Z1 = z1 * e1, Z2 = z2 * e2, strahl = bild === 'strahl';
  const beide = (a: number, na: number, b: number, nb: number, zeichen: string) => strahl ? <Strahl n={na === nb ? na : 1} punkte={[{ w: a / na, farbe: A, text: `${a}/${na}` }, { w: b / nb, farbe: B, text: `${b}/${nb}`, unten: true }]} /> : reihe(<Bild z={a} n={na} bild={bild} />, <Zeichen>{zeichen}</Zeichen>, <Bild z={b} n={nb} bild={bild} farbe={bis(b, B)} />);
  const haupt = (zeichen: string): Schritt => ({ titel: 'Gleich große Stücke machen', text: n1 === n2 ? 'Die Nenner sind schon gleich. Alle Stücke sind gleich groß.' : `Der kleinste gemeinsame Nenner von ${n1} und ${n2} ist ${H}. Beide Brüche werden erweitert, ihr Wert bleibt.`, tex: `${tf(z1, n1)} = ${tf(Z1, H)}, \\qquad ${tf(z2, n2)} = ${tf(Z2, H)}`, bild: beide(Z1, H, Z2, H, zeichen) });
  switch (p.op) {
    case 'zeigen': return [{ titel: 'Was der Bruch bedeutet', text: `Der Nenner ${n1} sagt: Ein Ganzes wird in ${n1} gleiche Teile geteilt. Der Zähler ${z1} sagt: ${z1} davon nehmen wir.`, tex: `${tf(z1, n1)}${gemischt(z1, n1) ? ` = ${gemischt(z1, n1)}` : ''}`, bild: strahl ? <Strahl n={n1} punkte={[{ w: z1 / n1, farbe: A, text: `${z1}/${n1}` }]} /> : reihe(<Bild z={z1} n={n1} bild={bild} name={<Tex>{`${tf(z1, n1)}${gemischt(z1, n1) ? ` = ${gemischt(z1, n1)}` : ''}`}</Tex>} />) }];
    case 'erweitern': { const k = p.faktor; return [{ titel: `Erweitern mit ${k}`, text: k === 1 ? 'Mit 1 ändert sich nichts. Wähle einen größeren Faktor.' : `Jedes Stück wird in ${k} kleinere geteilt. Es sind ${k}-mal so viele Stücke, aber jedes ist nur noch ein ${k}-tel so groß.`, tex: `${tf(z1, n1)} = \\frac{${z1} \\cdot ${k}}{${n1} \\cdot ${k}} = ${tf(z1 * k, n1 * k)}`, bild: strahl ? <Strahl n={n1 * k} punkte={[{ w: z1 / n1, farbe: A, text: `${z1}/${n1} = ${z1 * k}/${n1 * k}` }]} /> : reihe(<Bild z={z1} n={n1} bild={bild} />, <Zeichen>=</Zeichen>, <Bild z={z1 * k} n={n1 * k} bild={bild} />) }]; }
    case 'kuerzen': {
      const k = p.faktor, g = ggt(z1, n1), geht = z1 % k === 0 && n1 % k === 0;
      return [{ titel: `Kürzen durch ${k}`, text: !geht ? `${k} teilt nicht beide Zahlen. ${g > 1 ? `Versuch es mit ${g}.` : 'Dieser Bruch lässt sich gar nicht kürzen.'}` : k === 1 ? 'Durch 1 teilen ändert nichts.' : `Je ${k} Stücke werden zu einem größeren zusammengefasst.${g > k ? ` Der größte gemeinsame Teiler ist ${g}, es geht also noch weiter.` : ' Weiter geht es nicht, der Bruch ist vollständig gekürzt.'}`, tex: geht ? `${tf(z1, n1)} = \\frac{${z1} : ${k}}{${n1} : ${k}} = ${tf(z1 / k, n1 / k)}` : `\\operatorname{ggT}(${z1};\\ ${n1}) = ${g}`, bild: !geht ? reihe(<Bild z={z1} n={n1} bild={strahl ? 'rechteck' : bild} />) : strahl ? <Strahl n={n1} punkte={[{ w: z1 / n1, farbe: A, text: `${z1}/${n1} = ${z1 / k}/${n1 / k}` }]} /> : reihe(<Bild z={z1} n={n1} bild={bild} />, <Zeichen>=</Zeichen>, <Bild z={z1 / k} n={n1 / k} bild={bild} />) }];
    }
    case 'vergleichen': { const v = Z1 < Z2 ? '<' : Z1 > Z2 ? '>' : '='; return [{ titel: 'Beide Brüche ansehen', text: n1 === n2 ? 'Beide Brüche haben gleich große Stücke.' : `Die Stücke sind verschieden groß. ${n1}-tel und ${n2}-tel lassen sich so nicht abzählen.`, tex: `${tf(z1, n1)} \\;?\\; ${tf(z2, n2)}`, bild: beide(z1, n1, z2, n2, '?') }, haupt('?'), { titel: 'Zähler vergleichen', text: v === '=' ? 'Beide Zähler sind gleich. Es ist dieselbe Zahl, nur anders geschrieben.' : `Bei gleichen Nennern entscheidet der Zähler: ${Math.max(Z1, Z2)} Stücke sind mehr als ${Math.min(Z1, Z2)}.`, tex: `${tf(Z1, H)} ${v} ${tf(Z2, H)} \\quad\\Rightarrow\\quad ${tf(z1, n1)} ${v} ${tf(z2, n2)}`, bild: beide(Z1, H, Z2, H, v) }]; }
    case 'plus': { const S = Z1 + Z2; return [{ titel: 'Aufgabe', text: n1 === n2 ? 'Die Stücke sind gleich groß, wir können sofort zusammenzählen.' : 'Verschieden große Stücke darf man nicht einfach zusammenzählen.', tex: `${tf(z1, n1)} + ${tf(z2, n2)}`, bild: beide(z1, n1, z2, n2, '+') }, haupt('+'), { titel: 'Stücke zusammenzählen', text: `${Z1} und ${Z2} Stücke sind ${S} Stücke. Die Größe der Stücke, also der Nenner ${H}, bleibt.`, tex: `${tf(Z1, H)} + ${tf(Z2, H)} = \\frac{${Z1} + ${Z2}}{${H}} = ${tf(S, H)}`, bild: strahl ? <Strahl n={H} spruenge={[{ von: 0, bis: Z1 / H, farbe: A, text: `${Z1}/${H}` }, { von: Z1 / H, bis: S / H, farbe: B, text: `${Z2}/${H}` }]} punkte={[{ w: S / H, farbe: C, text: `${S}/${H}`, unten: true }]} /> : reihe(<Bild z={S} n={H} bild={bild} farbe={summe(Z1, Z2)} />) }, ...gekuerzt(S, H, bild, C)]; }
    case 'minus': { const D = Z1 - Z2; return [{ titel: 'Aufgabe', text: n1 === n2 ? 'Die Stücke sind gleich groß, wir können sofort wegnehmen.' : 'Verschieden große Stücke darf man nicht einfach abziehen.', tex: `${tf(z1, n1)} - ${tf(z2, n2)}`, bild: beide(z1, n1, z2, n2, '-') }, haupt('-'), { titel: 'Stücke wegnehmen', text: D < 0 ? `Von ${Z1} Stücken sollen ${Z2} weg. Das Ergebnis ist negativ, ${-D} Stücke fehlen.` : `Von ${Z1} Stücken gehen ${Z2} weg, es bleiben ${D}. Der Nenner ${H} bleibt.`, tex: `${tf(Z1, H)} - ${tf(Z2, H)} = \\frac{${Z1} - ${Z2}}{${H}} = ${D < 0 ? `-${tf(-D, H)}` : tf(D, H)}`, bild: D < 0 ? beide(Z1, H, Z2, H, '-') : strahl ? <Strahl n={H} spruenge={[{ von: Z1 / H, bis: D / H, farbe: F.rot, text: `−${Z2}/${H}` }]} punkte={[{ w: Z1 / H, farbe: A, text: `${Z1}/${H}`, unten: true }, { w: D / H, farbe: C, text: `${D}/${H}`, unten: true }]} /> : reihe(<Bild z={Z1} n={H} bild={bild} farbe={rest(Z1, Z2)} />) }, ...(D > 0 ? gekuerzt(D, H, bild, C) : [])]; }
    case 'mal': { const Z = z1 * z2, N = n1 * n2, f = { z1, n1, z2, n2 }; return [{ titel: 'Der erste Bruch als Spalten', text: `Gelb sind ${z1} von ${n1} Spalten.`, tex: `${tf(z2, n2)} \\cdot ${tf(z1, n1)} \\quad\\text{heißt: } ${tf(z2, n2)} \\text{ von } ${tf(z1, n1)}`, bild: <Flaeche {...f} zeile={false} produkt={false} /> }, { titel: 'Der zweite Bruch als Zeilen', text: `Jetzt wird quer in ${n2} Zeilen geteilt, ${z2} davon sind blau. Ein Ganzes hat nun ${n1} mal ${n2}, also ${N} Felder.`, tex: `${n1} \\cdot ${n2} = ${N}`, bild: <Flaeche {...f} zeile produkt={false} /> }, { titel: 'Wo sich beide überdecken', text: `Grün sind ${z1} mal ${z2}, also ${Z} Felder von je ${N}. Darum: Zähler mal Zähler, Nenner mal Nenner.`, tex: `${tf(z1, n1)} \\cdot ${tf(z2, n2)} = \\frac{${z1} \\cdot ${z2}}{${n1} \\cdot ${n2}} = ${tf(Z, N)}`, bild: <Flaeche {...f} zeile produkt /> }, ...(N <= 144 ? gekuerzt(Z, N, strahl ? 'strahl' : 'rechteck', C) : ggt(Z, N) > 1 ? [{ titel: 'Kürzen', text: `Zähler und Nenner durch ${ggt(Z, N)} teilen.`, tex: `${tf(Z, N)} = ${br(Z, N).tex()}`, bild: null }] : [])]; }
    default: {
      if (z2 === 0) return [{ titel: 'Das geht nicht', text: 'Durch null kann man nicht teilen. Keine Zahl ergibt mal 0 wieder den ersten Bruch.', tex: `${tf(z1, n1)} : ${tf(0, n2)}`, bild: null }];
      const q = (z1 * n2) / (n1 * z2), k = Math.floor(q + 1e-9), b = z2 / n2, spr = Array.from({ length: Math.min(k, 60) }, (_, i) => ({ von: i * b, bis: (i + 1) * b, farbe: B, text: k <= 12 ? String(i + 1) : '' })), r = br(z1, n1).durch(br(z2, n2));
      return [{ titel: 'Die Frage hinter dem Teilen', text: `Wie oft passt ${z2}/${n2} in ${z1}/${n1}?`, tex: `${tf(z1, n1)} : ${tf(z2, n2)}`, bild: <Strahl n={H} punkte={[{ w: z1 / n1, farbe: A, text: `${z1}/${n1}` }, { w: b, farbe: B, text: `${z2}/${n2}`, unten: true }]} /> },
        { titel: 'Abmessen', text: Math.abs(q - k) < 1e-9 ? `Es passt genau ${k}-mal hinein.` : k === 0 ? 'Es passt nicht einmal ganz hinein, nur ein Teil davon.' : `Es passt ${k}-mal ganz hinein, danach bleibt ein Rest. Der Rest ist nur ein Teil eines Sprungs.`, tex: `${tf(Z1, H)} : ${tf(Z2, H)} = ${Z1} : ${Z2}`, bild: <Strahl n={H} spruenge={spr} punkte={[{ w: z1 / n1, farbe: A, text: `${z1}/${n1}`, unten: true }]} /> },
        { titel: 'Rechnen mit dem Kehrwert', text: `Ein Ganzes enthält ${n2}/${z2} solcher Stücke. Also nehmen wir mit dem Kehrwert mal.`, tex: `${tf(z1, n1)} : ${tf(z2, n2)} = ${tf(z1, n1)} \\cdot ${tf(n2, z2)} = ${tf(z1 * n2, n1 * z2)}${ggt(z1 * n2, n1 * z2) > 1 ? ` = ${r.tex()}` : ''}`, bild: <Strahl n={H} spruenge={spr} punkte={[{ w: z1 / n1, farbe: A, text: `${z1}/${n1}`, unten: true }]} /> }];
    }
  }
}
const ergebnis = (p: P): Bruch | null => { const a = br(p.z1, p.n1), b = br(p.z2, p.n2); return p.op === 'plus' ? a.plus(b) : p.op === 'minus' ? a.minus(b) : p.op === 'mal' ? a.mal(b) : p.op === 'geteilt' && !b.istNull ? a.durch(b) : null; };

function Ansicht({ p }: SimProps) {
  const S = ablauf(p), s = S[Math.min(p.schritt, S.length - 1)];
  return <div className="bruchtafel"><div className="gleichungszeile"><Tex block>{s.tex}</Tex></div>{s.bild}</div>;
}
const zwei = (p: P) => !['zeigen', 'erweitern', 'kuerzen'].includes(p.op), zahl = (key: string, label: string, min: number, start: number, wenn?: (p: P) => boolean) => ({ typ: 'regler' as const, key, label, min, max: 24, schritt: 1, start, wenn });

const sim: SimDefinition = {
  statisch: true, frei: true,
  params: [
    { typ: 'auswahl', key: 'op', label: 'Was möchtest du tun?', start: 'zeigen', optionen: [['zeigen', 'Bruch ansehen'], ['vergleichen', 'Vergleichen'], ['erweitern', 'Erweitern'], ['kuerzen', 'Kürzen'], ['plus', 'Addieren'], ['minus', 'Subtrahieren'], ['mal', 'Multiplizieren'], ['geteilt', 'Dividieren']].map(([wert, label]) => ({ wert, label })) },
    zahl('z1', 'Zähler', 0, 3), zahl('n1', 'Nenner', 1, 4), zahl('z2', 'Zähler des zweiten Bruchs', 0, 1, zwei), zahl('n2', 'Nenner des zweiten Bruchs', 1, 6, zwei),
    { typ: 'regler', key: 'faktor', label: 'Faktor', min: 1, max: 12, schritt: 1, start: 2, wenn: (p) => p.op === 'erweitern' || p.op === 'kuerzen', name: (p) => (p.op === 'kuerzen' ? 'Kürzen durch' : 'Erweitern mit') },
    { typ: 'auswahl', key: 'bild', label: 'Bild', start: 'kreis', optionen: [['kreis', 'Kreis'], ['rechteck', 'Rechteck'], ['strahl', 'Zahlenstrahl'], ['menge', 'Menge von Dingen']].map(([wert, label]) => ({ wert, label })), wenn: (p) => p.op !== 'mal' && p.op !== 'geteilt' },
    { typ: 'regler', key: 'schritt', label: 'Schritt', min: 0, max: 5, schritt: 1, start: 0 },
  ],
  schritte: (p) => ablauf(p).map(({ titel, text }) => ({ titel, text })),
  werte: (p) => {
    const r = ergebnis(p), m = [{ label: zwei(p) ? 'erster Bruch' : 'als Dezimalzahl', wert: wert(p.z1, p.n1) }];
    if (zwei(p)) m.push({ label: 'zweiter Bruch', wert: wert(p.z2, p.n2) }); else m.push({ label: 'in Prozent', wert: `${wert(p.z1 * 100, p.n1)} %` }, { label: 'gekürzt', wert: br(p.z1, p.n1).text() });
    if (r) m.push({ label: 'Ergebnis', wert: r.text().replace('-', '−') }, { label: 'als Dezimalzahl', wert: wert(Number(r.z), Number(r.n)) });
    return m;
  },
  modell: 'Alle Rechnungen sind exakt. Dezimalzahlen mit dem Zeichen ≈ sind auf vier Stellen gerundet. Bilder zeigen höchstens sechs Ganze.',
  hilfe: 'Gelb ist der erste Bruch, blau der zweite, grün das Ergebnis.',
  Ansicht,
};
export default sim;
