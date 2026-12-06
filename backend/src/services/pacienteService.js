import { validarDadosPaciente } from './pacienteValidacao.js';

export class ConflitoPaciente extends Error {
    constructor(erros) {
        super(Object.values(erros)[0]);
        this.name = 'ConflitoPaciente';
        this.erros = erros;
    }
}

const MENSAGEM_CPF = 'Já existe um paciente cadastrado com este CPF.';
const MENSAGEM_CNS = 'Já existe um paciente cadastrado com este CNS.';

// A restrição UNIQUE do MySQL cobre a corrida entre duas requisições
// simultâneas que passariam pela checagem prévia.
function traduzirDuplicidade(erro) {
    if (erro?.code !== 'ER_DUP_ENTRY') return erro;

    const detalhe = String(erro.sqlMessage ?? erro.message ?? '');
    return detalhe.includes('cartao_sus')
        ? new ConflitoPaciente({ cartao_sus: MENSAGEM_CNS })
        : new ConflitoPaciente({ cpf: MENSAGEM_CPF });
}

/**
 * Regras de negócio de pacientes. Recebe o repositório por parâmetro,
 * o que permite testar sem MySQL.
 */
export function criarPacienteService(repositorio, opcoes = {}) {
    async function garantirUnicidade(dados, excetoId) {
        const erros = {};

        if (
            dados.cpf &&
            (await repositorio.buscarPacientePorCpf(dados.cpf, excetoId))
        ) {
            erros.cpf = MENSAGEM_CPF;
        }
        if (
            dados.cartao_sus &&
            (await repositorio.buscarPacientePorCns(dados.cartao_sus, excetoId))
        ) {
            erros.cartao_sus = MENSAGEM_CNS;
        }

        if (Object.keys(erros).length > 0) throw new ConflitoPaciente(erros);
    }

    return {
        async atualizar(id, corpo) {
            const dados = validarDadosPaciente(corpo, opcoes);
            await garantirUnicidade(dados, id);
            try {
                return await repositorio.atualizarPaciente(id, dados);
            } catch (erro) {
                throw traduzirDuplicidade(erro);
            }
        },

        async cadastrar(corpo) {
            const dados = validarDadosPaciente(corpo, opcoes);
            await garantirUnicidade(dados);

            try {
                return await repositorio.criarPaciente(dados);
            } catch (erro) {
                throw traduzirDuplicidade(erro);
            }
        },
    };
}
