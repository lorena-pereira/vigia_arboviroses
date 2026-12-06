import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { geocodificarEndereco } from '../src/services/geocodificacao.js';
import { db, validarBancoTeste } from '../test-support/mysql-test.js';

const chamadas = [];
const base = { municipio: 'Cidade Teste', uf: 'BA', bairro_nome: 'Centro' };
const ponto = { latitude: -14.85, longitude: -40.83 };
const local = { city: 'Cidade Teste', 'ISO3166-2-lvl4': 'BR-BA' };
const casa = {
    lat: '-14.85',
    lon: '-40.83',
    addresstype: 'house',
    address: { ...local, road: 'Rua Um', house_number: '10' },
};
const bairro = {
    lat: '-14.84',
    lon: '-40.82',
    name: 'Centro',
    addresstype: 'suburb',
    address: local,
};
const endpointAnterior = process.env.NOMINATIM_URL;
let provedor;
let responder;

before(async () => {
    await validarBancoTeste();
    provedor = createServer((req, res) => {
        const url = new URL(req.url, 'http://localhost');
        chamadas.push({ url, headers: req.headers, inicio: performance.now() });
        const { status = 200, itens } = responder(url.searchParams.get('q'));
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(itens));
    });
    await new Promise((resolve) => provedor.listen(0, '127.0.0.1', resolve));
    process.env.NOMINATIM_URL = `http://127.0.0.1:${provedor.address().port}/search`;
});

after(async () => {
    if (endpointAnterior === undefined) delete process.env.NOMINATIM_URL;
    else process.env.NOMINATIM_URL = endpointAnterior;
    if (provedor) await new Promise((resolve) => provedor.close(resolve));
    await db.end();
});

test('localiza endereço uma vez mesmo com concorrência, variações de caixa e espaços', async () => {
    responder = () => ({ itens: [casa] });
    const antes = chamadas.length;
    const endereco = { ...base, logradouro: 'Rua Um', numero: '10' };
    const respostas = await Promise.all([
        geocodificarEndereco(endereco),
        geocodificarEndereco({ ...endereco, logradouro: '  RUA   UM ' }),
    ]);
    for (const resposta of respostas)
        assert.deepEqual(resposta, { situacao: 'LOCALIZADO', ...ponto });
    assert.deepEqual(await geocodificarEndereco(endereco), respostas[0]);
    assert.equal(chamadas.length - antes, 1);
    const { url, headers } = chamadas.at(-1);
    assert.equal(url.pathname, '/search');
    assert.equal(url.searchParams.get('format'), 'jsonv2');
    assert.equal(url.searchParams.get('countrycodes'), 'br');
    assert.match(headers['user-agent'], /VigiaArboviroses/);
});

test('usa o centro do bairro quando o número não corresponde e reutiliza a consulta de bairro', async () => {
    responder = (q) => ({ itens: q.startsWith('centro,') ? [bairro] : [casa] });
    const antes = chamadas.length;
    const endereco = { ...base, logradouro: 'Rua Um', numero: '99' };
    const esperado = {
        situacao: 'APROXIMADO',
        latitude: -14.84,
        longitude: -40.82,
    };
    assert.deepEqual(await geocodificarEndereco(endereco), esperado);
    assert.deepEqual(await geocodificarEndereco(base), esperado);
    assert.equal(chamadas.length - antes, 2);
    assert.ok(chamadas.at(-1).inicio - chamadas.at(-2).inicio >= 1000);
});

test('descarta outra cidade e o centro do município e armazena resultado negativo', async () => {
    responder = () => ({
        itens: [
            { ...casa, address: { ...casa.address, city: 'Outra Cidade' } },
            { ...bairro, name: 'Vila Nova', addresstype: 'city' },
        ],
    });
    const antes = chamadas.length;
    const endereco = {
        ...base,
        bairro_nome: 'Vila Nova',
        logradouro: 'Rua Um',
        numero: '10',
    };
    const esperado = {
        situacao: 'NAO_LOCALIZADO',
        latitude: null,
        longitude: null,
    };
    assert.deepEqual(await geocodificarEndereco(endereco), esperado);
    assert.deepEqual(await geocodificarEndereco(endereco), esperado);
    assert.deepEqual(await geocodificarEndereco({}), esperado);
    assert.equal(chamadas.length - antes, 2);
});

test('indisponibilidade e coordenadas inválidas permitem nova tentativa', async () => {
    const endereco = {
        ...base,
        bairro_nome: '',
        logradouro: 'Rua Um',
        numero: '10',
    };
    responder = () => ({ status: 503, itens: [] });
    await assert.rejects(geocodificarEndereco(endereco), /503/);
    responder = () => ({ itens: [{ ...casa, lat: '999' }] });
    await assert.rejects(geocodificarEndereco(endereco), /Coordenadas/);
    responder = () => ({ itens: [casa] });
    assert.deepEqual(await geocodificarEndereco(endereco), {
        situacao: 'LOCALIZADO',
        ...ponto,
    });
});
