import { useEffect, useRef, useState } from 'react';
import { Canvas2D, F, kreis, schrift, type Ctx } from '../Canvas2D';
import type { Messwert, SimDefinition, SimProps } from '../types';
import { fuss } from './binomial';

export interface Kante { a: number; b: number; w: number }
export interface Graph { knoten: string[]; kanten: Kante[] }
type KnotenArt = 'neu' | 'offen' | 'aktiv' | 'fertig';
type KantenArt = 'normal' | 'aktiv' | 'baum' | 'raus';
/** Bild und Text zu einem Schritt eines Verfahrens */
export interface Zustand { titel: string; text: string; art: KnotenArt[]; note: string[]; farbe?: number[]; kanten: KantenArt[]; kNote?: string[] }
const MAX_K = 15, MAX_E = 60, MAX_W = 99;

const ordne = (a: string, b: string) => a.localeCompare(b, 'de', { numeric: true });
/** Liest „A-B 4; B-C 2; D“. Ohne Zahl hat eine Kante das Gewicht 1, ein einzelner Name ist ein Knoten ohne Kante. */
export function liesGraph(q: string): Graph {
  const namen = new Set<string>(), roh: [string, string, number][] = [];
  for (const t of q.split(/[;\n]/).map((s) => s.trim()).filter(Boolean)) {
    const m = /^([\p{L}\d]{1,3})(?:\s*[-–−]\s*([\p{L}\d]{1,3})(?:\s*[:=]?\s+(\d+))?)?$/u.exec(t); if (!m) throw new Error(`„${t}“ verstehe ich nicht. Schreibe zum Beispiel A-B 4.`);
    const [a, b] = [m[1], m[2]].map((s) => s?.toUpperCase()); namen.add(a); if (!b) continue;
    if (a === b) throw new Error(`Die Kante ${a}-${b} verbindet einen Knoten mit sich selbst.`);
    namen.add(b); const w = m[3] ? Number(m[3]) : 1; if (w < 1 || w > MAX_W) throw new Error(`Gewichte liegen zwischen 1 und ${MAX_W}.`);
    if (roh.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) throw new Error(`Die Kante ${a}-${b} kommt doppelt vor.`);
    roh.push([a, b, w]);
  }
  if (namen.size > MAX_K) throw new Error(`Höchstens ${MAX_K} Knoten.`); if (roh.length > MAX_E) throw new Error(`Höchstens ${MAX_E} Kanten.`);
  const knoten = [...namen].sort(ordne); return { knoten, kanten: roh.map(([a, b, w]) => ({ a: knoten.indexOf(a), b: knoten.indexOf(b), w })) };
}
export const schreibGraph = (g: Graph) => [...g.kanten.map((k) => `${g.knoten[k.a]}-${g.knoten[k.b]}${k.w === 1 ? '' : ` ${k.w}`}`), ...g.knoten.filter((_, i) => !g.kanten.some((k) => k.a === i || k.b === i))].join('; ');

/** Nachbarn je Knoten in alphabetischer Reihenfolge mit Nummer der Kante */
const nachbarn = (g: Graph) => g.knoten.map((_, i) => g.kanten.flatMap((k, e) => (k.a === i ? [{ n: k.b, e, w: k.w }] : k.b === i ? [{ n: k.a, e, w: k.w }] : [])).sort((x, y) => x.n - y.n));
export function komponenten(g: Graph): number[][] {
  const N = nachbarn(g), weg = new Set<number>(), aus: number[][] = [];
  g.knoten.forEach((_, s) => { if (weg.has(s)) return; const k = [s]; weg.add(s); for (let i = 0; i < k.length; i++) for (const { n } of N[k[i]]) if (!weg.has(n)) { weg.add(n); k.push(n); } aus.push(k); }); return aus;
}
const liste = (g: Graph, k: number[]) => k.map((i) => g.knoten[i]).join(', ');
const leer = (g: Graph) => ({ art: g.knoten.map(() => 'neu' as KnotenArt), note: g.knoten.map(() => ''), kanten: g.kanten.map(() => 'normal' as KantenArt) });
const bild = (titel: string, text: string, z: { art: KnotenArt[]; note: string[]; kanten: KantenArt[] }, mehr: Partial<Zustand> = {}): Zustand => ({ titel, text, art: [...z.art], note: [...z.note], kanten: [...z.kanten], ...mehr });

