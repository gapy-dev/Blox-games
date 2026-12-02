import { useEffect, useState, type ReactNode } from 'react';
import { Box, Brush, Circle, Cone, Copy, Cylinder, Donut, Eye, Maximize2, Move, MousePointer2, RotateCw, Spline, Trash2 } from 'lucide-react';
import { nearestBone, SHAPES, type AccPart } from '../lib/catalog';
import { BlenderViewport, type BlTool } from './BlenderViewport';
import { subdivideVerts } from '../lib/vertexEdit';

const SWATCHES = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899', '#ffffff', '#94a3b8', '#1e293b', '#000000', '#92400e', '#fde68a'];

const ICONS = { cube: Box, sphere: Circle, cylinder: Cylinder, cone: Cone, torus: Donut };
const TOOLS: { id: BlTool; icon: typeof Move; key: string; label: string }[] = [
  { id: 'select', icon: MousePointer2, key: 'W', label: 'Select' },
  { id: 'translate', icon: Move, key: 'G', label: 'Move' },
  { id: 'rotate', icon: RotateCw, key: 'R', label: 'Rotate' },
  { id: 'scale', icon: Maximize2, key: 'S', label: 'Scale' },
  { id: 'vertex', icon: Spline, key: 'V', label: 'Edit vertices' },
  { id: 'paint', icon: Brush, key: 'B', label: 'Paint (click parts to color them)' },
];
let seq = 0;
export const newPart = (shape: AccPart['shape']): AccPart => ({
  id: `p${Date.now().toString(36)}${seq++}`, name: shape[0].toUpperCase() + shape.slice(1), shape, color: '#e2e8f0',
  bone: 'head', x: 0, y: 1.2, z: 0, sx: 0.3, sy: 0.3, sz: 0.3, rx: 0, ry: 0, rz: 0,
});

