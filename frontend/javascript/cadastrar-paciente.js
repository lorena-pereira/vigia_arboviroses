document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('form-cadastrar-paciente');
    const botaoEnviar = form?.querySelector('[type="submit"]');
    const tituloFormulario = document.getElementById(
        'titulo-formulario-paciente'
    );
    const descricaoFormulario = document.getElementById(
        'descricao-formulario-paciente'
    );
    const linkVoltarLista = document.getElementById(
        'voltar-lista-pacientes'
    );
    const erroCarregamento = document.getElementById(
        'erro-carregamento-paciente'
    );
    const parametrosUrl = new URLSearchParams(window.location.search);
    const modoEdicao = parametrosUrl.has('id');
    const pacienteId = parametrosUrl.get('id');

    const cpfInput = document.getElementById('cpf');
    const cepInput = document.getElementById('cep');
    const telefoneInput = document.getElementById('telefone');
    const numeroSusInput = document.getElementById('numeroSus');
    const dataNascimentoInput = document.getElementById('dataDeNascimento');

    if (modoEdicao) {
        if (tituloFormulario) tituloFormulario.textContent = 'Editar Paciente';
        if (descricaoFormulario) {
            descricaoFormulario.textContent =
                'Atualize os dados cadastrais do paciente selecionado.';
        }
        if (botaoEnviar) botaoEnviar.textContent = 'Salvar alterações';
        if (linkVoltarLista) linkVoltarLista.hidden = false;
        if (form) {
            form.hidden = true;
            form.setAttribute('aria-busy', 'true');
        }
        if (botaoEnviar) botaoEnviar.disabled = true;
        if (erroCarregamento) {
            erroCarregamento.textContent = 'Carregando cadastro do paciente…';
            erroCarregamento.hidden = false;
        }
    }

    function showWarning(message) {
        window.showToast(message, 'warning');
    }

    function dataLocalISO(data) {
        const ano = data.getFullYear();
        const mes = String(data.getMonth() + 1).padStart(2, '0');
        const dia = String(data.getDate()).padStart(2, '0');
        return `${ano}-${mes}-${dia}`;
    }

    if (dataNascimentoInput) {
        dataNascimentoInput.max = dataLocalISO(new Date());
    }

    const camposDaApi = {
        cartao_sus: 'numeroSus',
        data_nascimento: 'dataDeNascimento',
        raca_cor: 'racaCor',
        nome_mae: 'nomeDaMae',
        ponto_de_referencia: 'pontoDeReferencia',
        latitude: 'geoCampo1',
        longitude: 'geoCampo2',
        bairro_nome: 'bairroNome',
        bairro_regiao: 'bairroRegiao',
    };

    function limparErrosVisuais() {
        form?.querySelectorAll('[aria-invalid="true"]').forEach((campo) => {
            campo.removeAttribute('aria-invalid');
        });
    }

    function marcarErrosDaApi(erros) {
        if (!erros || typeof erros !== 'object') return;

        let primeiroCampo;
        for (const chave of Object.keys(erros)) {
            const id = camposDaApi[chave] || chave;
            const campo = document.getElementById(id);
            if (campo && form?.contains(campo)) {
                campo.setAttribute('aria-invalid', 'true');
                primeiroCampo ||= campo;
            }
        }
        primeiroCampo?.focus();
    }

    function preencherCampo(id, valor) {
        const campo = document.getElementById(id);
        if (campo) campo.value = valor ?? '';
    }

    function formatarCpf(valor) {
        const digitos = String(valor || '').replace(/\D/g, '').slice(0, 11);
        if (digitos.length !== 11) return digitos;
        return digitos.replace(
            /(\d{3})(\d{3})(\d{3})(\d{2})/,
            '$1.$2.$3-$4'
        );
    }

    function formatarCns(valor) {
        const digitos = String(valor || '').replace(/\D/g, '').slice(0, 15);
        return digitos.replace(
            /(\d{3})(\d{0,4})(\d{0,4})(\d{0,4})/,
            (_, grupo1, grupo2, grupo3, grupo4) =>
                [grupo1, grupo2, grupo3, grupo4].filter(Boolean).join(' ')
        );
    }

    function formatarTelefone(valor) {
        const digitos = String(valor || '').replace(/\D/g, '').slice(0, 11);
        if (digitos.length === 11) {
            return digitos.replace(
                /(\d{2})(\d{5})(\d{4})/,
                '($1) $2-$3'
            );
        }
        if (digitos.length === 10) {
            return digitos.replace(
                /(\d{2})(\d{4})(\d{4})/,
                '($1) $2-$3'
            );
        }
        return digitos;
    }

    function formatarCep(valor) {
        const digitos = String(valor || '').replace(/\D/g, '').slice(0, 8);
        return digitos.length === 8
            ? digitos.replace(/(\d{5})(\d{3})/, '$1-$2')
            : digitos;
    }

    async function carregarPacienteParaEdicao() {
        if (!/^[1-9]\d*$/.test(pacienteId || '')) {
            throw new Error('O identificador do paciente é inválido.');
        }

        const { response, data } = await window.apiFetch(
            `/api/pacientes/${encodeURIComponent(pacienteId)}`
        );
        if (!response.ok || !data?.success || !data.paciente) {
            throw new Error(
                data?.message || 'Não foi possível carregar o paciente.'
            );
        }

        const paciente = data.paciente;
        const endereco = paciente.endereco || {};
        preencherCampo('nome', paciente.nome);
        preencherCampo('cpf', formatarCpf(paciente.cpf));
        preencherCampo('dataDeNascimento', paciente.data_nascimento);
        preencherCampo(
            'sexo',
            {
                MASCULINO: 'M',
                FEMININO: 'F',
                IGNORADO: 'O',
            }[paciente.sexo] || ''
        );
        preencherCampo('racaCor', paciente.raca_cor);
        preencherCampo('numeroSus', formatarCns(paciente.cartao_sus));
        preencherCampo('nomeDaMae', paciente.nome_mae);
        preencherCampo('telefone', formatarTelefone(paciente.telefones?.[0]));
        preencherCampo('cep', formatarCep(endereco.cep));
        preencherCampo('logradouro', endereco.logradouro);
        preencherCampo('numero', endereco.numero);
        preencherCampo('complemento', endereco.complemento);
        preencherCampo('bairroNome', endereco.bairro_nome);
        preencherCampo('bairroRegiao', endereco.bairro_regiao);
        preencherCampo('distrito', endereco.distrito);
        preencherCampo('municipio', endereco.municipio);
        preencherCampo('uf', endereco.uf);
        preencherCampo('pais', endereco.pais);
        preencherCampo('zona', endereco.zona);
        preencherCampo('pontoDeReferencia', endereco.ponto_de_referencia);
        preencherCampo('geoCampo1', endereco.latitude);
        preencherCampo('geoCampo2', endereco.longitude);
        dataNascimentoInput?.dispatchEvent(
            new Event('change', { bubbles: true })
        );

        if (erroCarregamento) erroCarregamento.hidden = true;
        if (form) form.hidden = false;
    }

    form?.addEventListener('input', (event) => {
        event.target.removeAttribute?.('aria-invalid');
    });
    form?.addEventListener('change', (event) => {
        event.target.removeAttribute?.('aria-invalid');
    });

    /* formatações */

    // CPF
    if (cpfInput) {
        cpfInput.addEventListener('input', (e) => {
            if (e.data && /\D/.test(e.data))
                showWarning('O campo CPF aceita apenas números.');

            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 11) value = value.slice(0, 11);

            if (value.length > 9) {
                value = value.replace(
                    /(\d{3})(\d{3})(\d{3})(\d{2})/,
                    '$1.$2.$3-$4'
                );
            } else if (value.length > 6) {
                value = value.replace(/(\d{3})(\d{3})(\d{1,3})/, '$1.$2.$3');
            } else if (value.length > 3) {
                value = value.replace(/(\d{3})(\d{1,3})/, '$1.$2');
            }
            e.target.value = value;
        });
    }

    // telefone
    if (telefoneInput) {
        telefoneInput.addEventListener('input', (e) => {
            if (e.data && /\D/.test(e.data))
                showWarning('O campo Telefone aceita apenas números.');

            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 11) value = value.slice(0, 11);

            if (value.length > 10) {
                value = value.replace(/^(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
            } else if (value.length > 5) {
                value = value.replace(/^(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3');
            } else if (value.length > 2) {
                value = value.replace(/^(\d{2})(\d{0,5})/, '($1) $2');
            } else if (value.length > 0) {
                value = value.replace(/^(\d*)/, '($1');
            }
            e.target.value = value;
        });
    }

    // número do SUS
    if (numeroSusInput) {
        numeroSusInput.addEventListener('input', (e) => {
            if (e.data && /\D/.test(e.data))
                showWarning('O Número do SUS aceita apenas números.');

            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 15) value = value.slice(0, 15);

            if (value.length > 11) {
                value = value.replace(
                    /(\d{3})(\d{4})(\d{4})(\d{1,4})/,
                    '$1 $2 $3 $4'
                );
            } else if (value.length > 7) {
                value = value.replace(/(\d{3})(\d{4})(\d{1,4})/, '$1 $2 $3');
            } else if (value.length > 3) {
                value = value.replace(/(\d{3})(\d{1,4})/, '$1 $2');
            }
            e.target.value = value;
        });
    }

    // cálculo automático da idade
    if (dataNascimentoInput) {
        dataNascimentoInput.addEventListener('change', (e) => {
            const campoIdade = document.getElementById('idade');
            if (!campoIdade) return;
            if (!e.target.value) {
                campoIdade.value = '';
                return;
            }

            const [ano, mes, dia] = e.target.value.split('-').map(Number);
            const hoje = new Date();
            let idade = hoje.getFullYear() - ano;
            if (
                hoje.getMonth() + 1 < mes ||
                (hoje.getMonth() + 1 === mes && hoje.getDate() < dia)
            ) {
                idade--;
            }
            campoIdade.value = idade >= 0 ? idade : '';
        });
    }

    // CEP e ViaCEP
    if (cepInput) {
        cepInput.addEventListener('input', (e) => {
            if (e.data && /\D/.test(e.data))
                showWarning('O campo CEP aceita apenas números.');

            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 8) value = value.slice(0, 8);
            if (value.length > 5)
                value = value.replace(/(\d{5})(\d{1,3})/, '$1-$2');
            e.target.value = value;
        });

        cepInput.addEventListener('blur', async (e) => {
            const cepLimpo = e.target.value.replace(/\D/g, '');
            if (cepLimpo.length === 8) {
                try {
                    const response = await fetch(
                        `https://viacep.com.br/ws/${cepLimpo}/json/`
                    );
                    if (!response.ok) {
                        throw new Error(
                            `Consulta ViaCEP falhou: HTTP ${response.status}`
                        );
                    }
                    const data = await response.json();

                    if (!data.erro) {
                        document.getElementById('logradouro').value =
                            data.logradouro || '';
                        document.getElementById('bairroNome').value =
                            data.bairro || '';
                        document.getElementById('municipio').value =
                            data.localidade || '';
                        document.getElementById('uf').value = data.uf || '';
                        document.getElementById('numero').focus();
                    } else {
                        window.showToast(
                            'CEP não encontrado. Preencha o endereço manualmente.',
                            'warning'
                        );
                    }
                } catch (error) {
                    console.error('Erro na consulta do CEP:', error);
                    window.showToast(
                        'Não foi possível consultar o CEP. Preencha o endereço manualmente.',
                        'warning'
                    );
                }
            }
        });
    }

    // envio do formulário
    if (form) {
        let enviando = false;

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (enviando || !form.reportValidity()) return;

            const formData = new FormData(form);
            const pacienteData = Object.fromEntries(formData.entries());

            if (pacienteData.cpf)
                pacienteData.cpf = pacienteData.cpf.replace(/\D/g, '');
            if (pacienteData.cep)
                pacienteData.cep = pacienteData.cep.replace(/\D/g, '');
            if (pacienteData.telefone)
                pacienteData.telefone = pacienteData.telefone.replace(
                    /\D/g,
                    ''
                );
            if (pacienteData.numeroSus)
                pacienteData.numeroSus = pacienteData.numeroSus.replace(
                    /\D/g,
                    ''
                );
            if (pacienteData.uf)
                pacienteData.uf = pacienteData.uf.trim().toUpperCase();

            limparErrosVisuais();
            enviando = true;
            if (botaoEnviar) botaoEnviar.disabled = true;
            form.setAttribute('aria-busy', 'true');

            try {
                const endpoint = modoEdicao
                    ? `/api/pacientes/${encodeURIComponent(pacienteId)}`
                    : '/api/pacientes';
                const { response, data } = await window.apiFetch(
                    endpoint,
                    {
                        method: modoEdicao ? 'PUT' : 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(pacienteData),
                    }
                );

                if (response.ok && data.success) {
                    window.showToast(
                        modoEdicao
                            ? 'Paciente atualizado com sucesso!'
                            : 'Paciente cadastrado com sucesso!',
                        'success'
                    );
                    if (modoEdicao) {
                        window.setTimeout(
                            () =>
                                window.location.replace(
                                    '/html/pacientes.html?atualizado=1'
                                ),
                            500
                        );
                    } else {
                        form.reset();
                    }
                } else {
                    marcarErrosDaApi(data?.erros);
                    window.showToast(
                        data?.message || 'Erro ao cadastrar paciente.',
                        'error'
                    );
                }
            } catch (error) {
                console.error('Erro de conexão:', error);
                window.showToast(
                    'Não foi possível confirmar o cadastro. Seus dados foram mantidos; confira a conexão antes de tentar novamente.',
                    'error'
                );
            } finally {
                enviando = false;
                if (botaoEnviar) botaoEnviar.disabled = false;
                form.removeAttribute('aria-busy');
            }
        });
    }

    if (modoEdicao && form) {
        void carregarPacienteParaEdicao()
            .catch((error) => {
                form.hidden = true;
                if (erroCarregamento) {
                    erroCarregamento.textContent = error.message;
                    erroCarregamento.hidden = false;
                }
                window.showToast(error.message, 'error');
            })
            .finally(() => {
                form.removeAttribute('aria-busy');
                if (botaoEnviar) botaoEnviar.disabled = false;
            });
    }
});
