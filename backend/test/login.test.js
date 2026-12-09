import { CONTAS } from '../test-support/mysql-test.js';
// Rode: npm test
import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../server.js';
import { sessionStore } from '../src/sessionStore.js';
import { db } from '../src/config/db.js';

const contaBloqueio = {
    usuario: 'teste_login_bloqueio',
    senha: CONTAS.ADMINISTRADOR.senha,
};

before(async () => {
    await db.execute('DELETE FROM TentativaLogin WHERE email_tentado = ?', [
        contaBloqueio.usuario,
    ]);
    await db.execute('DELETE FROM BloqueioLogin WHERE login = ?', [
        contaBloqueio.usuario,
    ]);
    await db.execute('DELETE FROM Usuario WHERE login = ?', [
        contaBloqueio.usuario,
    ]);
    await db.execute(
        `INSERT INTO Usuario (nome, email, perfil, ativo, login, senha_hash, deve_trocar_senha)
         SELECT 'Admin Bloqueio Teste', 'teste_login_bloqueio@teste.local', perfil, TRUE, ?, senha_hash, FALSE
         FROM Usuario WHERE login = ? LIMIT 1`,
        [contaBloqueio.usuario, CONTAS.ADMINISTRADOR.usuario]
    );
});

after(async () => {
    await db.execute('DELETE FROM TentativaLogin WHERE email_tentado = ?', [
        contaBloqueio.usuario,
    ]);
    await db.execute('DELETE FROM BloqueioLogin WHERE login = ?', [
        contaBloqueio.usuario,
    ]);
    await db.execute('DELETE FROM Usuario WHERE login = ?', [
        contaBloqueio.usuario,
    ]);
});

let server, base;

const extractSessionId = (cookieValue) => {
    const raw = decodeURIComponent(cookieValue || '');
    return raw.startsWith('s:') ? raw.slice(2).split('.')[0] : raw;
};

const post = (body) =>
    fetch(base + '/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    }).then(async (r) => ({ status: r.status, data: await r.json() }));

before(async () => {
    await sessionStore.onReady();
    server = app.listen(0);
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    if (server) {
        await new Promise((resolve, reject) => {
            server.close((error) => {
                if (error) {
                    reject(error);
                    return;
                }
                resolve();
            });
        });
    }

    sessionStore.clearExpirationInterval?.();
    await db.end();
});

beforeEach(async () => {
    await db.execute('DELETE FROM TentativaLogin WHERE email_tentado = ?', [
        contaBloqueio.usuario,
    ]);
    await db.execute('DELETE FROM BloqueioLogin WHERE login = ?', [
        contaBloqueio.usuario,
    ]);
});

const loginComCookie = async () => {
    const r = await fetch(base + '/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contaBloqueio),
    });

    const setCookie = r.headers.get('set-cookie') || '';
    const match = setCookie.match(/sessionId=([^;]+)/);
    assert.ok(match, 'Cookie de sessÃ£o nÃ£o foi enviado no login.');

    return {
        status: r.status,
        data: await r.json(),
        sessionId: match[1],
        setCookie,
    };
};

test('credenciais corretas -> 200, perfil e redirect ao dashboard', async () => {
    const r = await post(contaBloqueio);
    assert.equal(r.status, 200);
    assert.equal(r.data.profile, 'admin');
    assert.equal(
        r.data.redirect,
        r.data.user.exigeTrocaSenha
            ? '/html/troca-obrigatoria-senha.html'
            : '/index.html'
    );
});

test('login envia cookie httpOnly com SameSite=Lax e persiste sessÃ£o no MySQL', async () => {
    const login = await loginComCookie();
    assert.match(login.setCookie, /HttpOnly/i);
    assert.match(login.setCookie, /SameSite=Lax/i);

    const sid = extractSessionId(login.sessionId);
    const [rows] = await db.query(
        'SELECT session_id, data FROM sessions WHERE session_id = ?',
        [sid]
    );
    assert.equal(rows.length, 1);
    const dados = JSON.parse(rows[0].data);
    assert.equal(dados.usuario, contaBloqueio.usuario);
});

test('mensagem de erro e generica (usuario inexistente = senha errada)', async () => {
    const a = await post({ usuario: 'naoexiste', senha: 'x' });
    const b = await post({ usuario: contaBloqueio.usuario, senha: 'errada' });
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.equal(a.data.message, b.data.message);
});

test('campos vazios -> 400', async () => {
    assert.equal((await post({ usuario: '', senha: '' })).status, 400);
});

test('bloqueia na 5a tentativa errada e recusa mesmo com a senha certa', async () => {
    for (let i = 1; i <= 4; i++) {
        assert.equal(
            (await post({ usuario: contaBloqueio.usuario, senha: 'errada' }))
                .status,
            401,
            `tentativa ${i}`
        );
    }
    const quinta = await post({
        usuario: contaBloqueio.usuario,
        senha: 'errada',
    });
    assert.equal(quinta.status, 429);
    assert.equal(quinta.data.bloqueado, true);
    assert.equal((await post(contaBloqueio)).status, 429);
});

