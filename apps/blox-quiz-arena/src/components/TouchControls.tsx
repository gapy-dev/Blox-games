import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronsUp } from 'lucide-react';
import type { Controls } from './World3D';

export function TouchControls({ controls }: { controls: React.MutableRefObject<Controls> }) {
  const btn = (k: keyof Controls, icon: React.ReactNode) => (
    <button
      className="pointer-events-auto grid h-14 w-14 select-none place-items-center rounded-xl border-4 border-black/40 bg-card/80 active:bg-primary"
      onPointerDown={e => { e.stopPropagation(); controls.current[k] = true; }}
      onPointerUp={() => { controls.current[k] = false; }}
      onPointerLeave={() => { controls.current[k] = false; }}
    >{icon}</button>
  );
  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between md:hidden">
      <div className="grid grid-cols-3 gap-1">
        <span />{btn('forward', <ArrowUp />)}<span />
        {btn('left', <ArrowLeft />)}{btn('back', <ArrowDown />)}{btn('right', <ArrowRight />)}
      </div>
      {btn('jump', <ChevronsUp />)}
    </div>
  );
}

export const HELP = 'WASD / arrows to move · Space to jump · click the game to look around with your mouse (Esc to let go) · Q/E to turn · scroll to zoom';
