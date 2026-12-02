import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Megaphone, X } from 'lucide-react';
import { announcementsQuery } from '../lib/queries';

/** Live admin announcements, shown at the top of every page. */
export function AnnouncementBanner() {
  const { data } = useQuery(announcementsQuery);
  const [hidden, setHidden] = useState<string[]>([]);
  const shown = (data ?? []).filter(a => !hidden.includes(a.id));
  if (!shown.length) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-40 flex flex-col items-center gap-2 px-3">
      {shown.map(a => (
        <div key={a.id} className="pointer-events-auto flex w-full max-w-2xl animate-in slide-in-from-top items-center gap-3 rounded-xl border-4 border-black/40 bg-accent px-4 py-2 text-accent-foreground shadow-lg">
          <Megaphone className="h-5 w-5 shrink-0" />
          <div className="flex-1 text-sm"><span className="font-extrabold">{a.senderName}:</span> {a.message}</div>
          <button aria-label="Dismiss" onClick={() => setHidden(h => [...h, a.id])}><X className="h-4 w-4" /></button>
        </div>
      ))}
    </div>
  );
}
