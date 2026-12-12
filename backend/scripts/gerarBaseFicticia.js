import pool from "../src/config/db.js";

const TOTAL = 3000;
const PREFIXO = "TESTE73-";

// Coordenadas aproximadas do centro de Vitória da Conquista.
// Os pontos são sintéticos e servem apenas para testes do mapa.
const CENTRO = {
  latitude: -14.8619,
  longitude: -40.8445,
};

const SEXOS = ["MASCULINO", "FEMININO", "IGNORADO"];

const RACA_COR = [
  "BRANCA",
  "PRETA",
  "AMARELA",
  "PARDA",
  "INDIGENA",
  "IGNORADO",
];

const EVOLUCOES = [
  "CURA",
  "CURA",
  "CURA",
  "OBITO_EM_INVESTIGACAO",
  "IGNORADO",
];

const CLASSIFICACOES = [
  "DENGUE",
  "DENGUE",
  "DENGUE_COM_SINAIS_DE_ALARME",
  "DENGUE_GRAVE",
  "CHIKUNGUNYA",
  "DESCARTADO",
];

const CRITERIOS = [
  "LABORATORIAL",
  "CLINICO_EPIDEMIOLOGICO",
  "EM_INVESTIGACAO",
];

const ESCOLARIDADES = [
  "ANALFABETO",
  "FUNDAMENTAL_1_A_4_INCOMPLETO",
  "FUNDAMENTAL_4_COMPLETO",
  "FUNDAMENTAL_5_A_8_INCOMPLETO",
  "FUNDAMENTAL_COMPLETO",
  "MEDIO_INCOMPLETO",
  "MEDIO_COMPLETO",
  "SUPERIOR_INCOMPLETO",
  "SUPERIOR_COMPLETO",
  "IGNORADO",
  "NAO_SE_APLICA",
];

const SITUACOES_MONITORAMENTO = [
  "PENDENTE",
  "EM_ANDAMENTO",
  "CONCLUIDO",
];

function aleatorio(lista) {
  return lista[Math.floor(Math.random() * lista.length)];
}

function inteiro(minimo, maximo) {
  return Math.floor(Math.random() * (maximo - minimo + 1)) + minimo;
}

function dataAleatoria(inicio, fim) {
  const diferenca = fim.getTime() - inicio.getTime();
  const data = new Date(inicio.getTime() + Math.random() * diferenca);

  return data.toISOString().slice(0, 10);
}

function adicionarDias(data, quantidade) {
  const resultado = new Date(`${data}T12:00:00Z`);
  resultado.setUTCDate(resultado.getUTCDate() + quantidade);

  return resultado.toISOString().slice(0, 10);
}

function semanaEpidemiologica(data) {
  const dataUTC = new Date(`${data}T00:00:00Z`);
  const inicioAno = new Date(Date.UTC(dataUTC.getUTCFullYear(), 0, 1));
  const dias = Math.floor((dataUTC - inicioAno) / 86400000);

  return Math.ceil((dias + inicioAno.getUTCDay() + 1) / 7);
}

function coordenada(base, variacao) {
  return Number((base + (Math.random() - 0.5) * variacao).toFixed(7));
}

