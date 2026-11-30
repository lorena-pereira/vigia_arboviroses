/* global URL, performance */
import express from 'express';
import {
    atualizarPaciente,
    buscarPaciente,
    cadastrarPaciente,
} from '../controllers/pacienteController.js';

const router = express.Router();

router.post('/api/pacientes', cadastrarPaciente);
router.get('/api/pacientes/:id', buscarPaciente);
router.put('/api/pacientes/:id', atualizarPaciente);

export default router;
