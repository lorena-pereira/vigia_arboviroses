document.addEventListener('DOMContentLoaded', async () => {
    const sessao = await window.inicializarAutenticacao();
    if (!sessao) return;
    window.applySidebarUser?.(sessao);

    const nomeUsuario = document.getElementById('user-name');
    const perfilUsuario = document.getElementById('user-role');
    const perfisLegiveis = {
        TECNICO: 'Equipe técnica',
        agente_vigilancia_epidemiologica: 'Equipe técnica',
        ADMINISTRADOR: 'Administrador',
        admin: 'Administrador',
        GESTOR: 'Gestor',
        municipio: 'Município',
        ENDEMIAS: 'Agente de endemias',
        agente_combate_endemias: 'Agente de endemias',
    };
    if (nomeUsuario) nomeUsuario.textContent = sessao.nome || 'Equipe técnica';
    if (perfilUsuario) {
        perfilUsuario.textContent =
            perfisLegiveis[sessao.perfil] || 'Equipe técnica';
    }

    const formBusca = document.getElementById('form-busca-pacientes');
    const campoBusca = document.getElementById('busca-pacientes');
    const limparBusca = document.getElementById('limpar-busca-pacientes');
    const corpoTabela = document.getElementById('lista-pacientes');
    const statusLista = document.getElementById('status-lista-pacientes');
    const botaoAnterior = document.getElementById('pagina-anterior-pacientes');
    const botaoProxima = document.getElementById('proxima-pagina-pacientes');
    const paginaAtual = document.getElementById('pagina-atual-pacientes');
    const tamanhoPagina = 20;
    const estado = { pagina: 1, busca: '', temProxima: false };

    const tecnico =
        sessao.perfil === 'TECNICO' ||
        sessao.perfil === 'agente_vigilancia_epidemiologica';

    function textoOuTraco(valor) {
        const texto = String(valor ?? '').trim();
        return texto || '—';
    }

    function formatarCpf(valor) {
        const digitos = String(valor ?? '').replace(/\D/g, '');
        return digitos.length === 11
            ? digitos.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
            : textoOuTraco(valor);
    }

    function formatarCns(valor) {
        const digitos = String(valor ?? '').replace(/\D/g, '');
        return digitos.length === 15
            ? digitos.replace(/(\d{3})(\d{4})(\d{4})(\d{4})/, '$1 $2 $3 $4')
            : textoOuTraco(valor);
    }

    function formatarData(valor) {
        const partes = String(valor ?? '')
            .slice(0, 10)
            .split('-');
        return partes.length === 3
            ? `${partes[2]}/${partes[1]}/${partes[0]}`
            : '—';
    }

    function formatarSexo(valor) {
        return (
            {
                M: 'Masculino',
                MASCULINO: 'Masculino',
                F: 'Feminino',
                FEMININO: 'Feminino',
                O: 'Ignorado',
                IGNORADO: 'Ignorado',
            }[valor] || '—'
        );
    }

    function adicionarCelula(linha, valor) {
        const celula = document.createElement('td');
        celula.textContent = valor;
        linha.append(celula);
        return celula;
    }

    function mostrarLinhaVazia(mensagem) {
        const linha = document.createElement('tr');
        const celula = document.createElement('td');
        celula.colSpan = 6;
        celula.className = 'patient-empty-cell';
        celula.textContent = mensagem;
        linha.append(celula);
        corpoTabela.replaceChildren(linha);
    }

    function renderizarPacientes(pacientes) {
        if (pacientes.length === 0) {
            mostrarLinhaVazia(
                estado.busca
                    ? 'Nenhum paciente corresponde à busca.'
                    : 'Ainda não há pacientes cadastrados.'
            );
            return;
        }

        const linhas = pacientes.map((paciente) => {
            const linha = document.createElement('tr');
            adicionarCelula(linha, textoOuTraco(paciente.nome));
            adicionarCelula(linha, formatarCpf(paciente.cpf));
            adicionarCelula(linha, formatarCns(paciente.cartao_sus));
            adicionarCelula(linha, formatarData(paciente.data_nascimento));
            adicionarCelula(linha, formatarSexo(paciente.sexo));

            const celulaAcoes = document.createElement('td');
            const linkEditar = document.createElement('a');
            linkEditar.className = 'btn-secondary patient-edit-button';
            linkEditar.href = `/cadastrar-paciente.html?id=${encodeURIComponent(paciente.id)}`;
            linkEditar.textContent = 'Editar';
            linkEditar.setAttribute(
                'aria-label',
                `Editar cadastro de ${textoOuTraco(paciente.nome)}`
            );
            celulaAcoes.append(linkEditar);
            linha.append(celulaAcoes);
            return linha;
        });

        corpoTabela.replaceChildren(...linhas);
    }

    async function carregarPacientes() {
        if (!tecnico) {
            statusLista.textContent =
                'A consulta de dados identificáveis é restrita à equipe técnica.';
            mostrarLinhaVazia('Acesso restrito à equipe técnica.');
            botaoAnterior.disabled = true;
            botaoProxima.disabled = true;
            return;
        }

        statusLista.textContent = 'Carregando pacientes...';
        statusLista.setAttribute('aria-busy', 'true');
        botaoAnterior.disabled = true;
        botaoProxima.disabled = true;

        const parametros = new URLSearchParams({
            pagina: String(estado.pagina),
            limite: String(tamanhoPagina),
        });
        if (estado.busca) parametros.set('busca', estado.busca);

        try {
            const { response, data } = await window.apiFetch(
                `/api/pacientes?${parametros.toString()}`
            );
            if (!response.ok || !data?.success) {
                throw new Error(
                    response.status === 403
                        ? 'A consulta de dados identificáveis é restrita à equipe técnica.'
                        : data?.message ||
                              'Não foi possível carregar os pacientes.'
                );
            }

            const pacientes = Array.isArray(data.pacientes)
                ? data.pacientes
                : [];
            estado.temProxima = Boolean(data.tem_proxima_pagina);
            renderizarPacientes(pacientes);
            paginaAtual.textContent = `Página ${estado.pagina}`;
            botaoAnterior.disabled = estado.pagina <= 1;
            botaoProxima.disabled = !estado.temProxima;
            statusLista.textContent = `${pacientes.length} paciente${pacientes.length === 1 ? '' : 's'} nesta página.`;
        } catch (error) {
            mostrarLinhaVazia(error.message);
            statusLista.textContent = error.message;
            botaoAnterior.disabled = true;
            botaoProxima.disabled = true;
        } finally {
            statusLista.removeAttribute('aria-busy');
        }
    }

    formBusca.addEventListener('submit', (event) => {
        event.preventDefault();
        estado.busca = campoBusca.value.trim();
        estado.pagina = 1;
        void carregarPacientes();
    });

    limparBusca.addEventListener('click', () => {
        campoBusca.value = '';
        estado.busca = '';
        estado.pagina = 1;
        campoBusca.focus();
        void carregarPacientes();
    });

    botaoAnterior.addEventListener('click', () => {
        if (estado.pagina <= 1) return;
        estado.pagina--;
        void carregarPacientes();
    });

    botaoProxima.addEventListener('click', () => {
        if (!estado.temProxima) return;
        estado.pagina++;
        void carregarPacientes();
    });

    if (new URLSearchParams(window.location.search).get('atualizado') === '1') {
        window.showToast?.('Paciente atualizado com sucesso.', 'success');
        window.history.replaceState({}, '', window.location.pathname);
    }

    await carregarPacientes();
});
