// Validação de pacientes no servidor (Subtask 9.3).
// Funções puras: não dependem de banco nem de Express.

export class DadosPacienteInvalidos extends Error {
    constructor(erros) {
        super(Object.values(erros)[0]);
        this.name = 'DadosPacienteInvalidos';
        this.erros = erros;
    }
}

const SEXOS = {
    M: 'MASCULINO',
    MASCULINO: 'MASCULINO',
    F: 'FEMININO',
    FEMININO: 'FEMININO',
    O: 'IGNORADO',
    OUTRO: 'IGNORADO',
    IGNORADO: 'IGNORADO',
};

const RACAS_CORES = {
    BRANCA: 'BRANCA',
    BRANCO: 'BRANCA',
    PRETA: 'PRETA',
    PRETO: 'PRETA',
    AMARELA: 'AMARELA',
    AMARELO: 'AMARELA',
    PARDA: 'PARDA',
    PARDO: 'PARDA',
    INDIGENA: 'INDIGENA',
    IGNORADO: 'IGNORADO',
};

const somenteDigitos = (valor) => String(valor).replace(/\D/g, '');

const semAcento = (valor) =>
    valor
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toUpperCase();

const vazio = (valor) =>
    valor === undefined ||
    valor === null ||
    (typeof valor === 'string' && valor.trim() === '');

export function validarCpf(cpf) {
    if (!/^\d{11}$/.test(cpf)) return false;
    if (/^(\d)\1{10}$/.test(cpf)) return false;

    for (const tamanho of [9, 10]) {
        let soma = 0;
        for (let i = 0; i < tamanho; i++) {
            soma += Number(cpf[i]) * (tamanho + 1 - i);
        }
        const digito = ((soma * 10) % 11) % 10;
        if (digito !== Number(cpf[tamanho])) return false;
    }
    return true;
}

export function validarCns(cns) {
    if (!/^\d{15}$/.test(cns)) return false;

    const peso = (i) => 15 - i;

    // Cartão definitivo (iniciado em 1 ou 2): derivado do PIS/PASEP.
    if (cns[0] === '1' || cns[0] === '2') {
        const pis = cns.slice(0, 11);
        let soma = 0;
        for (let i = 0; i < 11; i++) soma += Number(pis[i]) * peso(i);

        let digito = 11 - (soma % 11);
        if (digito === 11) digito = 0;

        const esperado =
            digito === 10
                ? `${pis}001${11 - ((soma + 2) % 11)}`
                : `${pis}000${digito}`;
        return cns === esperado;
    }

    // Cartão provisório (iniciado em 7, 8 ou 9): soma ponderada múltipla de 11.
    if (['7', '8', '9'].includes(cns[0])) {
        let soma = 0;
        for (let i = 0; i < 15; i++) soma += Number(cns[i]) * peso(i);
        return soma % 11 === 0;
    }

    return false;
}

export function dataValida(valor) {
    if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
        return false;
    }
    const data = new Date(`${valor}T00:00:00Z`);
    return (
        !Number.isNaN(data.getTime()) &&
        data.toISOString().slice(0, 10) === valor
    );
}

function hojeISO(agora) {
    return agora.toISOString().slice(0, 10);
}

// Primeiro valor presente entre os nomes aceitos (formulário e API).
function primeiro(corpo, nomes) {
    for (const nome of nomes) {
        if (!vazio(corpo[nome])) return corpo[nome];
    }
    return undefined;
}

function textoOpcional(valor, limite, rotulo, erros, chave) {
    if (vazio(valor)) return null;
    if (typeof valor !== 'string') {
        erros[chave] = `${rotulo} deve ser um texto.`;
        return null;
    }
    const texto = valor.trim();
    if (Array.from(texto).length > limite) {
        erros[chave] = `${rotulo} deve ter no máximo ${limite} caracteres.`;
        return null;
    }
    return texto;
}

function coordenada(valor, limite, campo, erros) {
    if (valor === undefined) return null;
    const texto = typeof valor === 'number' ? String(valor) : valor;
    if (typeof texto === 'string' && /^-?\d+(?:[.,]\d+)?$/.test(texto.trim())) {
        const numero = Number(texto.trim().replace(',', '.'));
        if (Math.abs(numero) <= limite) return numero;
    }
    erros[campo] = `Informe uma coordenada válida para ${campo}.`;
    return null;
}

