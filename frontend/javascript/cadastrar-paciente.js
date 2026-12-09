document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('form-cadastrar-paciente');

    const cpfInput = document.getElementById('cpf');
    const cepInput = document.getElementById('cep');
    const telefoneInput = document.getElementById('telefone');
    const numeroSusInput = document.getElementById('numeroSus');
    const dataNascimentoInput = document.getElementById('dataDeNascimento');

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
        const botaoEnviar = form.querySelector('[type="submit"]');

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
                const { response, data } = await window.apiFetch(
                    '/api/pacientes',
                    {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(pacienteData),
                    }
                );

                if (response.ok && data.success) {
                    window.showToast(
                        'Paciente cadastrado com sucesso!',
                        'success'
                    );
                    form.reset();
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
});
