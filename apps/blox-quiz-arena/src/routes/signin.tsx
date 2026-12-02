import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { loginWithRedirect, logout } from 'zitejs/auth';

export const Route = createFileRoute('/signin')({
  validateSearch: z.object({ redirect: z.string().optional() }),
  head: () => ({ meta: [{ title: 'Sign in · Blox Games' }] }),
  ssr: false,
  component: SignIn,
});

/** Dark star-tunnel sign-in screen with a glass card and a wordmark whose letters dodge the cursor. */
function SignIn() {
  const { user } = Route.useRouteContext();
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const [view, setView] = useState<'choices' | 'opening'>('choices');
  const dest = redirect && redirect.startsWith('/') ? redirect : '/hub';
  const go = () => { setView('opening'); setTimeout(() => navigate({ href: dest }), 350); };

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-black text-[#f3f5f8]" style={{ perspective: 1100 }}>
      <StarTunnel />
      <div className="pointer-events-none fixed inset-0" style={{ background: 'radial-gradient(ellipse 80% 65% at 50% 45%, transparent 35%, rgba(0,0,0,.6) 80%, #000 100%)' }} />
      <header className="absolute inset-x-0 top-0 z-10 flex flex-col items-center gap-3.5 px-4 pt-7">
        <Wordmark text="blox" />
        <ol className="flex gap-1.5">
          <li className={`h-1 rounded transition-all ${view === 'choices' ? 'w-9 bg-[#8fbaf0] shadow-[0_0_12px_rgba(143,186,240,.55)]' : 'w-[22px] bg-[#5f86bb]'}`} />
          <li className={`h-1 rounded transition-all ${view === 'opening' ? 'w-9 bg-[#8fbaf0] shadow-[0_0_12px_rgba(143,186,240,.55)]' : 'w-[22px] bg-white/15'}`} />
        </ol>
      </header>
      <div className="relative z-[1] flex min-h-full flex-col items-center justify-center px-5 pb-14 pt-44">
        <Tilt>
          <section className="relative overflow-hidden rounded-xl border border-white/10 bg-[rgba(9,11,19,.72)] px-5 pb-[18px] pt-6 backdrop-blur-xl animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="pointer-events-none absolute inset-x-[18%] top-0 h-px bg-gradient-to-r from-transparent via-[rgba(143,186,240,.28)] to-transparent" />
            {view === 'opening' ? (
              <div className="py-2 text-center">
                <div className="mx-auto mb-3 mt-1 grid h-12 w-12 place-items-center rounded-full bg-[rgba(165,233,198,.08)] text-2xl font-bold text-[#a5e9c6] shadow-[0_0_0_1px_rgba(165,233,198,.25),0_0_30px_rgba(165,233,198,.15)]">✓</div>
                <h1 className="text-[17px] font-semibold">Opening Blox…</h1>
              </div>
            ) : user ? (
              <>
                <h1 className="mb-4 text-[17px] font-semibold">Hey</h1>
                <div className="mb-3.5 flex items-center gap-3 rounded-lg border border-white/10 p-3">
                  <div className="grid h-10 w-10 flex-none place-items-center overflow-hidden rounded-full bg-gradient-to-br from-[#4a8ae6] to-[#2a4f8f] font-bold shadow-[0_0_0_2px_rgba(143,186,240,.25)]">
                    {user.image ? <img src={user.image} alt="" className="h-full w-full object-cover" /> : (user.firstName || user.email).charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0"><b className="block truncate text-[14.5px]">{user.name || user.email}</b><span className="block truncate text-xs text-[#9aa3b2]">{user.email}</span></div>
                </div>
                <Btn primary onClick={go}>Continue <span className="opacity-70">→</span></Btn>
                <button className="mt-1 border-b border-transparent py-2 text-[13px] text-[#aab3c2] hover:border-white/40 hover:text-white" onClick={() => logout({ returnTo: '/signin' })}>Switch account</button>
              </>
            ) : (
              <>
                <h1 className="mb-1 text-[17px] font-semibold">Account</h1>
                <p className="mb-[18px] text-[13px] text-[#8b94a3]">Sign in to save coins, avatars and obby times.</p>
                <div className="grid gap-2">
                  <Btn primary onClick={() => loginWithRedirect({ redirectUrl: dest })}>Sign in <span className="opacity-70">→</span></Btn>
                  <Btn onClick={() => loginWithRedirect({ redirectUrl: dest })}>Create account</Btn>
                </div>
                <div className="mb-0 mt-3.5 flex items-center gap-2.5 text-[11px] tracking-[.1em] text-[#5f6877] before:h-px before:flex-1 before:bg-white/10 after:h-px after:flex-1 after:bg-white/10">OR</div>
                <Link to="/" className="mt-2 flex min-h-[46px] items-center justify-between rounded-[10px] bg-white/[.04] px-3.5 text-sm font-medium text-white/90 transition-colors hover:bg-white/[.095] hover:text-white">Continue as guest <span className="opacity-80">→</span></Link>
                <p className="mt-2.5 text-xs text-[#778195]">No account needed to look around. Sign in later to play.</p>
              </>
            )}
          </section>
        </Tilt>
      </div>
      <span className="fixed bottom-3.5 left-1/2 -translate-x-1/2 text-[11px] tracking-[.14em] text-[#4b5361] tabular-nums">{view === 'opening' ? 2 : 1} / 2</span>
    </div>
  );
}

function Btn({ primary, onClick, children }: { primary?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`flex min-h-[46px] w-full items-center justify-between rounded-[10px] px-3.5 text-left text-sm transition-colors ${primary ? 'bg-[#f4f6fa] font-semibold text-[#0b0d14] hover:bg-white' : 'bg-white/[.055] font-medium text-white/90 hover:bg-white/[.095] hover:text-white'}`}>
      {children}
    </button>
  );
}

/** Card tilts toward the cursor. */
function Tilt({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const move = (e: PointerEvent) => {
      const x = (e.clientX / innerWidth - 0.5) * 2, y = (e.clientY / innerHeight - 0.5) * 2;
      if (ref.current) ref.current.style.transform = `rotateY(${(x * 6).toFixed(2)}deg) rotateX(${(-y * 5).toFixed(2)}deg)`;
    };
    addEventListener('pointermove', move, { passive: true });
    return () => removeEventListener('pointermove', move);
  }, []);
  return <main ref={ref} className="w-[min(380px,100%)] transition-transform duration-500 ease-out [transform-style:preserve-3d]">{children}</main>;
}

