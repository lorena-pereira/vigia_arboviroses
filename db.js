/* global process, console */
import 'dotenv/config';
import mysql from 'mysql2/promise';

// Verifica se as variáveis obrigatórias foram configuradas.
const requiredVariables = [
    'DB_HOST',
    'DB_USER',
    'DB_PASSWORD',
    'DB_NAME'
];

for (const variable of requiredVariables) {
    if (process.env[variable] === undefined || process.env[variable] === '') {
        throw new Error(
            `Variável de ambiente obrigatória não configurada: ${variable}`
        );
    }
}

// Configuração do banco de dados.
const dbConfig = {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,

    enableKeepAlive: true,
    keepAliveInitialDelay: 0
};

// Criação do pool de conexões.
const pool = mysql.createPool(dbConfig);

// Executa consultas SQL.
export async function query(sql, params = []) {
    const [rows] = await pool.execute(sql, params);
    return rows;
}

// Testa a conexão com o banco.
export async function testConnection() {
    let connection;

    try {
        connection = await pool.getConnection();

        await connection.query('SELECT 1');

        console.log('Conexão com MySQL estabelecida com sucesso!');

        return true;
    } catch (error) {
        console.error('Erro ao conectar ao MySQL:', error.message);
        throw error;
    } finally {
        connection?.release();
    }
}

// Encerra o pool de conexões.
export async function closePool() {
    await pool.end();
    console.log('Pool de conexões MySQL encerrado.');
}

export default pool;
