import { useEffect, useMemo, useRef, useState } from 'react';
import { VORLAGEN, berechne, beschreibe, bewege, entferne, inhalt, istLinie, istPunkt, lageAuf, naechsterName, schneide, ueberschlagen, umfang, type Lage, type Objekt, type P } from '../../geometry/konstruktion';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import type { SimDefinition, SimProps } from '../types';

const FELD: Feld = { x: [-7, 7], y: [-4.5, 4.5] };
/** Was ein Werkzeug nacheinander braucht: Punkt, Linie, Figur (für Abbildungen) oder beliebig */
type Bedarf = 'punkt' | 'linie' | 'figur' | 'objekt';
interface Geraet { id: string; name: string; braucht: Bedarf[]; sagt: string[]; offen?: boolean; zahl?: [string, number] }
const GRUPPEN: { name: string; geraete: Geraet[] }[] = [
  { name: 'Bewegen', geraete: [{ id: 'bewegen', name: 'Bewegen', braucht: [], sagt: ['Zieh an einem Punkt. Der freie Grund verschiebt das Blatt.'] }, { id: 'loeschen', name: 'Löschen', braucht: ['objekt'], sagt: ['Klick auf das Objekt, das weg soll. Alles, was darauf aufbaut, verschwindet mit.'] }] },
  { name: 'Punkte', geraete: [{ id: 'punkt', name: 'Punkt', braucht: ['punkt'], sagt: ['Klick aufs Blatt. Auf einer Linie gleitet der Punkt, auf einem Schnitt sitzt er fest.'] }, { id: 'mitte', name: 'Mittelpunkt', braucht: ['punkt', 'punkt'], sagt: ['Erster Punkt', 'Zweiter Punkt'] }] },
  { name: 'Linien', geraete: [{ id: 'strecke', name: 'Strecke', braucht: ['punkt', 'punkt'], sagt: ['Anfang', 'Ende'] }, { id: 'gerade', name: 'Gerade', braucht: ['punkt', 'punkt'], sagt: ['Erster Punkt', 'Zweiter Punkt'] }, { id: 'strahl', name: 'Strahl', braucht: ['punkt', 'punkt'], sagt: ['Anfangspunkt', 'Zweiter Punkt'] }] },
  { name: 'Figuren', geraete: [{ id: 'kreis', name: 'Kreis', braucht: ['punkt', 'punkt'], sagt: ['Mittelpunkt', 'Punkt auf dem Kreis'] }, { id: 'vieleck', name: 'Vieleck', braucht: ['punkt'], offen: true, sagt: ['Klick die Ecken der Reihe nach an, am Ende wieder die erste.'] }, { id: 'winkel', name: 'Winkel messen', braucht: ['punkt', 'punkt', 'punkt'], sagt: ['Punkt auf dem ersten Schenkel', 'Scheitel', 'Punkt auf dem zweiten Schenkel'] }] },
  { name: 'Konstruieren', geraete: [{ id: 'lot', name: 'Senkrechte', braucht: ['linie', 'punkt'], sagt: ['Gerade oder Strecke', 'Punkt, durch den sie geht'] }, { id: 'parallele', name: 'Parallele', braucht: ['linie', 'punkt'], sagt: ['Gerade oder Strecke', 'Punkt, durch den sie geht'] }, { id: 'mittelsenkrechte', name: 'Mittelsenkrechte', braucht: ['punkt', 'punkt'], sagt: ['Erster Punkt', 'Zweiter Punkt'] }, { id: 'winkelhalbierende', name: 'Winkelhalbierende', braucht: ['punkt', 'punkt', 'punkt'], sagt: ['Punkt auf dem ersten Schenkel', 'Scheitel', 'Punkt auf dem zweiten Schenkel'] }] },
  { name: 'Abbilden', geraete: [{ id: 'spiegel', name: 'Spiegeln', braucht: ['figur', 'linie'], sagt: ['Punkt, Vieleck, Kreis oder Strecke', 'Spiegelachse'] }, { id: 'dreh', name: 'Drehen', braucht: ['figur', 'punkt'], sagt: ['Punkt, Vieleck, Kreis oder Strecke', 'Drehpunkt'], zahl: ['Winkel in Grad', 90] }, { id: 'streck', name: 'Strecken', braucht: ['figur', 'punkt'], sagt: ['Punkt, Vieleck, Kreis oder Strecke', 'Zentrum'], zahl: ['Faktor', 2] }] },
];
const GERAETE = GRUPPEN.flatMap((g) => g.geraete);

