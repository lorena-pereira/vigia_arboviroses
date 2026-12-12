
import multer from 'multer';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

const armazenamento = multer.diskStorage({
    destination: (_req, _file, callback) => {
        callback(null, os.tmpdir());
    },

    filename: (_req, file, callback) => {
        const extensao = path.extname(file.originalname).toLowerCase();

        callback(
            null,
            `${crypto.randomUUID()}${extensao}`
        );
    },
});

const upload = multer({
    storage: armazenamento,

    limits: {
        fileSize: 10 * 1024 * 1024,
        files: 1,
    },

    fileFilter: (_req, file, callback) => {
        const extensao = path.extname(file.originalname).toLowerCase();

        if (!['.xlsx', '.dbf'].includes(extensao)) {
            return callback(
                new Error('Formato não permitido. Envie um arquivo XLSX ou DBF.')
            );
        }

        callback(null, true);
    },
});

export function receberArquivo(req, res, next) {
    upload.single('arquivo')(req, res, (erro) => {
        if (erro instanceof multer.MulterError) {
            const mensagem =
                erro.code === 'LIMIT_FILE_SIZE'
                    ? 'O arquivo excede o limite de 10 MB.'
                    : 'Não foi possível receber o arquivo enviado.';

            return res.status(400).json({
                success: false,
                message: mensagem,
            });
        }

        if (erro) {
            return res.status(400).json({
                success: false,
                message: erro.message,
            });
        }

        next();
    });
}
