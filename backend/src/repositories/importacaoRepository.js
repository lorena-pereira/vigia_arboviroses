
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

function normalizar(registro) {
  const dados = {};

  for (const campo of CAMPOS_IMPORTAVEIS) {
    const valor = registro[campo];

    if (valor !== undefined && valor !== null && valor !== "") {
      dados[campo] = valor;
    }
  }

  return dados;
}

export async function gravarNotificacoes(
  registros,
  { nomeArquivo, usuarioId }
) {
  if (!Array.isArray(registros)) {
    throw new Error("Registros inválidos.");
  }

  if (!usuarioId || !nomeArquivo) {
    throw new Error("Usuário e nome do arquivo são obrigatórios.");
  }

  const conexao = await pool.getConnection();

  const resultado = {
    importacaoId: null,
    inseridos: 0,
    atualizados: 0,
    ignorados: 0,
    erros: [],
  };

  try {
    await conexao.beginTransaction();

    const [importacao] = await conexao.execute(
      `INSERT INTO Importacao (nome_arquivo, fk_Usuario_id)
       VALUES (?, ?)`,
      [nomeArquivo, usuarioId]
    );

    resultado.importacaoId = importacao.insertId;

    for (let i = 0; i < registros.length; i++) {
      try {
        const registro = registros[i];

        const numeroSinan = String(
          registro.numero_sinan ?? ""
        ).trim();

        const dados = normalizar(registro);

        if (
          !numeroSinan ||
          numeroSinan.length > 30 ||
          !dados.data_notificacao ||
          !dados.fk_Unidade_Notificacao_id ||
          !dados.fk_Paciente_id ||
          !dados.fk_Doenca_id
        ) {
          resultado.ignorados++;
          resultado.erros.push({
            linha: i + 1,
            motivo: "Número SINAN ou campos obrigatórios inválidos.",
          });
          continue;
        }

        const campos = Object.keys(dados);

        const colunas = [
          "numero_sinan",
          ...campos,
          "fk_Usuario_id",
          "fk_Importacao_id",
        ];

        const valores = [
          numeroSinan,
          ...campos.map((campo) => dados[campo]),
          usuarioId,
          resultado.importacaoId,
        ];

        const placeholders = colunas.map(() => "?").join(", ");

        // Atualiza apenas os campos recebidos na importação.
        // Campos manuais, como endereço, acompanhamento e
        // unidade de acompanhamento, não são modificados.
        const atualizacoes = [
          ...campos.map(
            (campo) =>
              `\`${campo}\` = COALESCE(VALUES(\`${campo}\`), \`${campo}\`)`
          ),
          "fk_Importacao_id = VALUES(fk_Importacao_id)",
        ].join(", ");

        const [gravação] = await conexao.execute(
          `INSERT INTO Notificacao
            (${colunas.map((campo) => `\`${campo}\``).join(", ")})
           VALUES (${placeholders})
           ON DUPLICATE KEY UPDATE ${atualizacoes}`,
          valores
        );

        if (gravação.affectedRows === 1) {
          resultado.inseridos++;
        } else if (gravação.affectedRows === 2) {
          resultado.atualizados++;
        } else {
          resultado.ignorados++;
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
