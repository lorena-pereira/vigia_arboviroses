
async function validarSessao() {
    try {
        const response = await fetch('/api/session', {
            method: 'GET',
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
            },
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok || !data.authenticated || !data.user) {
            return null;
        }

        return {
            ...data.user,
            warning: Boolean(data.warning),
            expiresInMs: Number(data.expiresInMs || 0),
        };
    } catch (error) {
        console.error('Erro ao validar sessão:', error);
        return null;
    }
}

window.validarSessao = validarSessao;

async function inicializarAutenticacao() {
    const caminhoAtual = window.location.pathname;

    const paginaLogin =
        caminhoAtual === '/' ||
        caminhoAtual.endsWith('/login.html');

    const paginaTrocaSenha =
        caminhoAtual.endsWith('/troca-obrigatoria-senha.html');

    if (paginaLogin) {
        return null;
    }

    const usuario = await validarSessao();

    if (!usuario) {
        window.location.replace('/html/login.html');
        return null;
    }

    if (usuario.exigeTrocaSenha && !paginaTrocaSenha) {
        window.location.replace('/html/troca-obrigatoria-senha.html');
        return null;
    }

    if (!window.__authPageshowHandlerRegistered) {
        window.__authPageshowHandlerRegistered = true;

        window.addEventListener('pageshow', async (event) => {
            if (!event.persisted) return;

            const sessaoAtualizada = await validarSessao();

            if (!sessaoAtualizada) {
                window.location.replace('/html/login.html');
                return;
            }

            if (
                sessaoAtualizada.exigeTrocaSenha &&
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
