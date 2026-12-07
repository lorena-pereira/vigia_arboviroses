async function validarSessao() {
    try {
        const { response, data } = await window.apiFetch('/api/session', {
            redirectOn401: false,
        });

        if (response.status === 401) return null;
        if (!response.ok || !data?.authenticated || !data?.user) {
            throw new Error('Falha ao consultar a sessão.');
        }

        return {
            ...data.user,
            warning: Boolean(data.warning),
            expiresInMs: Number(data.expiresInMs || 0),
        };
    } catch (error) {
        console.error('Erro ao validar sessão:', error);
        window.showToast?.(
            'Não foi possível verificar a sessão agora. Recarregue a página para tentar novamente.',
            'error'
        );
        return undefined;
    }
}

window.validarSessao = validarSessao;

async function inicializarAutenticacao() {
    const caminhoAtual = window.location.pathname;
    const paginaLogin =
        caminhoAtual === '/' || caminhoAtual.endsWith('/login.html');
    const paginaTrocaSenha = caminhoAtual.endsWith(
        '/troca-obrigatoria-senha.html'
    );

    if (paginaLogin) {
        return null;
    }

    const usuario = await validarSessao();

    if (usuario === null) {
        localStorage.removeItem('usuarioLogado');
        window.location.replace('/html/login.html');
        return null;
    }

    if (!usuario) return null;

    if (usuario.exigeTrocaSenha && !paginaTrocaSenha) {
        window.location.replace('/html/troca-obrigatoria-senha.html');
        return null;
    }

    if (!window.__authPageshowHandlerRegistered) {
        window.__authPageshowHandlerRegistered = true;

        window.addEventListener('pageshow', async (event) => {
            if (!event.persisted) return;

            const sessaoAtualizada = await validarSessao();

            if (sessaoAtualizada === null) {
                localStorage.removeItem('usuarioLogado');
                window.location.replace('/html/login.html');
                return;
            }

            if (
                sessaoAtualizada?.exigeTrocaSenha &&
                !window.location.pathname.endsWith(
                    '/troca-obrigatoria-senha.html'
                )
            ) {
                window.location.replace('/html/troca-obrigatoria-senha.html');
            }
        });
    }

    return usuario;
}

window.inicializarAutenticacao = inicializarAutenticacao;
