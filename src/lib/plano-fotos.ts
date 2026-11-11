import treminhao from "@/assets/caminhoes/caminhao-treminhao.jpg.asset.json";
import bitrem from "@/assets/caminhoes/caminhao-bitrem.jpg.asset.json";
import carreta from "@/assets/caminhoes/caminhao-carreta.jpg.asset.json";
import toco from "@/assets/caminhoes/caminhao-toco.jpg.asset.json";
import fiorino from "@/assets/caminhoes/caminhao-fiorino.jpg.asset.json";
import vuc from "@/assets/caminhoes/caminhao-vuc.jpg.asset.json";
import { PLANOS } from "@/lib/planos";

const FOTOS = [
  { url: fiorino.url, nome: "Fiorino" },
  { url: vuc.url, nome: "VUC" },
  { url: toco.url, nome: "Caminhão toco" },
  { url: carreta.url, nome: "Carreta" },
  { url: bitrem.url, nome: "Bitrem" },
  { url: treminhao.url, nome: "Treminhão" },
];

export function fotoDoPlano(planoId: string) {
  const i = Math.max(0, PLANOS.findIndex((p) => p.id === planoId));
  return FOTOS[i % FOTOS.length];
}
