
import {
  importarNotificacoes,
} from "../services/importacaoService.js";

export async function salvarImportacao(req, res) {
  try {
    const { registros, nomeArquivo } = req.body;

    const usuarioId = req.user?.id;

    if (!usuarioId) {
      return res.status(401).json({
        erro: "Usuário não autenticado.",
      });
    }

    const resultado = await importarNotificacoes(
      registros,
      nomeArquivo,
      usuarioId
    );

    return res.status(200).json({
      mensagem: "Importação concluída com sucesso.",
      resultado,
    });
  } catch (erro) {
    console.error("Erro na importação:", erro);

    return res.status(500).json({
      erro: "Não foi possível concluir a importação.",
      detalhe: erro.message,
    });
  }
}
