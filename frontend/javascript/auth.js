async function validarSessao() {
    try {
        const { response, data } = await window.apiFetch('/api/session', {
            redirectOn401: false,
        });

        if (response.status === 401) return null;
        if (!response.ok || !data?.authenticated) {
            throw new Error('Falha ao consultar a sessão.');
        }

        localStorage.setItem(
            'usuarioLogado',
            JSON.stringify({
                nome: data.user.nome,
                perfil: data.user.perfil,
            })
        );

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
    if (
        window.location.pathname === '/' ||
        window.location.pathname.endsWith('/login.html')
    ) {
        return null;
    }

    const usuario = await validarSessao();

    if (usuario === null) {
        localStorage.removeItem('usuarioLogado');
        window.location.replace('/html/login.html');
        return null;
    }

    if (!usuario) return null;

    window.addEventListener('pageshow', async (event) => {
        if (event.persisted && (await validarSessao()) === null) {
            localStorage.removeItem('usuarioLogado');
            window.location.replace('/html/login.html');
        }
    });

    return usuario;
}

window.inicializarAutenticacao = inicializarAutenticacao;
