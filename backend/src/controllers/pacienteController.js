import * as repositorio from '../repositories/pacienteRepository.js';
import {
    ConflitoPaciente,
    criarPacienteService,
} from '../services/pacienteService.js';
import { DadosPacienteInvalidos } from '../services/pacienteValidacao.js';

const pacientes = criarPacienteService(repositorio);

export async function cadastrarPaciente(req, res) {
    try {
        const id = await pacientes.cadastrar(req.body);
        return res.status(201).json({
            success: true,
            message: 'Paciente salvo com sucesso',
            paciente: { id },
        });
    } catch (erro) {
        if (
            erro instanceof DadosPacienteInvalidos ||
            erro instanceof ConflitoPaciente
        ) {
            const status = erro instanceof ConflitoPaciente ? 409 : 400;
            return res.status(status).json({
                success: false,
                message: erro.message,
                erros: erro.erros,
            });
        }

        console.error('Erro ao salvar paciente:', erro.code ?? erro.name);
        return res.status(500).json({
            success: false,
            message: 'Erro interno no servidor.',
        });
    }
}
