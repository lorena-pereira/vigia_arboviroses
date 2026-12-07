import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import bcrypt from 'bcryptjs';
import { app } from '../server.js';
import {
    db,
    validarBancoTeste,
    validarConfiguracaoBancoTeste,
} from '../test-support/mysql-test.js';
import { autenticar } from '../src/services/authService.js';
import {
    comBloqueioLogin,
    salvarBloqueio,
} from '../src/repositories/loginAttemptRepository.js';

validarConfiguracaoBancoTeste();

const LOGIN = 'bloqueio-ci';
const AUSENTE = 'ausente-bloqueio-ci';
const INATIVO = 'inativo-bloqueio-ci';
const SENHA = 'SenhaFicticia74!';
const logins = [LOGIN, AUSENTE, INATIVO];
let server, base, usuarioId;
let bancoValidado = false;

async function limpar() {
    if (!bancoValidado) return;
    await db.execute(
        'DELETE FROM TentativaLogin WHERE email_tentado IN (?, ?, ?)',
        logins
    );
    await db.execute(
        'DELETE FROM BloqueioLogin WHERE login IN (?, ?, ?)',
        logins
    );
}

async function post(usuario = LOGIN, senha = 'errada', url = base) {
    const r = await fetch(url + '/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario, senha }),
    });
    return {
        status: r.status,
        data: await r.json(),
        cookie: r.headers.get('set-cookie'),
    };
}

async function estado() {
    const [[row]] = await db.execute(
        'SELECT * FROM BloqueioLogin WHERE login = ?',
        [LOGIN]
    );
    return row;
}

before(async () => {
    await validarBancoTeste();
    bancoValidado = true;
    await limpar();
    await db.execute('DELETE FROM Usuario WHERE login IN (?, ?, ?)', logins);
    const hash = await bcrypt.hash(SENHA, 10);
    for (const login of [LOGIN, INATIVO]) {
        const [result] = await db.execute(
            `INSERT INTO Usuario (nome, email, perfil, ativo, login, senha_hash, deve_trocar_senha)
             VALUES (?, ?, 'ADMINISTRADOR', ?, ?, ?, FALSE)`,
            [
                'Teste bloqueio',
                `${login}@example.test`,
                login === LOGIN,
                login,
                hash,
            ]
        );
        if (login === LOGIN) usuarioId = result.insertId;
    }
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(limpar);
after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    await limpar();
    if (bancoValidado)
        await db.execute(
            'DELETE FROM Usuario WHERE login IN (?, ?, ?)',
            logins
        );
    await db.end();
});

test('grava falha e sucesso com usuário, IP e horário, sem gravar senha', async () => {
    assert.equal((await post()).status, 401);
    assert.equal((await post(LOGIN, SENHA)).status, 200);
    const [rows] = await db.execute(
        'SELECT * FROM TentativaLogin WHERE email_tentado = ? ORDER BY id',
        [LOGIN]
    );
    assert.equal(rows.length, 2);
    assert.deepEqual(
        rows.map((r) => r.sucesso),
        [0, 1]
    );
    for (const row of rows) {
        assert.equal(row.fk_Usuario_id, usuarioId);
        assert.ok(row.ip_origem.endsWith('127.0.0.1'));
        assert.ok(row.data_hora instanceof Date);
    }
    assert.equal(JSON.stringify(rows).includes(SENHA), false);
    assert.equal((await estado()).falhas, 0);
});

test('tentativa durante bloqueio fica registrada sem prolongar o prazo', async () => {
    for (let i = 0; i < 5; i++) await post();
    const antes = await estado();
    const result = await post(LOGIN, SENHA);
    assert.equal(result.status, 429);
    assert.equal(result.cookie, null);
    const depois = await estado();
    assert.equal(depois.bloqueado_ate.getTime(), antes.bloqueado_ate.getTime());
    assert.equal(depois.falhas, 5);
    const [[row]] = await db.execute(
        'SELECT COUNT(*) AS total FROM TentativaLogin WHERE email_tentado = ?',
        [LOGIN]
    );
    assert.equal(row.total, 6);
    const [[ultimo]] = await db.execute(
        'SELECT fk_Usuario_id FROM TentativaLogin WHERE email_tentado = ? ORDER BY id DESC LIMIT 1',
        [LOGIN]
    );
    assert.equal(ultimo.fk_Usuario_id, usuarioId);
});