export function breitensuche(g: Graph, s: number): { abstand: number[]; schritte: Zustand[] } {
  const N = nachbarn(g), z = leer(g), d = g.knoten.map(() => Infinity), schlange = [s], aus: Zustand[] = []; d[s] = 0; z.art[s] = 'offen'; z.note[s] = '0';
  aus.push(bild(`Start bei ${g.knoten[s]}`, `${g.knoten[s]} kommt in die Warteschlange. Die Zahl am Knoten ist der Abstand in Kanten.`, z));
  while (schlange.length) {
    const u = schlange.shift()!, neu: number[] = []; z.art[u] = 'aktiv'; const kn = [...z.kanten];
    for (const { n, e } of N[u]) if (d[n] === Infinity) { d[n] = d[u] + 1; z.note[n] = String(d[n]); z.art[n] = 'offen'; z.kanten[e] = 'baum'; kn[e] = 'aktiv'; schlange.push(n); neu.push(n); }
    aus.push(bild(`${g.knoten[u]} ist an der Reihe`, `${neu.length ? `Neu entdeckt: ${liste(g, neu)}.` : 'Keine neuen Nachbarn.'} Warteschlange: ${schlange.length ? liste(g, schlange) : 'leer'}.`, { ...z, kanten: kn })); z.art[u] = 'fertig';
  }
  const rest = g.knoten.map((_, i) => i).filter((i) => d[i] === Infinity), weit = Math.max(...d.filter(Number.isFinite));
  aus.push(bild('Fertig', `${rest.length ? `Nicht erreichbar: ${liste(g, rest)}.` : 'Alle Knoten sind erreicht.'} Der größte Abstand von ${g.knoten[s]} ist ${weit}. Die grünen Kanten sind kürzeste Wege.`, z)); return { abstand: d, schritte: aus };
}
export function tiefensuche(g: Graph, s: number): { reihenfolge: number[]; schritte: Zustand[] } {
  const N = nachbarn(g), z = leer(g), ord: number[] = [], aus: Zustand[] = [], pfad: { u: number; e: number }[] = [];
  const besuche = (u: number, e: number, von: number, zurueck: string) => {
    ord.push(u); pfad.push({ u, e }); z.note[u] = String(ord.length); if (e >= 0) z.kanten[e] = 'baum'; z.art[u] = 'offen'; const kn = [...z.kanten]; pfad.forEach((q) => { if (q.e >= 0) kn[q.e] = 'aktiv'; });
    aus.push(bild(e < 0 ? `Start bei ${g.knoten[u]}` : `${g.knoten[von]} → ${g.knoten[u]}`, `${zurueck}${e < 0 ? 'Die Zahl am Knoten ist die Reihenfolge des Besuchs. ' : ''}Aktueller Weg: ${liste(g, pfad.map((q) => q.u))}.`, { ...z, art: z.art.map((a, i) => (i === u ? 'aktiv' : a)), kanten: kn }));
    let sackgasse = ''; for (const { n, e: f } of N[u]) if (z.art[n] === 'neu') { besuche(n, f, u, sackgasse); sackgasse = `Zurück bis ${g.knoten[u]}. `; }
    pfad.pop(); z.art[u] = 'fertig';
  };
  besuche(s, -1, -1, ''); const rest = g.knoten.map((_, i) => i).filter((i) => !ord.includes(i));
  aus.push(bild('Fertig', `${rest.length ? `Nicht erreichbar: ${liste(g, rest)}. ` : ''}Reihenfolge: ${liste(g, ord)}.`, z)); return { reihenfolge: ord, schritte: aus };
}
export function dijkstra(g: Graph, s: number): { abstand: number[]; vor: number[]; schritte: Zustand[] } {
  const N = nachbarn(g), z = leer(g), d = g.knoten.map(() => Infinity), vor = g.knoten.map(() => -1), vk = g.knoten.map(() => -1), fest = new Set<number>(), aus: Zustand[] = []; d[s] = 0; z.art[s] = 'offen'; z.note = d.map((v) => (v ? '∞' : '0'));
  const kanten = () => g.kanten.map((_, e) => (vk.includes(e) ? 'baum' : 'normal') as KantenArt);
  aus.push(bild(`Start bei ${g.knoten[s]}`, `${g.knoten[s]} hat die Entfernung 0, alle anderen sind noch unbekannt (∞).`, z));
  for (;;) {
    let u = -1; d.forEach((v, i) => { if (!fest.has(i) && v < Infinity && (u < 0 || v < d[u])) u = i; }); if (u < 0) break;
    fest.add(u); const alt = [...d], bes: string[] = [], neuK: number[] = [];
    for (const { n, e, w } of N[u]) if (!fest.has(n) && d[u] + w < d[n]) { d[n] = d[u] + w; vor[n] = u; vk[n] = e; z.art[n] = 'offen'; neuK.push(e); bes.push(`${g.knoten[n]}: ${alt[n] === Infinity ? '' : `${alt[n]}, besser `}${d[u]} + ${w} = ${d[n]}`); }
    z.note = d.map((v) => (v === Infinity ? '∞' : String(v))); z.art[u] = 'aktiv'; const kn = kanten(); neuK.forEach((e) => { kn[e] = 'aktiv'; });
    aus.push(bild(`${g.knoten[u]} ist fest mit ${d[u]}`, `Kleinste offene Entfernung. ${bes.length ? bes.join('; ') + '.' : 'Kein Weg wird kürzer.'}`, { ...z, kanten: kn })); z.art[u] = 'fertig';
  }
  const rest = g.knoten.map((_, i) => i).filter((i) => d[i] === Infinity);
  aus.push(bild('Fertig', `Die Zahlen sind die kürzesten Entfernungen von ${g.knoten[s]}, die grünen Kanten zeigen die Wege.${rest.length ? ` Nicht erreichbar: ${liste(g, rest)}.` : ''}`, { ...z, kanten: kanten() })); return { abstand: d, vor, schritte: aus };
}
/** Minimaler Spannbaum nach Kruskal */
export function spannbaum(g: Graph): { kanten: number[]; gewicht: number; schritte: Zustand[] } {
  const z = leer(g), grp = g.knoten.map((_, i) => i), aus: Zustand[] = [], drin: number[] = [], folge = g.kanten.map((_, e) => e).sort((a, b) => g.kanten[a].w - g.kanten[b].w || a - b); let summe = 0;
  aus.push(bild('Kanten nach Gewicht ordnen', folge.length ? `Die Kanten werden von leicht nach schwer geprüft, zuerst ${folge.slice(0, 4).map((e) => `${g.knoten[g.kanten[e].a]}–${g.knoten[g.kanten[e].b]}`).join(', ')}${folge.length > 4 ? ' …' : '.'}` : 'Es gibt noch keine Kanten.', z));
  for (const e of folge) {
    const { a, b, w } = g.kanten[e], ok = grp[a] !== grp[b], n = `${g.knoten[a]}–${g.knoten[b]}`;
    if (ok) { const von = grp[b], nach = grp[a]; grp.forEach((q, i) => { if (q === von) grp[i] = nach; }); drin.push(e); summe += w; z.art[a] = z.art[b] = 'fertig'; }
    const kn = [...z.kanten]; kn[e] = ok ? 'aktiv' : 'raus'; z.kanten[e] = ok ? 'baum' : 'raus';
    aus.push(bild(`${n} mit Gewicht ${w}`, ok ? `Die Kante verbindet zwei getrennte Teile und kommt dazu. Summe: ${summe}.` : 'Beide Enden sind schon verbunden. Die Kante würde einen Kreis schließen und bleibt weg.', { ...z, art: z.art.map((q, i) => (i === a || i === b ? 'aktiv' : q)), kanten: kn }));
    if (drin.length === g.knoten.length - 1) break;
  }
  const t = komponenten(g).length; z.art = z.art.map(() => 'fertig');
  aus.push(bild('Fertig', t === 1 ? `Alle Knoten hängen zusammen, das kleinste Gesamtgewicht ist ${summe}.` : `Der Graph hat ${t} getrennte Teile. Jeder Teil bekommt einen eigenen Baum, zusammen mit Gewicht ${summe}.`, { ...z, kanten: z.kanten.map((k) => (k === 'normal' ? 'raus' : k)) })); return { kanten: drin, gewicht: summe, schritte: aus };
}
/** Eulerweg nach Hierholzer: Folge der Knoten und Kanten, oder null, wenn es keinen gibt */
export function eulerweg(g: Graph, s: number): { knoten: number[]; kanten: number[]; kreis: boolean } | null {
  const N = nachbarn(g), ungerade = N.flatMap((n, i) => (n.length % 2 ? [i] : [])); if (!g.kanten.length || ungerade.length > 2 || komponenten(g).filter((k) => k.some((i) => N[i].length)).length > 1) return null;
  const los = ungerade.length ? (ungerade.includes(s) ? s : ungerade[0]) : N[s]?.length ? s : N.findIndex((n) => n.length), weg = new Set<number>(), stapel = [{ u: los, e: -1 }], aus: { u: number; e: number }[] = [];
  while (stapel.length) { const o = stapel[stapel.length - 1], k = N[o.u].find((q) => !weg.has(q.e)); if (k) { weg.add(k.e); stapel.push({ u: k.n, e: k.e }); } else aus.push(stapel.pop()!); }
  // Beim Abbau vom Stapel entsteht der Weg rückwärts; er wird umgedreht, damit er bei `los` beginnt.
  aus.reverse(); return { knoten: aus.map((q) => q.u), kanten: aus.slice(1).map((q) => q.e), kreis: !ungerade.length };
}
function eulerSchritte(g: Graph, s: number): Zustand[] {
  const N = nachbarn(g), z = leer(g), u = N.flatMap((n, i) => (n.length % 2 ? [i] : [])), w = eulerweg(g, s); z.note = N.map((n) => String(n.length)); z.art = N.map((n) => (n.length % 2 ? 'aktiv' : 'neu'));
  const aus = [bild('Grade zählen', `Die Zahl am Knoten ist die Anzahl seiner Kanten. ${u.length ? `Ungerade: ${liste(g, u)}.` : 'Alle Grade sind gerade.'}`, z)];
  if (!w) { aus.push(bild('Kein Eulerweg', !g.kanten.length ? 'Ohne Kanten gibt es nichts zu durchlaufen.' : u.length > 2 ? `${u.length} Knoten haben ungeraden Grad. Erlaubt sind nur 0 oder 2, denn jeder Besuch braucht eine Kante hinein und eine hinaus.` : 'Die Kanten liegen in getrennten Teilen, ein Weg erreicht nicht alle.', z)); return aus; }
  z.art = z.art.map(() => 'neu'); const kNote = g.kanten.map(() => '');
  w.kanten.forEach((e, i) => { kNote[e] = String(i + 1); const kn = [...z.kanten]; kn[e] = 'aktiv'; z.kanten[e] = 'baum'; aus.push(bild(`Kante ${g.knoten[w.knoten[i]]} → ${g.knoten[w.knoten[i + 1]]}`, `Weg bisher: ${liste(g, w.knoten.slice(0, i + 2)).replaceAll(', ', ' ')}`, { ...z, art: z.art.map((_, k) => (k === w.knoten[i + 1] ? 'aktiv' : 'neu')), kanten: kn }, { kNote: [...kNote] })); });
  aus.push(bild(w.kreis ? 'Fertig: ein Eulerkreis' : 'Fertig: ein Eulerweg', w.kreis ? 'Jede Kante kommt genau einmal vor, und der Weg endet, wo er beginnt.' : `Jede Kante kommt genau einmal vor. Der Weg beginnt bei ${g.knoten[w.knoten[0]]} und endet bei ${g.knoten[w.knoten[w.knoten.length - 1]]}, den Knoten mit ungeradem Grad.`, z, { kNote })); return aus;
}
/** Färbung nach DSATUR: Der Knoten mit den meisten verschiedenen Nachbarfarben kommt zuerst */
export function faerbe(g: Graph): { farbe: number[]; anzahl: number; schritte: Zustand[] } {
  const N = nachbarn(g), z = leer(g), c = g.knoten.map(() => 0), aus: Zustand[] = [bild('Noch ohne Farben', 'Verbundene Knoten müssen verschiedene Farben bekommen. Zuerst kommt ein Knoten mit den meisten Kanten.', z, { farbe: [...c] })], satt = (i: number) => new Set(N[i].map(({ n }) => c[n]).filter(Boolean));
  for (let k = 0; k < c.length; k++) {
    let u = -1; c.forEach((f, i) => { if (!f && (u < 0 || satt(i).size > satt(u).size || (satt(i).size === satt(u).size && N[i].length > N[u].length))) u = i; });
    const tabu = satt(u); let f = 1; while (tabu.has(f)) f++; c[u] = f; z.note[u] = String(f); const kn = [...z.kanten]; N[u].forEach(({ e, n }) => { if (c[n]) kn[e] = 'aktiv'; });
    aus.push(bild(`${g.knoten[u]} bekommt Farbe ${f}`, tabu.size ? `Bei den Nachbarn kommen schon vor: ${[...tabu].sort((a, b) => a - b).join(', ')}. Die kleinste freie Nummer ist ${f}.` : 'Kein Nachbar ist gefärbt, also passt Farbe 1.', { ...z, kanten: kn }, { farbe: [...c] }));
  }
  const anzahl = Math.max(0, ...c), chi = chromatisch(g);
  aus.push(bild('Fertig', `${anzahl} ${anzahl === 1 ? 'Farbe' : 'Farben'} benutzt. ${chi === null ? '' : chi === anzahl ? 'Mit weniger geht es nicht, das zeigt vollständiges Probieren.' : `Vollständiges Probieren zeigt: ${chi} würden reichen.`}`, z, { farbe: [...c] })); return { farbe: c, anzahl, schritte: aus };
}
/** Kleinste Farbenzahl durch vollständiges Probieren, null bei zu großem Aufwand */
export function chromatisch(g: Graph): number | null {
  const n = g.knoten.length, N = nachbarn(g), ord = N.map((_, i) => i).sort((a, b) => N[b].length - N[a].length); if (!n) return 0; let rest = 400000;
  for (let k = 1; k <= n; k++) { const c = Array<number>(n).fill(0), geht = (i: number, max: number): boolean => { if (i === n) return true; if (--rest < 0) return false; const u = ord[i]; for (let f = 1; f <= Math.min(k, max + 1); f++) if (!N[u].some((q) => c[q.n] === f)) { c[u] = f; if (geht(i + 1, Math.max(max, f))) return true; c[u] = 0; } return false; }; if (geht(0, 0)) return k; if (rest < 0) return null; }
  return n;
}

