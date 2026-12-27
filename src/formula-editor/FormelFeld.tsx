import 'mathlive/fonts.css';
import { MathfieldElement } from 'mathlive';
import { useEffect, useRef } from 'react';

// Schriften kommen über das Stylesheet aus dem Projekt, Töne gibt es nicht. So lädt der Editor nichts aus dem Netz.
MathfieldElement.fontsDirectory = null;
MathfieldElement.soundsDirectory = null;
MathfieldElement.locale = 'de';
MathfieldElement.decimalSeparator = ',';

/** Visuelle Formeleingabe auf Grundlage von MathLive */
export function FormelFeld({ wert, onChange, onEnter, beschriftung, feld, start = false }: { wert: string; onChange: (latex: string) => void; onEnter?: () => void; beschriftung: string; feld?: (f: MathfieldElement | null) => void; start?: boolean }) {
  const box = useRef<HTMLDivElement>(null), ref = useRef<MathfieldElement | null>(null), rueckruf = useRef({ onChange, onEnter });
  rueckruf.current = { onChange, onEnter };
  useEffect(() => {
    const m = new MathfieldElement();
    m.setAttribute('aria-label', beschriftung); m.className = 'formelfeld'; m.mathVirtualKeyboardPolicy = 'manual'; m.smartFence = true;
    m.addEventListener('input', () => rueckruf.current.onChange(m.value));
    m.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); rueckruf.current.onEnter?.(); } });
    box.current!.replaceChildren(m); ref.current = m; feld?.(m); m.menuItems = [];
    if (start) m.focus();
    return () => { feld?.(null); ref.current = null; m.remove(); };
  }, []);
  useEffect(() => { const m = ref.current; if (m && m.value !== wert) m.setValue(wert, { silenceNotifications: true }); }, [wert]);
  return <div ref={box} className="formelfeld-rahmen" />;
}
export default FormelFeld;
