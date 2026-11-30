/* global URL, performance */
import * as pacienteRepository from '../repositories/pacienteRepository.js';
import {
    ConflitoPaciente,
    criarPacienteService,
} from '../services/pacienteService.js';
import { DadosPacienteInvalidos } from '../services/pacienteValidacao.js';

const service = criarPacienteService(pacienteRepository);

function idDaRota(req) {
    return /^\d+$/.test(req.params.id) ? Number(req.params.id) : NaN;
}

function idInvalido(res) {
    return res
        .status(400)
        .json({ success: false, message: 'Identificador de paciente inválido.' });
}

function naoEncontrado(res) {
    return res
        .status(404)
        .json({ success: false, message: 'Paciente não encontrado.' });
}

// Converte erros conhecidos em respostas HTTP; o resto vira 500 sem vazar
// dados pessoais no log (registra só o código do erro).
function responderErro(res, operacao, erro) {
    if (erro instanceof DadosPacienteInvalidos) {
        return res.status(400).json({
            success: false,
            message: erro.message,
            erros: erro.erros,
        });
    }
    if (erro instanceof ConflitoPaciente) {
        return res.status(409).json({
            success: false,
            message: erro.message,
            erros: erro.erros,
        });
    }

    console.error(`Erro ao ${operacao} paciente:`, erro.code ?? erro.name);
    return res
        .status(500)
        .json({ success: false, message: 'Erro interno no servidor.' });
}

export async function cadastrarPaciente(req, res) {
    try {
        const paciente = await service.cadastrar(req.body);
        return res.status(201).json({
            success: true,
            message: 'Paciente salvo com sucesso',
            paciente,
        });
    } catch (erro) {
        return responderErro(res, 'cadastrar', erro);
    }
}

export async function buscarPaciente(req, res) {
    const id = idDaRota(req);
    if (!Number.isSafeInteger(id) || id < 1) return idInvalido(res);

    try {
        const paciente = await service.buscar(id);
        if (!paciente) return naoEncontrado(res);
        return res.status(200).json({ success: true, paciente });
    } catch (erro) {
        return responderErro(res, 'buscar', erro);
    }
}

export async function atualizarPaciente(req, res) {
    const id = idDaRota(req);
    if (!Number.isSafeInteger(id) || id < 1) return idInvalido(res);

    try {
        const paciente = await service.atualizar(id, req.body);
        if (!paciente) return naoEncontrado(res);
        return res.status(200).json({
            success: true,
            message: 'Paciente atualizado com sucesso',
            paciente,
        });
    } catch (erro) {
        return responderErro(res, 'atualizar', erro);
    }
}
