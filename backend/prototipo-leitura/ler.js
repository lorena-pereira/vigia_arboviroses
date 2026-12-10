// Protótipo 6.5.2 - lê .xlsx e .dbf com mais de uma biblioteca e compara.
// Uso: npm start [arquivo...]   (sem argumentos, usa as amostras em ./amostras)
import { existsSync, statSync } from 'node:fs';

const DIR = new URL('./amostras/', import.meta.url).pathname;

// ---------- leitores ----------
async function xlsxExcelJS(caminho) {
    const { default: ExcelJS } = await import('exceljs');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(caminho);
    const ws = wb.worksheets[0];
    if (!ws) throw new Error('planilha sem abas');
    const cab = [];
    ws.getRow(1).eachCell((c, i) => (cab[i] = String(c.value)));
    const linhas = [];
    ws.eachRow((row, n) => {
        if (n === 1) return;
        const o = {};
        cab.forEach((h, i) => h && (o[h] = row.getCell(i).value));
        linhas.push(o);
    });
    return linhas;
}

async function xlsxSheetJS(caminho) {
    const XLSX = (await import('xlsx')).default ?? (await import('xlsx'));
    const wb = XLSX.readFile(caminho, { cellDates: true });
    const ws = wb.Sheets[wb.SheetNames[0]];
    if (!ws) throw new Error('planilha sem abas');
    return XLSX.utils.sheet_to_json(ws, { defval: null });
}

async function dbfDbffile(caminho) {
    const { DBFFile } = await import('dbffile');
    const dbf = await DBFFile.open(caminho, { encoding: 'latin1' });
    return dbf.readRecords(dbf.recordCount || 0);
}

async function dbfShapefile(caminho) {
    const shp = await import('shapefile');
    const fonte = await (shp.openDbf ?? shp.default.openDbf)(caminho, { encoding: 'windows-1252' });
    const linhas = [];
    for (;;) {
        const r = await fonte.read();
        if (r.done) break;
        linhas.push(r.value);
    }
    return linhas;
}

export const LEITORES = {
    xlsx: { exceljs: xlsxExcelJS, sheetjs: xlsxSheetJS },
    dbf: { dbffile: dbfDbffile, shapefile: dbfShapefile },
};

// ---------- checagens ----------
const norm = (s) => String(s ?? '').normalize('NFC').trim().toLowerCase();
const campo = (linha, nome) => {
    const k = Object.keys(linha).find((x) => x.toUpperCase() === nome);
    return k ? linha[k] : undefined;
};

export function checar(linhas) {
    const r = { linhas: linhas.length };
    // acentos: aceita João / JOÃO / joão (compara em minúsculas, NFC)
    r.acentos = linhas.some((l) => norm(campo(l, 'NOME')) === 'joão da silva');
    r.acentosMaiusc = linhas.some((l) => norm(campo(l, 'NOME')) === 'maria conceição');
    r.mojibake = linhas.some((l) => /Ã|Â|�/.test(JSON.stringify(l)));
    const d = campo(linhas[0] ?? {}, 'DT_NOTIF');
    r.data = d instanceof Date ? 'Date' : d === undefined ? 'n/a' : typeof d;
    const i = campo(linhas[0] ?? {}, 'IDADE');
    r.idade = i === undefined ? 'n/a' : typeof i;
    return r;
}

// ---------- execução ----------
export async function lerArquivo(formato, lib, caminho) {
    if (!existsSync(caminho)) throw new Error('arquivo não encontrado: ' + caminho);
    if (statSync(caminho).size === 0) throw new Error('arquivo vazio (0 bytes)');
    const linhas = await LEITORES[formato][lib](caminho);
    return linhas;
}

async function main() {
    const alvo = process.argv.slice(2);
    const casos = alvo.length
        ? alvo.map((f) => [f.toLowerCase().endsWith('.dbf') ? 'dbf' : 'xlsx', f])
        : ['exemplo', 'vazio', 'invalido'].flatMap((n) => [
              ['xlsx', DIR + n + '.xlsx'],
              ['dbf', DIR + n + '.dbf'],
          ]);
    const resumo = [];
    for (const [formato, caminho] of casos) {
        for (const lib of Object.keys(LEITORES[formato])) {
            const rotulo = `${formato}/${lib} <- ${caminho.split('/').pop()}`;
            try {
                const linhas = await lerArquivo(formato, lib, caminho);
                if (linhas.length === 0) console.log(`\n[${rotulo}] lido, mas sem linhas de dados`);
                else console.log(`\n[${rotulo}] ${linhas.length} linha(s):`), console.table(linhas);
                resumo.push({ caso: rotulo, resultado: 'OK', ...checar(linhas) });
            } catch (e) {
                console.log(`\n[${rotulo}] ERRO tratado: ${e.message}`);
                resumo.push({ caso: rotulo, resultado: 'ERRO: ' + e.message.slice(0, 50) });
            }
        }
    }
    console.log('\n===== RESUMO DA COMPARAÇÃO =====');
    console.table(resumo);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
