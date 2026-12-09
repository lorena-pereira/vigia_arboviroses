import { bancoIndisponivel } from '../config/db.js';
import { Router } from 'express';
import { SESSION_TIMEOUT_MS } from '../sessionStore.js';
import { autenticar } from '../services/authService.js';
import { criarLimiteLogin } from '../middlewares/loginRateLimit.js';

const router = Router();

function regenerarSessao(req) {
    return new Promise((resolve, reject) => {
        req.session.regenerate((error) => {
            if (error) return reject(error);
            resolve();
        });
    });
}

function salvarSessao(req) {
    return new Promise((resolve, reject) => {
        req.session.save((error) => {
            if (error) return reject(error);
            resolve();
        });
    });
}

// POST /login  { usuario, senha }
router.post('/login', criarLimiteLogin(), async (req, res) => {
    const usuario =
        typeof req.body?.usuario === 'string' ? req.body.usuario.trim() : '';
    const senha = typeof req.body?.senha === 'string' ? req.body.senha : '';

    if (!usuario || !senha) {
        return res.status(400).json({
            success: false,
            message: 'Informe usuário e senha.',
        });
    }

    if ([...usuario].length > 50) {
        return res.status(400).json({
            success: false,
            message: 'Informe usuário e senha válidos.',
        });
    }

    try {
        const resultado = await autenticar(usuario, senha, req.ip);

        if (!resultado.ok) {
            if (resultado.motivo === 'bloqueado') {
                const minutos = resultado.minutosRestantes;

                return res.status(429).json({
                    success: false,
                    bloqueado: true,
                    message: `Muitas tentativas. Tente novamente em ${minutos} minuto(s).`,
                });
            }

            return res.status(401).json({
                success: false,
                message: 'Usuário ou senha inválidos.',
            });
        }

        // Gera um novo identificador de sessão após autenticação.
        await regenerarSessao(req);

        const agora = Date.now();

        req.session.usuario = usuario;
        req.session.perfil = resultado.perfil;
        req.session.exigeTrocaSenha = Boolean(resultado.exigeTrocaSenha);
        req.session.createdAt = agora;
        req.session.expiresAt = agora + SESSION_TIMEOUT_MS;
        req.session.cookie.maxAge = SESSION_TIMEOUT_MS;

        // Garante persistência antes de responder ao cliente.
        await salvarSessao(req);

        return res.status(200).json({
            success: true,
            message: 'Login validado',
            profile: resultado.perfil,
            user: {
                nome: usuario,
                perfil: resultado.perfil,
                exigeTrocaSenha: Boolean(resultado.exigeTrocaSenha),
            },
            redirect: resultado.exigeTrocaSenha
                ? '/html/troca-obrigatoria-senha.html'
                : '/index.html',
        });
    } catch (error) {
        if (bancoIndisponivel(error)) {
            return res.status(503).json({
                success: false,
                message:
                    'Banco de dados temporariamente indisponível. Tente novamente em instantes.',
            });
        }

        console.error('Erro interno no login:', error);

        return res.status(500).json({
            success: false,
            message: 'Erro interno no servidor.',
        });
    }
});

export default router;
