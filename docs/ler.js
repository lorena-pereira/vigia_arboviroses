/* global URL, performance */
/* global console, process */
// Subtask 5.2 — protótipo de leitura de .xlsx (ExcelJS x SheetJS) e .dbf (dbffile).
// Uso: npm install && npm start   (ou: node src/ler.js caminho.xlsx caminho.dbf)
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';
import { DBFFile } from 'dbffile';

const xlsxPath = process.argv[2] ?? new URL('../exemplos/amostra.xlsx', import.meta.url).pathname;
const dbfPath = process.argv[3] ?? new URL('../exemplos/amostra.dbf', import.meta.url).pathname;

// Normaliza qualquer valor lido para um formato comum, para poder comparar as bibliotecas.
function normalizar(valor) {
    if (valor === undefined || valor === null) return null;
    if (valor instanceof Date) return valor.toISOString().slice(0, 10);
    if (typeof valor === 'string') return valor.trim() === '' ? null : valor.trim();
    return valor;
}

async function lerComExcelJS(caminho) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(caminho);
    const ws = wb.worksheets[0];
    const cabecalho = ws.getRow(1).values.slice(1); // values é indexado a partir de 1
    const linhas = [];
    ws.eachRow({ includeEmpty: false }, (row, numero) => {
        if (numero === 1) return;
        const valores = row.values.slice(1);
        linhas.push(Object.fromEntries(cabecalho.map((nome, i) => [nome, normalizar(valores[i])])));
    });
    return linhas;
}

function lerComSheetJS(caminho) {
    const wb = XLSX.read(readFileSync(caminho), { type: 'buffer', cellDates: true });
    const ws = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils
        .sheet_to_json(ws, { defval: null })
        .map((linha) => Object.fromEntries(Object.entries(linha).map(([k, v]) => [k, normalizar(v)])));
}

async function lerDbf(caminho) {
    // Os DBF do SINAN costumam usar cp850 ou cp1252: confirmar com arquivo real.
    const dbf = await DBFFile.open(caminho, { encoding: 'cp1252' });
    const registros = await dbf.readRecords();
    return {
        campos: dbf.fields.map((f) => `${f.name}(${f.type},${f.size})`),
        linhas: registros.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, normalizar(v)]))),
    };
}

function medir(rotulo, resultado, inicio) {
    console.log(`  tempo ${rotulo}: ${(performance.now() - inicio).toFixed(1)} ms`);
    return resultado;
}

console.log(`== XLSX: ${xlsxPath}`);
let t = performance.now();
const exceljs = medir('ExcelJS', await lerComExcelJS(xlsxPath), t);
t = performance.now();
const sheetjs = medir('SheetJS', lerComSheetJS(xlsxPath), t);

console.log('\n-- ExcelJS');
console.table(exceljs);
console.log('-- SheetJS');
console.table(sheetjs);

const iguais = isDeepStrictEqual(exceljs, sheetjs);
console.log(`\nSaída normalizada idêntica entre ExcelJS e SheetJS: ${iguais ? 'SIM' : 'NÃO'}`);

console.log(`\n== DBF: ${dbfPath}`);
const dbf = await lerDbf(dbfPath);
console.log('Campos:', dbf.campos.join(', '));
console.table(dbf.linhas);

const temAcento = dbf.linhas.some((l) => /[ÁÉÍÓÚÂÊÔÃÕÇÜ]/.test(l.NM_PACIENT ?? ''));
console.log(`Acentos preservados no DBF: ${temAcento ? 'SIM' : 'NÃO (conferir encoding)'}`);

if (!iguais || !temAcento) process.exitCode = 1;
