import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";
import { PLATFORM_STARTED_AT, platformAge } from "@/lib/platform-age";

export function PlatformAge() {
  const [age, setAge] = useState<ReturnType<typeof platformAge> | null>(null);
  useEffect(() => {
    const update = () => setAge(platformAge(new Date()));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section aria-label="Tempo desde a abertura da plataforma" className="border-b bg-muted/40 text-foreground">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3">
        <div className="flex min-w-0 items-start gap-2">
          <Clock3 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-semibold">Marvex Invest no ar</p>
            <p className="text-xs text-muted-foreground">Desde <time dateTime={PLATFORM_STARTED_AT}>10/11/2026 às 17h</time> · Brasília</p>
          </div>
        </div>
        <p className="min-h-6 whitespace-nowrap text-base font-semibold tabular-nums text-primary" aria-label="Tempo decorrido">
          {age ? `${age.days} ${age.days === 1 ? "dia" : "dias"} · ${age.hours}h · ${age.minutes}min · ${String(age.seconds).padStart(2, "0")}s` : "— dias · —h · —min · —s"}
        </p>
      </div>
    </section>
  );
}