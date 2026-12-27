import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Children, Component, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { useFortschritt } from '../app/store';
import { zeit } from './types';

type V3 = [number, number, number];
export interface Blick { name: string; pos: V3; ziel?: V3 }

export class Grenze extends Component<{ children: ReactNode; meldung?: string }, { fehler: boolean }> {
  state = { fehler: false };
  static getDerivedStateFromError() { return { fehler: true }; }
  componentDidCatch(e: unknown) { console.error(e); }
  render() {
    return this.state.fehler
      ? <div className="meldung"><p>{this.props.meldung ?? 'Diese Darstellung konnte nicht gestartet werden. Prüfe, ob im Browser die Hardwarebeschleunigung (WebGL) eingeschaltet ist, und lade die Seite neu.'}</p></div>
      : this.props.children;
  }
}

function Kamera({ blick, n }: { blick: Blick; n: number }) {
  const { camera, controls } = useThree() as any;
  const fahrt = useRef<{ von: THREE.Vector3; zielVon: THREE.Vector3; s: number } | null>(null);
  const erster = useRef(true);
  useEffect(() => {
    if (!controls) return;
    const ziel = new THREE.Vector3(...(blick.ziel ?? [0, 0, 0]));
    if (erster.current || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      erster.current = false;
      camera.position.set(...blick.pos); controls.target.copy(ziel); controls.update();
    } else fahrt.current = { von: camera.position.clone(), zielVon: controls.target.clone(), s: 0 };
  }, [blick, n, controls, camera]);
  useFrame((_, dt) => {
    const f = fahrt.current;
    if (!f || !controls) return;
    f.s = Math.min(1, f.s + dt * 1.6);
    const k = f.s * f.s * (3 - 2 * f.s);
    camera.position.lerpVectors(f.von, new THREE.Vector3(...blick.pos), k);
    controls.target.lerpVectors(f.zielVon, new THREE.Vector3(...(blick.ziel ?? [0, 0, 0])), k);
    controls.update();
    if (f.s === 1) fahrt.current = null;
  });
  return null;
}

/** Im Hochformat wird das Sichtfeld größer, damit links und rechts nichts abgeschnitten wird. */
function Sichtfeld() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const seiten = useThree((s) => s.size.width / s.size.height);
  useEffect(() => {
    camera.fov = 2 * THREE.MathUtils.RAD2DEG * Math.atan(Math.tan(22.5 * THREE.MathUtils.DEG2RAD) * Math.max(1, 1.2 / seiten));
    camera.updateProjectionMatrix();
  }, [camera, seiten]);
  return null;
}

