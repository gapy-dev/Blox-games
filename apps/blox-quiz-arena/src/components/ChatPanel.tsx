import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouteContext } from '@tanstack/react-router';
import { MessageCircle, Send } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@project/components/lib/utils';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { chatQuery } from '../lib/queries';
import { sendChat } from '../lib/game.functions';

export function ChatPanel({ className }: { className?: string }) {
  const { user } = useRouteContext({ from: '__root__' });
  const qc = useQueryClient();
  const { data: messages = [] } = useQuery(chatQuery);
  const [text, setText] = useState('');
  const bottom = useRef<HTMLDivElement>(null);
  const send = useMutation({
    mutationFn: (message: string) => sendChat({ data: { message } }),
    onSuccess: () => { setText(''); return qc.invalidateQueries({ queryKey: ['chatMessages'] }); },
    onError: e => toast.error(e.message),
  });
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'nearest' });
  }, [messages.length]);

  return (
    <div className={cn('flex flex-col rounded-2xl border-4 border-black/40 bg-card', className)}>
      <div className="flex items-center gap-2 border-b-2 border-black/30 px-4 py-2 font-display text-xl">
        <MessageCircle className="h-5 w-5 text-secondary" />Global Chat
      </div>
      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-4 py-3 text-sm">
        {messages.length === 0 && <p className="text-muted-foreground">No messages yet. Say hi!</p>}
        {messages.map(m => (
          <p key={m.id} className="break-words"><span className="font-extrabold text-secondary">{m.name}:</span> {m.message}</p>
        ))}
        <div ref={bottom} />
      </div>
      {user ? (
        <form className="flex gap-2 border-t-2 border-black/30 p-2" onSubmit={e => { e.preventDefault(); if (text.trim()) send.mutate(text.trim()); }}>
          <Input value={text} maxLength={200} onChange={e => setText(e.target.value)} onKeyDown={e => e.stopPropagation()} placeholder="Type a message…" />
          <Button size="icon" type="submit" disabled={send.isPending || !text.trim()} aria-label="Send"><Send className="h-4 w-4" /></Button>
        </form>
      ) : (
        <Button variant="secondary" className="m-2" onClick={() => { window.location.href = '/signin?redirect=' + encodeURIComponent(window.location.pathname); }}>Sign in to chat</Button>
      )}
    </div>
  );
}
