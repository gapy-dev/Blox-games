import { createFileRoute, Link, Outlet, redirect, useLocation } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Ban, Lock } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { profileQuery } from '../lib/queries';
import { useNow } from '../hooks/useNow';
import { formatLeft } from '../lib/obbies';

export const Route = createFileRoute('/_app')({
  ssr: 'data-only',
  beforeLoad: ({ context, location }) => {
    if (!context.user) throw redirect({ to: '/signin', search: { redirect: location.href } });
    return { user: context.user };
  },
  component: Gate,
});

/** Blocks banned players everywhere, and keeps jailed players in the hub. */
function Gate() {
  const { data: profile } = useQuery(profileQuery);
  const { pathname } = useLocation();
  const now = useNow();
  const banned = profile?.status.bannedUntil && profile.status.bannedUntil > now ? profile.status.bannedUntil : null;
  const jailed = profile?.status.jailedUntil && profile.status.jailedUntil > now ? profile.status.jailedUntil : null;
  if (banned) {
    return (
      <Screen icon={<Ban className="h-14 w-14 text-destructive" />} title="You've been banned">
        <p className="text-muted-foreground">You can come back in</p>
        <p className="font-display text-5xl text-accent">{formatLeft(banned - now)}</p>
      </Screen>
    );
  }
  if (jailed && pathname !== '/hub') {
    return (
      <Screen icon={<Lock className="h-14 w-14 text-accent" />} title="You're in jail!">
        <p className="text-muted-foreground">An admin jailed you. Time left: <b>{formatLeft(jailed - now)}</b></p>
        <Button asChild className="mt-4"><Link to="/hub">Go to your cell</Link></Button>
      </Screen>
    );
  }
  return <Outlet />;
}

function Screen({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <main className="container mx-auto grid min-h-[70vh] place-items-center px-4">
      <div className="max-w-md rounded-2xl border-4 border-black/40 bg-card p-10 text-center">
        <div className="flex justify-center">{icon}</div>
        <h1 className="mt-4 font-display text-4xl">{title}</h1>
        <div className="mt-2 space-y-1">{children}</div>
      </div>
    </main>
  );
}
