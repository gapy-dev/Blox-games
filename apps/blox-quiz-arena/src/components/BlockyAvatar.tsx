import { useEffect, useRef } from 'react';
import { cn } from '@project/components/lib/utils';
import { bodySpace, designCss, paintFace, type Avatar, type FaceDesign } from '../lib/catalog';

function FaceCanvas({ face, size }: { face: FaceDesign; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = ref.current; if (c) paintFace(c.getContext('2d')!, face, 128); }, [face]);
  return <canvas ref={ref} width={128} height={128} style={{ width: size, height: size }} />;
}

/** A Roblox-style blocky character built from boxes. */
export function BlockyAvatar({ avatar, size = 120, className }: { avatar: Avatar; size?: number; className?: string }) {
  const u = size / 10;
  const box = 'rounded-[3px] border-2 border-black/30';
  const k = (u * 3.2) / 0.62; // px per world unit on the head
  const parts = [...(avatar.accessory?.parts ?? [])].sort((a, b) => bodySpace(a)[2] - bodySpace(b)[2]);
  return (
    <div className={cn('relative flex flex-col items-center', className)} style={{ width: u * 8, height: u * 12 }}>
      <div
        className={cn(box, 'relative flex items-center justify-center')}
        style={{ width: u * 3.2, height: u * 3, background: avatar.skin, fontSize: u * 1.9 }}
      >
        {avatar.faceDesign ? <FaceCanvas face={avatar.faceDesign} size={u * 2.6} /> : <span className="leading-none">{avatar.face}</span>}
        {avatar.hat && (
          <span className="absolute leading-none" style={{ top: -u * 2.2, fontSize: u * 2.4 }}>
            {avatar.hat}
          </span>
        )}
      </div>
      <div className="flex">
        <div className={box} style={{ width: u * 1.6, height: u * 4, background: avatar.skin }} />
        <div className={cn(box, 'grid place-items-center overflow-hidden')} style={{ width: u * 4, height: u * 4, background: avatar.shirtDesign ? designCss(avatar.shirtDesign) : avatar.shirt, fontSize: u * 2 }}>{avatar.shirtDesign?.decal}</div>
        <div className={box} style={{ width: u * 1.6, height: u * 4, background: avatar.skin }} />
      </div>
      <div className="flex">
        <div className={box} style={{ width: u * 2, height: u * 4, background: avatar.pantsDesign ? designCss(avatar.pantsDesign) : avatar.pants }} />
        <div className={box} style={{ width: u * 2, height: u * 4, background: avatar.pantsDesign ? designCss(avatar.pantsDesign) : avatar.pants }} />
      </div>
        {parts.map(p => (
          <div key={p.id} className="pointer-events-none absolute border border-black/30" style={{
            left: u * 4, top: u * 5, zIndex: 2 + Math.round(bodySpace(p)[2] * 10), width: p.sx * k * (p.shape === 'torus' ? 0.95 : 1), height: (p.shape === 'torus' ? p.sx * 0.95 : p.sy) * k,
            transform: `translate(-50%,-50%) translate(${bodySpace(p)[0] * k}px, ${-bodySpace(p)[1] * k}px) rotate(${-p.rz}rad)`,
            background: p.shape === 'torus' ? 'transparent' : p.color, borderColor: p.shape === 'torus' ? p.color : undefined, borderWidth: p.shape === 'torus' ? p.sy * k * 0.2 : undefined,
            borderRadius: p.shape === 'sphere' || p.shape === 'torus' ? '50%' : p.shape === 'cylinder' ? '20%' : 2,
            clipPath: p.shape === 'cone' ? 'polygon(50% 0, 100% 100%, 0 100%)' : undefined,
          }} />
        ))}
    </div>
  );
}
