
import { unlink } from 'node:fs/promises';
import { lerArquivo } from '../services/leitorArquivoService.js';

export async function importarArquivo(req, res) {
    if (!req.file) {
        return res.status(400).json({
            success: false,
            message: 'Nenhum arquivo foi enviado.',
        });
    }

    const caminho = req.file.path;

    try {
        const formato = req.file.originalname
            .split('.')
            .pop()
            .toLowerCase();

        const resultado = await lerArquivo(caminho, formato);

        return res.status(200).json({
            success: true,
            message: 'Arquivo lido com sucesso.',
            arquivo: req.file.originalname,
            ...resultado,
        });
    } catch (erro) {
        console.error('Erro na importação:', erro.message);

        return res.status(422).json({
            success: false,
            message: erro.message || 'Não foi possível processar o arquivo.',
        });
    } finally {
        try {
            await unlink(caminho);
        } catch (erro) {
            console.error('Erro ao remover arquivo temporário:', erro.message);
        }
    }
}