type Ort = [number, number];
const ring = (n: number, r: number, d = 0): Ort[] => Array.from({ length: n }, (_, i) => { const w = -Math.PI / 2 + (2 * Math.PI * (i + d)) / n; return [0.5 + r * Math.cos(w), 0.5 + r * Math.sin(w)]; });
const alphabet = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const BEISPIEL: Record<string, { text: string; orte: Record<string, Ort> }> = {
  netz: { text: 'A-B 4; A-C 2; B-C 1; B-D 5; C-D 8; C-E 10; D-E 2; D-F 6; E-F 3; E-G 7; F-G 1', orte: { A: [0.04, 0.5], B: [0.28, 0.1], C: [0.28, 0.9], D: [0.54, 0.24], E: [0.56, 0.86], F: [0.8, 0.12], G: [0.96, 0.62] } },
  haus: { text: 'A-B; A-C; A-D; B-C; B-D; C-D; C-E; D-E', orte: { A: [0.28, 1], B: [0.72, 1], C: [0.72, 0.42], D: [0.28, 0.42], E: [0.5, 0] } },
  petersen: { text: 'A-B; B-C; C-D; D-E; A-E; A-F; B-G; C-H; D-I; E-J; F-H; H-J; G-J; G-I; F-I', orte: Object.fromEntries([...ring(5, 0.5), ...ring(5, 0.25)].map((o, i) => [alphabet[i], o])) },
  frei: { text: '', orte: {} },
};
const quelle = (p: any) => String(p.kanten ?? '').trim() || BEISPIEL[p.beispiel]?.text || '';
const LEER: Graph = { knoten: [], kanten: [] };
const lies = (p: any): Graph => { try { return liesGraph(quelle(p)); } catch { return LEER; } };
const unfertig = (p: any) => !!quelle(p) && !lies(p).knoten.length;
const startK = (p: any, g: Graph) => Math.max(0, Math.min(g.knoten.length - 1, Number(p.start) - 1));
let merk: { k: string; z: Zustand[] } | null = null;
function ablauf(p: any): Zustand[] {
  const k = [p.verfahren, p.start, quelle(p)].join('|'); if (merk?.k === k) return merk.z;
  const g = lies(p), s = startK(p, g), z = unfertig(p) ? [bild('Eingabe noch nicht vollständig', 'Der Graph erscheint, sobald der Text zu den Kanten stimmt.', leer(g))] : !g.knoten.length ? [bild('Eigener Graph', 'Klicke ins Bild, um Knoten zu setzen. Klicke danach zwei Knoten nacheinander an, um sie zu verbinden.', leer(g))]
    : p.verfahren === 'dfs' ? tiefensuche(g, s).schritte : p.verfahren === 'dijkstra' ? dijkstra(g, s).schritte : p.verfahren === 'spannbaum' ? spannbaum(g).schritte : p.verfahren === 'euler' ? eulerSchritte(g, s) : p.verfahren === 'faerbung' ? faerbe(g).schritte : breitensuche(g, s).schritte;
  merk = { k, z }; return z;
}
const mitGewicht = (p: any) => p.verfahren === 'dijkstra' || p.verfahren === 'spannbaum';
const mitStart = (p: any) => ['bfs', 'dfs', 'dijkstra', 'euler'].includes(p.verfahren);
const PALETTE = [F.gelb, F.blau, F.rot, F.gruen, F.violett, '#e0e0a0', '#e59ad0', '#8fb0ff'], R = 19;
type Wahl = { art: 'k' | 'e'; id: string } | null;
const kid = (g: Graph, k: Kante) => `${g.knoten[k.a]}-${g.knoten[k.b]}`;

