
import ExcelJS from 'exceljs';
import XLSX from 'xlsx';
import { DBFFile } from 'dbffile';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import console from 'node:console';
import process from 'node:process';
import { performance } from 'node:perf_hooks';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const pastaAmostras = path.resolve(__dirname, '../amostras');

const regexAcentos = /[áàâãéêíóôõúüç]/i;

function possuiAcentos(valor) {
  return regexAcentos.test(String(valor ?? ''));
}

function verificarAcentos(registros, campos) {
  return registros.some((registro) =>
    campos.some((campo) => possuiAcentos(registro[campo]))
  );
}

function exibirResultado(titulo, registros) {
  console.log(`\n========== ${titulo} ==========`);
  console.log(`Quantidade de registros: ${registros.length}`);

  if (registros.length === 0) {
    console.log('Nenhum registro encontrado.');
    return;
  }

  console.table(registros);

  const camposTexto = [
    'Nome do paciente',
    'Nome da mãe',
    'Município',
    'Bairro',
    'NM_PACIENT',
    'NM_MAE',
    'MUNICIP',
    'BAIRRO'
  ];

  console.log(
    'Acentuação identificada:',
    verificarAcentos(registros, camposTexto) ? 'SIM' : 'NÃO'
  );
}

async function verificarArquivo(caminho) {
  try {
    const dados = await fs.readFile(caminho);

    if (dados.length === 0) {
      console.log(`Arquivo vazio: ${path.basename(caminho)}`);
      return false;
    }

    return true;
  } catch (erro) {
    console.error(
      `Não foi possível acessar ${path.basename(caminho)}:`,
      erro.message
    );

    return false;
  }
}

async function lerXlsxExcelJS(caminho) {
  const workbook = new ExcelJS.Workbook();

  await workbook.xlsx.readFile(caminho);

  const worksheet = workbook.worksheets[0];

  if (!worksheet) {
    return [];
  }

  const linhas = [];
  let cabecalho = [];

  worksheet.eachRow((row, numero) => {
    const valores = row.values.slice(1);

    if (numero === 1) {
      cabecalho = valores.map((valor) => String(valor ?? ''));
      return;
    }

    const registro = {};

    cabecalho.forEach((campo, indice) => {
      registro[campo] = valores[indice] ?? null;
    });

    if (Object.values(registro).some(
      (valor) => valor !== null && valor !== ''
    )) {
      linhas.push(registro);
    }
  });

  return linhas;
}

async function lerXlsxSheetJS(caminho) {
  const workbook = XLSX.readFile(caminho, {
    cellDates: true
  });

  const primeiraPlanilha = workbook.SheetNames[0];

  if (!primeiraPlanilha) {
    return [];
  }

  const worksheet = workbook.Sheets[primeiraPlanilha];

  return XLSX.utils.sheet_to_json(worksheet, {
    defval: null,
    raw: true
  });
}

async function lerDbf(caminho) {
  const arquivo = await DBFFile.open(caminho);

  console.log('\nCampos encontrados no DBF:');
  console.table(arquivo.fields);

  return await arquivo.readRecords(100000);
}

async function executarLeitura(nome, funcao) {
  const caminho = path.join(pastaAmostras, nome);

  console.log(`\n\nTestando: ${nome}`);

  if (!(await verificarArquivo(caminho))) {
    return null;
  }

  try {
    const inicio = performance.now();
    const registros = await funcao(caminho);
    const fim = performance.now();

    exibirResultado(nome, registros);

    console.log(
      `Tempo de leitura: ${(fim - inicio).toFixed(2)} ms`
    );

    return registros;
  } catch (erro) {
    console.error(
      `Falha controlada na leitura de ${nome}: ${erro.message}`
    );

    return null;
  }
}

async function main() {
  console.log('========================================');
  console.log(' PROTÓTIPO DE LEITURA XLSX E DBF - SINAN');
  console.log(' PROJETO VIGIA ARBOVIROSES');
  console.log('========================================');

  const excelJS = await executarLeitura(
    'notificacoes.xlsx',
    lerXlsxExcelJS
  );

  const sheetJS = await executarLeitura(
    'notificacoes.xlsx',
    lerXlsxSheetJS
  );

  const dbf = await executarLeitura(
    'notificacoes.dbf',
    lerDbf
  );

  console.log('\n========== COMPARAÇÃO XLSX ==========');

  if (excelJS !== null && sheetJS !== null) {
    console.log('ExcelJS:', excelJS.length, 'registros');
    console.log('SheetJS:', sheetJS.length, 'registros');

    console.log(
      'Mesma quantidade de registros:',
      excelJS.length === sheetJS.length ? 'SIM' : 'NÃO'
    );

    console.log(
      'ExcelJS preservou acentos:',
      verificarAcentos(
        excelJS,
        ['Nome do paciente', 'Nome da mãe']
      ) ? 'SIM' : 'NÃO'
    );

    console.log(
      'SheetJS preservou acentos:',
      verificarAcentos(
        sheetJS,
        ['Nome do paciente', 'Nome da mãe']
      ) ? 'SIM' : 'NÃO'
    );
  } else {
    console.log('Não foi possível comparar as bibliotecas.');
  }

  console.log('\n========== TESTES DE ARQUIVOS ==========');

  await executarLeitura('vazio.xlsx', lerXlsxExcelJS);
  await executarLeitura('vazio.dbf', lerDbf);
  await executarLeitura('invalido.xlsx', lerXlsxExcelJS);
  await executarLeitura('invalido.dbf', lerDbf);

  console.log('\n========== RESULTADO DBF ==========');

  if (dbf !== null) {
    console.log(`DBF: ${dbf.length} registros lidos.`);

    console.log(
      'Acentuação preservada:',
      verificarAcentos(
        dbf,
        ['NM_PACIENT', 'NM_MAE', 'MUNICIP', 'BAIRRO']
      ) ? 'SIM' : 'NÃO'
    );
  }

  console.log('\nProtótipo finalizado.');
}

main().catch((erro) => {
  console.error('Erro inesperado:', erro);
  process.exitCode = 1;
});
