
import ExcelJS from 'exceljs';
import { DBFFile } from 'dbffile';
import fs from 'node:fs';
import path from 'node:path';

const pastaAmostras = path.resolve('amostras');

fs.mkdirSync(pastaAmostras, { recursive: true });

const notificacoes = [
  {
    NUM_NOTIF: '202600001',
    DT_NOTIF: new Date(2026, 0, 15),
    NM_PACIENT: 'João da Silva',
    DT_NASC: new Date(1995, 4, 10),
    SEXO: 'M',
    CNS: '123456789012345',
    NM_MAE: 'Maria Conceição',
    UF: 'BA',
    MUNICIP: 'Vitória da Conquista',
    BAIRRO: 'Centro',
    EXANTEMA: '2'
  },
  {
    NUM_NOTIF: '202600002',
    DT_NOTIF: new Date(2026, 1, 20),
    NM_PACIENT: 'Ana Júlia Santos',
    DT_NASC: new Date(2001, 7, 22),
    SEXO: 'F',
    CNS: '987654321098765',
    NM_MAE: 'Cláudia Santos',
    UF: 'BA',
    MUNICIP: 'Vitória da Conquista',
    BAIRRO: 'Candeias',
    EXANTEMA: '1'
  },
  {
    NUM_NOTIF: '202600003',
    DT_NOTIF: new Date(2026, 2, 5),
    NM_PACIENT: 'José Antônio',
    DT_NASC: new Date(1988, 10, 3),
    SEXO: 'M',
    CNS: '',
    NM_MAE: 'Rita de Cássia',
    UF: 'BA',
    MUNICIP: 'Barreiras',
    BAIRRO: 'Centro',
    EXANTEMA: '9'
  },
  {
    NUM_NOTIF: '202600004',
    DT_NOTIF: new Date(2026, 3, 12),
    NM_PACIENT: 'Mariana Oliveira',
    DT_NASC: new Date(2010, 5, 18),
    SEXO: 'F',
    CNS: '456789012345678',
    NM_MAE: 'Patrícia Oliveira',
    UF: 'BA',
    MUNICIP: 'Salvador',
    BAIRRO: '',
    EXANTEMA: '2'
  }
];

async function gerarXlsx() {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Notificacoes');

  worksheet.columns = [
    { header: 'Número da notificação', key: 'NUM_NOTIF', width: 22 },
    { header: 'Data da notificação', key: 'DT_NOTIF', width: 20 },
    { header: 'Nome do paciente', key: 'NM_PACIENT', width: 25 },
    { header: 'Data de nascimento', key: 'DT_NASC', width: 20 },
    { header: 'Sexo', key: 'SEXO', width: 10 },
    { header: 'Cartão SUS', key: 'CNS', width: 20 },
    { header: 'Nome da mãe', key: 'NM_MAE', width: 25 },
    { header: 'UF', key: 'UF', width: 8 },
    { header: 'Município', key: 'MUNICIP', width: 28 },
    { header: 'Bairro', key: 'BAIRRO', width: 20 },
    { header: 'Exantema', key: 'EXANTEMA', width: 12 }
  ];

  for (const registro of notificacoes) {
    worksheet.addRow(registro);
  }

  worksheet.getColumn('DT_NOTIF').numFmt = 'dd/mm/yyyy';
  worksheet.getColumn('DT_NASC').numFmt = 'dd/mm/yyyy';

  await workbook.xlsx.writeFile(
    path.join(pastaAmostras, 'notificacoes.xlsx')
  );

  // Arquivo XLSX válido, mas sem registros.
  const vazio = new ExcelJS.Workbook();
  vazio.addWorksheet('Notificacoes');

  await vazio.xlsx.writeFile(
    path.join(pastaAmostras, 'vazio.xlsx')
  );

  // Arquivo propositalmente inválido.
  fs.writeFileSync(
    path.join(pastaAmostras, 'invalido.xlsx'),
    'Este arquivo não contém uma planilha XLSX válida.'
  );

  console.log('Amostras XLSX geradas.');
}

async function gerarDbf() {
  const campos = [
    { name: 'NUM_NOTIF', type: 'C', size: 12 },
    { name: 'DT_NOTIF', type: 'D' },
    { name: 'NM_PACIENT', type: 'C', size: 60 },
    { name: 'DT_NASC', type: 'D' },
    { name: 'SEXO', type: 'C', size: 1 },
    { name: 'CNS', type: 'C', size: 15 },
    { name: 'NM_MAE', type: 'C', size: 60 },
    { name: 'UF', type: 'C', size: 2 },
    { name: 'MUNICIP', type: 'C', size: 40 },
    { name: 'BAIRRO', type: 'C', size: 40 },
    { name: 'EXANTEMA', type: 'C', size: 1 }
  ];

  const registrosDbf = notificacoes.map((registro) => ({
    ...registro
  }));

  const arquivo = path.join(
    pastaAmostras,
    'notificacoes.dbf'
  );

  const dbf = await DBFFile.create(arquivo, campos);

  await dbf.appendRecords(registrosDbf);

  // DBF válido sem registros.
  const dbfVazio = await DBFFile.create(
    path.join(pastaAmostras, 'vazio.dbf'),
    campos
  );

  // Arquivo propositalmente inválido.
  fs.writeFileSync(
    path.join(pastaAmostras, 'invalido.dbf'),
    'Este arquivo não contém uma estrutura DBF válida.'
  );

  console.log('Amostras DBF geradas.');
}

async function main() {
  try {
    await gerarXlsx();
    await gerarDbf();

    console.log('\nTodas as amostras foram geradas com sucesso.');
  } catch (erro) {
    console.error('Erro ao gerar as amostras:', erro.message);
    process.exitCode = 1;
  }
}

main();