function Ansicht({ p, setze, neustart }: SimProps) {
  const g = lies(p), z = ablauf(p), s = z[Math.min(Number(p.schritt ?? 0), z.length - 1)], [wahl, setWahl] = useState<Wahl>(null);
  const orte = useRef<{ k: string; m: Map<string, Ort> }>({ k: '', m: new Map() }), feld = useRef({ x: 0, y: 0, w: 1, h: 1 }), zug = useRef<{ n: string | null; x: number; y: number; weit: boolean } | null>(null), vor = useRef(p);
  const ok = `${p.beispiel}|${neustart}`; if (orte.current.k !== ok) orte.current = { k: ok, m: new Map(Object.entries(BEISPIEL[p.beispiel]?.orte ?? {})) };
  g.knoten.forEach((n) => { const m = orte.current.m; if (!m.has(n)) { const frei = ring(12, 0.46, 0.5).find(([x, y]) => g.knoten.every((q) => { const o = m.get(q); return !o || Math.hypot(o[0] - x, o[1] - y) > 0.13; })); m.set(n, frei ?? [0.2 + 0.6 * ((m.size * 0.37) % 1), 0.2 + 0.6 * ((m.size * 0.61) % 1)]); } });
  useEffect(() => {
    // Neues Beispiel verwirft den bearbeiteten Graphen, ein anderes Verfahren beginnt vorn. Von außen mitgesetzte Werte bleiben.
    const v = vor.current, patch: Record<string, string | number> = {}; vor.current = p;
    if (v.beispiel !== p.beispiel && p.kanten && v.kanten === p.kanten) patch.kanten = '';
    if ((v.beispiel !== p.beispiel || v.verfahren !== p.verfahren) && Number(p.schritt) > 0 && v.schritt === p.schritt) patch.schritt = 0;
    if (v.beispiel !== p.beispiel) setWahl(null);
    if (Object.keys(patch).length) setze(patch);
  }, [p]);
  const aendere = (n: Graph) => { const t = schreibGraph(n); setze(t ? { kanten: t, schritt: 0 } : { kanten: '', beispiel: 'frei', schritt: 0 }); };
  const X = (n: string) => feld.current.x + (orte.current.m.get(n)?.[0] ?? 0.5) * feld.current.w, Y = (n: string) => feld.current.y + (orte.current.m.get(n)?.[1] ?? 0.5) * feld.current.h;
  const gew = mitGewicht(p), wk = wahl?.art === 'k' && g.knoten.includes(wahl.id) ? g.knoten.indexOf(wahl.id) : -1, we = wahl?.art === 'e' ? g.kanten.findIndex((k) => kid(g, k) === wahl.id) : -1;
  const zeichne = (ctx: Ctx, w: number, h: number) => {
    const o = w < 590 ? 34 : 122, u = h - (w < 590 ? 78 : fuss(w) + 32), b = Math.min(w - 76, Math.max(320, (u - o) * 1.75)); feld.current = { x: (w - b) / 2, y: o, w: b, h: Math.max(60, u - o) };
    if (!g.knoten.length) { ctx.font = schrift(17, 600); ctx.fillStyle = F.leise; ctx.textAlign = 'center'; ctx.fillText(unfertig(p) ? 'Prüfe den Text bei „Kanten als Text“' : 'Klicke hierher für den ersten Knoten', w / 2, (o + u) / 2); return; }
    g.kanten.forEach((k, e) => {
      const [x1, y1, x2, y2] = [X(g.knoten[k.a]), Y(g.knoten[k.a]), X(g.knoten[k.b]), Y(g.knoten[k.b])], a = s.kanten[e] ?? 'normal';
      if (e === we) { ctx.strokeStyle = 'rgb(236 241 236 / 0.35)'; ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
      ctx.strokeStyle = a === 'aktiv' ? F.gelb : a === 'baum' ? F.gruen : a === 'raus' ? '#3a5963' : '#7fa3aa'; ctx.lineWidth = a === 'aktiv' ? 6 : a === 'baum' ? 4.5 : 2; ctx.setLineDash(a === 'raus' ? [5, 7] : []); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
    });
    g.kanten.forEach((k, e) => {
      const t = s.kNote ? s.kNote[e] : gew ? String(k.w) : ''; if (!t) return; const na = g.knoten[k.a], nb = g.knoten[k.b], x = X(na) + (X(nb) - X(na)) * 0.38, y = Y(na) + (Y(nb) - Y(na)) * 0.38;
      ctx.font = schrift(15, 680); const tb = Math.max(22, ctx.measureText(t).width + 12); ctx.fillStyle = s.kNote ? F.gruen : F.grund; ctx.beginPath(); ctx.roundRect(x - tb / 2, y - 12, tb, 24, 7); ctx.fill(); ctx.strokeStyle = s.kNote ? F.gruen : F.linie; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = s.kNote ? F.grund : F.text; ctx.textAlign = 'center'; ctx.fillText(t, x, y + 5.5);
    });
    g.knoten.forEach((n, i) => {
      const x = X(n), y = Y(n), a = s.art[i] ?? 'neu', c = s.farbe?.[i], voll = c ? PALETTE[(c - 1) % PALETTE.length] : a === 'aktiv' ? F.gelb : a === 'fertig' ? F.gruen : a === 'offen' ? F.blau : null;
      if (i === wk) { ctx.strokeStyle = F.text; ctx.lineWidth = 3; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(x, y, R + 7, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
      kreis(ctx, x, y, R, voll ?? F.flaeche); ctx.strokeStyle = voll ?? F.leise; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
      ctx.font = schrift(n.length > 2 ? 13 : 17, 700); ctx.textAlign = 'center'; ctx.fillStyle = voll ? F.grund : F.text; ctx.fillText(n, x, y + 6);
      const t = s.note[i]; if (t) { ctx.font = schrift(14, 700); const tb = Math.max(20, ctx.measureText(t).width + 10), bx = x + 17, by = y - 21; ctx.fillStyle = F.grund; ctx.strokeStyle = voll ?? F.leise; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.roundRect(bx - tb / 2, by - 11, tb, 22, 8); ctx.fill(); ctx.stroke(); ctx.fillStyle = F.text; ctx.fillText(t, bx, by + 5); }
    });
  };
  const treffer = (x: number, y: number) => g.knoten.find((n) => Math.hypot(X(n) - x, Y(n) - y) < R + 7) ?? null;
  const naheKante = (x: number, y: number) => { let best = 13, id: string | null = null; for (const k of g.kanten) { const [a, b, c, d] = [X(g.knoten[k.a]), Y(g.knoten[k.a]), X(g.knoten[k.b]), Y(g.knoten[k.b])], L = (c - a) ** 2 + (d - b) ** 2, t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / (L || 1))), q = Math.hypot(a + t * (c - a) - x, b + t * (d - b) - y); if (q < best) { best = q; id = kid(g, k); } } return id; };
  const klick = (x: number, y: number) => {
    if (unfertig(p)) return;
    const n = treffer(x, y), f = feld.current;
    if (n) {
      if (wk < 0) return setWahl({ art: 'k', id: n }); const a = g.knoten[wk]; if (a === n) return setWahl(null);
      const i = g.knoten.indexOf(n), da = g.kanten.find((k) => (k.a === wk && k.b === i) || (k.b === wk && k.a === i)); if (da) return setWahl({ art: 'e', id: kid(g, da) });
      if (g.kanten.length < MAX_E) { aendere({ ...g, kanten: [...g.kanten, { a: wk, b: i, w: 1 }] }); setWahl({ art: 'e', id: `${a}-${n}` }); } return;
    }
    const e = naheKante(x, y); if (e) return setWahl({ art: 'e', id: e }); if (wahl) return setWahl(null);
    const neu = alphabet.find((c) => !g.knoten.includes(c)); if (!neu || g.knoten.length >= MAX_K) return;
    orte.current.m.set(neu, [Math.max(0, Math.min(1, (x - f.x) / f.w)), Math.max(0, Math.min(1, (y - f.y) / f.h))]); setze({ kanten: [quelle(p), neu].filter(Boolean).join('; '), schritt: 0 });
  };
  const ohneKnoten = (i: number): Graph => { const um = (j: number) => (j > i ? j - 1 : j); return { knoten: g.knoten.filter((_, j) => j !== i), kanten: g.kanten.filter((k) => k.a !== i && k.b !== i).map((k) => ({ a: um(k.a), b: um(k.b), w: k.w })) }; };
  const gewicht = (d: number) => aendere({ ...g, kanten: g.kanten.map((k, e) => (e === we ? { ...k, w: Math.max(1, Math.min(MAX_W, k.w + d)) } : k)) });
  const schild = { alignSelf: 'center', background: 'rgb(7 22 28 / 0.86)', padding: '0.3rem 0.6rem', borderRadius: 6, fontSize: '0.92rem' } as const;
  return <>
    <Canvas2D laeuft={false} zeichne={zeichne} beschreibung={`Graph mit den Knoten ${g.knoten.join(', ')} und ${g.kanten.length} Kanten. ${s.titel}. ${s.text}`}
      onZeiger={(art, x, y) => {
        if (art === 'down') zug.current = { n: treffer(x, y), x, y, weit: false };
        else if (art === 'move' && zug.current) { const q = zug.current, f = feld.current; if (Math.hypot(x - q.x, y - q.y) > 5) q.weit = true; if (q.weit && q.n) orte.current.m.set(q.n, [Math.max(0, Math.min(1, (x - f.x) / f.w)), Math.max(0, Math.min(1, (y - f.y) / f.h))]); }
        else if (art === 'up') { const q = zug.current; zug.current = null; if (q && !q.weit) klick(x, y); }
      }} />
    {(wk >= 0 || we >= 0) && <div className="zoom" role="group" aria-label="Auswahl bearbeiten">
      {wk >= 0 && <><span style={schild}>Knoten {g.knoten[wk]}</span>{mitStart(p) && <button type="button" className="knopf klein" onClick={() => { setze({ start: wk + 1, schritt: 0 }); setWahl(null); }}>Als Start</button>}<button type="button" className="knopf klein" onClick={() => { aendere(ohneKnoten(wk)); setWahl(null); }}>Löschen</button></>}
      {we >= 0 && <><span style={schild}>{g.knoten[g.kanten[we].a]}–{g.knoten[g.kanten[we].b]}: Gewicht {g.kanten[we].w}</span><button type="button" className="knopf klein" aria-label="Gewicht verkleinern" disabled={g.kanten[we].w <= 1} onClick={() => gewicht(-1)}>−</button><button type="button" className="knopf klein" aria-label="Gewicht vergrößern" disabled={g.kanten[we].w >= MAX_W} onClick={() => gewicht(1)}>+</button><button type="button" className="knopf klein" onClick={() => { aendere({ ...g, kanten: g.kanten.filter((_, e) => e !== we) }); setWahl(null); }}>Löschen</button></>}
    </div>}
  </>;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'verfahren', label: 'Verfahren', start: 'bfs', optionen: [{ wert: 'bfs', label: 'Breitensuche' }, { wert: 'dfs', label: 'Tiefensuche' }, { wert: 'dijkstra', label: 'Kürzeste Wege (Dijkstra)' }, { wert: 'spannbaum', label: 'Minimaler Spannbaum' }, { wert: 'euler', label: 'Eulerweg' }, { wert: 'faerbung', label: 'Knoten färben' }] },
    { typ: 'auswahl', key: 'beispiel', label: 'Graph', start: 'netz', optionen: [{ wert: 'netz', label: 'Wegenetz' }, { wert: 'haus', label: 'Haus vom Nikolaus' }, { wert: 'petersen', label: 'Petersen-Graph' }, { wert: 'frei', label: 'Eigener Graph' }] },
    { typ: 'regler', key: 'start', label: 'Startknoten', min: 1, max: MAX_K, schritt: 1, start: 1, name: (p) => { const g = lies(p); return `Startknoten ${g.knoten[startK(p, g)] ?? ''}`; }, zeige: () => '', wenn: mitStart },
    { typ: 'eingabe', key: 'kanten', label: 'Kanten als Text', start: '', leer: true, hinweis: 'Zum Beispiel A-B 4; B-C 2; D. Leer: der Graph oben.', pruefe: (s) => { try { liesGraph(s); return null; } catch (e) { return (e as Error).message; } } },
    { typ: 'regler', key: 'schritt', label: 'Schritt', min: 0, max: MAX_E + 2, schritt: 1, start: 0 },
  ],
  schritte: (p) => ablauf(p).map(({ titel, text }) => ({ titel, text })),
  werte: (p) => {
    const g = lies(p), s = startK(p, g), t = komponenten(g).length, m: Messwert[] = [{ label: 'Knoten', wert: String(g.knoten.length) }, { label: 'Kanten', wert: String(g.kanten.length) }]; if (!g.knoten.length) return m;
    m.push({ label: 'Zusammenhängend', wert: t === 1 ? 'ja' : `nein, ${t} Teile` });
    if (p.verfahren === 'dijkstra') m.push({ label: `Entfernungen von ${g.knoten[s]}`, wert: dijkstra(g, s).abstand.map((d, i) => `${g.knoten[i]}: ${d === Infinity ? '–' : d}`).filter((_, i) => i !== s).join(', ') || '–' });
    if (p.verfahren === 'spannbaum') m.push({ label: 'Gewicht des Spannbaums', wert: String(spannbaum(g).gewicht) });
    if (p.verfahren === 'euler') { const w = eulerweg(g, s); m.push({ label: 'Knoten mit ungeradem Grad', wert: String(nachbarn(g).filter((n) => n.length % 2).length) }, { label: 'Eulerweg', wert: !w ? 'gibt es nicht' : w.kreis ? 'ja, sogar ein Kreis' : 'ja, aber kein Kreis' }); }
    if (p.verfahren === 'faerbung') m.push({ label: 'Farben benutzt', wert: String(faerbe(g).anzahl) }, { label: 'Mindestens nötig', wert: String(chromatisch(g) ?? 'zu aufwendig') });
    return m;
  },
  modell: 'Die Kanten haben keine Richtung. Die Lage der Knoten im Bild ist beliebig, es zählt nur, wer verbunden ist. Gewichte sind ganze Zahlen ab 1 und müssen nicht zur gezeichneten Länge passen. Bei gleicher Wahl entscheidet das Alphabet, die Farbnummern vergibt ein Näherungsverfahren.',
  hilfe: 'Klick ins Leere setzt einen Knoten, Ziehen verschiebt ihn. Zwei Knoten nacheinander anklicken verbindet sie. Eine angeklickte Kante oder ein Knoten lässt sich unten rechts ändern oder löschen.',
  Ansicht,
};
export default sim;
