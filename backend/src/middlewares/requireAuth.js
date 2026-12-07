import { clearSessionCookie } from '../sessionStore.js';

// Páginas e arquivos que podem ser acessados sem login.
// Tudo que não estiver aqui e for uma página .html exige sessão válida.
export const PAGINAS_PUBLICAS = ['/', '/html/login.html'];

// Valida a sessão carregada do MySQL pelo express-session.
export const validarSessao = (req) => {
    const sessao = req.session;
    if (!sessao || !sessao.usuario) return null;

    if (!sessao.expiresAt || Number(sessao.expiresAt) <= Date.now()) {
        req.session.destroy(() => {});
        return null;
    }

    return sessao;
};

// Para rotas de API: sem sessão responde 401 em JSON.
export function requireAuth(req, res, next) {
    const sessao = validarSessao(req);

    if (!sessao) {
        clearSessionCookie(res);
        return res.status(401).json({
            authenticated: false,
            message: 'Sessão inválida ou expirada.',
        });
    }

    return next();
}

// Para páginas internas: sem sessão, volta para a tela de login.
// Só atua em requisições de página (.html); CSS, JS e imagens passam direto.
export function requirePageAuth(req, res, next) {
    const ehPagina = req.path === '/' || req.path.endsWith('.html');

    if (!ehPagina || PAGINAS_PUBLICAS.includes(req.path)) {
        return next();
    }

    const sessao = validarSessao(req);
    if (!sessao) {
        clearSessionCookie(res);
        return res.redirect(302, '/');
    }

    return next();
}
