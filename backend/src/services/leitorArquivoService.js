
import { existsSync, statSync, openSync, readSync, closeSync } from 'node:fs';
import path from 'node:path';

const ASSINATURAS_DBF = [
    0x02, 0x03, 0x30, 0x31, 0x32,
    0x43, 0x63, 0x83, 0x8b, 0xcb, 0xf5,
];

function validarArquivo(caminho, formato) {
    if (!existsSync(caminho)) {
        throw new Error('Arquivo não encontrado.');
    }

    if (statSync(caminho).size === 0) {
        throw new Error('O arquivo enviado está vazio.');
    }

    const fd = openSync(caminho, 'r');
    const cabecalho = Buffer.alloc(4);

    try {
        readSync(fd, cabecalho, 0, 4, 0);
    } finally {
        closeSync(fd);
    }

    if (
        formato === 'xlsx' &&
        !(cabecalho[0] === 0x50 && cabecalho[1] === 0x4b)
    ) {
        throw new Error('O conteúdo enviado não corresponde a um XLSX válido.');
    }

    if (
        formato === 'dbf' &&
        !ASSINATURAS_DBF.includes(cabecalho[0])
    ) {
        throw new Error('O conteúdo enviado não corresponde a um DBF válido.');
    }
}

function normalizarValor(valor) {
    if (valor instanceof Date) {
        return valor.toISOString();
    }

    if (valor && typeof valor === 'object') {
        if (Array.isArray(valor)) {
            return valor.map(normalizarValor);
        }

        if ('text' in valor) {
            return valor.text;
        }

        return Object.fromEntries(
            Object.entries(valor).map(([chave, item]) => [
                chave,
                normalizarValor(item),
            ])
        );
    }

    return valor ?? null;
}

function normalizarRegistro(registro) {
    return Object.fromEntries(
        Object.entries(registro).map(([campo, valor]) => [
            campo.trim(),
            normalizarValor(valor),
        ])
    );
}

async function lerXLSX(caminho) {
    const ExcelJS = (await import('exceljs')).default;

    const workbook = new ExcelJS.Workbook();

    await workbook.xlsx.readFile(caminho);

    const planilha = workbook.worksheets[0];

    if (!planilha) {
        throw new Error('O arquivo XLSX não possui planilhas.');
    }

    const cabecalho = planilha.getRow(1);

    const colunas = [];

    cabecalho.eachCell((celula, numeroColuna) => {
        const nome = String(celula.value ?? '').trim();

        if (nome) {
            colunas[numeroColuna] = nome;
        }
    });

    if (!colunas.some(Boolean)) {
        throw new Error('A planilha não possui cabeçalhos.');
    }

    const registros = [];

    planilha.eachRow((linha, numeroLinha) => {
        if (numeroLinha === 1) return;

        const registro = {};

        colunas.forEach((coluna, indice) => {
            if (coluna) {
                registro[coluna] = linha.getCell(indice).value ?? null;
            }
        });

        const possuiDados = Object.values(registro).some(
            (valor) => valor !== null && valor !== ''
        );

        if (possuiDados) {
            registros.push(normalizarRegistro(registro));
        }
    });

    return registros;
}

async function lerDBF(caminho) {
    const { DBFFile } = await import('dbffile');

    const arquivo = await DBFFile.open(caminho, {
        encoding: 'windows-1252',
    });

    const registros = await arquivo.readRecords(arquivo.recordCount);

    return registros.map(normalizarRegistro);
}

export async function lerArquivo(caminho, formato) {
    const extensao = path.extname(caminho).toLowerCase();

    if (!['xlsx', 'dbf'].includes(formato)) {
        throw new Error('Formato não suportado.');
    }

    if (extensao !== `.${formato}`) {
        throw new Error('A extensão do arquivo não corresponde ao formato.');
    }

    validarArquivo(caminho, formato);

    let registros;

    if (formato === 'xlsx') {
        registros = await lerXLSX(caminho);
    } else {
        registros = await lerDBF(caminho);
    }

    return {
        formato,
        totalRegistros: registros.length,
        registros,
    };
}
