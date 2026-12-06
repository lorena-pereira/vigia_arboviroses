import { db } from '../config/db.js';

async function resolverBairro(conexao, nome, regiao) {
    if (!nome) return null;

    const [existentes] = await conexao.execute(
        'SELECT id FROM Bairro WHERE nome = ? LIMIT 1',
        [nome]
    );
    if (existentes.length > 0) return existentes[0].id;

    const [resultado] = await conexao.execute(
        'INSERT INTO Bairro (nome, regiao) VALUES (?, ?)',
        [nome, regiao]
    );
    return resultado.insertId;
}

async function inserirEndereco(conexao, endereco) {
    const bairroId = await resolverBairro(
        conexao,
        endereco.bairro_nome,
        endereco.bairro_regiao
    );
    const [resultado] = await conexao.execute(
        `INSERT INTO Endereco
            (logradouro, numero, cep, uf, municipio, distrito, complemento,
             pais, ponto_de_referencia, zona, latitude, longitude, fk_Bairro_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            endereco.logradouro,
            endereco.numero,
            endereco.cep,
            endereco.uf,
            endereco.municipio,
            endereco.distrito,
            endereco.complemento,
            endereco.pais,
            endereco.ponto_de_referencia,
            endereco.zona,
            endereco.latitude,
            endereco.longitude,
            bairroId,
        ]
    );
    return resultado.insertId;
}

// Executa o callback dentro de uma transação; desfaz tudo se houver erro.
async function emTransacao(callback) {
    const conexao = await db.getConnection();

    try {
        await conexao.beginTransaction();
        const resultado = await callback(conexao);
        await conexao.commit();
        return resultado;
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }
}

export async function buscarPacientePorCpf(cpf) {
    const [linhas] = await db.execute(
        'SELECT id FROM Paciente WHERE cpf = ? LIMIT 1',
        [cpf]
    );
    return linhas[0] || null;
}

export async function buscarPacientePorCns(cns) {
    const [linhas] = await db.execute(
        'SELECT id FROM Paciente WHERE cartao_sus = ? LIMIT 1',
        [cns]
    );
    return linhas[0] || null;
}

export async function criarPaciente(dados) {
    return emTransacao(async (conexao) => {
        const enderecoId = dados.endereco
            ? await inserirEndereco(conexao, dados.endereco)
            : null;

        const [resultado] = await conexao.execute(
            `INSERT INTO Paciente
                (cpf, nome, data_nascimento, sexo, raca_cor, cartao_sus, nome_mae, fk_Endereco_id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                dados.cpf,
                dados.nome,
                dados.data_nascimento,
                dados.sexo,
                dados.raca_cor,
                dados.cartao_sus,
                dados.nome_mae,
                enderecoId,
            ]
        );

        if (dados.telefone) {
            await conexao.execute(
                'INSERT INTO Telefone (telefone, fk_Paciente_id) VALUES (?, ?)',
                [dados.telefone, resultado.insertId]
            );
        }

        return resultado.insertId;
    });
}