const farbe = (o: Objekt) => (o.art === 'punkt' ? F.gelb : o.art === 'auf' ? F.violett : ['spiegel', 'dreh', 'streck'].includes(o.art) ? F.gruen : F.text);
const gerundet = (v: number) => { const g = Math.abs(Number(v.toFixed(2)) - v) < 1e-9; return `${g ? '' : '≈ '}${fmt(Number(v.toFixed(2)), 5)}`; };
/** Maß eines Objekts in Worten */
function mass(o: Objekt, L: Lage): string {
  const w = L.get(o.id); if (!w) return 'gibt es gerade nicht';
  switch (w.t) {
    case 'p': return `(${gerundet(w.x)} | ${gerundet(w.y)})`; case 'k': return `r ${gerundet(w.r).replace(/^(?!≈)/, '= ')}, U ≈ ${fmt(2 * Math.PI * w.r)}, A ≈ ${fmt(Math.PI * w.r * w.r)}`; case 'w': return `${gerundet((w.w * 180) / Math.PI)}°`;
    case 'v': return ueberschlagen(w.p) ? 'überschlagen, ohne einfachen Flächeninhalt' : `Umfang ${gerundet(umfang(w.p))}, Fläche ${gerundet(inhalt(w.p))}`;
    case 'g': return Number.isFinite(w.bis) && Number.isFinite(w.von) ? `Länge ${gerundet(w.bis - w.von)}` : Math.abs(w.d[0]) < 1e-9 ? 'senkrecht' : `Steigung ${gerundet(Math.abs(w.d[1]) < 1e-12 ? 0 : w.d[1] / w.d[0])}`;
  }
}

