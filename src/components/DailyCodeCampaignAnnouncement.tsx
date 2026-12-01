import { useEffect, useState } from "react";
import { Gift } from "lucide-react";

const CAMPAIGN_DATE = "2026-12-01";

function saoPauloDate(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function DailyCodeCampaignAnnouncement() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const timer = window.setInterval(update, 30_000);
    window.addEventListener("focus", update);
    window.addEventListener("pageshow", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
      window.removeEventListener("pageshow", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  if (!now || saoPauloDate(now) !== CAMPAIGN_DATE) return null;

  return (
    <aside aria-label="Aviso especial: três códigos hoje" role="status" className="border-b border-gold/40 bg-accent text-accent-foreground">
      <div className="mx-auto flex max-w-6xl items-start gap-3 px-5 py-4">
        <Gift className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
        <div>
          <p className="font-semibold">Hoje teremos três códigos especiais!</p>
          <p className="mt-1 text-sm">
            Para compensar os dois dias em que os códigos não foram publicados, hoje, 1º de dezembro, haverá códigos ao longo do dia: o primeiro já está disponível, com novas atualizações às 12h e às 15h (horário de Brasília). Este aviso sai automaticamente à meia-noite. A partir de amanhã, volta a ser publicado um código por dia.
          </p>
        </div>
      </div>
    </aside>
  );
}
