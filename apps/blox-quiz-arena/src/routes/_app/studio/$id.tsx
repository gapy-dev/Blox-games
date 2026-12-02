import { createFileRoute, Link, notFound, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ArrowLeft, Copy, Move, RotateCw, Spline, MousePointer2, Play, Rocket, Save, Scaling, Trash2, Undo2, X } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { gameQuery, profileQuery } from '../../../lib/queries';
import { saveGame } from '../../../lib/studio.functions';
import { KIND_INFO, newPart, PART_KINDS, partsToBlocks, STARTER, validateParts, type Part, type PartKind } from '../../../lib/studio';
import { StudioViewport, type StudioTool } from '../../../components/StudioViewport';
import { Explorer, Properties } from '../../../components/StudioPanels';
import { World3D, type Controls } from '../../../components/World3D';
import { HELP, TouchControls } from '../../../components/TouchControls';

export const Route = createFileRoute('/_app/studio/$id')({
  head: () => ({ meta: [{ title: 'Blox Studio' }] }),
  loader: async ({ context, params }) => {
    const [, game] = await Promise.all([
      context.queryClient.query(profileQuery),
      params.id === 'new' ? null : context.queryClient.query(gameQuery(params.id)),
    ]);
    if (params.id !== 'new' && (!game || !game.mine)) throw notFound();
  },
  pendingComponent: () => <div className="p-4"><Skeleton className="h-[85vh]" /></div>,
  notFoundComponent: () => <p className="py-20 text-center">Game not found. <Link to="/studio" className="text-primary">Back to Studio</Link></p>,
  component: Editor,
});

const TOOLS: { id: StudioTool; label: string; icon: React.ReactNode; key: string }[] = [
  { id: 'select', label: 'Select', icon: <MousePointer2 className="h-5 w-5" />, key: '1' },
  { id: 'move', label: 'Move', icon: <Move className="h-5 w-5" />, key: '2' },
  { id: 'scale', label: 'Scale', icon: <Scaling className="h-5 w-5" />, key: '3' },
  { id: 'rotate', label: 'Rotate', icon: <RotateCw className="h-5 w-5" />, key: '4' },
  { id: 'vertex', label: 'Vertex', icon: <Spline className="h-5 w-5" />, key: '5' },
];

