import pool from "../src/config/db.js";
import { performance } from "node:perf_hooks";

async function medirDesempenho() {
  const conexao = await pool.getConnection();

  try {
    console.log("\n=== INTEGRIDADE DA BASE FICTÍCIA ===");

    const [total] = await conexao.execute(
      `SELECT COUNT(*) AS quantidade
       FROM Notificacao
       WHERE numero_sinan LIKE 'TESTE73-%'`
    );

    const [duplicados] = await conexao.execute(
      `SELECT COUNT(*) AS quantidade
       FROM (
         SELECT numero_sinan
         FROM Notificacao
         WHERE numero_sinan LIKE 'TESTE73-%'
         GROUP BY numero_sinan
         HAVING COUNT(*) > 1
       ) AS repetidos`
    );

    const [semEndereco] = await conexao.execute(
      `SELECT COUNT(*) AS quantidade
       FROM Notificacao n
       LEFT JOIN Endereco e ON e.id = n.fk_Endereco_id
       WHERE n.numero_sinan LIKE 'TESTE73-%'
         AND e.id IS NULL`
    );

    const [semPaciente] = await conexao.execute(
      `SELECT COUNT(*) AS quantidade
       FROM Notificacao n
       LEFT JOIN Paciente p ON p.id = n.fk_Paciente_id
       WHERE n.numero_sinan LIKE 'TESTE73-%'
         AND p.id IS NULL`
    );

    console.table({
      notificacoes: total[0].quantidade,
      numerosSinanDuplicados: duplicados[0].quantidade,
      notificacoesSemEndereco: semEndereco[0].quantidade,
      notificacoesSemPaciente: semPaciente[0].quantidade,
    });

    console.log("\n=== DESEMPENHO DA CONSULTA ===");

    const consulta = `
      SELECT
        b.nome AS bairro,
        COUNT(*) AS total_casos
      FROM Notificacao n
      INNER JOIN Endereco e
        ON e.id = n.fk_Endereco_id
      LEFT JOIN Bairro b
        ON b.id = e.fk_Bairro_id
      WHERE n.numero_sinan LIKE 'TESTE73-%'
        AND n.data_notificacao >= DATE_SUB(
          CURDATE(),
          INTERVAL 90 DAY
        )
      GROUP BY b.id, b.nome
      ORDER BY total_casos DESC
    `;

    const tempos = [];

    // Uma execução inicial para aquecer a consulta.
    await conexao.execute(consulta);

    // Cinco medições.
    for (let i = 1; i <= 5; i++) {
      const inicio = performance.now();

      const [resultado] = await conexao.execute(consulta);

      const fim = performance.now();
      const duracao = fim - inicio;

      tempos.push(duracao);

      console.log(
        `Execução ${i}: ${duracao.toFixed(2)} ms`
      );

      if (i === 5) {
        console.log("\nResultado agrupado por bairro:");
        console.table(resultado);
      }
    }

    const media =
      tempos.reduce((soma, tempo) => soma + tempo, 0) /
      tempos.length;

    console.log(`\nTempo médio: ${media.toFixed(2)} ms`);
  } catch (erro) {
    console.error(
      "Erro ao verificar a base:",
      erro.message
    );

    process.exitCode = 1;
  } finally {
    conexao.release();
    await pool.end();
  }
}

medirDesempenho();
