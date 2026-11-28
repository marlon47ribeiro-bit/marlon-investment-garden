import arvore from "@/assets/natal-arvore.svg";
import biscoito from "@/assets/natal-biscoito.svg";
import bola from "@/assets/natal-bola.svg";
import globo from "@/assets/natal-globo.svg";
import guirlanda from "@/assets/natal-guirlanda.svg";
import presente from "@/assets/natal-presente.svg";
import papaiNoel from "@/assets/natal-papai-noel.svg";
import bonecoNeve from "@/assets/natal-boneco-neve.svg";
import bengala from "@/assets/natal-bengala.svg";
import rena from "@/assets/natal-rena.svg";
import estrela from "@/assets/natal-estrela.svg";
import treno from "@/assets/natal-treno.svg";
import meia from "@/assets/natal-meia.svg";
import vela from "@/assets/natal-vela.svg";
import floco from "@/assets/natal-floco.svg";
import casinha from "@/assets/natal-casinha.svg";
import bombons from "@/assets/natal-bombons.svg";
import { PLANOS } from "@/lib/planos";

const FOTOS = [
  { url: presente, nome: "Presente de Natal" },
  { url: arvore, nome: "Árvore de Natal" },
  { url: bola, nome: "Bola de Natal" },
  { url: globo, nome: "Globo de neve" },
  { url: biscoito, nome: "Biscoito de gengibre" },
  { url: guirlanda, nome: "Guirlanda de Natal" },
  { url: papaiNoel, nome: "Papai Noel" },
  { url: bonecoNeve, nome: "Boneco de neve" },
  { url: bengala, nome: "Bengala doce" },
  { url: rena, nome: "Rena" },
  { url: estrela, nome: "Estrela dourada" },
  { url: treno, nome: "Trenó" },
  { url: meia, nome: "Meia de Natal" },
  { url: vela, nome: "Vela natalina" },
  { url: floco, nome: "Floco de neve" },
  { url: casinha, nome: "Casinha nevada" },
  { url: bombons, nome: "Bombons natalinos" },
];

// Catalog entries each receive their own distinct image; flexible plan variants are separate entries.
const FOTOS_POR_PLANO = new Map(PLANOS.map((plano, index) => [plano.id, FOTOS[index]]));

export function fotoDoPlano(planoId: string) {
  const foto = FOTOS_POR_PLANO.get(planoId);
  return foto ?? FOTOS[0]!;
}