function Editor() {
  const { id } = Route.useParams();
  const isNew = id === 'new';
  const { data: game } = useQuery({ ...gameQuery(id), enabled: !isNew });
  const initial = isNew ? null : game;
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [parts, setPartsRaw] = useState<Part[]>(() => initial?.parts.length ? initial.parts : STARTER);
  const history = useRef<Part[][]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<StudioTool>('move');
  const [snap, setSnap] = useState(0.5);
  const [testing, setTesting] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const issues = validateParts(parts);
  const selected = parts.find(p => p.id === selectedId) ?? null;

  const setParts = useCallback((next: Part[] | ((p: Part[]) => Part[]), record = true) => {
    setPartsRaw(prev => {
      if (record) history.current = [...history.current.slice(-49), prev];
      return typeof next === 'function' ? next(prev) : next;
    });
  }, []);
  const lastDragRecord = useRef(0);
  const change = useCallback((pid: string, patch: Partial<Part>) => {
    // Gizmo drags fire many changes; record one undo step per drag burst.
    const now = Date.now();
    const record = now - lastDragRecord.current > 400;
    lastDragRecord.current = now;
    setParts(ps => ps.map(p => (p.id === pid ? { ...p, ...patch } : p)), record);
  }, [setParts]);
  const undo = () => { const prev = history.current.pop(); if (prev) setPartsRaw(prev); };
  const insert = (kind: PartKind) => {
    const base = selected ? { x: selected.x + selected.w / 2 + 4, z: selected.z } : { x: 0, z: 0 };
    const part = newPart(kind, base, parts.filter(p => p.kind === kind).length);
    if (selected) part.y = selected.y + selected.h / 2 + part.h / 2 - 0.5;
    setParts(ps => [...ps, part]);
    setSelectedId(part.id);
  };
  const duplicate = () => {
    if (!selected) return;
    const copy = { ...selected, id: Math.random().toString(36).slice(2, 10), name: `${selected.name} copy`, x: selected.x + selected.w + 1 };
    setParts(ps => [...ps, copy]);
    setSelectedId(copy.id);
  };
  const remove = () => { if (!selected) return; setParts(ps => ps.filter(p => p.id !== selected.id)); setSelectedId(null); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName) || testing) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); undo(); }
      else if ((e.ctrlKey || e.metaKey) && k === 'd') { e.preventDefault(); duplicate(); }
      else if (k === 'delete' || k === 'backspace') remove();
      else { const t = TOOLS.find(x => x.key === k); if (t) setTool(t.id); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const save = useMutation({
    mutationFn: (published: boolean) => saveGame({ data: { id: isNew ? undefined : id, title, description, parts, published } }),
    onSuccess: async (r, published) => {
      toast.success(published ? 'Published to the Games page! 🚀' : 'Saved');
      await qc.invalidateQueries({ queryKey: ['customGames'] });
      if (isNew) navigate({ to: '/studio/$id', params: { id: r.id }, replace: true });
    },
    onError: e => toast.error(e.message),
  });

  return (
    <div className="flex h-[calc(100vh-4.25rem)] flex-col bg-[#1e1f22] text-sm text-slate-200">
      <div className="flex flex-wrap items-center gap-1 border-b border-black bg-[#2b2d31] px-2 py-1.5">
        <Button variant="ghost" size="icon" asChild aria-label="Back" className="text-slate-200"><Link to="/studio"><ArrowLeft className="h-5 w-5" /></Link></Button>
        <Input value={title} onChange={e => setTitle(e.target.value)} maxLength={60} placeholder="Untitled Game" className="h-8 w-44 border-black bg-[#1e1f22] text-slate-100" />
        <Divider />
        {TOOLS.map(t => <RibbonBtn key={t.id} active={tool === t.id} onClick={() => setTool(t.id)} icon={t.icon} label={t.label} />)}
        <div className="flex flex-col items-center px-1">
          <Select value={String(snap)} onValueChange={v => setSnap(Number(v))}>
            <SelectTrigger className="h-7 w-20 border-black bg-[#1e1f22] text-xs text-slate-100"><SelectValue /></SelectTrigger>
            <SelectContent>{[0, 0.25, 0.5, 1, 2].map(v => <SelectItem key={v} value={String(v)}>{v ? `${v} studs` : 'No snap'}</SelectItem>)}</SelectContent>
          </Select>
          <span className="text-[10px] text-slate-400">Snap</span>
        </div>
        <Divider />
        {PART_KINDS.map(k => <RibbonBtn key={k} onClick={() => insert(k)} icon={<span className="text-lg leading-5">{KIND_INFO[k].icon}</span>} label={KIND_INFO[k].label} />)}
        <Divider />
        <RibbonBtn onClick={undo} icon={<Undo2 className="h-5 w-5" />} label="Undo" />
        <RibbonBtn onClick={duplicate} disabled={!selected} icon={<Copy className="h-5 w-5" />} label="Duplicate" />
        <RibbonBtn onClick={remove} disabled={!selected} icon={<Trash2 className="h-5 w-5" />} label="Delete" />
        <div className="ml-auto flex gap-1.5">
          <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-500" onClick={() => setTesting(true)} disabled={issues.length > 0}><Play className="mr-1 h-4 w-4 fill-current" />Play</Button>
          <Button size="sm" variant="secondary" disabled={save.isPending || !title.trim()} onClick={() => save.mutate(false)}><Save className="mr-1 h-4 w-4" />Save</Button>
          <Button size="sm" disabled={save.isPending || !title.trim() || issues.length > 0} onClick={() => save.mutate(true)}><Rocket className="mr-1 h-4 w-4" />{initial?.published ? 'Update' : 'Publish'}</Button>
        </div>
      </div>
      {issues.length > 0 && <div className="bg-amber-500/20 px-3 py-1 text-xs text-amber-200">{issues.join(' ')}</div>}
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[220px_1fr_260px]">
        <Explorer parts={parts} selectedId={selectedId} onSelect={setSelectedId} />
        <div className="relative min-h-[50vh]">
          <StudioViewport parts={parts} selectedId={selectedId} tool={tool} snap={snap} paused={testing} onSelect={setSelectedId} onChange={change} />
          <div className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/60 px-2 py-1 text-[11px] text-slate-300">
            Right-drag to look · WASD fly · Q/E down/up · Shift = fast · Click to select · 1/2/3 tools · Ctrl+D duplicate · Ctrl+Z undo · Del delete
          </div>
        </div>
        <Properties part={selected} onChange={patch => selected && change(selected.id, patch)} description={description} setDescription={setDescription} />
      </div>
      {testing && <TestPlay parts={parts} onClose={() => setTesting(false)} />}
    </div>
  );
}

const Divider = () => <div className="mx-1 h-10 w-px bg-black/60" />;

function RibbonBtn({ icon, label, onClick, active, disabled }: { icon: React.ReactNode; label: string; onClick: () => void; active?: boolean; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className={`flex min-w-[52px] flex-col items-center gap-0.5 rounded px-1.5 py-1 text-[10px] transition disabled:opacity-40 ${active ? 'bg-[#0b5ed7] text-white' : 'hover:bg-white/10'}`}>
      {icon}{label}
    </button>
  );
}

function TestPlay({ parts, onClose }: { parts: Part[]; onClose: () => void }) {
  const { data: profile } = useSuspenseQuery(profileQuery);
  const blocks = useMemo(() => partsToBlocks(parts), [parts]);
  const controls = useRef<Controls>({ forward: false, back: false, left: false, right: false, jump: false });
  const [runId, setRunId] = useState(0);
  const room = useMemo(() => `test-${Math.random().toString(36).slice(2, 10)}`, []);
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#1e1f22] p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-display text-2xl text-white">▶ Playtest</span>
        <Button variant="destructive" onClick={onClose}><X className="mr-1 h-4 w-4" />Stop</Button>
      </div>
      <div className="relative flex-1">
        <World3D blocks={blocks} room={room} avatar={profile.avatar} name={profile.displayName} runId={runId} controls={controls}
          onFinish={() => { toast.success('You reached the finish! 🏁'); setTimeout(() => setRunId(r => r + 1), 1200); }} />
        <TouchControls controls={controls} />
      </div>
      <p className="mt-2 hidden text-xs text-slate-400 md:block">{HELP} · Shift to run</p>
    </div>
  );
}
