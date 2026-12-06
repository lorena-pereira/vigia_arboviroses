import bcrypt from 'bcryptjs';
import { db } from '../../src/config/db.js';

const contas = [
    ['admin', 'Administrador de demonstração', 'ADMINISTRADOR'],
    ['111111', 'Gestor de demonstração', 'GESTOR'],
    ['1202255', 'Técnico de demonstração', 'TECNICO'],
    ['2202308', 'Agente de endemias de demonstração', 'ENDEMIAS'],
];

async function criarContasDemonstracao() {
    if (process.env.NODE_ENV !== 'development') {
        throw new Error('Execute a carga em um ambiente de desenvolvimento.');
    }

    const senha = process.env.DEMO_PASSWORD || 'Vigia123!';
    const senhaHash = await bcrypt.hash(senha, 10);
    const conexao = await db.getConnection();

    try {
        await conexao.beginTransaction();

        for (const [login, nome, perfil] of contas) {
            const [[existente]] = await conexao.execute(
                'SELECT id FROM Usuario WHERE login = ?',
                [login]
            );
            if (existente) continue;

            await conexao.execute(
                `INSERT INTO Usuario
                    (login, nome, email, perfil, senha_hash, deve_trocar_senha)
                 VALUES (?, ?, ?, ?, ?, FALSE)`,
                [login, nome, `demo-${login}@example.test`, perfil, senhaHash]
            );
        }

        await conexao.commit();
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }
}

try {
    await criarContasDemonstracao();
    console.log('Carga de contas de demonstração concluída.');
} catch (erro) {
    console.error('Falha na carga de demonstração:', erro.code ?? erro.message);
    process.exitCode = 1;
} finally {
    await db.end();
}
