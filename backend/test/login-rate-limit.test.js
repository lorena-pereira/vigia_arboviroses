import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { app } from '../server.js';
import { db } from '../src/config/db.js';
import { LIMITE_LOGIN_IP } from '../src/middlewares/loginRateLimit.js';

let server, base;
before(async () => {
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await db.end();
});

test('POST /login limita 60 pedidos por IP em 15 minutos e mantém outras rotas disponíveis', async () => {
    const post = () =>
        fetch(base + '/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: '{}',
        });
    for (let i = 0; i < LIMITE_LOGIN_IP; i++) {
        const response = await post();
        assert.equal(response.status, 400);
        await response.json();
    }
    const bloqueio = await post();
    assert.equal(bloqueio.status, 429);
    assert.ok(Number(bloqueio.headers.get('retry-after')) > 0);
    assert.ok(bloqueio.headers.get('ratelimit'));
    assert.equal((await bloqueio.json()).bloqueado, true);
    assert.equal((await fetch(base + '/api/session')).status, 401);
});