/** Letters that drift, dodge the cursor and scatter on click. */
function Wordmark({ text }: { text: string }) {
  const refs = useRef<(HTMLSpanElement | null)[]>([]);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const S = [...text].map(() => ({ x: 0, y: 0, vx: 0, vy: 0 }));
    let mx = -999, my = -999, raf = 0;
    const t0 = performance.now();
    const pm = (e: PointerEvent) => { mx = e.clientX; my = e.clientY; };
    const pd = (e: PointerEvent) => refs.current.forEach((el, i) => {
      if (!el) return;
      const r = el.getBoundingClientRect(), dx = r.left + r.width / 2 - e.clientX, dy = r.top + r.height / 2 - e.clientY, d = Math.hypot(dx, dy) || 1;
      const f = Math.min(30, 260 / (d + 20));
      S[i].vx += (dx / d) * f; S[i].vy += (dy / d) * f - 8;
    });
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const t = (now - t0) / 1000;
      refs.current.forEach((el, i) => {
        if (!el) return;
        const s = S[i], r = el.getBoundingClientRect();
        const dx = r.left + r.width / 2 - s.x - mx, dy = r.top + r.height / 2 - s.y - my, d2 = dx * dx + dy * dy;
        let fx = 0, fy = 0;
        if (d2 < 28900) { const d = Math.sqrt(d2) || 1, f = (170 - d) / 170; fx = (dx / d) * f * 30; fy = (dy / d) * f * 30; }
        s.vx += (fx - s.x) * 0.1; s.vy += (fy - s.y) * 0.1; s.vx *= 0.85; s.vy *= 0.85;
        s.x = Math.max(-30, Math.min(30, s.x + s.vx)); s.y = Math.max(-30, Math.min(30, s.y + s.vy));
        const sc = 1 + Math.min(0.22, Math.hypot(s.x, s.y) * 0.007);
        el.style.transform = `translate(${s.x.toFixed(1)}px,${(s.y + Math.sin(t * 1.6 + i * 0.6) * 4).toFixed(1)}px) rotate(${(s.x * 0.5).toFixed(1)}deg) scale(${sc.toFixed(3)})`;
      });
    };
    raf = requestAnimationFrame(loop);
    addEventListener('pointermove', pm, { passive: true });
    addEventListener('pointerdown', pd);
    return () => { cancelAnimationFrame(raf); removeEventListener('pointermove', pm); removeEventListener('pointerdown', pd); };
  }, [text]);
  return (
    <div role="img" aria-label={text} className="flex select-none text-[clamp(64px,12vw,106px)] font-extrabold leading-none tracking-[-.055em] drop-shadow-[0_10px_40px_rgba(77,159,255,.25)]">
      {[...text].map((c, i) => (
        <span key={i} ref={el => { refs.current[i] = el; }} className="inline-block bg-gradient-to-b from-white from-15% via-[#cfe4ff] to-[#7fb6ff] bg-clip-text text-transparent will-change-transform">{c}</span>
      ))}
    </div>
  );
}

