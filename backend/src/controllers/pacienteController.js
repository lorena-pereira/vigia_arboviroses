import { bancoIndisponivel } from '../config/db.js';
import * as repositorio from '../repositories/pacienteRepository.js';
import {
    ConflitoPaciente,
    criarPacienteService,
} from '../services/pacienteService.js';
import { DadosPacienteInvalidos } from '../services/pacienteValidacao.js';

const pacientes = criarPacienteService(repositorio);

function inteiroPositivo(valor) {
    if (typeof valor !== 'string' || !/^\d+$/.test(valor)) return null;
    const numero = Number(valor);
    return numero > 0 && numero <= 4294967295 ? numero : null;
}

function erroHttp(res, status, message) {
    return res.status(status).json({ success: false, message });
}

function tratarErro(res, erro) {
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
    if (bancoIndisponivel(erro)) {
        return erroHttp(
            res,
            503,
            'Banco de dados temporariamente indisponível. Tente novamente em instantes.'
        );
    }
    console.error('Erro na API de pacientes:', erro.code ?? erro.name);
    return erroHttp(res, 500, 'Erro interno no servidor.');
}

export async function cadastrarPaciente(req, res) {
    try {
        const id = await pacientes.cadastrar(req.body);
        return res.status(201).json({
            success: true,
            message: 'Paciente salvo com sucesso',
            paciente: { id },
        });
    } catch (erro) {
        return tratarErro(res, erro);
    }
}

export async function listarPacientes(req, res) {
    const pagina = inteiroPositivo(req.query.pagina ?? '1');
    const limite = inteiroPositivo(req.query.limite ?? '50');
    if (!pagina || !limite || limite > 100) {
        return erroHttp(res, 400, 'Informe uma página e um limite de 1 a 100.');
    }

    const { busca = '', cpf = '', cns = '' } = req.query;
    if (
        [busca, cpf, cns].some(
            (valor) => typeof valor !== 'string' || valor.length > 150
        )
    ) {
        return erroHttp(res, 400, 'Informe um termo de busca válido.');
    }

    try {
        const resultado = await repositorio.listarPacientes({
            busca: busca.trim(),
            cpf: cpf.replace(/[.\s-]/g, ''),
            cns: cns.replace(/[.\s-]/g, ''),
            pagina,
            limite,
        });
        return res.json({ success: true, pagina, limite, ...resultado });
    } catch (erro) {
        return tratarErro(res, erro);
    }
}

export async function contarPacientes(req, res) {
    try {
        const total = await repositorio.contarPacientes();
        return res.json({ success: true, total });
    } catch (erro) {
        return tratarErro(res, erro);
    }
}

export async function consultarPaciente(req, res) {
    const id = inteiroPositivo(req.params.id);
    if (!id) return erroHttp(res, 400, 'Informe um ID de paciente válido.');
    try {
        const paciente = await repositorio.buscarPacientePorId(id);
        if (!paciente) return erroHttp(res, 404, 'Paciente não encontrado.');
        return res.json({ success: true, paciente });
    } catch (erro) {
        return tratarErro(res, erro);
    }
}

export async function atualizarPaciente(req, res) {
    const id = inteiroPositivo(req.params.id);
    if (!id) return erroHttp(res, 400, 'Informe um ID de paciente válido.');
    try {
        const atualizado = await pacientes.atualizar(id, req.body);
        if (!atualizado) return erroHttp(res, 404, 'Paciente não encontrado.');
        return res.json({ success: true, paciente: { id } });
    } catch (erro) {
        return tratarErro(res, erro);
    }
}
