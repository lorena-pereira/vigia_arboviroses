// Protótipo 6.5.2: comparação de leitores XLSX e DBF.

import {
  existsSync,
  statSync,
  openSync,
  readSync,
  closeSync
} from 'node:fs';

import { Buffer } from 'node:buffer';
import { console } from 'node:console';
import process from 'node:process';
import { URL, fileURLToPath } from 'node:url';
import path from 'node:path';

const DIR = fileURLToPath(new URL('../amostras/', import.meta.url));

const DBF_ENCODING = 'windows-1252';

// LEITURA XLSX COM EXCELJS

async function xlsxExcelJS(file) {
  const { default: ExcelJS } = await import('exceljs');

  const wb = new ExcelJS.Workbook();

  await wb.xlsx.readFile(file);

  const ws = wb.worksheets[0];

  if (!ws) {
    throw new Error('planilha sem abas');
  }

  const headers = [];

  ws.getRow(1).eachCell((cell, col) => {
    headers[col] = String(cell.value);
  });

  const rows = [];

  ws.eachRow((row, number) => {
    if (number === 1) return;

    const item = {};

    headers.forEach((header, col) => {
      if (header) {
        item[header] = row.getCell(col).value ?? null;
      }
    });

    rows.push(item);
  });

  return rows;
}

// LEITURA XLSX COM SHEETJS

async function xlsxSheetJS(file) {
  const imported = await import('xlsx');

  const XLSX = imported.default ?? imported;

  const workbook = XLSX.readFile(file, {
    cellDates: true
  });

  const sheet = workbook.Sheets[
    workbook.SheetNames[0]
  ];

  if (!sheet) {
    throw new Error('planilha sem abas');
  }

  return XLSX.utils.sheet_to_json(sheet, {
    defval: null,
    raw: true,
    dateNF: 'yyyy-mm-dd'
  });
}

// LEITURA DBF COM DBFFILE

async function dbfDbffile(file) {
  const { DBFFile } = await import('dbffile');

  const dbf = await DBFFile.open(file, {
    encoding: DBF_ENCODING
  });

  return dbf.readRecords(dbf.recordCount);
}

// LEITURA DBF COM SHAPEFILE

async function dbfShapefile(file) {
  const imported = await import('shapefile');

  const openDbf =
    imported.openDbf ?? imported.default?.openDbf;

  if (!openDbf) {
    throw new Error(
      'a biblioteca shapefile não disponibilizou openDbf'
    );
  }

  const source = await openDbf(file, {
    encoding: DBF_ENCODING
  });

  const rows = [];

  for (;;) {
    const result = await source.read();

    if (result.done) break;

    rows.push(result.value);
  }

  return rows;
}

// BIBLIOTECAS COMPARADAS

export const LEITORES = {
  xlsx: {
    exceljs: xlsxExcelJS,
    sheetjs: xlsxSheetJS
  },

  dbf: {
    dbffile: dbfDbffile,
    shapefile: dbfShapefile
  }
};

// VALIDAÇÃO DOS ARQUIVOS

function validarArquivo(formato, file) {
  if (!existsSync(file)) {
    throw new Error(`arquivo não encontrado: ${file}`);
  }

  if (statSync(file).size === 0) {
    throw new Error('arquivo vazio (0 bytes)');
  }

  const header = Buffer.alloc(4);

  const fd = openSync(file, 'r');

  try {
    readSync(fd, header, 0, header.length, 0);
  } finally {
    closeSync(fd);
  }

  if (
    formato === 'xlsx' &&
    !(header[0] === 0x50 && header[1] === 0x4b)
  ) {
    throw new Error(
      'arquivo inválido: conteúdo não corresponde a XLSX'
    );
  }

  if (
    formato === 'dbf' &&
    ![
      0x02, 0x03, 0x30, 0x31, 0x32,
      0x43, 0x63, 0x83, 0x8b, 0xcb, 0xf5
    ].includes(header[0])
  ) {
    throw new Error(
      'arquivo inválido: assinatura DBF não reconhecida'
    );
  }
}

// FUNÇÃO PRINCIPAL DE LEITURA

export async function lerArquivo(
  formato,
  biblioteca,
  file
) {
  if (!LEITORES[formato]?.[biblioteca]) {
    throw new Error(
      `leitor não suportado: ${formato}/${biblioteca}`
    );
  }

  validarArquivo(formato, file);

  return LEITORES[formato][biblioteca](file);
}

// RESUMO DOS RESULTADOS

export function resumir(rows) {
  const first = rows[0] ?? {};

  const values = Object.values(first);

  const name =
    rows
      .map((row) => row.NOME ?? row.nome ?? '')
      .find(Boolean) ?? '';

  const date = first.DT_NOTIF ?? first.dt_notif ?? null;

  const age = first.IDADE ?? first.idade ?? null;

  return {
    linhas: rows.length,

    tipoNome: typeof name,

    tipoIdade:
      age == null ? 'null/vazio' : typeof age,

    tipoData:
      date instanceof Date
        ? 'Date'
        : date == null
          ? 'null/vazio'
          : typeof date,

    acentoJoao: rows.some(
      (row) =>
        String(row.NOME ?? row.nome ?? '')
          .normalize('NFC')
          .toLowerCase() === 'joão da silva'
    ),

    acentoMaria: rows.some(
      (row) =>
        String(row.NOME ?? row.nome ?? '')
          .normalize('NFC')
          .toLowerCase() === 'maria conceição'
    ),

    campoVazio: rows.some((row) =>
      Object.values(row).some(
        (value) => value == null || value === ''
      )
    ),

    mojibake: /Ã|Â|�/.test(JSON.stringify(values))
  };
}

// EXECUÇÃO DOS TESTES DE LEITURA

async function main() {
  const args = process.argv.slice(2);

  const cases = args.length
    ? args.map((file) => [
        file.toLowerCase().endsWith('.dbf')
          ? 'dbf'
          : 'xlsx',
        file
      ])
    : ['exemplo', 'sem-registros', 'vazio', 'invalido']
        .flatMap((name) => [
          ['xlsx', path.join(DIR, `${name}.xlsx`)],
          ['dbf', path.join(DIR, `${name}.dbf`)]
        ]);

  const report = [];

  for (const [format, file] of cases) {
    for (const library of Object.keys(LEITORES[format])) {
      const label =
        `${format}/${library} — ${path.basename(file)}`;

      try {
        const rows = await lerArquivo(
          format,
          library,
          file
        );

        const result = resumir(rows);

        console.log(`\n[${label}]`);

        console.table(rows);

        report.push({
          caso: label,
          resultado: 'OK',
          ...result
        });
      } catch (error) {
        console.log(
          `\n[${label}] ERRO tratado: ${error.message}`
        );

        report.push({
          caso: label,
          resultado: `ERRO: ${error.message}`
        });
      }
    }
  }

  console.log('\n===== RESUMO DA COMPARAÇÃO =====');

  console.table(report);

  console.log(
    `Encoding DBF configurado: ${DBF_ENCODING}`
  );
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    fileURLToPath(import.meta.url)
) {
  await main();
}
