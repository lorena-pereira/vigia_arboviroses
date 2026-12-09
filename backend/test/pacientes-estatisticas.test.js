import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { app } from '../server.js';
import { CONTAS, db, validarBancoTeste } from '../test-support/mysql-test.js';

let server;
let base;
let cookie;
let pacienteId;

async function consultarTotalEstavel() {
    for (let tentativa = 0; tentativa < 5; tentativa++) {
        const [[antes]] = await db.execute(
            'SELECT COUNT(*) AS total FROM Paciente'
        );
        const response = await fetch(`${base}/api/estatisticas/pacientes`, {
            headers: { Cookie: cookie },
        });
        assert.equal(response.status, 200);
        const data = await response.json();
        const [[depois]] = await db.execute(
            'SELECT COUNT(*) AS total FROM Paciente'
        );

        if (Number(antes.total) === Number(depois.total)) {
            assert.equal(data.success, true);
            assert.equal(data.total, Number(depois.total));
            return data;
        }
    }

    assert.fail('A contagem do banco mudou durante todas as consultas.');
}

before(async () => {
    await validarBancoTeste();
    await new Promise((resolve) => {
        server = app.listen(0, '127.0.0.1', resolve);
    });
    base = `http://127.0.0.1:${server.address().port}`;

    const login = await fetch(`${base}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(CONTAS.TECNICO),
    });
    assert.equal(login.status, 200, 'Login de Técnico');
    const cookieSessao = login.headers
        .get('set-cookie')
        ?.match(/^sessionId=[^;]+/);
    assert.ok(cookieSessao, 'Cookie da sessão técnica');
    cookie = cookieSessao[0];
});

after(async () => {
    try {
        if (pacienteId) {
            await db.execute('DELETE FROM Paciente WHERE id = ?', [pacienteId]);
        }
    } finally {
        try {
            if (server) {
                await new Promise((resolve, reject) => {
                    server.close((erro) => (erro ? reject(erro) : resolve()));
                });
            }
        } finally {
            await db.end();
        }
    }
});

test('contagem de pacientes exige sessão e reflete novo cadastro no MySQL', async () => {
    const semSessao = await fetch(`${base}/api/estatisticas/pacientes`);
    assert.equal(semSessao.status, 401);

    await consultarTotalEstavel();

    const cadastro = await fetch(`${base}/api/pacientes`, {
        method: 'POST',
        headers: {
            Cookie: cookie,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            nome: 'Paciente fictício da contagem',
            dataNascimento: '2000-01-01',
            sexo: 'F',
        }),
    });
    assert.equal(cadastro.status, 201);
    const resultadoCadastro = await cadastro.json();
    pacienteId = resultadoCadastro.paciente?.id;
    assert.ok(pacienteId);

    const [[pacienteSalvo]] = await db.execute(
        'SELECT COUNT(*) AS total FROM Paciente WHERE id = ?',
        [pacienteId]
    );
    assert.equal(Number(pacienteSalvo.total), 1);
    await consultarTotalEstavel();
});
