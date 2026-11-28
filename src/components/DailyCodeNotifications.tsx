import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { codigoPublicado } from "@/lib/codigo.functions";

export function DailyCodeNotifications() {
  const [userId, setUserId] = useState<string | null>(null);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const getCode = useServerFn(codigoPublicado);
  const notified = useRef(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
      notified.current = false;
    });
    void supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  useQuery({
    queryKey: ["codigo-publicado", userId],
    queryFn: () => getCode(),
    enabled: Boolean(userId),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  useEffect(() => {
    if (!userId) return;
    let disposed = false;
    const channel = supabase.channel(`daily-code:${userId}`, { config: { private: true } });
    channel.on("broadcast", { event: "daily-code-published" }, () => {
      void qc.invalidateQueries({ queryKey: ["codigo-publicado", userId] });
      if (notified.current) return;
      notified.current = true;
      toast.success("O código do dia foi publicado!", {
        description: "Veja o código e resgate seu bônus.",
        action: { label: "Abrir", onClick: () => navigate({ to: "/codigo" }) },
      });
    });
    void supabase.realtime.setAuth().then(() => {
      if (!disposed) void channel.subscribe();
    }).catch(() => {});
    return () => {
      disposed = true;
      void supabase.removeChannel(channel);
    };
  }, [userId, qc, navigate]);

  return null;
}
