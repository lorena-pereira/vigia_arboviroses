
import {
  gravarNotificacoes,
} from "../repositories/importacaoRepository.js";

export async function importarNotificacoes(
  registros,
  nomeArquivo,
  usuarioId
) {
  if (!Array.isArray(registros) || registros.length === 0) {
    throw new Error("O arquivo não possui registros para importar.");
  }

  if (!usuarioId) {
    throw new Error("Usuário não identificado.");
  }

  return await gravarNotificacoes(registros, {
    nomeArquivo,
    usuarioId,
  });
}
