import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";
import { PLATFORM_STARTED_AT, platformAge } from "@/lib/platform-age";

export function PlatformAge() {
  const [now, setNow] = useState<number | null>(null);
  const age = now === null ? null : platformAge(new Date(now));
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 1000);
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

  return (
    <section aria-label="Tempo desde a abertura da plataforma" className="border-b bg-muted/40 text-foreground">
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-0.5 px-4 py-2 sm:flex sm:justify-between sm:gap-6 sm:px-5 sm:py-3">
        <div className="flex min-w-0 items-center gap-1.5 sm:items-start sm:gap-2">
          <Clock3 aria-hidden="true" className="size-3.5 shrink-0 text-primary sm:mt-0.5 sm:size-4" />
          <div className="min-w-0">
            <p className="whitespace-nowrap text-xs font-semibold sm:text-sm"><span className="sm:hidden">No ar</span><span className="hidden sm:inline">Marvex Invest no ar</span></p>
            <p className="hidden text-xs text-muted-foreground sm:block">Desde <time dateTime={PLATFORM_STARTED_AT}>10/11/2026 às 17h</time> · Brasília</p>
          </div>
        </div>
        <p className="min-w-0 whitespace-nowrap text-sm font-semibold tabular-nums text-primary sm:min-h-6 sm:text-base" aria-label="Tempo decorrido">
          {age ? `${age.days} ${age.days === 1 ? "dia" : "dias"} · ${age.hours}h · ${age.minutes}min · ${String(age.seconds ?? 0).padStart(2, "0")}s` : "— dias · —h · —min · —s"}
        </p>
        <p className="col-span-2 min-w-0 text-xs text-muted-foreground sm:hidden">Desde <time dateTime={PLATFORM_STARTED_AT}>10/11/2026 às 17h</time> · Brasília</p>
      </div>
    </section>
  );
}