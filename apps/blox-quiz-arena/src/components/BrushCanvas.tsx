import { useEffect, useRef, useState } from 'react';
import { Brush, Eraser, Trash2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Slider } from '@project/components/ui/slider';

const RES = 64;

/** Pixel brush painted on top of a clothing design. Emits a transparent PNG data URL. */
export function BrushCanvas({ background, value, onChange }: { background: string; value?: string; onChange: (paint?: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<[number, number] | null>(null);
  const [color, setColor] = useState('#111111');
  const [size, setSize] = useState(3);
  const [erase, setErase] = useState(false);

  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    ctx.clearRect(0, 0, RES, RES);
    if (!value) return;
    const img = new Image();
    img.onload = () => ctx.drawImage(img, 0, 0);
    img.src = value;
    // Only load the initial value; later strokes are drawn directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const at = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * RES, ((e.clientY - r.top) / r.height) * RES];
  };
  const stroke = (from: [number, number], to: [number, number]) => {
    const ctx = ref.current!.getContext('2d')!;
    ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(...from); ctx.lineTo(...to); ctx.stroke();
  };
  const finish = () => {
    if (!last.current) return;
    last.current = null;
    const c = ref.current!;
    const empty = !c.getContext('2d')!.getImageData(0, 0, RES, RES).data.some((v, i) => i % 4 === 3 && v > 0);
    onChange(empty ? undefined : c.toDataURL('image/png'));
  };
  const clear = () => { ref.current!.getContext('2d')!.clearRect(0, 0, RES, RES); onChange(undefined); };

  return (
    <div className="space-y-2">
      <Label className="flex items-center gap-1"><Brush className="h-4 w-4" />Brush (paint on the front)</Label>
      <canvas
        ref={ref} width={RES} height={RES}
        className="aspect-square w-full max-w-[260px] cursor-crosshair touch-none rounded-lg border-2 border-black/40"
        style={{ background, imageRendering: 'pixelated' }}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); const p = at(e); last.current = p; stroke(p, p); }}
        onPointerMove={e => { if (!last.current) return; const p = at(e); stroke(last.current, p); last.current = p; }}
        onPointerUp={finish} onPointerCancel={finish}
      />
      <div className="flex items-center gap-2">
        <Input type="color" value={color} onChange={e => { setColor(e.target.value); setErase(false); }} className="h-9 w-12 p-1" />
        <Slider min={1} max={12} step={1} value={[size]} onValueChange={([v]) => setSize(v)} className="flex-1" />
        <Button size="icon" variant={erase ? 'default' : 'outline'} className="h-9 w-9" aria-label="Eraser" onClick={() => setErase(v => !v)}><Eraser className="h-4 w-4" /></Button>
        <Button size="icon" variant="outline" className="h-9 w-9" aria-label="Clear drawing" onClick={clear}><Trash2 className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}
