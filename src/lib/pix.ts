/** Gera o código "Pix Copia e Cola" (BR Code estático) lido pelos apps de banco. */
const campo = (id: string, valor: string) => `${id}${String(valor.length).padStart(2, "0")}${valor}`;

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();

/** Identificador Pix de até 25 caracteres vinculado ao UUID aleatório da aplicação. */
export function identificadorPix(investmentId: string) {
  return investmentId.replace(/[^A-Za-z0-9]/g, "").slice(0, 25);
}

function crc16(payload: string) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
    crc &= 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function gerarPixCopiaECola(opts: { chave: string; valor: number; nome: string; cidade: string; txid?: string }) {
  const conta = campo("00", "br.gov.bcb.pix") + campo("01", opts.chave);
  const base =
    campo("00", "01") +
    campo("26", conta) +
    campo("52", "0000") +
    campo("53", "986") +
    campo("54", opts.valor.toFixed(2)) +
    campo("58", "BR") +
    campo("59", semAcento(opts.nome).slice(0, 25)) +
    campo("60", semAcento(opts.cidade).slice(0, 15)) +
    campo("62", campo("05", (opts.txid ?? "***").replace(/[^A-Za-z0-9*]/g, "").slice(0, 25) || "***")) +
    "6304";
  return base + crc16(base);
}
