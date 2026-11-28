import arvore from "@/assets/natal-arvore.svg";
import biscoito from "@/assets/natal-biscoito.svg";
import bola from "@/assets/natal-bola.svg";
import globo from "@/assets/natal-globo.svg";
import guirlanda from "@/assets/natal-guirlanda.svg";
import presente from "@/assets/natal-presente.svg";
import { PLANOS } from "@/lib/planos";

const FOTOS = [
  { url: presente, nome: "Presente de Natal" },
  { url: arvore, nome: "Árvore de Natal" },
  { url: bola, nome: "Bola de Natal" },
  { url: globo, nome: "Globo de neve" },
  { url: biscoito, nome: "Biscoito de gengibre" },
  { url: guirlanda, nome: "Guirlanda de Natal" },
];

/** Assign varied festive artwork consistently to plans; image selection does not change on reload. */
export function fotoDoPlano(planoId: string) {
  const i = Math.max(0, PLANOS.findIndex((p) => p.id === planoId));
  return FOTOS[i % FOTOS.length]!;
}
