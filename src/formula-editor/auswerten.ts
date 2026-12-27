import { ableitung, gleichungErgebnis, grenz, integralE, liesMatrix, matrixRechnung, rechnen, summe, system, type Ergebnis } from '../calculators/kern';
import type { Schritt } from '../mathe/analysis';
import { Eingabefehler, lies, vereinfache } from '../mathe/ausdruck';
import { Bruch } from '../mathe/bruch';
import { type Matrix, determinante, einheit, inverse, mMal, mPlus, mSkal, mTex, transponiert } from '../mathe/matrix';
import { deute, type MatrixTeil } from './latex';

/** Was der Editor erkannt hat, in Worten */
export const ERKANNT = { ausdruck: 'Rechenausdruck', gleichung: 'Gleichung', ableitung: 'Ableitung', integral: 'Integral', grenzwert: 'Grenzwert', summe: 'Summe', produkt: 'Produkt', matrix: 'Matrizenrechnung', system: 'Gleichungssystem' } as const;

const zahl = (q: string): Bruch => { const a = vereinfache(lies(q)); if (a.t !== 'z') throw new Eingabefehler('In Matrizen sind hier nur Bruchzahlen erlaubt.'); return a.w; };
function matrizen(teile: MatrixTeil[]): Ergebnis {
  // Eine einzelne Matrix oder zwei ohne Zusätze: Der Rechner liefert den ausführlichen Weg.
  const text = (t: MatrixTeil) => t.zellen!.map((r) => r.map((c) => zahl(c).text()).join(' ')).join('; '), nackt = teile.every((t) => t.zellen && !t.hoch && !t.det);
  if (teile.length === 1 && teile[0].zellen && !teile[0].hoch) { const M = liesMatrix(text(teile[0])); if (teile[0].det) return matrixRechnung('det', M); return { tex: mTex(M), exakt: true, schritte: [], hinweis: 'Das ist eine Matrix. Verknüpfe sie mit einer zweiten oder schreibe det davor.' }; }
  if (teile.length === 1 && teile[0].hoch === '-1' && !teile[0].det) return matrixRechnung('inverse', liesMatrix(text(teile[0])));
  if (teile.length === 2 && nackt) return matrixRechnung(teile[1].op === '+' ? 'plus' : teile[1].op === '-' ? 'minus' : 'mal', liesMatrix(text(teile[0])), liesMatrix(text(teile[1])));
  const S: Schritt[] = [];
  type W = Matrix | Bruch; const istM = (w: W): w is Matrix => Array.isArray(w), zeige = (w: W) => (istM(w) ? mTex(w) : w.tex());
  const wert = (t: MatrixTeil): W => {
    if (!t.zellen) return zahl(t.zahl!);
    const M = liesMatrix(text(t)); let r: Matrix = M;
    if (t.hoch === 'T') { r = transponiert(M); S.push({ text: 'Transponieren', tex: `${mTex(M)}^{\\mathsf T} = ${mTex(r)}` }); }
    else if (t.hoch) {
      const n = zahl(t.hoch); if (!n.istGanz || Math.abs(n.wert()) > 30) throw new Eingabefehler('Als Exponent geht T, −1 oder eine ganze Zahl bis 30.'); if (M.length !== M[0].length) throw new Eingabefehler('Potenzen gibt es nur bei quadratischen Matrizen.');
      let b: Matrix = M; if (n.istNegativ) { const i = inverse(M).inv; if (!i) throw new Eingabefehler('Die Matrix ist nicht umkehrbar.'); b = i; }
      r = einheit(M.length); for (let i = 0; i < Math.abs(n.wert()); i++) r = mMal(r, b); S.push({ text: n.istNegativ ? 'Inverse bilden und potenzieren' : 'Potenzieren', tex: `${mTex(M)}^{${n.text()}} = ${mTex(r)}` });
    }
    if (t.det) { if (r.length !== r[0].length) throw new Eingabefehler('Eine Determinante gibt es nur bei quadratischen Matrizen.'); const d = determinante(r); S.push({ text: 'Determinante', tex: `\\det ${mTex(r)} = ${d.tex()}` }); return d; }
    return r;
  };
  const mal = (a: W, b: W): W => (istM(a) ? (istM(b) ? mMal(a, b) : mSkal(a, b)) : istM(b) ? mSkal(b, a) : a.mal(b));
  // Punkt vor Strich: erst Produkte sammeln, dann addieren
  const summanden: { vz: number; w: W }[] = [];
  for (const t of teile) { const w = wert(t); if (t.op === '*' && summanden.length) { const l = summanden[summanden.length - 1], neu = mal(l.w, w); S.push({ text: 'Multiplizieren', tex: `${zeige(l.w)} \\cdot ${zeige(w)} = ${zeige(neu)}` }); l.w = neu; } else summanden.push({ vz: t.op === '-' ? -1 : 1, w }); }
  const r = summanden.slice(1).reduce<W>((a, b) => {
    if (istM(a) !== istM(b.w)) throw new Eingabefehler('Eine Zahl lässt sich nicht zu einer Matrix addieren.');
    if (istM(a) && istM(b.w)) { if (a.length !== b.w.length || a[0].length !== b.w[0].length) throw new Eingabefehler('Addieren geht nur bei Matrizen gleicher Größe.'); return mPlus(a, b.w, b.vz); }
    return (a as Bruch).plus(b.vz < 0 ? (b.w as Bruch).neg() : (b.w as Bruch));
  }, summanden[0].w);
  if (summanden.length > 1) S.push({ text: 'Zusammenrechnen', tex: zeige(r) });
  return { tex: zeige(r), exakt: true, schritte: S };
}

/** Wertet eine Formel aus dem Editor aus und zeigt den Rechenweg */
export function werteAus(latex: string): { art: keyof typeof ERKANNT; ergebnis: Ergebnis } {
  const a = deute(latex);
  switch (a.art) {
    case 'ausdruck': return { art: a.art, ergebnis: rechnen(a.text) };
    case 'gleichung': return { art: a.art, ergebnis: gleichungErgebnis(a.text) };
    case 'ableitung': return { art: a.art, ergebnis: ableitung(a.f, a.n) };
    case 'integral': return { art: a.art, ergebnis: integralE(a.f, a.von ?? '', a.bis ?? '') };
    case 'grenzwert': return { art: a.art, ergebnis: grenz(a.f, a.gegen, a.seite) };
    case 'summe': case 'produkt': return { art: a.art, ergebnis: summe(a.f, a.von, a.bis, a.art === 'produkt', a.k) };
    case 'system': return { art: a.art, ergebnis: system(a.zeilen) };
    case 'matrix': return { art: a.art, ergebnis: matrizen(a.faktoren) };
  }
}
