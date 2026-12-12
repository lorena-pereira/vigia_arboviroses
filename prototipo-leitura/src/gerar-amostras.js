// Gera exclusivamente dados fictícios para validar a leitura XLSX/DBF.

import { mkdirSync, writeFileSync } from 'node:fs';

import { Buffer } from 'node:buffer';
import { console } from 'node:console';
import { URL, fileURLToPath } from 'node:url';
import path from 'node:path';

const DIR = fileURLToPath(new URL('../amostras/', import.meta.url));

mkdirSync(DIR, { recursive: true });

export const LINHAS = [
  {
    nome: 'João da Silva',
    municipio: 'Vitória da Conquista',
    agravo: 'Dengue',
    data: '2026-03-15',
    idade: 34
  },
  {
    nome: 'MARIA CONCEIÇÃO',
    municipio: 'Itapetinga',
    agravo: 'Chikungunya',
    data: '2026-04-02',
    idade: 58
  },
  {
    nome: 'josé ávila',
    municipio: 'Brumado',
    agravo: 'Zika',
    data: '2026-05-20',
    idade: 7
  },
  {
    nome: 'Ângela Müller',
    municipio: 'Poções',
    agravo: 'Dengue',
    data: '2026-06-01',
    idade: 41
  },
  {
    nome: '',
    municipio: 'Barra do Choça',
    agravo: 'Dengue',
    data: '',
    idade: null
  }
];

async function gerarXlsx(nome, linhas) {
  const { default: ExcelJS } = await import('exceljs');

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Notificacoes');

  ws.columns = [
    { header: 'NOME', key: 'nome', width: 30 },
    { header: 'MUNICIPIO', key: 'municipio', width: 30 },
    { header: 'AGRAVO', key: 'agravo', width: 18 },
    {
      header: 'DT_NOTIF',
      key: 'data',
      style: { numFmt: 'dd/mm/yyyy' }
    },
    { header: 'IDADE', key: 'idade' }
  ];

  for (const linha of linhas) {
    ws.addRow({
      ...linha,
      data: linha.data
        ? new Date(`${linha.data}T00:00:00.000Z`)
        : null
    });
  }

  await wb.xlsx.writeFile(path.join(DIR, nome));
}

// DBF dBase III: campos de texto em Windows-1252 (CP1252).

const CAMPOS = [
  ['NOME', 'C', 30],
  ['MUNICIPIO', 'C', 30],
  ['AGRAVO', 'C', 15],
  ['DT_NOTIF', 'D', 8],
  ['IDADE', 'N', 3]
];

function gerarDbf(nome, linhas) {
  const recLen =
    1 + CAMPOS.reduce((soma, campo) => soma + campo[2], 0);

  const headerLen = 32 + CAMPOS.length * 32 + 1;

  const buf = Buffer.alloc(
    headerLen + linhas.length * recLen + 1
  );

  buf[0] = 0x03;
  buf[1] = 126;
  buf[2] = 12;
  buf[3] = 12;

  buf.writeUInt32LE(linhas.length, 4);
  buf.writeUInt16LE(headerLen, 8);
  buf.writeUInt16LE(recLen, 10);

  // Language driver: Windows ANSI / CP1252.
  buf[29] = 0x03;

  CAMPOS.forEach(([campo, tipo, tamanho], i) => {
    const offset = 32 + i * 32;

    buf.write(campo, offset, 'ascii');
    buf.write(tipo, offset + 11, 'ascii');
    buf[offset + 16] = tamanho;
  });

  buf[headerLen - 1] = 0x0d;

  linhas.forEach((linha, indice) => {
    let offset = headerLen + indice * recLen;

    buf[offset++] = 0x20;

    const valores = [
      String(linha.nome ?? '').padEnd(30),
      String(linha.municipio ?? '').padEnd(30),
      String(linha.agravo ?? '').padEnd(15),
      linha.data ? linha.data.replaceAll('-', '') : '        ',
      linha.idade == null
        ? '   '
        : String(linha.idade).padStart(3)
    ];

    valores.forEach((valor, i) => {
      buf.write(valor, offset, CAMPOS[i][2], 'latin1');
      offset += CAMPOS[i][2];
    });
  });

  buf[buf.length - 1] = 0x1a;

  writeFileSync(path.join(DIR, nome), buf);
}

// Geração das amostras válidas.

await gerarXlsx('exemplo.xlsx', LINHAS);
await gerarXlsx('sem-registros.xlsx', []);

gerarDbf('exemplo.dbf', LINHAS);
gerarDbf('sem-registros.dbf', []);

// Arquivos vazios.

writeFileSync(path.join(DIR, 'vazio.xlsx'), Buffer.alloc(0));
writeFileSync(path.join(DIR, 'vazio.dbf'), Buffer.alloc(0));

// Arquivos inválidos.

writeFileSync(
  path.join(DIR, 'invalido.xlsx'),
  'conteudo que nao e um arquivo XLSX'
);

writeFileSync(
  path.join(DIR, 'invalido.dbf'),
  'conteudo que nao e um arquivo DBF'
);

console.log(`Amostras fictícias geradas em ${DIR}`);