/** Stars drift toward the viewer; the field leans with the cursor. */
function StarTunnel() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!, ctx = cv.getContext('2d')!;
    let W = 0, H = 0, px = 0, py = 0, cx = 0, cy = 0, raf = 0;
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.25);
      W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    type Star = { x: number; y: number; z: number; pz: number; hue: number };
    const spawn = (s: Star, far: boolean) => Object.assign(s, { x: (Math.random() * 2 - 1) * 1.6, y: (Math.random() * 2 - 1) * 1.1, z: far ? 1 : Math.random() * 0.95 + 0.05, hue: Math.random() }, { pz: far ? 1 : s.z });
    const stars = Array.from({ length: W < 600 ? 140 : 300 }, () => spawn({ x: 0, y: 0, z: 0, pz: 0, hue: 0 }, false));
    const pm = (e: PointerEvent) => { px = (e.clientX / W - 0.5) * 2; py = (e.clientY / H - 0.5) * 2; };
    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      ctx.clearRect(0, 0, W, H);
      cx += (px - cx) * 0.04; cy += (py - cy) * 0.04;
      const f = Math.min(W, H) * 0.75, ox = W / 2 - cx * W * 0.06, oy = H / 2 - cy * H * 0.06;
      for (const s of stars) {
        s.pz = s.z; s.z -= dt * 0.045;
        if (s.z <= 0.03) { spawn(s, true); continue; }
        const X = ox + ((s.x - cx * 0.35 * (1 - s.z)) / s.z) * f, Y = oy + ((s.y - cy * 0.35 * (1 - s.z)) / s.z) * f;
        if (X < -40 || X > W + 40 || Y < -40 || Y > H + 40) { spawn(s, true); continue; }
        const pX = ox + ((s.x - cx * 0.35 * (1 - s.pz)) / s.pz) * f, pY = oy + ((s.y - cy * 0.35 * (1 - s.pz)) / s.pz) * f;
        const near = 1 - s.z, a = Math.min(1, 0.28 + near * 0.95);
        ctx.strokeStyle = s.hue > 0.75 ? `rgba(225,236,255,${a.toFixed(3)})` : `rgba(126,178,255,${(a * 0.9).toFixed(3)})`;
        ctx.lineWidth = 0.7 + near * 2.3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(pX, pY); ctx.lineTo(X + (X - pX) * 0.4, Y + (Y - pY) * 0.4); ctx.stroke();
      }
    };
    raf = requestAnimationFrame(frame);
    addEventListener('resize', resize);
    addEventListener('pointermove', pm, { passive: true });
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('pointermove', pm); };
  }, []);
  return <canvas ref={ref} aria-hidden className="fixed inset-0 h-full w-full" />;
}
