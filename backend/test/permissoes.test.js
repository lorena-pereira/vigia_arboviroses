import { CONTAS as CONTAS_TESTE } from '../test-support/mysql-test.js';
// testes HTTP de autorizaÃ§Ã£o por perfil
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../server.js';
import { sessionStore } from '../src/sessionStore.js';
import { db } from '../src/config/db.js';

let server;
let base;

const CONTAS = {
    ADMINISTRADOR: CONTAS_TESTE.ADMINISTRADOR,
    GESTOR: CONTAS_TESTE.GESTOR,
    TECNICO: CONTAS_TESTE.TECNICO,
    ENDEMIAS: CONTAS_TESTE.ENDEMIAS,
};

const cookiesPorPerfil = {};

const perfisSemGestao = ['TECNICO', 'GESTOR', 'ENDEMIAS'];
const perfisSemPacientes = ['ADMINISTRADOR', 'GESTOR', 'ENDEMIAS'];

const rotasUsuarios = [
    ['GET', '/api/usuarios'],
    ['GET', '/api/usuarios/1'],
    ['POST', '/api/usuarios'],
    ['PUT', '/api/usuarios/1'],
    ['PATCH', '/api/usuarios/1'],
    ['PATCH', '/api/usuarios/1/ativar'],
    ['PATCH', '/api/usuarios/1/desativar'],
    ['PATCH', '/api/usuarios/1/perfil'],
    ['POST', '/api/usuarios/1/redefinir-senha'],
    ['PATCH', '/api/usuarios/1/redefinir-senha'],
    ['DELETE', '/api/usuarios/1'],
];

const rotasPacientes = [
    ['GET', '/api/pacientes'],
    ['GET', '/api/pacientes/1'],
    ['POST', '/api/pacientes'],
];

async function fazerLogin(perfil) {
    const resposta = await fetch(base + '/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(CONTAS[perfil]),
    });
    const match = (resposta.headers.get('set-cookie') || '').match(
        /sessionId=([^;]+)/
    );
    assert.ok(match, `login de ${perfil} falhou`);
    return `sessionId=${match[1]}`;
}

before(async () => {
    await sessionStore.onReady();

    await new Promise((resolve) => {
        server = app.listen(0, '127.0.0.1', resolve);
    });
    base = `http://127.0.0.1:${server.address().port}`;

    for (const perfil of Object.keys(CONTAS)) {
        cookiesPorPerfil[perfil] = await fazerLogin(perfil);
    }
});

after(async () => {
    if (server) {
        await new Promise((resolve, reject) => {
            server.close((erro) => (erro ? reject(erro) : resolve()));
        });
    }
    sessionStore.clearExpirationInterval?.();
    await db.end();
});

function requisitar(metodo, rota, cookie) {
    return fetch(base + rota, {
        method: metodo,
        headers: cookie ? { Cookie: cookie } : {},
        redirect: 'manual',
    });
}

async function verificarBloqueio(perfil, metodo, rota) {
    const resposta = await requisitar(metodo, rota, cookiesPorPerfil[perfil]);

    assert.equal(resposta.status, 403);

    assert.match(
        resposta.headers.get('content-type') || '',
        /application\/json/
    );

    assert.deepEqual(await resposta.json(), {
        authenticated: true,
        message: 'Acesso negado para este perfil.',
    });
}

for (const perfil of perfisSemGestao) {
    for (const [metodo, rota] of rotasUsuarios) {
        test(`${perfil}: ${metodo} ${rota} -> 403`, async () => {
            await verificarBloqueio(perfil, metodo, rota);
        });
    }
}

for (const perfil of perfisSemPacientes) {
    for (const [metodo, rota] of rotasPacientes) {
        test(`${perfil}: ${metodo} ${rota} -> 403`, async () => {
            await verificarBloqueio(perfil, metodo, rota);
        });
    }
}

for (const rota of ['/api/usuarios', '/api/pacientes']) {
    test(`Sem sessÃ£o: GET ${rota} -> 401`, async () => {
        const resposta = await requisitar('GET', rota);

        assert.equal(resposta.status, 401);

        assert.deepEqual(await resposta.json(), {
            authenticated: false,
            message: 'Sessão inválida ou expirada.',
        });
    });
}
