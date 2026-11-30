import { db } from '../config/db.js';

const SELECAO_PACIENTE = `
    SELECT id, cpf, nome, DATE_FORMAT(data_nascimento, '%Y-%m-%d') AS data_nascimento,
           sexo, raca_cor, cartao_sus, nome_mae, fk_Endereco_id AS endereco_id
    FROM Paciente`;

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
            (logradouro, numero, cep, uf, municipio, distrito, complemento, fk_Bairro_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            endereco.logradouro,
            endereco.numero,
            endereco.cep,
            endereco.uf,
            endereco.municipio,
            endereco.distrito,
            endereco.complemento,
            bairroId,
        ]
    );
    return resultado.insertId;
}

async function atualizarEndereco(conexao, enderecoId, endereco) {
    const bairroId = await resolverBairro(
        conexao,
        endereco.bairro_nome,
        endereco.bairro_regiao
    );
    await conexao.execute(
        `UPDATE Endereco
         SET logradouro = ?, numero = ?, cep = ?, uf = ?, municipio = ?,
             distrito = ?, complemento = ?, fk_Bairro_id = ?
         WHERE id = ?`,
        [
            endereco.logradouro,
            endereco.numero,
            endereco.cep,
            endereco.uf,
            endereco.municipio,
            endereco.distrito,
            endereco.complemento,
            bairroId,
            enderecoId,
        ]
    );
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

export async function buscarPacientePorId(id) {
    const [pacientes] = await db.execute(
        `${SELECAO_PACIENTE} WHERE id = ? LIMIT 1`,
        [id]
    );
    const paciente = pacientes[0];
    if (!paciente) return null;

    const [telefones] = await db.execute(
        'SELECT telefone FROM Telefone WHERE fk_Paciente_id = ? ORDER BY telefone',
        [id]
    );
    let endereco = null;
    if (paciente.endereco_id) {
        const [enderecos] = await db.execute(
            `SELECT e.logradouro, e.numero, e.cep, e.uf, e.municipio, e.distrito,
                    e.complemento, b.nome AS bairro_nome, b.regiao AS bairro_regiao
             FROM Endereco e
             LEFT JOIN Bairro b ON b.id = e.fk_Bairro_id
             WHERE e.id = ?`,
            [paciente.endereco_id]
        );
        endereco = enderecos[0] || null;
    }

    return {
        ...paciente,
        telefones: telefones.map((linha) => linha.telefone),
        endereco,
    };
}

// excetoId permite ignorar o próprio paciente ao validar duplicidade na edição.
export async function buscarPacientePorCpf(cpf, excetoId = null) {
    const [linhas] = await db.execute(
        'SELECT id FROM Paciente WHERE cpf = ? AND id <> ? LIMIT 1',
        [cpf, excetoId ?? 0]
    );
    return linhas[0] || null;
}

export async function buscarPacientePorCns(cns, excetoId = null) {
    const [linhas] = await db.execute(
        'SELECT id FROM Paciente WHERE cartao_sus = ? AND id <> ? LIMIT 1',
        [cns, excetoId ?? 0]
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

// Retorna false se o paciente não existe. Endereço e telefone omitidos
// (null) permanecem como estão; quando enviados, substituem os atuais.
export async function atualizarPaciente(id, dados) {
    return emTransacao(async (conexao) => {
        const [atuais] = await conexao.execute(
            'SELECT fk_Endereco_id FROM Paciente WHERE id = ? FOR UPDATE',
            [id]
        );
        if (atuais.length === 0) return false;

        let enderecoId = atuais[0].fk_Endereco_id;
        if (dados.endereco) {
            if (enderecoId) {
                await atualizarEndereco(conexao, enderecoId, dados.endereco);
            } else {
                enderecoId = await inserirEndereco(conexao, dados.endereco);
            }
        }

        await conexao.execute(
            `UPDATE Paciente
             SET cpf = ?, nome = ?, data_nascimento = ?, sexo = ?, raca_cor = ?,
                 cartao_sus = ?, nome_mae = ?, fk_Endereco_id = ?
             WHERE id = ?`,
            [
                dados.cpf,
                dados.nome,
                dados.data_nascimento,
                dados.sexo,
                dados.raca_cor,
                dados.cartao_sus,
                dados.nome_mae,
                enderecoId,
                id,
            ]
        );

        if (dados.telefone) {
            await conexao.execute(
                'DELETE FROM Telefone WHERE fk_Paciente_id = ?',
                [id]
            );
            await conexao.execute(
                'INSERT INTO Telefone (telefone, fk_Paciente_id) VALUES (?, ?)',
                [dados.telefone, id]
            );
        }

        return true;
    });
}
