import { useEffect, useState } from 'react';
import { Camera, FileCode2, Link2, Monitor, RotateCw } from 'lucide-react';
import type { EditRecord } from './types';

interface Props {
  session: number | null;
  view: { current: any };
  url: string;
  error: string;
  edits: EditRecord[];
  onFiles: () => void;
  onRetry: () => void;
  before: string;
  capture: () => Promise<void>;
}

export default function PreviewTools({ session, view, url, error, edits, onFiles, onRetry, before, capture }: Props) {
  const [compare, setCompare] = useState(false);
  const [split, setSplit] = useState(50);
  const [notice, setNotice] = useState('');
  const [expanded, setExpanded] = useState(false);
  const current = edits.filter(edit => edit.sourceFile === url);
  useEffect(() => { setCompare(false); setNotice(''); setExpanded(false); }, [url, session]);
  if (error || !url || url === 'about:blank') {
    return <div className="absolute inset-0 z-10 grid place-items-center bg-[#101a2c] p-6 text-center" role="status">
      <div className="max-w-xs text-sm text-slate-300">
        <Monitor size={34} className="mx-auto mb-4 text-sky-400" />
        <h2 className="mb-2 text-lg font-semibold text-white">{error ? 'Aperçu indisponible' : 'Aucun aperçu associé'}</h2>
        <p>{error || 'Ouvrez une page du projet ou demandez à l’agent de créer une interface.'}</p>
        <div className="mt-5 flex justify-center gap-3">
          <button className="rounded-md bg-sky-700 px-3 py-2 text-white hover:bg-sky-600" onClick={onFiles}>Voir les fichiers</button>
          {error && <button onClick={onRetry} className="flex items-center gap-2 px-2"><RotateCw size={14}/> Réessayer</button>}
        </div>
      </div>
    </div>;
  }
  const run = async (action: () => Promise<unknown>, success: string) => {
    try { await action(); setNotice(success); }
    catch (e) { setNotice(e instanceof Error ? e.message : String(e)); }
  };
  const replay = async () => {
    await capture();
    const applied = await view.current.executeJavaScript(`(() => {
      if (location.href !== ${JSON.stringify(url)}) return 0;
      let n = 0;
      for (const edit of ${JSON.stringify([...current].reverse())}) {
        const element = document.querySelector(edit.selector);
        if (!element || !CSS.supports(edit.property, edit.value)) continue;
        element.style.setProperty(edit.property, edit.value, 'important'); n++;
      }
      return n;
    })()`);
    if (applied !== current.length) throw new Error(`${applied}/${current.length} éditions réappliquées. Vérifiez les sélecteurs.`);
  };
  return <>
    {compare && before && <div className="absolute inset-2 z-10 overflow-hidden" data-testid="preview-comparison">
      <img alt="Avant les modifications" src={before} className="absolute inset-0 h-full w-full" style={{ clipPath: `inset(0 ${100-split}% 0 0)` }} />
      <div className="absolute inset-y-0 border-l-2 border-sky-400" style={{ left: `${split}%` }} />
      <div className="absolute inset-x-0 top-3 flex justify-between px-3 text-xs text-white">
        <span className="rounded bg-slate-950/90 px-2 py-1">Avant</span><span className="rounded bg-slate-950/90 px-2 py-1">Actuel</span>
      </div>
      <input aria-label="Position de comparaison avant et après" type="range" value={split} onChange={e => setSplit(+e.target.value)} className="absolute inset-x-0 bottom-14 mx-auto w-2/3 accent-sky-500" />
    </div>}
    <div className="absolute bottom-3 left-3 z-20 max-w-[calc(100%-1.5rem)] text-xs text-slate-100">
      {expanded && <div className="mb-1 max-h-52 max-w-sm overflow-auto rounded-lg bg-slate-950 p-3 shadow-xl">
        <strong>Éditions visuelles de cette page</strong>
        {current.map(edit => <div key={edit.id} className="mt-2 break-all font-mono">{edit.selector} · {edit.property}: {edit.value}</div>)}
        {current.length ? <button className="mt-3 text-sky-300" onClick={() => run(replay, 'Aperçu réappliqué')}>Réappliquer sur la page</button> : <p className="mt-1 text-slate-300">Aucune édition CSS enregistrée ici.</p>}
      </div>}
      {notice && <button role="status" className="mb-1 block rounded bg-slate-950 p-2" onClick={() => setNotice('')}>{notice} ×</button>}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-950/95 p-1 shadow-lg [&>button]:flex [&>button]:min-h-7 [&>button]:items-center [&>button]:gap-1 [&>button]:rounded [&>button]:px-2 [&>button:hover]:bg-slate-700">
        <button title="Associer cette page à la conversation" disabled={!session} onClick={() => run(() => window.sourceBrowser.bindPreview(session!), 'Aperçu associé à la conversation')}><Link2 size={14}/> Associer</button>
        <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}><FileCode2 size={14}/> Éditions ({current.length})</button>
        <button disabled={compare} onClick={() => run(capture, 'Référence enregistrée pour cette vue')}><Camera size={14}/>{before ? 'Actualiser la référence' : 'Capturer avant'}</button>
        {before && <button className="bg-sky-700" aria-pressed={compare} onClick={() => setCompare(!compare)}>{compare ? 'Fermer' : 'Avant / après'}</button>}
      </div>
    </div>
  </>;
}
