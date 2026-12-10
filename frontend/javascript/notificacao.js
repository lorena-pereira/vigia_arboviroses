document.addEventListener('DOMContentLoaded', async () => {
    const form = document.querySelector('#ficha');
    const editor = document.querySelector('#editor');
    const mensagem = document.querySelector('#mensagem');
    const abas = [...form.querySelectorAll('[role="tab"]')];
    const listaExames = document.querySelector('#lista-exames');
    const adicionar = document.querySelector('#adicionar-exame');
    const camposCaso = [...form.querySelectorAll('[name]')];
    const api = '/api/notificacoes';
    let id = new URLSearchParams(location.search).get('id');
    let original;
    let versao;

    function informar(texto, erro = false) {
        mensagem.classList.toggle('erro', erro);
        mensagem.textContent = texto;
        if (erro) mensagem.scrollIntoView({ block: 'nearest' });
    }

    function abrirAba(painel) {
        for (const aba of abas) {
            const alvo = document.getElementById(
                aba.getAttribute('aria-controls')
            );
            const ativa = alvo === painel;
            alvo.hidden = !ativa;
            aba.setAttribute('aria-selected', String(ativa));
            aba.tabIndex = ativa ? 0 : -1;
        }
    }

    abas.forEach((aba, i) => {
        aba.addEventListener('click', () =>
            abrirAba(document.getElementById(aba.getAttribute('aria-controls')))
        );
        aba.addEventListener('keydown', (evento) => {
            const destinos = {
                ArrowLeft: (i + abas.length - 1) % abas.length,
                ArrowRight: (i + 1) % abas.length,
                Home: 0,
                End: abas.length - 1,
            };
            if (!Object.hasOwn(destinos, evento.key)) return;
            evento.preventDefault();
            const destino = abas[destinos[evento.key]];
            destino.click();
            destino.focus();
        });
    });

    function preencher(campo, valor) {
        campo.value = Array.isArray(valor) ? valor.join('\n') : (valor ?? '');
    }

    function atualizarExames() {
        [...listaExames.children].forEach((linha, i) => {
            linha.querySelector('legend').textContent = `Exame ${i + 1}`;
        });
        adicionar.disabled = listaExames.children.length >= 100;
    }

    function incluirExame(exame = {}) {
        const linha = document
            .querySelector('#modelo-exame')
            .content.firstElementChild.cloneNode(true);
        if (exame.id) linha.dataset.id = exame.id;
        linha
            .querySelectorAll('[name]')
            .forEach((campo) => preencher(campo, exame[campo.name]));
        linha.querySelector('.remover-exame').addEventListener('click', () => {
            linha.remove();
            atualizarExames();
            adicionar.focus();
        });
        listaExames.append(linha);
        atualizarExames();
        return linha;
    }
    adicionar.addEventListener('click', () =>
        incluirExame().querySelector('select').focus()
    );

    function lerCampo(campo) {
        const valor = campo.value.trim();
        if (!valor) return null;
        if (campo.name.endsWith('_id')) return Number(valor);
        if (campo.name === 'uf') return valor.toUpperCase();
        if (campo.name.startsWith('sinais_'))
            return valor
                .split('\n')
                .map((s) => s.trim())
                .filter(Boolean);
        return valor;
    }

    function lerFicha() {
        const dados = Object.fromEntries(
            camposCaso.map((campo) => [campo.name, lerCampo(campo)])
        );
        dados.exames = [...listaExames.children].map((linha) => {
            const exame = Object.fromEntries(
                [...linha.querySelectorAll('[name]')].map((campo) => [
                    campo.name,
                    lerCampo(campo),
                ])
            );
            if (linha.dataset.id) exame.id = Number(linha.dataset.id);
            return exame;
        });
        return dados;
    }

    function exibirCaso(caso) {
        camposCaso.forEach((campo) => preencher(campo, caso[campo.name]));
        listaExames.replaceChildren();
        caso.exames.forEach(incluirExame);
        atualizarExames();
        original = lerFicha();
        document.querySelector('#titulo-ficha').textContent =
            `Notificação nº ${caso.id} · SINAN ${caso.numero_sinan}`;
    }

    async function consultar(url, opcoes) {
        const { response, data } = await window.apiFetch(url, opcoes);
        if (!response.ok)
            throw new Error(
                data?.message || 'Não foi possível concluir a solicitação.'
            );
        return { data, versao: response.headers.get('ETag') };
    }

    form.addEventListener('submit', async (evento) => {
        evento.preventDefault();
        if (editor.disabled) return;
        const invalido = form.querySelector(
            'input:invalid, select:invalid, textarea:invalid'
        );
        if (invalido) {
            abrirAba(invalido.closest('[role="tabpanel"]'));
            informar(
                `Confira o campo “${invalido.labels[0].querySelector('span').textContent.replace(' *', '')}”.`,
                true
            );
            invalido.reportValidity();
            return;
        }
        const dados = lerFicha();
        const alteracoes = Object.fromEntries(
            Object.entries(dados).filter(([campo, valor]) =>
                original
                    ? JSON.stringify(valor) !== JSON.stringify(original[campo])
                    : valor !== null
            )
        );
        if (!Object.keys(alteracoes).length) {
            informar('A ficha já está salva.');
            return;
        }
        editor.disabled = true;
        informar('Salvando ficha…');
        try {
            const headers = { 'Content-Type': 'application/json' };
            if (id && versao) headers['If-Match'] = versao;
            const resultado = await consultar(id ? `${api}/${id}` : api, {
                method: id ? 'PATCH' : 'POST',
                headers,
                body: JSON.stringify(alteracoes),
            });
            id = String(resultado.data.notificacao.id);
            versao = resultado.versao;
            history.replaceState(null, '', `?id=${id}`);
            exibirCaso(resultado.data.notificacao);
            informar(
                `Ficha nº ${id} salva. Você pode reabri-la pelo ID da ficha.`
            );
        } catch (erro) {
            informar(erro.message, true);
        } finally {
            editor.disabled = false;
        }
    });

    try {
        const usuario = await window.inicializarAutenticacao();
        if (!usuario) return;
        window.applySidebarUser(usuario);
        if (id !== null && !/^[1-9]\d*$/.test(id))
            throw new Error('Informe um ID de ficha válido.');
        const { data } = await consultar(`${api}/referencias`);
        for (const [campo, itens] of [
            ['agravo_id', data.agravos],
            ['unidade_id', data.unidades],
            ['unidade_acompanhamento_id', data.unidades],
        ]) {
            const select = form.elements.namedItem(campo);
            for (const item of itens)
                select.add(new Option(item.nome, item.id));
        }
        if (id) {
            const resultado = await consultar(`${api}/${id}`);
            versao = resultado.versao;
            exibirCaso(resultado.data.notificacao);
        }
        informar(
            data.agravos.length && data.unidades.length
                ? ''
                : 'Cadastre um agravo e uma unidade no banco para criar uma notificação.'
        );
        editor.disabled = false;
    } catch (erro) {
        informar(erro.message, true);
    }
});
