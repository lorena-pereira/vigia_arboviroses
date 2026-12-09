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

const camposEndereco = [
    'logradouro',
    'numero',
    'cep',
    'uf',
    'municipio',
    'distrito',
    'complemento',
    'pais',
    'ponto_de_referencia',
    'zona',
    'latitude',
    'longitude',
    'fk_Bairro_id',
];

async function inserirEndereco(conexao, endereco, atualId = null) {
    const bairroId = await resolverBairro(
        conexao,
        endereco.bairro_nome,
        endereco.bairro_regiao
    );
    const valores = camposEndereco.map((campo) =>
        campo === 'fk_Bairro_id' ? bairroId : endereco[campo]
    );

    if (atualId !== null) {
        const condicoes = camposEndereco.map((campo) => {
            const valor = ['latitude', 'longitude'].includes(campo)
                ? 'CAST(? AS DECIMAL(10,7))'
                : '?';
            return `${campo} <=> ${valor}`;
        });
        const [[igual]] = await conexao.execute(
            `SELECT id FROM Endereco WHERE id = ? AND ${condicoes.join(' AND ')}`,
            [atualId, ...valores]
        );
        if (igual) return igual.id;
    }

    const [resultado] = await conexao.execute(
        `INSERT INTO Endereco (${camposEndereco.join(', ')})
         VALUES (${valores.map(() => '?').join(', ')})`,
        valores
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

export async function buscarPacientePorCpf(cpf, excetoId = 0) {
    const [linhas] = await db.execute(
        'SELECT id FROM Paciente WHERE cpf = ? AND id <> ? LIMIT 1',
        [cpf, excetoId]
    );
    return linhas[0] || null;
}

export async function buscarPacientePorCns(cns, excetoId = 0) {
    const [linhas] = await db.execute(
        'SELECT id FROM Paciente WHERE cartao_sus = ? AND id <> ? LIMIT 1',
        [cns, excetoId]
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

const camposPaciente = `
    id, nome, cpf, cartao_sus, sexo, raca_cor, nome_mae,
    DATE_FORMAT(data_nascimento, '%Y-%m-%d') AS data_nascimento
`;

export async function listarPacientes({ busca, cpf, cns, limite, pagina }) {
    const filtros = [];
    const parametros = [];
    if (busca) {
        const termo = busca.replace(/[!%_]/g, '!$&');
        const documento = busca.replace(/[.\s-]/g, '');
        filtros.push("(nome LIKE ? ESCAPE '!' OR cpf = ? OR cartao_sus = ?)");
        parametros.push(`%${termo}%`, documento, documento);
    }
    if (cpf) {
        filtros.push('cpf = ?');
        parametros.push(cpf);
    }
    if (cns) {
        filtros.push('cartao_sus = ?');
        parametros.push(cns);
    }
    const onde = filtros.length ? `WHERE ${filtros.join(' AND ')}` : '';
    const [pacientes] = await db.execute(
        `SELECT ${camposPaciente} FROM Paciente ${onde}
         ORDER BY nome, id LIMIT ? OFFSET ?`,
        [...parametros, limite + 1, (pagina - 1) * limite]
    );
    return {
        pacientes: pacientes.slice(0, limite),
        tem_proxima_pagina: pacientes.length > limite,
    };
}

export async function contarPacientes() {
    const [[resultado]] = await db.execute(
        'SELECT COUNT(*) AS total FROM Paciente'
    );
    return Number(resultado?.total ?? 0);
}

export async function buscarPacientePorId(id) {
    const [[paciente]] = await db.execute(
        `SELECT ${camposPaciente}, fk_Endereco_id AS endereco_id
         FROM Paciente WHERE id = ?`,
        [id]
    );
    if (!paciente) return null;

    const [telefones] = await db.execute(
        'SELECT telefone FROM Telefone WHERE fk_Paciente_id = ? ORDER BY telefone',
        [id]
    );
    const [[endereco]] = await db.execute(
        `SELECT e.logradouro, e.numero, e.cep, e.uf, e.municipio, e.distrito,
                e.complemento, e.pais, e.ponto_de_referencia, e.zona,
                e.latitude, e.longitude, b.nome AS bairro_nome,
                b.regiao AS bairro_regiao
         FROM Endereco e LEFT JOIN Bairro b ON b.id = e.fk_Bairro_id
         WHERE e.id = ?`,
        [paciente.endereco_id]
    );
    return {
        ...paciente,
        telefones: telefones.map(({ telefone }) => telefone),
        endereco: endereco ?? null,
    };
}

export async function atualizarPaciente(id, dados) {
    return emTransacao(async (conexao) => {
        const [[atual]] = await conexao.execute(
            'SELECT fk_Endereco_id AS endereco_id FROM Paciente WHERE id = ? FOR UPDATE',
            [id]
        );
        if (!atual) return false;

        const enderecoId = dados.endereco
            ? await inserirEndereco(conexao, dados.endereco, atual.endereco_id)
            : atual.endereco_id;

        await conexao.execute(
            `UPDATE Paciente SET nome = ?, cpf = ?, cartao_sus = ?,
                 data_nascimento = ?, sexo = ?, raca_cor = ?, nome_mae = ?,
                 fk_Endereco_id = ? WHERE id = ?`,
            [
                dados.nome,
                dados.cpf,
                dados.cartao_sus,
                dados.data_nascimento,
                dados.sexo,
                dados.raca_cor,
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
