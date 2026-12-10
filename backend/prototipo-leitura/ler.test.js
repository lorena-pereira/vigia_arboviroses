import test from 'node:test';
import assert from 'node:assert/strict';
import { lerArquivo, LEITORES } from '../ler.js';

const A = new URL('../amostras/', import.meta.url).pathname;

for (const [formato, libs] of Object.entries(LEITORES)) {
    for (const lib of Object.keys(libs)) {
        test(`${formato}/${lib}: lê 4 linhas com acentos`, async () => {
            const l = await lerArquivo(formato, lib, `${A}exemplo.${formato}`);
            assert.equal(l.length, 4);
            assert.match(JSON.stringify(l), /João|JO[ÃA]O|joão/i);
        });
        test(`${formato}/${lib}: arquivo vazio não quebra`, async () => {
            const l = await lerArquivo(formato, lib, `${A}vazio.${formato}`);
            assert.equal(l.length, 0);
        });
        test(`${formato}/${lib}: arquivo inválido gera erro`, async () => {
            await assert.rejects(lerArquivo(formato, lib, `${A}invalido.${formato}`));
        });
    }
}