async function gerarBaseFicticia() {
  const conexao = await pool.getConnection();

  try {
    console.log("Iniciando geração da base fictícia...");

    await conexao.beginTransaction();

    // Não permite executar o gerador duas vezes sobre a mesma base.
    const [existentes] = await conexao.execute(
      `SELECT COUNT(*) AS total
       FROM Notificacao
       WHERE numero_sinan LIKE ?`,
      [`${PREFIXO}%`]
    );

    if (Number(existentes[0].total) > 0) {
      throw new Error(
        "Já existem registros TESTE73 no banco. A geração foi cancelada para evitar duplicações."
      );
    }

    // Busca os registros necessários para respeitar as chaves estrangeiras.
    const [bairros] = await conexao.execute(
      "SELECT id FROM Bairro"
    );

    const [doencas] = await conexao.execute(
      "SELECT id FROM Doenca"
    );

    const [unidades] = await conexao.execute(
      "SELECT id FROM Unidade"
    );

    const [usuarios] = await conexao.execute(
      `SELECT id
       FROM Usuario
       WHERE ativo = TRUE
       ORDER BY id
       LIMIT 1`
    );

    if (
      bairros.length === 0 ||
      doencas.length === 0 ||
      unidades.length === 0 ||
      usuarios.length === 0
    ) {
      throw new Error(
        "O banco precisa ter pelo menos um bairro, agravo, unidade e usuário ativo."
      );
    }

    const usuarioId = usuarios[0].id;

    const inicioPeriodo = new Date("2024-01-01T00:00:00Z");
    const fimPeriodo = new Date("2026-10-31T00:00:00Z");

    for (let i = 1; i <= TOTAL; i++) {
      const sexo = aleatorio(SEXOS);
      const dataNotificacao = dataAleatoria(
        inicioPeriodo,
        fimPeriodo
      );

      const dataSintoma = adicionarDias(
        dataNotificacao,
        -inteiro(0, 10)
      );

      const dataInvestigacao = adicionarDias(
        dataNotificacao,
        inteiro(1, 15)
      );

      const evolucao = aleatorio(EVOLUCOES);
      const classificacao = aleatorio(CLASSIFICACOES);
      const situacaoMonitoramento = aleatorio(
        SITUACOES_MONITORAMENTO
      );

      const bairroId = aleatorio(bairros).id;
      const doencaId = aleatorio(doencas).id;
      const unidadeId = aleatorio(unidades).id;

      const latitude = coordenada(CENTRO.latitude, 0.045);
      const longitude = coordenada(CENTRO.longitude, 0.055);

      // 1. Endereço fictício.
      const [endereco] = await conexao.execute(
        `INSERT INTO Endereco (
          logradouro,
          numero,
          uf,
          municipio,
          longitude,
          latitude,
          zona,
          pais,
          fk_Bairro_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          `LOGRADOURO FICTICIO ${i}`,
          String(inteiro(1, 999)),
          "BA",
          "Vitória da Conquista",
          longitude,
          latitude,
          "URBANA",
          "Brasil",
          bairroId,
        ]
      );

      // 2. Paciente sem CPF e sem cartão SUS reais.
      const dataNascimento = dataAleatoria(
        new Date("1930-01-01T00:00:00Z"),
        new Date("2025-12-31T00:00:00Z")
      );

      const [paciente] = await conexao.execute(
        `INSERT INTO Paciente (
          nome,
          data_nascimento,
          sexo,
          raca_cor,
          nome_mae,
          fk_Endereco_id
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        [
          `PACIENTE FICTICIO ${String(i).padStart(4, "0")}`,
          dataNascimento,
          sexo,
          aleatorio(RACA_COR),
          `MAE FICTICIA ${String(i).padStart(4, "0")}`,
          endereco.insertId,
        ]
      );

      // 3. Notificação com número SINAN fictício.
      const numeroSinan = `${PREFIXO}${String(i).padStart(6, "0")}`;

      const hospitalizado = aleatorio([
        "SIM",
        "NAO",
        "NAO",
        "NAO",
        "IGNORADO",
      ]);

      const gestante =
        sexo === "FEMININO"
          ? aleatorio([
              "NAO",
              "NAO",
              "NAO",
              "PRIMEIRO_TRIMESTRE",
              "SEGUNDO_TRIMESTRE",
              "TERCEIRO_TRIMESTRE",
              "IGNORADO",
            ])
          : "NAO_SE_APLICA";

      const dataEncerramento =
        Math.random() < 0.7
          ? adicionarDias(dataInvestigacao, inteiro(1, 30))
          : null;

      const [notificacao] = await conexao.execute(
        `INSERT INTO Notificacao (
          data_notificacao,
          data_1_sintoma,
          evolucao_caso,
          uf,
          municipio,
          numero_sinan,
          data_investigacao,
          classificacao_final,
          criterio_confirmacao,
          data_encerramento,
          hospitalizado,
          gestante,
          semana_epidemiologica,
          escolaridade,
          fk_Unidade_Notificacao_id,
          fk_Paciente_id,
          fk_Doenca_id,
          fk_Endereco_id,
          fk_Usuario_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          dataNotificacao,
          dataSintoma,
          evolucao,
          "BA",
          "Vitória da Conquista",
          numeroSinan,
          dataInvestigacao,
          classificacao,
          aleatorio(CRITERIOS),
          dataEncerramento,
          hospitalizado,
          gestante,
          semanaEpidemiologica(dataNotificacao),
          aleatorio(ESCOLARIDADES),
          unidadeId,
          paciente.insertId,
          doencaId,
          endereco.insertId,
          usuarioId,
        ]
      );

      // 4. Acompanhamento com situações variadas.
      await conexao.execute(
        `INSERT INTO Monitoramento (
          observacao,
          situacao,
          tipo_acao,
          fk_Notificacao_id,
          fk_Usuario_id
        ) VALUES (?, ?, ?, ?, ?)`,
        [
          "REGISTRO FICTICIO PARA TESTE DO SISTEMA.",
          situacaoMonitoramento,
          "ACOMPANHAMENTO FICTICIO",
          notificacao.insertId,
          usuarioId,
        ]
      );

      if (i % 500 === 0) {
        console.log(`${i} de ${TOTAL} registros processados...`);
      }
    }

    await conexao.commit();

    console.log("Base fictícia criada com sucesso!");
    console.log(`Total de notificações: ${TOTAL}`);
  } catch (erro) {
    await conexao.rollback();

    console.error("Falha na geração da base fictícia:", erro.message);

    throw erro;
  } finally {
    conexao.release();
  }
}

gerarBaseFicticia()
  .then(() => pool.end())
  .catch(async () => {
    await pool.end();
    process.exitCode = 1;
  });