function Ansicht({ p, neustart, melde }: SimProps) {
  const start = () => VORLAGEN[p.vorlage] ?? [], [verlauf, setVerlauf] = useState<Objekt[][]>(() => [start()]), [ort, setOrt] = useState(0), liste = verlauf[ort];
  const [geraet, setGeraet] = useState('bewegen'), [wahl, setWahl] = useState<string[]>([]), [meldung, setMeldung] = useState(''), [zahl, setZahl] = useState('90'), [xy, setXy] = useState(['', '']), zieht = useRef(false), feld = useRef<Feld>(FELD), pixel = useRef(0.02);
  const erster = useRef(true);
  useEffect(() => { if (erster.current) { erster.current = false; return; } setVerlauf([start()]); setOrt(0); setWahl([]); setMeldung(''); }, [p.vorlage, neustart]);
  const L = useMemo(() => berechne(liste), [liste]), byId = useMemo(() => new Map(liste.map((o) => [o.id, o])), [liste]), name = (id: string) => byId.get(id)?.name ?? '?', G = GERAETE.find((g) => g.id === geraet)!;
  const merke = (n: Objekt[]) => { setVerlauf([...verlauf.slice(0, ort + 1), n].slice(-80)); setOrt(Math.min(ort + 1, 79)); };
  const ersetze = (n: Objekt[]) => setVerlauf(verlauf.map((v, i) => (i === ort ? n : v)));
  useEffect(() => { melde(liste.filter((o) => ['vieleck', 'winkel', 'kreis', 'strecke'].includes(o.art)).slice(0, 7).map((o) => ({ label: beschreibe(o, name), wert: mass(o, L) }))); }, [liste, L, melde]);
  const rast = (q: P): P => { if (!p.fang) return q; const n: P = [Math.round(q[0] * 2) / 2, Math.round(q[1] * 2) / 2]; return Math.hypot(n[0] - q[0], n[1] - q[1]) < 14 * pixel.current ? n : q; };

  /** Nächstes passendes Objekt an der Stelle q */
  const triff = (q: P, passt: (o: Objekt) => boolean): Objekt | null => {
    const nah = 15 * pixel.current; let best: Objekt | null = null, b = Infinity;
    for (const o of liste) { if (!passt(o)) continue; const w = L.get(o.id); if (!w) continue; const d = w.t === 'p' ? Math.hypot(w.x - q[0], w.y - q[1]) - nah * 0.5 : w.t === 'w' ? Math.max(0, Math.hypot(w.s[0] - q[0], w.s[1] - q[1]) - 34 * pixel.current) + nah * 0.6 : w.t === 'v' ? Math.min(...w.p.map((e, i) => { const f = w.p[(i + 1) % w.p.length], l = Math.hypot(f[0] - e[0], f[1] - e[1]) || 1, s = Math.min(1, Math.max(0, ((q[0] - e[0]) * (f[0] - e[0]) + (q[1] - e[1]) * (f[1] - e[1])) / (l * l))); return Math.hypot(e[0] + s * (f[0] - e[0]) - q[0], e[1] + s * (f[1] - e[1]) - q[1]); })) + nah * 0.2 : lageAuf(w, q)!.abstand; if (d < nah && d < b) { b = d; best = o; } }
    if (!best) for (const o of liste) { const w = L.get(o.id); if (w?.t === 'v' && passt(o) && innen(w.p, q)) best = o; }
    return best;
  };
  /** Vorhandener Punkt oder ein neuer: im Schnitt zweier Linien, auf einer Linie oder frei */
  const punktBei = (q: P, l: Objekt[]): [Objekt[], string] => {
    const da = triff(q, istPunkt); if (da) return [l, da.id];
    const n = naechsterName(l, true), basis = { id: neuId(l, n), name: n }, linien = l.filter((o) => { const w = L.get(o.id); return (w?.t === 'g' || w?.t === 'k') && lageAuf(w, q)!.abstand < 10 * pixel.current; });
    for (let i = 0; i < linien.length; i++) for (let j = i + 1; j < linien.length; j++) { const a = L.get(linien[i].id)!, b = L.get(linien[j].id)!, ganz = (w: typeof a) => (w.t === 'g' ? { ...w, von: -Infinity, bis: Infinity } : w), alle = schneide(ganz(a), ganz(b)), k = alle.findIndex((s) => Math.hypot(s[0] - q[0], s[1] - q[1]) < 16 * pixel.current); if (k >= 0 && schneide(a, b).some((s) => Math.hypot(s[0] - alle[k][0], s[1] - alle[k][1]) < 1e-6)) return [[...l, { ...basis, art: 'schnitt', a: linien[i].id, b: linien[j].id, k }], basis.id]; }
    if (linien[0]) return [[...l, { ...basis, art: 'auf', o: linien[0].id, t: lageAuf(L.get(linien[0].id)!, q)!.t }], basis.id];
    const r = rast(q); return [[...l, { ...basis, art: 'punkt', x: r[0], y: r[1] }], basis.id];
  };
  const baue = (l: Objekt[], w: string[]): Objekt[] | null => {
    const n = naechsterName(l, false), basis = { id: neuId(l, n), name: n };
    switch (geraet) {
      case 'punkt': return l;
      case 'mitte': { const m = naechsterName(l, true); return [...l, { id: neuId(l, m), name: m, art: 'mitte', a: w[0], b: w[1] }]; }
      case 'strecke': case 'gerade': case 'strahl': case 'mittelsenkrechte': return [...l, { ...basis, art: geraet, a: w[0], b: w[1] }];
      case 'kreis': return [...l, { ...basis, art: 'kreis', m: w[0], p: w[1] }];
      case 'winkel': case 'winkelhalbierende': return [...l, { ...basis, name: geraet === 'winkel' ? `∠${w.map((i) => l.find((o) => o.id === i)!.name).join('')}` : n, art: geraet, a: w[0], s: w[1], b: w[2] }];
      case 'lot': case 'parallele': return [...l, { ...basis, art: geraet, g: w[0], p: w[1] }];
      case 'spiegel': case 'dreh': case 'streck': return bilde(l, w[0], w[1]);
      default: return null;
    }
  };
  /** Bildet erst die bestimmenden Punkte ab, dann entsteht dieselbe Figur auf den Bildpunkten */
  const bilde = (l: Objekt[], figur: string, zu: string): Objekt[] | null => {
    const o = l.find((x) => x.id === figur)!, k = Number(zahl.replace(',', '.')); let neu = l;
    if (geraet !== 'spiegel' && (!Number.isFinite(k) || (geraet === 'streck' && k === 0))) { setMeldung('Trag zuerst eine passende Zahl ein.'); return null; }
    const punkt = (id: string): string => { const q = l.find((x) => x.id === id)!; let n = `${q.name}′`; while (neu.some((x) => x.name === n)) n += '′'; const b = { id: neuId(neu, n), name: n }; neu = [...neu, geraet === 'spiegel' ? { ...b, art: 'spiegel', p: id, g: zu } : geraet === 'dreh' ? { ...b, art: 'dreh', p: id, z: zu, w: k } : { ...b, art: 'streck', p: id, z: zu, k }]; return b.id; };
    if (istPunkt(o)) { punkt(o.id); return neu; }
    let n = `${o.name}′`; while (l.some((x) => x.name === n)) n += '′';
    if (o.art === 'vieleck') { const q = o.p.map(punkt); return [...neu, { id: neuId(neu, n), name: n, art: 'vieleck', p: q }]; }
    if (o.art === 'kreis') { const m = punkt(o.m), q = punkt(o.p); return [...neu, { id: neuId(neu, n), name: n, art: 'kreis', m, p: q }]; }
    if (o.art === 'strecke' || o.art === 'gerade' || o.art === 'strahl') { const a = punkt(o.a), b = punkt(o.b); return [...neu, { id: neuId(neu, n), name: n, art: o.art, a, b }]; }
    return null;
  };
  const waehle = (q: P, direkt?: string) => {
    if (geraet === 'bewegen') return; setMeldung('');
    if (geraet === 'loeschen') { const o = direkt ? byId.get(direkt) : triff(q, () => true); if (o) merke(entferne(liste, o.id)); return; }
    const braucht = G.offen ? 'punkt' : G.braucht[wahl.length]; let l = liste, id: string | undefined = direkt;
    if (!id) { if (braucht === 'punkt') [l, id] = punktBei(q, liste); else { const o = triff(q, braucht === 'linie' ? istLinie : (x) => istPunkt(x) || ['vieleck', 'kreis', 'strecke', 'gerade', 'strahl'].includes(x.art)); if (!o) return setMeldung(braucht === 'linie' ? 'Hier ist keine Linie. Klick direkt auf eine Gerade oder Strecke.' : 'Hier ist keine Figur. Klick auf einen Punkt oder eine Linie.'); id = o.id; } }
    if (G.offen) {
      if (id === wahl[0] && wahl.length >= 3) { const n = naechsterName(l, false); merke([...l, { id: neuId(l, n), name: n, art: 'vieleck', p: wahl }]); return setWahl([]); }
      if (wahl.includes(id)) return setMeldung(wahl.length < 3 ? 'Ein Vieleck braucht mindestens drei Ecken.' : 'Diese Ecke ist schon dabei. Klick zum Schließen auf die erste.');
      if (l !== liste) merke(l); return setWahl([...wahl, id]);
    }
    if (wahl.includes(id) && braucht === 'punkt') return setMeldung('Wähle einen anderen Punkt.');
    const w = [...wahl, id];
    if (w.length < G.braucht.length) { if (l !== liste) merke(l); return setWahl(w); }
    const fertig = baue(l, w); if (fertig) { if (fertig !== liste) merke(fertig); setWahl([]); }
  };
  const zeichne = (s: Stift) => {
    pixel.current = 1 / s.ex; feld.current = s.feld;
    if (p.gitter) s.achsen({ x: 'x', y: 'y' });
    const reihenfolge = [...liste].sort((a, b) => rang(a) - rang(b));
    for (const o of reihenfolge) {
      const w = L.get(o.id); if (!w || o.verborgen) continue; const an = wahl.includes(o.id), c = an ? F.rot : istLinie(o) || o.art === 'kreis' ? (['strecke', 'gerade', 'strahl', 'kreis'].includes(o.art) ? F.blau : F.violett) : farbe(o);
      if (w.t === 'v') { const bild = o.name.includes('′'); s.vieleck(w.p, bild ? 'rgb(147 208 140 / 0.2)' : 'rgb(245 185 74 / 0.16)', an ? F.rot : bild ? F.gruen : F.gelb, 2.6); }
      else if (w.t === 'w') { const recht = Math.abs(w.w - Math.PI / 2) < 1e-6; if (recht) { const r = 18 / s.ex, u: P = [Math.cos(w.a) * r, Math.sin(w.a) * r], v: P = [-u[1], u[0]]; s.zug([[w.s[0] + u[0], w.s[1] + u[1]], [w.s[0] + u[0] + v[0], w.s[1] + u[1] + v[1]], [w.s[0] + v[0], w.s[1] + v[1]]], F.gruen, 2.2); } else s.winkel(w.s[0], w.s[1], w.a, w.a + w.w, F.gruen, 28, 'rgb(147 208 140 / 0.2)'); const m = w.a + w.w / 2; s.text(`${gerundet((w.w * 180) / Math.PI)}°`, w.s[0] + (Math.cos(m) * 50) / s.ex, w.s[1] + (Math.sin(m) * 50) / s.ex, F.gruen, 0, 5, 14, 'center'); }
      else if (w.t === 'k') s.kreis(w.m[0], w.m[1], w.r, undefined, c, 2.4);
      else if (w.t === 'g') { if (Number.isFinite(w.bis)) s.strecke(w.p[0], w.p[1], w.p[0] + w.d[0] * w.bis, w.p[1] + w.d[1] * w.bis, c, 2.6); else if (Number.isFinite(w.von)) { const k = Math.hypot(s.feld.x[1] - s.feld.x[0], s.feld.y[1] - s.feld.y[0]) + Math.hypot(w.p[0] - s.feld.x[0], w.p[1] - s.feld.y[0]); s.strecke(w.p[0], w.p[1], w.p[0] + w.d[0] * k, w.p[1] + w.d[1] * k, c, 2.4); } else s.gerade(w.p[0], w.p[1], w.p[0] + w.d[0], w.p[1] + w.d[1], c, 2.2, o.art === 'gerade' ? [] : [10, 7]); }
      else { if (an) s.punkt(w.x, w.y, F.rot, 10); s.punkt(w.x, w.y, farbe(o), o.art === 'punkt' || o.art === 'auf' ? 6.5 : 5); s.text(o.name, w.x, w.y, F.text, 10, -10, 15); }
    }
    if (geraet === 'vieleck' && wahl.length > 1) s.zug(wahl.flatMap((i) => { const w = L.get(i); return w?.t === 'p' ? [[w.x, w.y] as P] : []; }), F.gelb, 2);
  };
  const beweglich = geraet === 'bewegen' ? liste.filter((o) => o.art === 'punkt' || o.art === 'auf').flatMap((o) => { const w = L.get(o.id); return w?.t === 'p' ? [{ id: o.id, x: w.x, y: w.y, farbe: 'rgb(0 0 0 / 0)', r: 1 }] : []; }) : [];
  const setzePunkt = () => { const q = xy.map((v) => Number(v.replace(',', '.'))) as P; if (!xy.every((v) => v.trim()) || !q.every(Number.isFinite)) return setMeldung('Trag zwei Zahlen ein.'); const n = naechsterName(liste, true); merke([...liste, { id: neuId(liste, n), name: n, art: 'punkt', x: q[0], y: q[1] }]); setXy(['', '']); };
  const waehleGeraet = (g: Geraet) => { setGeraet(g.id); setWahl([]); setMeldung(''); if (g.zahl) setZahl(String(g.zahl[1])); };
  return (
    <div className="geo">
      <div className="geo-leiste">{GRUPPEN.map((g) => <div key={g.name} role="group" aria-label={g.name} className="reihe">{g.geraete.map((x) => <button key={x.id} type="button" className="knopf klein" aria-pressed={geraet === x.id} onClick={() => waehleGeraet(x)}>{x.name}</button>)}</div>)}</div>
      <div className="geo-hinweis"><p role="status">{meldung ? <span className="schlecht">{meldung}</span> : <><strong>{G.name}: </strong>{G.sagt[Math.min(wahl.length, G.sagt.length - 1)]}</>}</p>
        {G.zahl && <label className="geo-zahl">{G.zahl[0]}<input type="text" value={zahl} onChange={(e) => setZahl(e.target.value)} /></label>}
        <span className="reihe"><button type="button" className="knopf klein" disabled={ort === 0} onClick={() => { setOrt(ort - 1); setWahl([]); }}>Rückgängig</button><button type="button" className="knopf klein" disabled={ort === verlauf.length - 1} onClick={() => { setOrt(ort + 1); setWahl([]); }}>Wiederholen</button></span></div>
      <div className="geo-blatt"><Ebene feld={FELD} zeichne={zeichne} punkte={beweglich} beschreibung={`Konstruktion mit ${liste.length} Objekten. Das Protokoll darunter beschreibt jedes in Worten.`}
        onPunkt={geraet === 'bewegen' ? (id, x, y) => { const n = bewege(liste, id, byId.get(id)?.art === 'punkt' ? rast([x, y]) : [x, y]); if (!zieht.current) { zieht.current = true; merke(n); addEventListener('pointerup', () => { zieht.current = false; }, { once: true }); } else ersetze(n); } : undefined}
        onKlick={geraet === 'bewegen' ? undefined : (x, y) => waehle([x, y])} /></div>
      <details className="geo-protokoll" open><summary>Protokoll und Maße ({liste.length})</summary>
        {liste.length === 0 ? <p className="leise">Noch ist das Blatt leer. Wähle oben ein Werkzeug.</p> : <ol>{liste.map((o) => <li key={o.id}><button type="button" className="geo-name" aria-label={geraet === 'bewegen' || geraet === 'loeschen' ? `${o.name}: ${beschreibe(o, name)}` : `${o.name} für ${G.name} wählen`} disabled={geraet === 'bewegen' || !(geraet === 'loeschen' || (G.offen || G.braucht[wahl.length] === 'punkt' ? istPunkt(o) : G.braucht[wahl.length] === 'linie' ? istLinie(o) : G.braucht[wahl.length] === 'figur'))} onClick={() => waehle([0, 0], o.id)}>{o.name}</button><span>{beschreibe(o, name)}</span><span className="leise">{mass(o, L)}</span>
          {o.art === 'punkt' ? <span className="reihe geo-pfeile">{([['←', 'links', -0.5, 0], ['→', 'rechts', 0.5, 0], ['↑', 'oben', 0, 0.5], ['↓', 'unten', 0, -0.5]] as const).map(([z, w, dx, dy]) => <button key={w} type="button" className="knopf klein" aria-label={`${o.name} nach ${w}`} onClick={() => merke(bewege(liste, o.id, [o.x + dx, o.y + dy]))}>{z}</button>)}</span> : <span />}</li>)}</ol>}
        <form className="reihe" onSubmit={(e) => { e.preventDefault(); setzePunkt(); }}><label className="geo-zahl">x<input type="text" value={xy[0]} onChange={(e) => setXy([e.target.value, xy[1]])} /></label><label className="geo-zahl">y<input type="text" value={xy[1]} onChange={(e) => setXy([xy[0], e.target.value])} /></label><button type="submit" className="knopf klein">Punkt mit Koordinaten setzen</button></form>
      </details>
    </div>
  );
}
const rang = (o: Objekt) => (o.art === 'vieleck' ? 0 : istPunkt(o) ? 3 : o.art === 'winkel' ? 2 : 1);
const neuId = (l: Objekt[], n: string) => { let id = n; while (l.some((o) => o.id === id)) id += '*'; return id; };
function innen(p: P[], q: P): boolean { let i = false; for (let a = 0, b = p.length - 1; a < p.length; b = a++) if (p[a][1] > q[1] !== p[b][1] > q[1] && q[0] < ((p[b][0] - p[a][0]) * (q[1] - p[a][1])) / (p[b][1] - p[a][1]) + p[a][0]) i = !i; return i; }

