
import pool from "../config/db.js";

const CAMPOS_IMPORTAVEIS = [
  "data_notificacao",
  "data_1_sintoma",
  "evolucao_caso",
  "uf",
  "municipio",
  "data_investigacao",
  "classificacao_final",
  "criterio_confirmacao",
  "data_encerramento",
  "hospitalizado",
  "gestante",
  "semana_epidemiologica",
  "escolaridade",
  "fk_Unidade_Notificacao_id",
  "fk_Paciente_id",
  "fk_Doenca_id",
];

function normalizarRegistro(registro) {
  const normalizado = {};

  for (const campo of CAMPOS_IMPORTAVEIS) {
    const valor = registro[campo];

    // Não substituir dados existentes por valores vazios.
    if (valor !== undefined && valor !== null && valor !== "") {
      normalizado[campo] = valor;
    }
  }

  return normalizado;
}

export async function gravarNotificacoes(registros, importacaoId) {
  if (!Array.isArray(registros)) {
    throw new Error("A lista de notificações é inválida.");
  }

  const conexao = await pool.getConnection();

  const resultado = {
    inseridos: 0,
    atualizados: 0,
    ignorados: 0,
    erros: [],
  };

  try {
    await conexao.beginTransaction();

    for (let i = 0; i < registros.length; i++) {
      const registro = registros[i];

      try {
        const numeroSinan = String(
          registro.numero_sinan ?? ""
        ).trim();

        if (!numeroSinan) {
          resultado.ignorados++;
          resultado.erros.push({
            linha: i + 1,
            motivo: "Número SINAN não informado.",
          });
          continue;
        }

        if (numeroSinan.length > 30) {
          resultado.ignorados++;
          resultado.erros.push({
            linha: i + 1,
            motivo: "Número SINAN excede 30 caracteres.",
          });
          continue;
        }

        const dados = normalizarRegistro(registro);

        if (!dados.data_notificacao ||
            !dados.fk_Unidade_Notificacao_id ||
            !dados.fk_Paciente_id ||
            !dados.fk_Doenca_id) {
          resultado.ignorados++;
          resultado.erros.push({
            linha: i + 1,
            motivo: "Campos obrigatórios ausentes.",
          });
          continue;
        }

        const [existentes] = await conexao.execute(
          `SELECT id
           FROM Notificacao
           WHERE numero_sinan = ?
           FOR UPDATE`,
          [numeroSinan]
        );

        if (existentes.length > 0) {
          const campos = Object.keys(dados);

          const atribuicoes = campos
            .map((campo) => `\`${campo}\` = COALESCE(VALUES(\`${campo}\`), \`${campo}\`)`)
            .join(", ");

          const colunas = [
            "numero_sinan",
            ...campos,
          ];

          const valores = [
            numeroSinan,
            ...campos.map((campo) => dados[campo]),
          ];

          const placeholders = colunas.map(() => "?").join(", ");

          // Atualiza somente os campos fornecidos pelo arquivo.
          const atualizacoes = campos
            .map((campo) => `\`${campo}\` = VALUES(\`${campo}\`)`)
            .join(", ");

          await conexao.execute(
            `UPDATE Notificacao
             SET ${campos.map((campo) => `\`${campo}\` = COALESCE(?, \`${campo}\`)`).join(", ")}
             WHERE numero_sinan = ?`,
            [...campos.map((campo) => dados[campo]), numeroSinan]
          );

          resultado.atualizados++;
        } else {
          const campos = [
            "numero_sinan",
            ...Object.keys(dados),
            "fk_Usuario_id",
            "fk_Importacao_id",
          ];

          const valores = [
            numeroSinan,
            ...Object.values(dados),
            registro.fk_Usuario_id,
            importacaoId,
          ];

          const placeholders = campos.map(() => "?").join(", ");

          await conexao.execute(
            `INSERT INTO Notificacao
             (${campos.map((campo) => `\`${campo}\``).join(", ")})
             VALUES (${placeholders})`,
            valores
          );

          resultado.inseridos++;
        }
      } catch (erro) {
        throw new Error(
          `Erro na linha ${i + 1}: ${erro.message}`
        );
      }
    }

    await conexao.commit();

    return resultado;
  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
}