test('primeiro erro depois do prazo reinicia o contador em um', async () => {
    for (let i = 0; i < 5; i++) await post();
    await db.execute(
        'UPDATE BloqueioLogin SET bloqueado_ate = DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 1 SECOND) WHERE login = ?',
        [LOGIN]
    );
    assert.equal((await post()).status, 401);
    const row = await estado();
    assert.equal(row.falhas, 1);
    assert.equal(row.bloqueado_ate, null);
});

test('conta inexistente também bloqueia; conta inativa não autentica', async () => {
    const inativo = await post(INATIVO, SENHA);
    const ausente = await post(AUSENTE, SENHA);
    assert.equal(inativo.status, 401);
    assert.equal(ausente.status, 401);
    assert.equal(inativo.data.message, ausente.data.message);
    for (let i = 0; i < 3; i++) assert.equal((await post(AUSENTE)).status, 401);
    assert.equal((await post(AUSENTE)).status, 429);
    const [[row]] = await db.execute(
        'SELECT fk_Usuario_id FROM TentativaLogin WHERE email_tentado = ? LIMIT 1',
        [AUSENTE]
    );
    assert.equal(row.fk_Usuario_id, null);
});

test('maiúsculas não contornam o bloqueio do mesmo login no MySQL', async () => {
    for (let i = 0; i < 4; i++) assert.equal((await post()).status, 401);
    assert.equal((await post(LOGIN.toUpperCase())).status, 429);
    assert.equal((await post(LOGIN, SENHA)).status, 429);
    const [[row]] = await db.execute(
        'SELECT COUNT(*) AS total FROM BloqueioLogin WHERE login = ?',
        [LOGIN]
    );
    assert.equal(row.total, 1);
});

test('tentativas simultâneas não perdem contagem nem ultrapassam cinco falhas', async () => {
    const results = await Promise.all(Array.from({ length: 12 }, () => post()));
    assert.equal(results.filter((r) => r.status === 401).length, 4);
    assert.equal(results.filter((r) => r.status === 429).length, 8);
    assert.equal((await estado()).falhas, 5);
    const [[row]] = await db.execute(
        'SELECT COUNT(*) AS total FROM TentativaLogin WHERE email_tentado = ?',
        [LOGIN]
    );
    assert.equal(row.total, 12);
});

test('falha na transação desfaz o contador e libera a conexão', async () => {
    await assert.rejects(
        comBloqueioLogin(LOGIN, async (connection) => {
            await salvarBloqueio(connection, LOGIN, 5, 15);
            throw new Error('Falha simulada antes do commit');
        }),
        /Falha simulada/
    );
    assert.equal(await estado(), undefined);
    assert.equal((await autenticar(LOGIN, SENHA, '127.0.0.1')).ok, true);
});

async function iniciarProcesso() {
    const child = fork(
        new URL('./fixtures/login-server.js', import.meta.url),
        [],
        { silent: true }
    );
    try {
        const [message] = await once(child, 'message', {
            signal: AbortSignal.timeout(15000),
        });
        return { child, url: `http://127.0.0.1:${message.port}` };
    } catch (error) {
        child.kill();
        throw error;
    }
}

async function pararProcesso(child) {
    const exit = once(child, 'exit');
    child.send('stop');
    await exit;
}

test(
    'quatro erros sobrevivem à reinicialização e o quinto bloqueia',
    { timeout: 30000 },
    async () => {
        const primeiro = await iniciarProcesso();
        try {
            for (let i = 0; i < 4; i++)
                assert.equal(
                    (await post(LOGIN, 'errada', primeiro.url)).status,
                    401
                );
        } finally {
            await pararProcesso(primeiro.child);
        }
        const segundo = await iniciarProcesso();
        try {
            assert.equal(
                (await post(LOGIN, 'errada', segundo.url)).status,
                429
            );
            assert.equal((await estado()).falhas, 5);
        } finally {
            await pararProcesso(segundo.child);
        }
    }
);

test(
    'bloqueio permanece após encerrar o servidor e iniciar outro processo Node',
    { timeout: 30000 },
    async () => {
        const primeiro = await iniciarProcesso();
        try {
            for (let i = 0; i < 4; i++)
                assert.equal(
                    (await post(LOGIN, 'errada', primeiro.url)).status,
                    401
                );
            assert.equal(
                (await post(LOGIN, 'errada', primeiro.url)).status,
                429
            );
        } finally {
            await pararProcesso(primeiro.child);
        }
        const segundo = await iniciarProcesso();
        try {
            assert.notEqual(segundo.child.pid, primeiro.child.pid);
            assert.equal((await post(LOGIN, SENHA, segundo.url)).status, 429);
            assert.equal((await estado()).falhas, 5);
        } finally {
            await pararProcesso(segundo.child);
        }
    }
);