/** Gemeinsame 3D-Bühne: Kamera drehen, zoomen, verschieben, Perspektiven, Qualitätsstufe, Ruhe außerhalb des Bildes. */
export function Stage3D({ blicke, children, beschreibung, licht = true, minAbstand = 1.5, maxAbstand = 60 }: {
  blicke: Blick[]; children: ReactNode; beschreibung: string; licht?: boolean; minAbstand?: number; maxAbstand?: number;
}) {
  const { qualitaet } = useFortschritt();
  const [wahl, setWahl] = useState({ i: 0, n: 0 });
  const [sichtbar, setSichtbar] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setSichtbar(e.isIntersecting));
    io.observe(box.current!);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={box} className="zeichenflaeche" role="group" aria-label={beschreibung}>
      <Grenze>
        <Canvas dpr={qualitaet === 'hoch' ? [1, 2] : 1} frameloop={sichtbar ? 'always' : 'never'} gl={{ antialias: qualitaet === 'hoch', powerPreference: 'high-performance' }}
          camera={{ position: blicke[0].pos, fov: 45, near: 0.05, far: 400 }}>
          <color attach="background" args={['#07161c']} />
          {licht && <><ambientLight intensity={0.55} /><directionalLight position={[6, 10, 5]} intensity={2.1} /><directionalLight position={[-7, 3, -6]} intensity={0.5} color="#7fd0e6" /></>}
          <OrbitControls makeDefault enableDamping dampingFactor={0.12} minDistance={minAbstand} maxDistance={maxAbstand} />
          <Sichtfeld />
          <Kamera blick={blicke[wahl.i]} n={wahl.n} />
          {children}
        </Canvas>
      </Grenze>
      {blicke.length > 1 && (
        <div className="ansichten" role="group" aria-label="Perspektive">
          {blicke.map((b, i) => (
            <button key={b.name} type="button" className="knopf klein" aria-pressed={wahl.i === i} onClick={() => setWahl({ i, n: wahl.n + 1 })}>{b.name}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Bildschritt mit Simulationszeit: dt ist 0 bei Pause, höchstens 1/20 s und folgt dem gewählten Tempo. */
export function useSchritt(laeuft: boolean, fn: (dt: number) => void) {
  useFrame((_, dt) => fn(laeuft ? Math.min(0.05, dt) * zeit.tempo : 0));
}

/**
 * Beschriftung an einem Punkt der Szene, nur Text. Sie bleibt immer ganz im Bild und zwischen den Knopfleisten.
 * Bewusst ohne `Html` aus drei: Das ließ mit React 19 die erste Beschriftung jeder Szene weg.
 */
export function Schild({ pos, children }: { pos: V3; children: ReactNode }) {
  const gl = useThree((s) => s.gl), anker = useRef<THREE.Group>(null), text = Children.toArray(children).join('');
  const s = useMemo(() => { const el = document.createElement('div'); el.className = 'schild anker'; el.style.visibility = 'hidden'; return { el, b: 0, h: 0, v: new THREE.Vector3() }; }, []);
  useLayoutEffect(() => { gl.domElement.parentElement!.appendChild(s.el); return () => s.el.remove(); }, [gl, s]);
  useLayoutEffect(() => { s.el.textContent = text; s.b = 0; }, [s, text]);
  useFrame(({ camera, size }) => {
    if (!s.b) { s.b = s.el.offsetWidth / 2; s.h = s.el.offsetHeight / 2; }
    const v = anker.current!.getWorldPosition(s.v).project(camera), weg = v.z > 1 || Math.abs(v.x) > 1.25 || Math.abs(v.y) > 1.25;
    s.el.style.visibility = weg ? 'hidden' : 'visible';
    if (weg) return;
    const x = THREE.MathUtils.clamp(((v.x + 1) / 2) * size.width, s.b + 6, size.width - s.b - 6), y = THREE.MathUtils.clamp(((1 - v.y) / 2) * size.height, s.h + 58, size.height - s.h - 62);
    s.el.style.transform = `translate(${(x - s.b).toFixed(1)}px, ${(y - s.h).toFixed(1)}px)`;
  });
  return <group ref={anker} position={pos} />;
}

/** Pfeil von `von` in Richtung `richtung` mit Länge = Betrag. */
export function Pfeil({ von, richtung, farbe, dicke = 0.05 }: { von: V3; richtung: V3; farbe: string; dicke?: number }) {
  const L = Math.hypot(...richtung);
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...richtung).normalize()), [richtung[0], richtung[1], richtung[2]]);
  if (L < 1e-3) return null;
  const k = Math.min(dicke * 5, L * 0.6);
  return (
    <group position={von} quaternion={q}>
      <mesh position={[0, (L - k) / 2, 0]}><cylinderGeometry args={[dicke, dicke, L - k, 10]} /><meshBasicMaterial color={farbe} /></mesh>
      <mesh position={[0, L - k / 2, 0]}><coneGeometry args={[dicke * 2.4, k, 16]} /><meshBasicMaterial color={farbe} /></mesh>
    </group>
  );
}

/** Spur aus den letzten n Punkten; die Punkte werden ohne Neuanlage von Speicher überschrieben. */
export class Spur {
  geo = new THREE.BufferGeometry();
  private arr: Float32Array;
  anzahl = 0;
  constructor(public max: number) {
    this.arr = new Float32Array(max * 3);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.arr, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setDrawRange(0, 0);
  }
  add(x: number, y: number, z: number) {
    if (this.anzahl === this.max) { this.arr.copyWithin(0, 3); this.anzahl--; }
    this.arr.set([x, y, z], this.anzahl * 3);
    this.anzahl++;
    this.geo.setDrawRange(0, this.anzahl);
    this.geo.attributes.position.needsUpdate = true;
  }
  leeren() { this.anzahl = 0; this.geo.setDrawRange(0, 0); }
}
export function SpurLinie({ spur, farbe }: { spur: Spur; farbe: string }) {
  useEffect(() => () => spur.geo.dispose(), [spur]);
  const obj = useMemo(() => {
    const l = new THREE.Line(spur.geo, new THREE.LineBasicMaterial({ color: farbe }));
    l.frustumCulled = false;
    return l;
  }, [spur, farbe]);
  useEffect(() => () => (obj.material as THREE.Material).dispose(), [obj]);
  return <primitive object={obj} />;
}

/** Beweglicher Pfeil ohne Neuaufbau der Geometrie: im Bildschritt `set(von, richtung)` aufrufen. */
export class PfeilObjekt extends THREE.Group {
  private schaft: THREE.Mesh; private spitze: THREE.Mesh; private auf = new THREE.Vector3(0, 1, 0); private r = new THREE.Vector3();
  constructor(farbe: string, private dicke = 0.05) {
    super();
    const m = new THREE.MeshBasicMaterial({ color: farbe });
    this.schaft = new THREE.Mesh(new THREE.CylinderGeometry(dicke, dicke, 1, 10).translate(0, 0.5, 0), m);
    this.spitze = new THREE.Mesh(new THREE.ConeGeometry(dicke * 2.4, dicke * 5, 16).translate(0, dicke * 2.5, 0), m);
    this.add(this.schaft, this.spitze);
  }
  set(x: number, y: number, z: number, rx: number, ry: number, rz: number) {
    const L = Math.hypot(rx, ry, rz);
    this.visible = L > 0.01;
    if (!this.visible) return;
    this.position.set(x, y, z);
    this.quaternion.setFromUnitVectors(this.auf, this.r.set(rx / L, ry / L, rz / L));
    const k = Math.min(1, L / (this.dicke * 8));
    this.spitze.scale.setScalar(k);
    this.schaft.scale.y = Math.max(0.001, L - this.dicke * 5 * k);
    this.spitze.position.y = this.schaft.scale.y;
  }
  dispose() { this.schaft.geometry.dispose(); this.spitze.geometry.dispose(); (this.schaft.material as THREE.Material).dispose(); }
}
export function usePfeil(farbe: string, dicke?: number) {
  const p = useMemo(() => new PfeilObjekt(farbe, dicke), [farbe, dicke]);
  useEffect(() => () => p.dispose(), [p]);
  return p;
}