/**
 * Valida e normaliza o corpo de POST /api/pacientes.
 * Retorna os dados prontos para persistir ou lança DadosPacienteInvalidos
 * com todos os erros encontrados, por campo.
 */
export function validarDadosPaciente(corpo, { agora = new Date() } = {}) {
    const erros = {};

    if (corpo === null || typeof corpo !== 'object' || Array.isArray(corpo)) {
        throw new DadosPacienteInvalidos({
            corpo: 'Envie os dados do paciente em formato JSON.',
        });
    }

    const dados = {};

    // Nome: obrigatório
    const nome = corpo.nome;
    if (typeof nome !== 'string' || nome.trim() === '') {
        erros.nome = 'O nome do paciente é obrigatório.';
    } else if (Array.from(nome.trim()).length < 3) {
        erros.nome = 'O nome deve ter pelo menos 3 caracteres.';
    } else if (Array.from(nome.trim()).length > 150) {
        erros.nome = 'O nome deve ter no máximo 150 caracteres.';
    } else {
        dados.nome = nome.trim().replace(/\s+/g, ' ');
    }

    // CPF: opcional; quando informado, precisa ser válido
    const cpfBruto = primeiro(corpo, ['cpf']);
    if (cpfBruto === undefined) {
        dados.cpf = null;
    } else if (typeof cpfBruto !== 'string' && typeof cpfBruto !== 'number') {
        erros.cpf = 'CPF inválido.';
    } else {
        const cpf = somenteDigitos(cpfBruto);
        if (validarCpf(cpf)) dados.cpf = cpf;
        else erros.cpf = 'CPF inválido.';
    }

    // CNS: opcional; quando informado, precisa ser válido
    const cnsBruto = primeiro(corpo, [
        'cartaoSus',
        'cns',
        'numeroSus',
        'cartao_sus',
    ]);
    if (cnsBruto === undefined) {
        dados.cartao_sus = null;
    } else if (typeof cnsBruto !== 'string' && typeof cnsBruto !== 'number') {
        erros.cartao_sus = 'CNS inválido.';
    } else {
        const cns = somenteDigitos(cnsBruto);
        if (validarCns(cns)) dados.cartao_sus = cns;
        else erros.cartao_sus = 'CNS inválido.';
    }

    // Data de nascimento: obrigatória, existente no calendário, não futura
    const nascimento = primeiro(corpo, [
        'dataNascimento',
        'dataDeNascimento',
        'data_nascimento',
    ]);
    if (nascimento === undefined) {
        erros.data_nascimento = 'A data de nascimento é obrigatória.';
    } else if (!dataValida(nascimento)) {
        erros.data_nascimento =
            'Data de nascimento inválida. Use o formato AAAA-MM-DD.';
    } else if (nascimento > hojeISO(agora)) {
        erros.data_nascimento = 'A data de nascimento não pode ser futura.';
    } else if (nascimento < '1900-01-01') {
        erros.data_nascimento = 'Data de nascimento anterior a 1900.';
    } else {
        dados.data_nascimento = nascimento;
    }

    // Sexo: obrigatório (M/F/O ou o nome completo)
    const sexo = primeiro(corpo, ['sexo']);
    if (sexo === undefined) {
        erros.sexo = 'O sexo é obrigatório.';
    } else if (
        typeof sexo !== 'string' ||
        !Object.hasOwn(SEXOS, semAcento(sexo))
    ) {
        erros.sexo = 'Sexo inválido. Use M, F ou O.';
    } else {
        dados.sexo = SEXOS[semAcento(sexo)];
    }

    // Raça/cor: opcional, mapeada para o enum do banco
    const raca = primeiro(corpo, ['racaCor', 'raca_cor']);
    if (raca === undefined) {
        dados.raca_cor = null;
    } else if (
        typeof raca !== 'string' ||
        !Object.hasOwn(RACAS_CORES, semAcento(raca))
    ) {
        erros.raca_cor =
            'Raça/cor inválida. Use branca, preta, amarela, parda, indígena ou ignorado.';
    } else {
        dados.raca_cor = RACAS_CORES[semAcento(raca)];
    }

    dados.nome_mae = textoOpcional(
        primeiro(corpo, ['nomeDaMae', 'nomeMae', 'nome_mae']),
        150,
        'O nome da mãe',
        erros,
        'nome_mae'
    );

    // Telefone: opcional, 10 ou 11 dígitos (DDD + número)
    const telefoneBruto = primeiro(corpo, ['telefone']);
    if (telefoneBruto === undefined) {
        dados.telefone = null;
    } else if (
        typeof telefoneBruto !== 'string' &&
        typeof telefoneBruto !== 'number'
    ) {
        erros.telefone = 'Telefone inválido.';
    } else {
        const telefone = somenteDigitos(telefoneBruto);
        if (/^\d{10,11}$/.test(telefone)) dados.telefone = telefone;
        else erros.telefone = 'Telefone inválido. Informe DDD e número.';
    }

    // Endereço: opcional
    const cepBruto = primeiro(corpo, ['cep']);
    let cep = null;
    if (cepBruto !== undefined) {
        cep = somenteDigitos(cepBruto);
        if (!/^\d{8}$/.test(cep)) {
            erros.cep = 'CEP inválido.';
            cep = null;
        }
    }
    const uf = primeiro(corpo, ['uf']);
    let ufValida = null;
    if (uf !== undefined) {
        if (typeof uf === 'string' && /^[A-Za-z]{2}$/.test(uf.trim())) {
            ufValida = uf.trim().toUpperCase();
        } else {
            erros.uf = 'UF inválida.';
        }
    }

    const zonaBruta = primeiro(corpo, ['zona']);
    const zona = typeof zonaBruta === 'string' ? semAcento(zonaBruta) : null;
    if (
        zonaBruta !== undefined &&
        !['URBANA', 'RURAL', 'PERIURBANA', 'IGNORADO'].includes(zona)
    ) {
        erros.zona = 'Zona inválida.';
    }

    const endereco = {
        cep,
        uf: ufValida,
        logradouro: textoOpcional(
            primeiro(corpo, ['logradouro']),
            200,
            'O logradouro',
            erros,
            'logradouro'
        ),
        numero: textoOpcional(
            primeiro(corpo, ['numero']),
            20,
            'O número',
            erros,
            'numero'
        ),
        complemento: textoOpcional(
            primeiro(corpo, ['complemento']),
            100,
            'O complemento',
            erros,
            'complemento'
        ),
        distrito: textoOpcional(
            primeiro(corpo, ['distrito']),
            100,
            'O distrito',
            erros,
            'distrito'
        ),
        municipio: textoOpcional(
            primeiro(corpo, ['municipio']),
            100,
            'O município',
            erros,
            'municipio'
        ),
        pais: textoOpcional(corpo.pais, 100, 'O país', erros, 'pais'),
        ponto_de_referencia: textoOpcional(
            primeiro(corpo, ['pontoDeReferencia', 'ponto_de_referencia']),
            200,
            'O ponto de referência',
            erros,
            'ponto_de_referencia'
        ),
        zona,
        latitude: coordenada(
            primeiro(corpo, ['geoCampo1', 'latitude']),
            90,
            'latitude',
            erros
        ),
        longitude: coordenada(
            primeiro(corpo, ['geoCampo2', 'longitude']),
            180,
            'longitude',
            erros
        ),
        bairro_nome: textoOpcional(
            primeiro(corpo, ['bairroNome', 'bairro']),
            100,
            'O bairro',
            erros,
            'bairro_nome'
        ),
        bairro_regiao: textoOpcional(
            primeiro(corpo, ['bairroRegiao']),
            100,
            'A região do bairro',
            erros,
            'bairro_regiao'
        ),
    };
    dados.endereco = Object.values(endereco).some((v) => v !== null)
        ? endereco
        : null;

    if (Object.keys(erros).length > 0) throw new DadosPacienteInvalidos(erros);
    return dados;
}