const sim: SimDefinition = {
  statisch: true, frei: true,
  params: [
    { typ: 'auswahl', key: 'vorlage', label: 'Beginnen mit', start: 'leer', optionen: [['leer', 'leerem Blatt'], ['dreieck', 'Dreieck mit Winkeln'], ['umkreis', 'Umkreis eines Dreiecks'], ['thales', 'Satz des Thales'], ['viereck', 'Viereck mit Diagonalen'], ['spiegelung', 'Spiegelung an einer Geraden']].map(([wert, label]) => ({ wert, label })), hinweis: 'Eine neue Wahl ersetzt deine Zeichnung.' },
    { typ: 'schalter', key: 'gitter', label: 'Gitter und Achsen', start: true },
    { typ: 'schalter', key: 'fang', label: 'Punkte rasten auf halben Einheiten ein', start: true },
  ],
  modell: 'Der Editor rechnet mit Dezimalzahlen und rundet Maße auf zwei Stellen, gerundete Werte tragen das Zeichen ≈. Ein Bild kann eine Vermutung zeigen, aber keinen Beweis ersetzen.',
  hilfe: 'Gelbe Punkte sind frei, violette gleiten auf einer Linie, weiße sind konstruiert und folgen den anderen.',
  Ansicht,
};
export default sim;
