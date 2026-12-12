
import { Router } from 'express';

import { receberArquivo } from '../middlewares/uploadImportacao.js';

import {
    importarArquivo,
} from '../controllers/importacaoController.js';

const router = Router();

router.post('/arquivo', receberArquivo, importarArquivo);

export default router;
