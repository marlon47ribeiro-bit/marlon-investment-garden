import treminhao from "@/assets/caminhoes/marvex-treminhao.jpg";
import bitrem from "@/assets/caminhoes/marvex-bitrem.jpg";
import carreta from "@/assets/caminhoes/marvex-carreta.jpg";
import toco from "@/assets/caminhoes/marvex-toco.jpg";
import fiorino from "@/assets/caminhoes/marvex-fiorino.jpg";
import vuc from "@/assets/caminhoes/marvex-vuc.jpg";
import { PLANOS } from "@/lib/planos";

const FOTOS = [
  { url: fiorino, nome: "Fiorino" },
  { url: vuc, nome: "VUC" },
  { url: toco, nome: "Caminhão toco" },
  { url: carreta, nome: "Carreta" },
  { url: bitrem, nome: "Bitrem" },
  { url: treminhao, nome: "Treminhão" },
];

export function fotoDoPlano(planoId: string) {
  const i = Math.max(0, PLANOS.findIndex((p) => p.id === planoId));
  return FOTOS[i % FOTOS.length]!;
}