test('apos os 15 min o bloqueio expira', async () => {
    for (let i = 0; i < 5; i++)
        await post({ usuario: contaBloqueio.usuario, senha: 'errada' });
    await db.execute(
        'UPDATE BloqueioLogin SET bloqueado_ate = DATE_SUB(NOW(), INTERVAL 1 MINUTE) WHERE login = ?',
        [contaBloqueio.usuario]
    );
    assert.equal((await post(contaBloqueio)).status, 200);
    const [[estadoBloqueio]] = await db.execute(
        'SELECT falhas, bloqueado_ate FROM BloqueioLogin WHERE login = ?',
        [contaBloqueio.usuario]
    );
    assert.equal(
        !estadoBloqueio ||
            (estadoBloqueio.falhas === 0 &&
                estadoBloqueio.bloqueado_ate === null),
        true
    );
});

test('login certo no meio zera o contador', async () => {
    for (let i = 0; i < 4; i++)
        await post({ usuario: contaBloqueio.usuario, senha: 'errada' });
    await post(contaBloqueio);
    for (let i = 0; i < 4; i++)
        assert.equal(
            (await post({ usuario: contaBloqueio.usuario, senha: 'errada' }))
                .status,
            401
        );
});

test('login cria sessÃ£o vÃ¡lida e endpoint de sessÃ£o aceita a requisiÃ§Ã£o', async () => {
    const login = await loginComCookie();
    assert.equal(login.status, 200);

    const sessao = await fetch(base + '/api/session', {
        headers: { Cookie: `sessionId=${login.sessionId}` },
    });

    const data = await sessao.json();
    assert.equal(sessao.status, 200);
    assert.equal(data.authenticated, true);
    assert.equal(data.user.nome, contaBloqueio.usuario);
    assert.equal(data.user.perfil, 'admin');
});

test('municipio nao pode acessar o dashboard pelo servidor', async () => {
    const login = await fetch(base + '/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(CONTAS.GESTOR),
    });

    const setCookie = login.headers.get('set-cookie') || '';
    const match = setCookie.match(/sessionId=([^;]+)/);
    assert.ok(
        match,
        'Cookie de sessÃ£o nÃ£o foi enviado para o perfil de municÃ­pio.'
    );

    const resp = await fetch(base + '/index.html', {
        headers: { Cookie: `sessionId=${match[1]}` },
    });

    assert.equal(resp.status, 403);
    const data = await resp.json();
    assert.equal(data.accessDenied, true);
    assert.equal(data.perfil, 'municipio');
});

test('logout encerra a sessÃ£o e invalida a validaÃ§Ã£o posterior', async () => {
    const login = await loginComCookie();
    const sid = extractSessionId(login.sessionId);

    const logout = await fetch(base + '/logout', {
        method: 'POST',
        headers: { Cookie: `sessionId=${login.sessionId}` },
    });

    const logoutData = await logout.json();
    assert.equal(logout.status, 200);
    assert.equal(logoutData.success, true);

    const [rows] = await db.query(
        'SELECT session_id FROM sessions WHERE session_id = ?',
        [sid]
    );
    assert.equal(rows.length, 0);

    const sessaoDepois = await fetch(base + '/api/session', {
        headers: { Cookie: `sessionId=${login.sessionId}` },
    });

    assert.equal(sessaoDepois.status, 401);
    const data = await sessaoDepois.json();
    assert.equal(data.authenticated, false);
});

test('sessÃ£o expirada Ã© recusada e removida', async () => {
    const login = await loginComCookie();
    const sid = extractSessionId(login.sessionId);

    const [rows] = await db.query(
        'SELECT data FROM sessions WHERE session_id = ?',
        [sid]
    );
    assert.equal(rows.length, 1);

    const sessionData = JSON.parse(rows[0].data);
    assert.ok(sessionData.expiresAt > Date.now());

    sessionData.expiresAt = Date.now() - 1000;
    await db.query('UPDATE sessions SET data = ? WHERE session_id = ?', [
        JSON.stringify(sessionData),
        sid,
    ]);

    const resp = await fetch(base + '/api/session', {
        headers: { Cookie: `sessionId=${login.sessionId}` },
    });

    assert.equal(resp.status, 401);
    const data = await resp.json();
    assert.equal(data.authenticated, false);
});

test('cookie antigo nÃ£o autoriza acesso apÃ³s remoÃ§Ã£o no banco', async () => {
    const login = await loginComCookie();
    const sid = extractSessionId(login.sessionId);

    await db.query('DELETE FROM sessions WHERE session_id = ?', [sid]);

    const resp = await fetch(base + '/api/session', {
        headers: { Cookie: `sessionId=${login.sessionId}` },
    });

    assert.equal(resp.status, 401);
    const data = await resp.json();
    assert.equal(data.authenticated, false);
});
