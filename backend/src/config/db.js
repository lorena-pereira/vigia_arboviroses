/* global URL, performance */
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

// Carrega as variáveis do .env da raiz do projeto.
// Não sobrescreve variáveis já definidas (ex.: as do docker-compose).
dotenv.config({
    path: fileURLToPath(new URL('../../../.env', import.meta.url)),
});

const VARIAVEIS_OBRIGATORIAS = ['DB_NAME', 'DB_USER', 'DB_PASSWORD'];

function variaveisAusentes() {
    return VARIAVEIS_OBRIGATORIAS.filter((chave) => !process.env[chave]);
}

// Avisa cedo, mas não derruba a importação do módulo.
if (variaveisAusentes().length > 0) {
    console.warn(
        `Variáveis ausentes no .env: ${variaveisAusentes().join(', ')}`
    );
}

// Cria o pool de conexões com o MySQL
export const db = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3307),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    connectTimeout: 10000,
});

// Traduz códigos de erro comuns em mensagens legíveis
const MOTIVOS_FALHA = {
    ECONNREFUSED: 'conexão recusada (o container do MySQL está no ar?)',
    ENOTFOUND: 'host não encontrado (verifique DB_HOST)',
    ER_ACCESS_DENIED_ERROR: 'usuário ou senha inválidos',
    ER_BAD_DB_ERROR: 'banco de dados inexistente (verifique DB_NAME)',
    ETIMEDOUT: 'tempo esgotado ao conectar',
};

// Testa a conexão com o banco
export async function testarConexao() {
    const ausentes = variaveisAusentes();
    if (ausentes.length > 0) {
        throw new Error(`Variáveis ausentes no .env: ${ausentes.join(', ')}`);
    }

    let conexao;

    try {
        conexao = await db.getConnection();
        await conexao.query('SELECT 1');
        console.log('Conexão com MySQL realizada!');
    } catch (erro) {
        const motivo = MOTIVOS_FALHA[erro.code] || erro.message;
        throw new Error(`Falha ao conectar no MySQL: ${motivo}`);
    } finally {
        if (conexao) conexao.release();
    }
}

// Encerra o pool (útil em testes e no shutdown da aplicação)
export async function fecharPool() {
    await db.end();
}

// Teste rápido: `node src/config/db.js`
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    testarConexao()
        .catch((erro) => {
            console.error(erro.message);
            process.exitCode = 1;
        })
        .finally(fecharPool);
}
