import { forwardRef } from "react";
import { formatBRL } from "@/lib/planos";

export const Roleta = forwardRef<SVGSVGElement>(function Roleta(_, ref) {
  return <div className="roulette-shell">
    <div className="roulette-pointer" aria-hidden="true" />
    <svg ref={ref} viewBox="0 0 400 400" className="roulette-wheel" role="img" aria-label="Roleta de prêmios de cinquenta centavos a seis reais">
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * 30 - 90) * Math.PI / 180;
        const b = ((i + 1) * 30 - 90) * Math.PI / 180;
        return <g key={i}>
          <path d={`M200 200 L${200 + 190 * Math.cos(a)} ${200 + 190 * Math.sin(a)} A190 190 0 0 1 ${200 + 190 * Math.cos(b)} ${200 + 190 * Math.sin(b)} Z`} fill={i % 2 ? "var(--primary)" : "var(--gold)"} stroke="var(--ink)" strokeWidth="2" />
          <text transform={`rotate(${i * 30 + 15} 200 200)`} x="200" y="65" textAnchor="middle" fill={i % 2 ? "var(--primary-foreground)" : "var(--gold-foreground)"} fontSize="15" fontWeight="700">{formatBRL((i + 1) * 0.5)}</text>
        </g>;
      })}
      <circle cx="200" cy="200" r="44" fill="var(--ink)" stroke="var(--gold)" strokeWidth="4" />
      <text x="200" y="205" textAnchor="middle" fill="var(--gold)" fontSize="13" fontWeight="700">NATAL FELIZ</text>
    </svg>
  </div>;
});
