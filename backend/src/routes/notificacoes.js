import { Router } from 'express';
import {
    buscarNotificacao,
    listarReferencias,
    salvarNotificacao,
    versaoNotificacao,
    listarNotificacoes,
} from '../repositories/notificacaoRepository.js';

import {
    DadosNotificacaoInvalidos,
    dataValida,
    inteiroPositivo,
    validarDadosNotificacao,
} from '../services/dadosNotificacao.js';

const router = Router();

function parametroInteiro(valor, padrao) {
    if (valor === undefined) return padrao;
    return typeof valor === 'string' && /^\d+$/.test(valor)
        ? Number(valor)
        : NaN;
}

function erroInterno(res, operacao, erro) {
    console.error(`Erro ao ${operacao} notificação:`, erro.code ?? erro.name);
    return res
        .status(500)
        .json({ success: false, message: 'Erro interno no servidor.' });
}

async function salvar(req, res, id) {
    try {
        const dados = validarDadosNotificacao(req.body, id !== undefined);
        const resultado = await salvarNotificacao(
            dados,
            req.session.usuario,
            id,
            req.get('If-Match')
        );

        if (resultado.semPermissao) {
            return res.status(403).json({
                authenticated: true,
                message: 'Acesso negado para este perfil.',
            });
        }
        if (resultado.inexistente) return notificacaoInexistente(res);
        if (resultado.desatualizada) {
            return res.status(412).json({
                success: false,
                message:
                    'Esta ficha foi alterada desde a abertura. Confira suas anotações e reabra o caso antes de salvar.',
            });
        }
        if (resultado.referenciaInvalida) return referenciaInvalida(res);
        res.set('ETag', versaoNotificacao(resultado.notificacao));
        return res.status(id === undefined ? 201 : 200).json({
            success: true,
            notificacao: resultado.notificacao,
        });
    } catch (erro) {
        if (erro instanceof DadosNotificacaoInvalidos) {
            return res
                .status(400)
                .json({ success: false, message: erro.message });
        }
        if (erro.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Já existe uma notificação com esse número SINAN.',
            });
        }
        if (erro.code === 'ER_NO_REFERENCED_ROW_2')
            return referenciaInvalida(res);
        return erroInterno(res, 'salvar', erro);
    }
}

function notificacaoInexistente(res) {
    return res
        .status(404)
        .json({ success: false, message: 'Notificação não encontrada.' });
}

function referenciaInvalida(res) {
    return res.status(422).json({
        success: false,
        message: 'Paciente, agravo, unidade ou endereço não encontrado.',
    });
}

function idInvalido(res) {
    return res.status(400).json({
        success: false,
        message: 'Informe um ID válido de notificação.',
    });
}

router.post('/', (req, res) => salvar(req, res));

router.get('/referencias', async (_req, res) => {
    try {
        return res.json(await listarReferencias());
    } catch (erro) {
        return erroInterno(res, 'carregar referências da', erro);
    }
});

router.get('/:id', async (req, res) => {
    const id = parametroInteiro(req.params.id);
    if (!inteiroPositivo(id)) return idInvalido(res);

    try {
        const notificacao = await buscarNotificacao(id);
        if (!notificacao) return notificacaoInexistente(res);
        res.set('ETag', versaoNotificacao(notificacao));
        return res.json({ success: true, notificacao });
    } catch (erro) {
        return erroInterno(res, 'consultar', erro);
    }
});

router.patch('/:id', (req, res) => {
    const id = parametroInteiro(req.params.id);
    if (!inteiroPositivo(id)) return idInvalido(res);
    return salvar(req, res, id);
});

function validarFiltros(consulta) {
    const filtros = {};
    const limites = {
        bairro_id: [1, 4294967295],
        unidade_id: [1, 4294967295],
        agravo_id: [1, 4294967295],
        idade_min: [0, 150],
        idade_max: [0, 150],
        semana_epidemiologica: [1, 53],
        ano_epidemiologico: [1000, 9999],
    };

    for (const [campo, [minimo, maximo]] of Object.entries(limites)) {
        if (consulta[campo] === undefined) continue;
        const valor = parametroInteiro(consulta[campo]);
        if (!Number.isInteger(valor) || valor < minimo || valor > maximo) {
            throw new DadosNotificacaoInvalidos(`Filtro inválido: ${campo}.`);
        }
        filtros[campo] = valor;
    }

    for (const campo of ['data_inicio', 'data_fim']) {
        const valor = consulta[campo];
        if (valor === undefined) continue;
        if (!dataValida(valor)) {
            throw new DadosNotificacaoInvalidos(`Filtro inválido: ${campo}.`);
        }
        filtros[campo] = valor;
    }

    if (filtros.data_inicio > filtros.data_fim) {
        throw new DadosNotificacaoInvalidos(
            'A data inicial deve ser anterior ou igual à data final.'
        );
    }
    if (filtros.idade_min > filtros.idade_max) {
        throw new DadosNotificacaoInvalidos(
            'A idade mínima deve ser menor ou igual à idade máxima.'
        );
    }

    if (consulta.status !== undefined) {
        if (
            !['CONFIRMADO', 'DESCARTADO', 'SEM_CLASSIFICACAO'].includes(
                consulta.status
            )
        ) {
            throw new DadosNotificacaoInvalidos('Filtro inválido: status.');
        }
        filtros.status = consulta.status;
    }
    return filtros;
}

router.get('/', async (req, res) => {
    const pagina = parametroInteiro(req.query.pagina, 1);
    const limite = parametroInteiro(req.query.limite, 50);
    if (!inteiroPositivo(pagina) || !inteiroPositivo(limite) || limite > 100) {
        return res.status(400).json({
            success: false,
            message: 'Informe uma página positiva e um limite entre 1 e 100.',
        });
    }

    try {
        const filtros = validarFiltros(req.query);
        const resultado = await listarNotificacoes(
            limite,
            (pagina - 1) * limite,
            filtros
        );
        return res.json({ success: true, ...resultado, pagina, limite });
    } catch (erro) {
        if (erro instanceof DadosNotificacaoInvalidos) {
            return res
                .status(400)
                .json({ success: false, message: erro.message });
        }
        return erroInterno(res, 'listar', erro);
    }
});

export default router;
