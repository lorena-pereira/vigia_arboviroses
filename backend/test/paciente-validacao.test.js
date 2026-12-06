import assert from 'node:assert/strict';
import test from 'node:test';
import {
    ConflitoPaciente,
    criarPacienteService,
} from '../src/services/pacienteService.js';
import {
    DadosPacienteInvalidos,
    validarDadosPaciente,
} from '../src/services/pacienteValidacao.js';

const cadastro = {
    nome: 'Paciente de Teste',
    dataDeNascimento: '2000-01-01',
    sexo: 'F',
};

test('aceita CPF e CNS vazios e normaliza os campos do formulário', () => {
    const dados = validarDadosPaciente({
        ...cadastro,
        cpf: '',
        numeroSus: '',
        geoCampo1: '-14,85',
        geoCampo2: '-40.84',
    });
    assert.equal(dados.cpf, null);
    assert.equal(dados.cartao_sus, null);
    assert.equal(dados.sexo, 'FEMININO');
    assert.equal(dados.endereco.latitude, -14.85);
    assert.equal(dados.endereco.longitude, -40.84);
});

test('recusa documentos inválidos e data de nascimento futura', () => {
    assert.throws(
        () =>
            validarDadosPaciente(
                {
                    ...cadastro,
                    cpf: '11111111111',
                    numeroSus: '000000000000000',
                    dataDeNascimento: '2027-01-01',
                },
                { agora: new Date('2026-12-06') }
            ),
        (erro) => {
            assert.ok(erro instanceof DadosPacienteInvalidos);
            assert.deepEqual(Object.keys(erro.erros), [
                'cpf',
                'cartao_sus',
                'data_nascimento',
            ]);
            return true;
        }
    );
});

test('traduz a violação de unicidade do banco em conflito de CPF', async () => {
    const pacientes = criarPacienteService({
        buscarPacientePorCpf: async () => null,
        criarPaciente: async () => {
            throw Object.assign(new Error(), { code: 'ER_DUP_ENTRY' });
        },
    });
    await assert.rejects(
        pacientes.cadastrar({ ...cadastro, cpf: '529.982.247-25' }),
        (erro) => {
            assert.ok(erro instanceof ConflitoPaciente);
            assert.ok(erro.erros.cpf);
            return true;
        }
    );
});
