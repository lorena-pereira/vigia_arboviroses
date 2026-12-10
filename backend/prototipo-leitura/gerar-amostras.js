// Gera amostras FICTÍCIAS: amostras/exemplo.xlsx, amostras/exemplo.dbf,
// amostras/vazio.xlsx, amostras/vazio.dbf e amostras/invalido.xlsx/.dbf
import { mkdirSync, writeFileSync } from 'node:fs';
// exceljs é carregado só quando necessário

const DIR = new URL('./amostras/', import.meta.url).pathname;
mkdirSync(DIR, { recursive: true });

export const LINHAS = [
    { nome: 'João da Silva', municipio: 'Vitória da Conquista', agravo: 'Dengue', data: '2026-03-15', idade: 34 },
    { nome: 'MARIA CONCEIÇÃO', municipio: 'Itapetinga', agravo: 'Chikungunya', data: '2026-04-02', idade: 58 },
    { nome: 'josé ávila', municipio: 'Brumado', agravo: 'Zika', data: '2026-05-20', idade: 7 },
    { nome: 'Ângela Müller', municipio: 'Poções', agravo: 'Dengue', data: '2026-06-01', idade: 41 },
];

// ---- XLSX ----
async function xlsx(arquivo, linhas) {
    const { default: ExcelJS } = await import('exceljs');
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Notificacoes');
    ws.columns = [
        { header: 'NOME', key: 'nome' },
        { header: 'MUNICIPIO', key: 'municipio' },
        { header: 'AGRAVO', key: 'agravo' },
        { header: 'DT_NOTIF', key: 'data', style: { numFmt: 'dd/mm/yyyy' } },
        { header: 'IDADE', key: 'idade' },
    ];
    for (const l of linhas) ws.addRow({ ...l, data: new Date(l.data + 'T00:00:00Z') });
    await wb.xlsx.writeFile(DIR + arquivo);
}

// ---- DBF (dBase III, escrito à mão, encoding Windows-1252 / latin1) ----
const CAMPOS = [
    ['NOME', 'C', 30, 0],
    ['MUNICIPIO', 'C', 30, 0],
    ['AGRAVO', 'C', 15, 0],
    ['DT_NOTIF', 'D', 8, 0],
    ['IDADE', 'N', 3, 0],
];

function dbf(arquivo, linhas) {
    const recLen = 1 + CAMPOS.reduce((s, c) => s + c[2], 0);
    const headerLen = 32 + CAMPOS.length * 32 + 1;
    const buf = Buffer.alloc(headerLen + linhas.length * recLen + 1);
    buf[0] = 0x03;
    buf[1] = 126; buf[2] = 12; buf[3] = 9; // data da última atualização (AA MM DD)
    buf.writeUInt32LE(linhas.length, 4);
    buf.writeUInt16LE(headerLen, 8);
    buf.writeUInt16LE(recLen, 10);
    buf[29] = 0x03; // language driver: Windows ANSI (1252)
    CAMPOS.forEach(([nome, tipo, tam, dec], i) => {
        const o = 32 + i * 32;
        buf.write(nome, o, 'ascii');
        buf.write(tipo, o + 11, 'ascii');
        buf[o + 16] = tam;
        buf[o + 17] = dec;
    });
    buf[headerLen - 1] = 0x0d;
    linhas.forEach((l, r) => {
        let o = headerLen + r * recLen;
        buf[o++] = 0x20; // registro ativo
        const vals = [
            l.nome.padEnd(30), l.municipio.padEnd(30), l.agravo.padEnd(15),
            l.data.replaceAll('-', ''), String(l.idade).padStart(3),
        ];
        vals.forEach((v, i) => {
            buf.write(v, o, CAMPOS[i][2], 'latin1');
            o += CAMPOS[i][2];
        });
    });
    buf[buf.length - 1] = 0x1a;
    writeFileSync(DIR + arquivo, buf);
}

await xlsx('exemplo.xlsx', LINHAS);
await xlsx('vazio.xlsx', []);
dbf('exemplo.dbf', LINHAS);
dbf('vazio.dbf', []);
writeFileSync(DIR + 'invalido.xlsx', 'isto nao e um xlsx');
writeFileSync(DIR + 'invalido.dbf', 'isto nao e um dbf');
console.log('Amostras geradas em', DIR);