/** Blender-styled editor: header menus, tool shelf, 3D viewport, outliner, properties and status bar. */
export function AccessoryEditor({ parts, setParts, skin }: { parts: AccPart[]; setParts: (f: (p: AccPart[]) => AccPart[]) => void; skin: string }) {
  const [sel, setSel] = useState<string | null>(parts[0]?.id ?? null);
  const [tool, setTool] = useState<BlTool>('translate');
  const [addOpen, setAddOpen] = useState(false);
  const [brush, setBrush] = useState('#ef4444');
  const selected = parts.find(p => p.id === sel);
  const patch = (id: string, p: Partial<AccPart>) => setParts(ps => ps.map(x => {
    if (x.id !== id) return x;
    const n = { ...x, ...p };
    return { ...n, bone: nearestBone(n.x, n.y, n.z) };
  }));
  const add = (shape: AccPart['shape']) => { const p = newPart(shape); setParts(ps => [...ps, p]); setSel(p.id); setAddOpen(false); };
  const remove = () => { if (sel) { setParts(ps => ps.filter(p => p.id !== sel)); setSel(null); } };
  const dup = () => { if (selected) { const p = { ...selected, id: newPart('cube').id, name: `${selected.name}.001`, x: selected.x + 0.1 }; setParts(ps => [...ps, p]); setSel(p.id); } };

  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((document.activeElement as HTMLElement)?.tagName)) return;
      const k = e.key.toLowerCase();
      if (e.shiftKey && k === 'a') { setAddOpen(o => !o); return; }
      if (k === 'tab') { e.preventDefault(); setTool(t => (t === 'vertex' ? 'translate' : 'vertex')); return; }
      if (e.shiftKey && k === 'd') { e.preventDefault(); dup(); return; }
      const t = TOOLS.find(t => t.key.toLowerCase() === k);
      if (t && !e.ctrlKey && !e.metaKey) setTool(t.id);
      if (k === 'x' || k === 'delete') remove();
    };
    window.addEventListener('keydown', kd);
    return () => window.removeEventListener('keydown', kd);
  });

  const bar = 'flex items-center gap-1 bg-[#2b2b2b] px-2 text-[12px] text-[#cfcfcf]';
  return (
    <div className="overflow-hidden rounded-lg border border-black bg-[#1d1d1d] font-sans text-[12px] text-[#cfcfcf] shadow-2xl">
      <div className={`${bar} h-8 border-b border-black`}>
        <span className="mr-2 font-bold text-[#ffa031]">◆</span>
        {['File', 'Edit'].map(m => <span key={m} className="rounded px-2 py-1 hover:bg-[#3d3d3d]">{m}</span>)}
        <div className="relative">
          <button onClick={() => setAddOpen(o => !o)} className={`rounded px-2 py-1 hover:bg-[#3d3d3d] ${addOpen ? 'bg-[#4772b3] text-white' : ''}`}>Add</button>
          {addOpen && (
            <div className="absolute left-0 top-7 z-20 w-44 rounded border border-black bg-[#282828] py-1 shadow-xl">
              <div className="px-3 py-1 text-[11px] text-[#8a8a8a]">Mesh</div>
              {SHAPES.map(s => { const I = ICONS[s]; return <button key={s} onClick={() => add(s)} className="flex w-full items-center gap-2 px-3 py-1 capitalize hover:bg-[#4772b3] hover:text-white"><I className="h-3.5 w-3.5" />{s === 'sphere' ? 'UV Sphere' : s}</button>; })}
            </div>
          )}
        </div>
        <span className="rounded px-2 py-1 hover:bg-[#3d3d3d]" onClick={dup}>Object</span>
        <button onClick={() => setTool(tool === 'vertex' ? 'translate' : 'vertex')} className="ml-3 rounded bg-[#3d3d3d] px-2 py-1">{tool === 'vertex' ? 'Edit Mode' : 'Object Mode'} ▾ <span className="text-[#8a8a8a]">(Tab)</span></button>
        <span className="ml-auto text-[#8a8a8a]">Layout</span>
      </div>
      <div className="grid h-[520px] grid-cols-[40px_1fr] md:grid-cols-[40px_1fr_240px]">
        <div className="flex flex-col items-center gap-1 border-r border-black bg-[#2b2b2b] py-2">
          {TOOLS.map(t => <button key={t.id} title={`${t.label} (${t.key})`} onClick={() => setTool(t.id)} className={`grid h-8 w-8 place-items-center rounded ${tool === t.id ? 'bg-[#4772b3] text-white' : 'hover:bg-[#3d3d3d]'}`}><t.icon className="h-4 w-4" /></button>)}
          <div className="my-1 h-px w-6 bg-black" />
          <button title="Duplicate (Shift+D)" onClick={dup} className="grid h-8 w-8 place-items-center rounded hover:bg-[#3d3d3d]"><Copy className="h-4 w-4" /></button>
          <button title="Delete (X)" onClick={remove} className="grid h-8 w-8 place-items-center rounded hover:bg-[#3d3d3d]"><Trash2 className="h-4 w-4" /></button>
        </div>
        <div className="relative">
          <BlenderViewport parts={parts} selectedId={sel} tool={tool} skin={skin} onSelect={id => { setSel(id); if (tool === 'paint' && id) patch(id, { color: brush }); }} onChange={patch} />
          {tool === 'paint' && <PaintBar brush={brush} setBrush={setBrush} paintAll={() => setParts(ps => ps.map(p => ({ ...p, color: brush })))} />}
          <div className="pointer-events-none absolute left-2 top-2 text-[11px] text-[#cfcfcf]/80">User Perspective<br />(1) Collection | {selected?.name ?? 'Head'}</div>
        </div>
        <div className="col-span-2 flex flex-col border-l border-black bg-[#2b2b2b] md:col-span-1">
          <Outliner parts={parts} sel={sel} setSel={setSel} />
          <Properties part={selected} patch={patch} />
        </div>
      </div>
      <div className={`${bar} h-6 border-t border-black text-[11px] text-[#8a8a8a]`}>
        <span>🖱 Select · Drag: Orbit · Right-drag: Pan · Scroll: Zoom</span>
        <span className="ml-auto">B Paint · Tab Edit vertices · G Move · R Rotate · S Scale · X Delete · Shift+A Add · Shift+D Duplicate · {parts.length} objects</span>
      </div>
    </div>
  );
}

function Outliner({ parts, sel, setSel }: { parts: AccPart[]; sel: string | null; setSel: (id: string) => void }) {
  return (
    <div className="h-44 overflow-y-auto border-b border-black">
      <div className="bg-[#303030] px-2 py-1 text-[11px] font-bold">Outliner</div>
      <div className="px-2 py-1 text-[#8a8a8a]">▾ 🗂 Scene Collection</div>
      {parts.map(p => { const I = ICONS[p.shape]; return (
        <button key={p.id} onClick={() => setSel(p.id)} className={`flex w-full items-center gap-2 py-0.5 pl-6 pr-2 ${sel === p.id ? 'bg-[#4772b3] text-white' : 'hover:bg-[#3d3d3d]'}`}>
          <I className="h-3.5 w-3.5 text-[#ffa031]" /><span className="flex-1 truncate text-left">{p.name}</span><Eye className="h-3 w-3 opacity-60" />
        </button>
      ); })}
    </div>
  );
}

