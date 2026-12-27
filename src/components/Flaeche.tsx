import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFortschritt } from '../app/store';
import { fmt } from '../utils/format';
import { Grenze } from '../visualizations/Stage3D';

/* Eine Funktion von zwei Variablen als Landschaft. Der Zeiger wählt eine Stelle. Dort liegen die Tangentialebene,
   der Gradient und die Höhenlinie durch diesen Punkt. Höhe und Steigungen sind echte Werte dieser Funktion. */
const huegel = (x: number, y: number, mx: number, my: number, b: number) => Math.exp(-((x - mx) ** 2 + (y - my) ** 2) / b);
export const f = (x: number, y: number) => 0.95 * Math.sin(0.5 * x) * Math.cos(0.55 * y) + 2.3 * huegel(x, y, 4.6, 1.2, 7) - 1.5 * huegel(x, y, 0.4, -2.2, 6);
const GLSL = `float huegel(vec2 p, vec2 m, float b) { vec2 d = p - m; return exp(-dot(d, d) / b); }
float f(vec2 p) { return 0.95 * sin(0.5 * p.x) * cos(0.55 * p.y) + 2.3 * huegel(p, vec2(4.6, 1.2), 7.0) - 1.5 * huegel(p, vec2(0.4, -2.2), 6.0); }`;
const ableitung = (x: number, y: number): [number, number] => { const h = 1e-3; return [(f(x + h, y) - f(x - h, y)) / (2 * h), (f(x, y + h) - f(x, y - h)) / (2 * h)]; };

function Szene({ fein, anzeige }: { fein: boolean; anzeige: (x: number, y: number) => void }) {
  const ruhig = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const s = useMemo(() => ({ ziel: new THREE.Vector2(3.4, 2.4), ist: new THREE.Vector2(3.4, 2.4), t: 0, r: new THREE.Raycaster(), e: new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5), p: new THREE.Vector3(), m: new THREE.Vector2(), n: new THREE.Vector3(), auf: new THREE.Vector3(0, 1, 0), letzte: 0 }), []);
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { ort: { value: new THREE.Vector2(3, 0) }, hoehe: { value: 0 } }, side: THREE.DoubleSide,
    vertexShader: `${GLSL} varying vec2 q; varying float z; void main() { q = vec2(position.x, -position.y); z = f(q); gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, z, 1.0); }`,
    // Gitterlinien im Einheitsraster, Höhenlinien alle 0,4 und die Höhenlinie durch den gewählten Punkt
    fragmentShader: `varying vec2 q; varying float z; uniform vec2 ort; uniform float hoehe;
      float linie(float v, float b) { float d = abs(fract(v - 0.5) - 0.5) / fwidth(v); return 1.0 - smoothstep(b, b + 1.0, d); }
      void main() {
        vec3 tief = vec3(0.027, 0.086, 0.11), hell = vec3(0.10, 0.30, 0.36), c = mix(tief, hell, smoothstep(-2.0, 2.6, z));
        float nah = exp(-dot(q - ort, q - ort) / 26.0);
        c = mix(c, vec3(0.32, 0.60, 0.67), max(linie(q.x, 0.2), linie(q.y, 0.2)) * (0.22 + 0.4 * nah));
        c = mix(c, vec3(0.55, 0.82, 0.88), linie(z / 0.4, 0.1) * 0.22);
        float d = abs(z - hoehe) / fwidth(z); c = mix(c, vec3(0.96, 0.725, 0.29), (1.0 - smoothstep(1.2, 2.6, d)) * (0.35 + 0.65 * nah));
        gl_FragColor = vec4(mix(c, vec3(0.027, 0.086, 0.11), smoothstep(8.0, 15.5, length(q * vec2(0.85, 1.0)))), 1.0);
        #include <colorspace_fragment>
      }`,
  }), []);
  useEffect(() => () => material.dispose(), [material]);
  const ebene = useRef<THREE.Group>(null), pfeil = useRef<THREE.Group>(null), schaft = useRef<THREE.Mesh>(null), spitze = useRef<THREE.Mesh>(null);
  const maus = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => { const h = (e: PointerEvent) => { maus.current = { x: e.clientX, y: e.clientY }; }; addEventListener('pointermove', h, { passive: true }); return () => removeEventListener('pointermove', h); }, []);
  useFrame(({ camera, gl }, roh) => {
    const dt = Math.min(roh, 0.05); s.t += dt;
    if (maus.current) {
      const b = gl.domElement.getBoundingClientRect(); s.m.set(((maus.current.x - b.left) / b.width) * 2 - 1, -((maus.current.y - b.top) / b.height) * 2 + 1); s.r.setFromCamera(s.m, camera);
      if (s.r.ray.intersectPlane(s.e, s.p) && s.p.length() < 14) s.ziel.set(THREE.MathUtils.clamp(s.p.x, -7.5, 8), THREE.MathUtils.clamp(s.p.z, -6, 5));
    } else if (!ruhig) s.ziel.set(3.9 + 1.7 * Math.sin(s.t * 0.3 - 0.3), 2.6 + 0.9 * Math.sin(s.t * 0.41 - 0.2)) /* Vorderhang des Hügels, von der Kamera aus gut zu sehen */;
    s.ist.lerp(s.ziel, 1 - Math.exp(-dt * 6));
    const { x, y } = s.ist, z = f(x, y), [fx, fy] = ableitung(x, y);
    material.uniforms.ort.value.set(x, y); material.uniforms.hoehe.value = z;
    s.n.set(-fx, 1, -fy).normalize(); ebene.current!.position.set(x, z, y).addScaledVector(s.n, 0.03); ebene.current!.quaternion.setFromUnitVectors(s.auf, s.n);
    const g = Math.hypot(fx, fy), P = pfeil.current!; P.visible = g > 0.03; P.position.set(x, z + 0.06, y);
    if (g > 0.03) { const L = 0.5 + 1.5 * Math.min(1.2, g), k = Math.hypot(g, g * g); s.p.set(fx / k, (g * g) / k, fy / k); P.quaternion.setFromUnitVectors(s.auf, s.p); schaft.current!.scale.y = L; spitze.current!.position.y = L; }
    if (s.t - s.letzte > 0.12) { s.letzte = s.t; anzeige(x, y); }
  });
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} material={material}><planeGeometry args={[34, 30, fein ? 220 : 110, fein ? 200 : 100]} /></mesh>
      <group ref={ebene}>
        <mesh rotation-x={-Math.PI / 2}><planeGeometry args={[2.7, 2.7]} /><meshBasicMaterial color="#f5b94a" transparent opacity={0.3} side={THREE.DoubleSide} depthWrite={false} /></mesh>
        <lineLoop><bufferGeometry><bufferAttribute attach="attributes-position" args={[new Float32Array([-1.35, 0, -1.35, 1.35, 0, -1.35, 1.35, 0, 1.35, -1.35, 0, 1.35]), 3]} /></bufferGeometry><lineBasicMaterial color="#f5b94a" /></lineLoop>
        <mesh><sphereGeometry args={[0.13, 20, 14]} /><meshBasicMaterial color="#ecf1ec" /></mesh>
      </group>
      <group ref={pfeil}><mesh ref={schaft}><cylinderGeometry args={[0.04, 0.04, 1, 10]} onUpdate={(g) => { if (!g.userData.ok) { g.translate(0, 0.5, 0); g.userData.ok = true; } }} /><meshBasicMaterial color="#93d08c" /></mesh><mesh ref={spitze}><coneGeometry args={[0.13, 0.34, 16]} /><meshBasicMaterial color="#93d08c" /></mesh></group>
    </>
  );
}

