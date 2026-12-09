(function () {
    function normalizePath(pathname) {
        const path = String(pathname || '').split('?')[0];
        if (
            path === '/' ||
            path === '/index.html' ||
            path.endsWith('/index.html')
        ) {
            return '/index.html';
        }
        return path.startsWith('/') ? path : `/${path}`;
    }

    function renderSidebar() {
        const sidebar = document.querySelector(
            'aside.sidebar[data-shared-sidebar]'
        );
        if (!sidebar) return;

        const current = normalizePath(window.location.pathname);
        const isUsuariosPage =
            current === '/usuarios.html' ||
            current === '/cadastrar-usuario.html' ||
            current === '/editar-usuario.html';
        const isListaPacientesPage =
            current === '/html/pacientes.html' ||
            current === '/pacientes.html';
        const isCadastroPacientePage =
            current === '/cadastrar-paciente.html' ||
            current === '/html/cadastrar-paciente.html';
        const isPacientesPage =
            isListaPacientesPage || isCadastroPacientePage;

        sidebar.innerHTML = `
            <div class="sidebar-header">
                <div class="brand-icon">
                    <i data-lucide="activity"></i>
                </div>
                <h2>Vigia<br />Arboviroses</h2>
            </div>

            <nav class="sidebar-nav">
                <a href="/index.html" class="nav-item ${current === '/index.html' ? 'active' : ''}">
                    <i data-lucide="layout-dashboard"></i>
                    <span>Painel Geral</span>
                </a>

                <div class="nav-item-group ${isPacientesPage ? 'active' : ''}" data-tecnico-only hidden>
                    <button class="nav-item-toggle" type="button">
                        <div class="toggle-left">
                            <i data-lucide="users"></i>
                            <span>Pacientes</span>
                        </div>
                        <i data-lucide="chevron-down" class="arrow-icon"></i>
                    </button>
                    <div class="nav-submenu">
                        <a href="/cadastrar-paciente.html" class="submenu-item ${isPacientesPage ? 'active' : ''}">Cadastrar Paciente</a>
                    </div>
                </div>

                <a href="#" class="nav-item">
                    <i data-lucide="file-text"></i>
                    <span>Notificações</span>
                </a>

                <a href="/usuarios.html" class="nav-item ${isUsuariosPage ? 'active' : ''}" data-admin-only hidden>
                    <i data-lucide="users-round"></i>
                    <span>Usuários</span>
                </a>
            </nav>

            <div class="sidebar-footer">
                <a href="#" id="logout-btn" class="nav-item logout-btn">
                    <i data-lucide="log-out"></i>
                    <span>Encerrar sessão</span>
                </a>
            </div>
        `;

        sidebar.querySelectorAll('.nav-item-toggle').forEach((button) => {
            button.addEventListener('click', () => {
                const parentGroup = button.parentElement;
                if (parentGroup) parentGroup.classList.toggle('active');
            });
        });

        const logoutButton = sidebar.querySelector('#logout-btn');
        logoutButton?.addEventListener('click', async (event) => {
            event.preventDefault();
            if (!window.confirm('Deseja encerrar a sessão atual?')) return;

            try {
                const { response } = await window.apiFetch('/logout', {
                    method: 'POST',
                    redirectOn401: false,
                });
                if (!response.ok) {
                    throw new Error('Não foi possível encerrar a sessão.');
                }
            } catch (error) {
                console.error('Erro ao encerrar sessão:', error);
                window.showToast?.(
                    'Não foi possível confirmar o encerramento da sessão.',
                    'error'
                );
            } finally {
                clearStoredSession();
                window.location.replace('/html/login.html');
            }
        });
    }

    function applySidebarUser(usuario) {
        const perfil = usuario?.perfil;
        const isTecnico =
            perfil === 'TECNICO' ||
            perfil === 'agente_vigilancia_epidemiologica';
        document.querySelectorAll('[data-tecnico-only]').forEach((item) => {
            item.hidden = !isTecnico;
        });
        const isAdministrador =
            perfil === 'admin' || perfil === 'ADMINISTRADOR';
        document.querySelectorAll('[data-admin-only]').forEach((item) => {
            item.hidden = !isAdministrador;
        });
    }

    function clearStoredSession() {
        try {
            localStorage.removeItem('usuarioLogado');
        } catch (error) {
            console.error('Não foi possível limpar o usuário local.', error);
        }
        try {
            sessionStorage.removeItem('sessionExpirationAt');
        } catch (error) {
            console.error('Não foi possível limpar a sessão local.', error);
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        renderSidebar();
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }
    });

    window.applySidebarUser = applySidebarUser;
    window.renderSharedSidebar = renderSidebar;
})();