function Num({ label, value, onChange, step = 0.05 }: { label: string; value: number; onChange: (v: number) => void; step?: number }) {
  return (
    <label className="flex items-center rounded bg-[#545454] px-2 text-[11px]">
      <span className="w-3 text-[#cfcfcf]/70">{label}</span>
      <input type="number" step={step} value={value} onChange={e => onChange(Number(e.target.value) || 0)} className="w-full bg-transparent py-0.5 text-center text-white outline-none" />
    </label>
  );
}

function Properties({ part, patch }: { part?: AccPart; patch: (id: string, p: Partial<AccPart>) => void }) {
  if (!part) return <div className="p-3 text-[#8a8a8a]">Select an object, or press Shift+A to add one.</div>;
  const set = (p: Partial<AccPart>) => patch(part.id, p);
  const deg = (r: number) => Math.round((r * 180) / Math.PI);
  const rad = (d: number) => (d * Math.PI) / 180;
  const row = (title: string, children: ReactNode) => <div><div className="mb-1 text-[11px] text-[#8a8a8a]">{title}</div><div className="grid grid-cols-3 gap-1">{children}</div></div>;
  return (
    <div className="flex-1 space-y-3 overflow-y-auto p-2">
      <div className="bg-[#303030] px-2 py-1 text-[11px] font-bold">Object Properties</div>
      <input value={part.name} maxLength={40} onChange={e => set({ name: e.target.value })} className="w-full rounded bg-[#1d1d1d] px-2 py-1 text-white outline-none" />
      {row('Location', <><Num label="X" value={part.x} onChange={x => set({ x })} /><Num label="Y" value={part.y} onChange={y => set({ y })} /><Num label="Z" value={part.z} onChange={z => set({ z })} /></>)}
      {row('Rotation °', <><Num label="X" step={5} value={deg(part.rx)} onChange={v => set({ rx: rad(v) })} /><Num label="Y" step={5} value={deg(part.ry)} onChange={v => set({ ry: rad(v) })} /><Num label="Z" step={5} value={deg(part.rz)} onChange={v => set({ rz: rad(v) })} /></>)}
      {row('Scale', <><Num label="X" value={part.sx} onChange={sx => set({ sx: Math.max(0.02, sx) })} /><Num label="Y" value={part.sy} onChange={sy => set({ sy: Math.max(0.02, sy) })} /><Num label="Z" value={part.sz} onChange={sz => set({ sz: Math.max(0.02, sz) })} /></>)}
      <div className="text-[11px] text-[#8a8a8a]">Attached to: <span className="text-[#ffa031]">{({ head: 'Head', torso: 'Torso', armL: 'Left Arm', armR: 'Right Arm', legL: 'Left Leg', legR: 'Right Leg' })[part.bone ?? 'head']}</span></div>
      {(part.verts?.length ?? 0) !== 81 && <button onClick={() => set({ verts: subdivideVerts(part.verts) })} className="w-full rounded bg-[#4772b3] py-1 text-[11px] text-white hover:bg-[#5680c0]">Subdivide · more vertices (27)</button>}
      {part.verts && <button onClick={() => set({ verts: undefined })} className="w-full rounded bg-[#545454] py-1 text-[11px] hover:bg-[#656565]">Reset vertices</button>}
      <div><div className="mb-1 text-[11px] text-[#8a8a8a]">Material · Base Color</div><input type="color" value={part.color} onChange={e => set({ color: e.target.value })} className="h-7 w-full cursor-pointer rounded bg-transparent" />
        <div className="mt-1 grid grid-cols-7 gap-1">{SWATCHES.map(c => <button key={c} title={c} onClick={() => set({ color: c })} className={`h-5 rounded border ${part.color === c ? 'border-white' : 'border-black'}`} style={{ background: c }} />)}</div></div>
    </div>
  );
}

function PaintBar({ brush, setBrush, paintAll }: { brush: string; setBrush: (c: string) => void; paintAll: () => void }) {
  return (
    <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 flex-wrap items-center gap-1 rounded border border-black bg-[#2b2b2b]/95 p-1.5 shadow-xl">
      {SWATCHES.map(c => <button key={c} onClick={() => setBrush(c)} className={`h-6 w-6 rounded border-2 ${brush === c ? 'border-white' : 'border-black'}`} style={{ background: c }} />)}
      <input type="color" value={brush} onChange={e => setBrush(e.target.value)} className="h-6 w-8 cursor-pointer bg-transparent" />
      <button onClick={paintAll} className="rounded bg-[#4772b3] px-2 py-1 text-[11px] text-white">Paint all</button>
    </div>
  );
}
