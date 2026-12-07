
document.addEventListener('DOMContentLoaded', async () => {
    const perfilLabels = {
        admin: 'Administrador',
        municipio: 'Município',
        agente_vigilancia_epidemiologica:
            'Agente de Vigilância Epidemiológica',
        agente_combate_endemias: 'Agente de Combate às Endemias',
    };

    const formatarUsuarioTopo = (dadosUsuario) => {
        const perfil = dadosUsuario?.perfil;
        const nome = String(
            dadosUsuario?.nome || dadosUsuario?.user || ''
        ).trim();
        const cargo = perfilLabels[perfil] || 'Equipe Técnica';

        if (perfil === 'municipio') {
            return { nome: nome || 'Município', cargo };
        }

        if (perfil === 'agente_vigilancia_epidemiologica') {
            return { nome: nome || '1202255', cargo };
        }

        if (perfil === 'agente_combate_endemias') {
            return { nome: nome || '2202308', cargo };
        }

        return { nome: nome || 'Administrador', cargo };
    };

    const atualizarUsuarioTopo = (dadosUsuario) => {
        if (!dadosUsuario) return;

        const { nome, cargo } = formatarUsuarioTopo(dadosUsuario);
        const nameElement = document.getElementById('user-name');
        const roleElement = document.getElementById('user-role');

        if (nameElement) nameElement.textContent = nome;
        if (roleElement) roleElement.textContent = cargo;
    };

    // Obtém os dados diretamente da sessão validada pelo servidor.
    const sessaoValida = await window.inicializarAutenticacao();

    if (!sessaoValida) return;

    atualizarUsuarioTopo(sessaoValida);

    // Atualiza os menus conforme o perfil autenticado.
    window.applySidebarUser?.(sessaoValida);

    let sessionExpirationAt =
        Date.now() + (Number(sessaoValida.expiresInMs) || 30 * 60 * 1000);

    // Mantém o prazo visual da sessão ao navegar pelas páginas.
    const storedExpirationAt = Number(
        sessionStorage.getItem('sessionExpirationAt') || 0
    );

    if (storedExpirationAt > Date.now()) {
        sessionExpirationAt = Math.min(
            sessionExpirationAt,
            storedExpirationAt
        );
    }

    sessionStorage.setItem(
        'sessionExpirationAt',
        String(sessionExpirationAt)
    );

    const userProfile = document.querySelector('.user-profile');
    let sessionTimer = document.getElementById('session-timer');

    if (!sessionTimer && userProfile) {
        sessionTimer = document.createElement('div');
        sessionTimer.id = 'session-timer';
        sessionTimer.setAttribute('aria-live', 'polite');
        sessionTimer.title = 'Tempo restante da sessão';
        sessionTimer.style.cssText =
            'min-width: 108px; margin-left: 8px; padding: 8px 10px; border: 1px solid #e2e8f0; border-radius: 8px; background: #f8fafc; color: #475569; font-size: 12px; font-weight: 700; text-align: center;';
        userProfile.appendChild(sessionTimer);
    }

    // Restringe a visualização do perfil Município.
    if (sessaoValida.perfil === 'municipio') {
        const sidebarNav = document.querySelector('.sidebar-nav');
        const dashboardContent = document.querySelector('.dashboard-content');

        if (sidebarNav) sidebarNav.style.display = 'none';
        if (dashboardContent) dashboardContent.style.display = 'none';
    }

    // Encerra a sessão no servidor e retorna à tela de login.
    const encerrarSessao = async () => {
        try {
            await fetch('/logout', {
                method: 'POST',
                credentials: 'same-origin',
            });
        } catch (error) {
            console.error('Erro ao encerrar sessão:', error);
        }

        sessionStorage.removeItem('sessionExpirationAt');
        window.location.replace('/html/login.html');
    };

    let alertaSessaoExibido = false;

    // Exibe o aviso quando faltarem cinco minutos para a sessão expirar.
    const exibirAvisoSessao = async () => {
        if (alertaSessaoExibido) return;

        alertaSessaoExibido = true;

        const renovar = window.confirm(
            'Sua sessão está próxima do fim. Deseja renovar a sessão agora?'
        );

        if (!renovar) return;

        try {
            const response = await fetch('/api/session/renew', {
                method: 'POST',
                credentials: 'same-origin',
            });

            const data = await response.json();

            if (!response.ok || !data.authenticated) {
                await encerrarSessao();
                return;
            }

            sessionExpirationAt = Date.now() + Number(data.expiresInMs);

            sessionStorage.setItem(
                'sessionExpirationAt',
                String(sessionExpirationAt)
            );

            alertaSessaoExibido = false;

            window.alert('Sessão renovada com sucesso!');
        } catch (error) {
            console.error('Erro ao renovar sessão:', error);
            window.alert('Não foi possível renovar a sessão.');
        }
    };

    // Atualiza o contador visual a cada segundo.
    const atualizarTimerSessao = () => {
        const remainingMs = Math.max(
            0,
            sessionExpirationAt - Date.now()
        );

        const totalSeconds = Math.ceil(remainingMs / 1000);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;

        if (sessionTimer) {
            sessionTimer.textContent =
                `Sessão: ${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

            if (remainingMs <= 5 * 60 * 1000) {
                void exibirAvisoSessao();

                sessionTimer.style.color = '#b91c1c';
                sessionTimer.style.borderColor = '#fecaca';
                sessionTimer.style.background = '#fef2f2';
            } else {
                sessionTimer.style.color = '#475569';
                sessionTimer.style.borderColor = '#e2e8f0';
                sessionTimer.style.background = '#f8fafc';
            }
        }

        if (remainingMs <= 0) {
            if (timerInterval) clearInterval(timerInterval);
            void encerrarSessao();
        }
    };

    let timerInterval = null;

    atualizarTimerSessao();
    timerInterval = setInterval(atualizarTimerSessao, 1000);

    // Botão de logout.
    const logoutBtn = document.getElementById('logout-btn');

    if (logoutBtn) {
        logoutBtn.addEventListener('click', async (e) => {
            e.preventDefault();

            const confirmar = window.confirm(
                'Deseja encerrar a sessão atual?'
            );

            if (!confirmar) return;

            await encerrarSessao();
        });
    }
});
