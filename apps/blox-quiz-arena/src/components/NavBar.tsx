import { Link, useRouteContext } from '@tanstack/react-router';
import { Coins, Gamepad2, Globe, Hammer, Palette, Settings, LogIn, LogOut, Shirt, Trophy } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { logout } from 'zitejs/auth';
import { Button } from '@project/components/ui/button';
import { profileQuery } from '../lib/queries';

export function NavBar() {
  const { user } = useRouteContext({ from: '__root__' });
  const { data: profile } = useQuery({ ...profileQuery, enabled: !!user });
  const link = 'flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-bold text-muted-foreground hover:bg-muted hover:text-foreground [&.active]:text-primary';
  return (
    <header className="sticky top-0 z-40 border-b-4 border-black/40 bg-card/95 backdrop-blur">
      <div className="container mx-auto flex h-16 items-center gap-2 px-4">
        <Link to="/" className="mr-2 flex items-center gap-2">
          <span className="grid h-9 w-9 rotate-6 place-items-center rounded-md bg-primary font-display text-xl text-primary-foreground shadow-[3px_3px_0_0_rgba(0,0,0,0.5)]">B</span>
          <span className="hidden font-display text-2xl tracking-wide sm:inline">Blox Games</span>
        </Link>
        <nav className="flex flex-1 items-center gap-1 overflow-x-auto">
          <Link to="/" className={link} activeOptions={{ exact: true }}><Gamepad2 className="h-4 w-4" />Play</Link>
          <Link to="/hub" className={link}><Globe className="h-4 w-4" />Hub</Link>
          <Link to="/avatar" className={link}><Shirt className="h-4 w-4" />Avatar</Link>
          <Link to="/clothing" className={link}><Palette className="h-4 w-4" />Clothing</Link>
          <Link to="/studio" className={link}><Hammer className="h-4 w-4" />Studio</Link>
          <Link to="/leaderboard" className={link}><Trophy className="h-4 w-4" />Top</Link>
          <Link to="/settings" className={link}><Settings className="h-4 w-4" />Settings</Link>
        </nav>
        {user ? (
          <div className="flex items-center gap-2">
            {profile && (
              <span className="flex items-center gap-1 rounded-full bg-accent px-3 py-1 font-display text-accent-foreground">
                <Coins className="h-4 w-4" />{profile.coins}
              </span>
            )}
            <Button size="icon" variant="ghost" onClick={() => logout()} aria-label="Sign out"><LogOut className="h-4 w-4" /></Button>
          </div>
        ) : (
          <Button onClick={() => { window.location.href = '/signin?redirect=' + encodeURIComponent(window.location.pathname); }} className="font-bold"><LogIn className="mr-1 h-4 w-4" />Play</Button>
        )}
      </div>
    </header>
  );
}
