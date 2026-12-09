import { Router } from 'express';
import {
    atualizarPaciente,
    cadastrarPaciente,
    consultarPaciente,
    contarPacientes,
    listarPacientes,
} from '../controllers/pacienteController.js';

const router = Router();

router.get('/api/estatisticas/pacientes', contarPacientes);
router.post('/api/pacientes', cadastrarPaciente);
router.get('/api/pacientes', listarPacientes);
router.get('/api/pacientes/:id', consultarPaciente);
router.put('/api/pacientes/:id', atualizarPaciente);

export default router;
