import { useQuery } from '@tanstack/react-query';
import { getCommunityCounts } from '@/lib/platform-presence.functions';
import { Users } from 'lucide-react';

export function CommunityCounts() {
  const { data } = useQuery({ queryKey: ['community-counts'], queryFn: () => getCommunityCounts(), staleTime: 15_000, refetchInterval: 30_000 });
  return <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground" aria-live="polite">
    <span className="inline-flex items-center gap-1.5"><Users className="size-4" />{data ? `${data.members} no grupo` : 'Participantes: —'}</span>
    <span>{data ? `${data.online} online na plataforma` : 'Online: —'}</span>
  </div>;
}