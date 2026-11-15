import { useEffect } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { touchPlatformPresence } from '@/lib/platform-presence.functions';
import { supabase } from '@/integrations/supabase/client';

export function PlatformPresence() {
  const touch = useServerFn(touchPlatformPresence);
  useEffect(() => {
    let disposed = false;
    let last = 0;
    const beat = async () => {
      if (disposed || document.visibilityState !== 'visible' || Date.now()-last < 30_000) return;
      const { data } = await supabase.auth.getSession();
      if (disposed || !data.session) return;
      last = Date.now();
      try { await touch(); } catch { /* Next heartbeat retries without revealing account data. */ }
    };
    const { data } = supabase.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT') last = 0;
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') { last = 0; setTimeout(() => { void beat(); }, 0); }
    });
    void beat();
    const timer = setInterval(() => { void beat(); }, 45_000);
    document.addEventListener('visibilitychange', beat);
    return () => { disposed = true; clearInterval(timer); data.subscription.unsubscribe(); document.removeEventListener('visibilitychange', beat); };
  }, [touch]);
  return null;
}