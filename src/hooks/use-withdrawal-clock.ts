import { useEffect, useState } from "react";
import { FIM_HORARIO_ESPECIAL } from "@/lib/saques";

export function useWithdrawalClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => setNow(new Date());
    const interval = window.setInterval(update, 30_000);
    const remaining = FIM_HORARIO_ESPECIAL - Date.now();
    const timeout = remaining > 0 && remaining <= 2_147_483_647 ? window.setTimeout(update, remaining) : undefined;
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(interval);
      if (timeout !== undefined) window.clearTimeout(timeout);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return now;
}