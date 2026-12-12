import express from 'express';
import cors from 'cors';
import path from 'path';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';

import authRoutes from './src/routes/auth.js';

import {
    sessionMiddleware,
    SESSION_TIMEOUT_MS,
    SESSION_WARNING_MS,
    clearSessionCookie,
} from './src/sessionStore.js';

import {
    requireAuth,
    requirePageAuth,
    validarSessao,
} from './src/middlewares/requireAuth.js';

import { PERFIS, requireRole } from './src/middlewares/requireRole.js';

import {
    buscarUsuarioAtivo,
    atualizarSenhaHash,
} from './src/repositories/userRepository.js';

import notificacoesRoutes from './src/routes/notificacoes.js';
import pacientesRoutes from './src/routes/pacientes.js';
import usuariosRoutes from './src/routes/usuarios.js';
import importacoesRoutes from './src/routes/importacoes.js';

export { validarSessao };

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const app = express();

if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
}

app.use(cors());
app.use(express.json());

// Sessão persistida no MySQL.
app.use(sessionMiddleware);

// Proteção das páginas internas.
app.use(requirePageAuth);

// Restrição do dashboard para o perfil município.
app.use((req, res, next) => {
    if (req.path !== '/index.html' && req.path !== '/html/index.html') {
        return next();
    }

    if (req.session?.perfil === 'municipio') {
        return res.status(403).json({
            authenticated: true,
            accessDenied: true,
            perfil: 'municipio',
            message: 'Acesso restrito para este perfil.',
        });
    }

    return next();
});

app.use(express.static(path.join(__dirname, '../frontend')));

// Página pública.
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/html/login.html'));
});

// Consulta o estado da sessão.
app.get('/api/session', (req, res) => {
    const sessao = validarSessao(req);

    if (!sessao) {
        clearSessionCookie(res);

        return res.status(401).json({
            authenticated: false,
            message: 'Sessão inválida ou expirada.',
        });
    }

    const remainingMs = Math.max(0, Number(sessao.expiresAt) - Date.now());

    return res.status(200).json({
        authenticated: true,
        warning: remainingMs <= SESSION_WARNING_MS,
        expiresInMs: remainingMs,
        user: {
            nome: sessao.usuario,
            perfil: sessao.perfil,
            exigeTrocaSenha: Boolean(sessao.exigeTrocaSenha),
        },
    });
});

// Logout: destrói a sessão armazenada no MySQL.
app.post('/logout', (req, res, next) => {
    const finalizar = () => {
        clearSessionCookie(res);

        return res.status(200).json({
            success: true,
            redirect: '/html/login.html',
        });
    };

    if (!req.session?.usuario) {
        return finalizar();
    }

    req.session.destroy((error) => {
        if (error) return next(error);
        return finalizar();
    });
});

// Rota pública de autenticação.
app.use(authRoutes);

// Todas as APIs seguintes exigem sessão válida.
app.use('/api', requireAuth);
app.use(
    '/api/importacoes',
    requireRole(PERFIS.TECNICO),
    importacoesRoutes
);

// Troca da própria senha: disponível para qualquer perfil autenticado.
app.post('/api/usuarios/trocar-senha', async (req, res, next) => {
    const senhaAtual =
        typeof req.body?.senhaAtual === 'string' ? req.body.senhaAtual : '';
    const novaSenha =
        typeof req.body?.novaSenha === 'string' ? req.body.novaSenha : '';

    if (!req.session?.usuario || !senhaAtual || !novaSenha) {
        return res.status(400).json({
            success: false,
            message: 'Informe a senha atual e a nova senha.',
        });
    }

    if (novaSenha.length < 8) {
        return res.status(400).json({
            success: false,
            message: 'A nova senha deve ter pelo menos 8 caracteres.',
        });
    }

    try {
        const usuario = await buscarUsuarioAtivo(req.session.usuario);

        if (
            !usuario ||
            !(await bcrypt.compare(senhaAtual, usuario.senha_hash))
        ) {
            return res.status(401).json({
                success: false,
                message: 'Senha atual inválida.',
            });
        }

        const novoHash = await bcrypt.hash(novaSenha, 12);
        const atualizado = await atualizarSenhaHash(
            req.session.usuario,
            novoHash
        );

        if (!atualizado) {
            return res.status(404).json({
                success: false,
                message: 'Usuário não encontrado.',
            });
        }

        req.session.exigeTrocaSenha = false;

        req.session.save((error) => {
            if (error) return next(error);

            return res.status(200).json({
                success: true,
                message: 'Senha redefinida com sucesso.',
            });
        });
    } catch (error) {
        return next(error);
    }
});

// Controle de permissões por prefixo.
app.use('/api/pacientes', requireRole(PERFIS.TECNICO));
app.use('/api/notificacoes', requireRole(PERFIS.TECNICO), notificacoesRoutes);
app.use('/api/usuarios', requireRole(PERFIS.ADMINISTRADOR));

app.use(pacientesRoutes);
app.use('/api/usuarios', usuariosRoutes);

// Renovação da sessão.
app.post('/api/session/renew', (req, res, next) => {
    req.session.expiresAt = Date.now() + SESSION_TIMEOUT_MS;
    req.session.cookie.maxAge = SESSION_TIMEOUT_MS;

    req.session.save((error) => {
        if (error) return next(error);

        return res.status(200).json({
            authenticated: true,
            expiresInMs: SESSION_TIMEOUT_MS,
            warning: false,
        });
    });
});

app.get('/index.html', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/html/index.html'));
});

app.get('/cadastrar-paciente.html', (req, res) => {
    res.sendFile(
        path.join(__dirname, '../frontend/html/cadastrar-paciente.html')
    );
});

app.get('/usuarios.html', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/html/usuarios.html'));
});

app.get('/cadastrar-usuario.html', (req, res) => {
    res.sendFile(
        path.join(__dirname, '../frontend/html/cadastrar-usuario.html')
    );
});

app.get('/editar-usuario.html', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/html/editar-usuario.html'));
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const port = process.env.PORT || 3000;

    app.listen(port, () => {
        console.log(`Servidor iniciado na porta ${port}`);
    });
}
