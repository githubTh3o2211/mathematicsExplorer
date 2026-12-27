import { useCallback, useEffect, useRef, useState } from 'react';
import { ladeSim } from '.';
import { SimStage } from './SimStage';
import { startwerte, type SimDefinition, type Werte } from './types';

export const Aufbau = () => <div className="buehne"><div className="buehne-bild"><div className="meldung" role="status">Der Versuch wird aufgebaut …</div></div></div>;

/** Eine Simulation außerhalb der Themenseiten. Ändert sich `vorgabe`, stellt sich die Bühne darauf ein. */
export function Versuch({ id, vorgabe, ohne = [], onWerte }: { id: string; vorgabe: Werte; ohne?: string[]; onWerte?: (w: Werte) => void }) {
  const [def, setDef] = useState<SimDefinition | null>(null);
  const [werte, setWerte] = useState<Werte>({});
  const [neustart, setNeustart] = useState(0);
  const schluessel = JSON.stringify(vorgabe), melden = useRef(onWerte);
  melden.current = onWerte;
  useEffect(() => {
    let aktiv = true;
    void ladeSim(id).then((d) => {
      if (!aktiv || !d) return;
      setWerte({ ...startwerte(d), ...JSON.parse(schluessel) });
      setNeustart((n) => n + 1);
      setDef((alt) => (alt && alt.Ansicht === d.Ansicht ? alt : { ...d, params: d.params.filter((p) => !ohne.includes(p.key)) }));
    });
    return () => { aktiv = false; };
  }, [id, schluessel]);
  const setze = useCallback((w: Werte) => { setWerte((alt) => ({ ...alt, ...w })); melden.current?.(w); }, []);
  if (!def) return <Aufbau />;
  return <SimStage def={def} werte={werte} setze={setze} neustart={neustart} onReset={() => { setWerte((alt) => ({ ...alt, ...startwerte(def), ...vorgabe })); setNeustart((n) => n + 1); }} />;
}
