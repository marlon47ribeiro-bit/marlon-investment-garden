import { useEffect, useState } from "react";
import { saudacaoBrasilia } from "@/lib/greeting";

export function DailyGreeting() {
  const [saudacao, setSaudacao] = useState(() => saudacaoBrasilia());

  useEffect(() => {
    const atualizar = () => setSaudacao(saudacaoBrasilia());
    atualizar();
    const timer = window.setInterval(atualizar, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const mensagem = saudacao === "Bom dia"
    ? "Bom dia! Que seu dia seja excelente."
    : saudacao === "Boa tarde"
      ? "Boa tarde! Que sua tarde seja muito boa."
      : "Boa noite! Desejamos uma noite tranquila.";

  return (
    <div role="status" aria-live="polite" className="border-b bg-accent/50 px-4 py-2 text-center text-sm font-medium text-accent-foreground">
      <p>{mensagem} 🎄</p>
    </div>
  );
}