/** Lebendes Eingangsbild: Der Zeiger führt eine Tangentialebene über eine Funktionsfläche. */
export default function Flaeche() {
  const { qualitaet } = useFortschritt(), [sichtbar, setSichtbar] = useState(true), box = useRef<HTMLDivElement>(null), werte = useRef<HTMLDListElement>(null);
  useEffect(() => { const io = new IntersectionObserver(([e]) => setSichtbar(e.isIntersecting)); io.observe(box.current!); return () => io.disconnect(); }, []);
  const anzeige = (x: number, y: number) => { const [a, b] = ableitung(x, y), z = (v: number) => fmt(Math.round(v * 100) / 100, 3), d = werte.current?.querySelectorAll('dd'); if (d?.length === 4) { d[0].textContent = `${z(x)} | ${z(y)}`; d[1].textContent = z(f(x, y)); d[2].textContent = z(a); d[3].textContent = z(b); } };
  useEffect(() => anzeige(3.4, 2.4), []);
  return (
    <div ref={box} style={{ position: 'absolute', inset: 0 }}>
      <Grenze meldung=" ">
        <Canvas dpr={qualitaet === 'hoch' ? [1, 1.75] : 1} frameloop={sichtbar ? 'always' : 'never'} camera={{ position: [0.4, 6.6, 11], fov: 44 }} onCreated={({ camera }) => camera.lookAt(0.2, 0.3, 0)}><Szene fein={qualitaet === 'hoch'} anzeige={anzeige} /></Canvas>
      </Grenze>
      <dl className="ablesung" ref={werte}><dt>Stelle (x | y)</dt><dd>–</dd><dt>Höhe z</dt><dd>–</dd><dt>Steigung nach x</dt><dd>–</dd><dt>Steigung nach y</dt><dd>–</dd></dl>
    </div>
  );
}
