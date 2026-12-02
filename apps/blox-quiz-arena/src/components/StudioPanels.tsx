import { Box, ChevronDown, Globe } from 'lucide-react';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Switch } from '@project/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { subdivideVerts } from '../lib/vertexEdit';
import { KIND_INFO, PART_KINDS, type Part, type PartKind } from '../lib/studio';

const panel = 'flex min-h-0 flex-col border-black bg-[#2b2d31]';
const head = 'border-b border-black bg-[#232428] px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-slate-400';

export function Explorer({ parts, selectedId, onSelect }: { parts: Part[]; selectedId: string | null; onSelect: (id: string) => void }) {
  return (
    <aside className={`${panel} hidden border-r md:flex`}>
      <div className={head}>Explorer</div>
      <div className="flex-1 overflow-y-auto py-1 text-[13px]">
        <div className="flex items-center gap-1 px-2 py-0.5"><ChevronDown className="h-3 w-3" /><Globe className="h-3.5 w-3.5 text-sky-400" />Workspace</div>
        {parts.map(p => (
          <button key={p.id} onClick={() => onSelect(p.id)}
            className={`flex w-full items-center gap-1.5 py-0.5 pl-8 pr-2 text-left ${p.id === selectedId ? 'bg-[#0b5ed7] text-white' : 'hover:bg-white/5'}`}>
            <span className="text-xs">{KIND_INFO[p.kind].icon}</span><span className="truncate">{p.name}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[90px_1fr] items-center border-b border-black/40 px-3 py-1">
      <span className="text-[12px] text-slate-400">{label}</span>{children}
    </div>
  );
}

function Vec({ values, onChange, min }: { values: [number, number, number]; onChange: (v: [number, number, number]) => void; min?: number }) {
  return (
    <div className="grid grid-cols-3 gap-1">
      {values.map((v, i) => (
        <Input key={i} type="number" step={0.5} value={Number(v.toFixed(2))} className="h-7 border-black bg-[#1e1f22] px-1 text-xs text-slate-100"
          onChange={e => {
            const n = Number(e.target.value);
            if (!Number.isFinite(n)) return;
            const next = [...values] as [number, number, number];
            next[i] = min !== undefined ? Math.max(min, n) : n;
            onChange(next);
          }} />
      ))}
    </div>
  );
}

export function Properties({ part, onChange, description, setDescription }: {
  part: Part | null; onChange: (p: Partial<Part>) => void; description: string; setDescription: (s: string) => void;
}) {
  const field = 'h-7 border-black bg-[#1e1f22] text-xs text-slate-100';
  return (
    <aside className={`${panel} border-l`}>
      <div className={head}>Properties {part && <span className="normal-case text-slate-300">— {part.name}</span>}</div>
      {!part ? (
        <div className="space-y-2 p-3">
          <div className="flex items-center gap-1 text-xs font-bold text-slate-300"><Box className="h-3.5 w-3.5" />Game</div>
          <Textarea value={description} onChange={e => setDescription(e.target.value)} maxLength={300} placeholder="Game description…" className="border-black bg-[#1e1f22] text-xs text-slate-100" />
          <p className="text-[11px] text-slate-500">Select a part in the viewport or Explorer to edit it.</p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto">
          <Row label="Name"><Input value={part.name} maxLength={40} onChange={e => onChange({ name: e.target.value })} className={field} /></Row>
          <Row label="Type">
            <Select value={part.kind} onValueChange={v => onChange({ kind: v as PartKind, color: KIND_INFO[v as PartKind].color })}>
              <SelectTrigger className={field}><SelectValue /></SelectTrigger>
              <SelectContent>{PART_KINDS.map(k => <SelectItem key={k} value={k}>{KIND_INFO[k].icon} {KIND_INFO[k].label}</SelectItem>)}</SelectContent>
            </Select>
          </Row>
          <Row label="Color"><Input type="color" value={part.color} onChange={e => onChange({ color: e.target.value })} className="h-7 border-black bg-[#1e1f22] p-0.5" /></Row>
          <Row label="Position"><Vec values={[part.x, part.y, part.z]} onChange={([x, y, z]) => onChange({ x, y, z })} /></Row>
          <Row label="Size"><Vec values={[part.w, part.h, part.d]} min={0.2} onChange={([w, h, d]) => onChange({ w, h, d })} /></Row>
          <Row label="Rotation°"><Input type="number" step={15} value={Math.round(((part.rot ?? 0) * 180) / Math.PI)} className={field} onChange={e => onChange({ rot: ((Number(e.target.value) || 0) * Math.PI) / 180 })} /></Row>
          {part.kind === 'spinner' && <Row label="Spin speed"><Input type="number" min={-10} max={10} step={0.2} value={part.spin ?? 1.6} className={field} onChange={e => onChange({ spin: Math.max(-10, Math.min(10, Number(e.target.value) || 0)) })} /></Row>}
          {(part.kind === 'button' || part.kind === 'connector') && <Row label="Link"><Input value={part.link ?? 'A'} maxLength={12} className={field} onChange={e => onChange({ link: e.target.value || 'A' })} /></Row>}
          {(part.verts?.length ?? 0) !== 81 && part.kind !== 'truss' && <Row label="Vertices"><button className="text-xs text-sky-400 underline" onClick={() => onChange({ verts: subdivideVerts(part.verts) })}>Add more vertices (27)</button></Row>}
          {part.kind === 'chaser' && <Row label="Chase range"><Input type="number" min={1} max={200} step={1} value={part.chase ?? 15} className={field} onChange={e => onChange({ chase: Math.max(1, Math.min(200, Number(e.target.value) || 1)) })} /></Row>}
          {part.verts && <Row label="Reset"><button className="text-xs text-sky-400 underline" onClick={() => onChange({ verts: undefined })}>Reset shape</button></Row>}
          <Row label="Moving"><Switch checked={!!part.move} onCheckedChange={v => onChange({ move: v ? { range: 3, speed: 1 } : undefined })} /></Row>
          {part.move && (
            <>
              <Row label="Range"><Input type="number" min={0} max={30} step={0.5} value={part.move.range} className={field} onChange={e => onChange({ move: { ...part.move!, range: Math.max(0, Math.min(30, Number(e.target.value) || 0)) } })} /></Row>
              <Row label="Speed"><Input type="number" min={0} max={5} step={0.1} value={part.move.speed} className={field} onChange={e => onChange({ move: { ...part.move!, speed: Math.max(0, Math.min(5, Number(e.target.value) || 0)) } })} /></Row>
            </>
          )}
          <p className="p-3 text-[11px] text-slate-500">{KIND_INFO[part.kind].label}: {{
            solid: 'A normal block you can stand on.', check: 'Players spawn on the first one and respawn on the last one touched.', lava: 'Touching it sends players back to their checkpoint.',
            finish: 'Reaching it beats your game.', water: 'Players swim inside it.', truss: 'Players can climb it.',
            wedge: 'A ramp that rises toward its +X side. Rotate it to aim.', spinner: 'A spinning kill bar — jump over it.',
            speed: 'Gives a 3 second speed boost.', jump: 'Launches players high into the air.', slow: 'Slows players down while on it.',
            vanish: 'Fades out and back in every few seconds.', button: 'Stepping on it turns on Connectors with the same Link for 12 seconds.',
            connector: 'A ghost bridge that becomes solid while its linked Button is active.', seat: 'Players sit down when they stand still on it.',
            pickup: 'An object players can pick up with F and carry around.', pad: 'A placement pad — carry an object here and press F to place it.',
            chaser: 'A kill block that follows players within its range, then returns home.',
          }[part.kind]} Use the Vertex tool (5) to drag corners and reshape a part.</p>
        </div>
      )}
    </aside>
  );
}
