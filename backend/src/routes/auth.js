import { bancoIndisponivel } from '../config/db.js';
import { randomUUID } from 'crypto';
import { Router } from 'express';
import { SESSION_TIMEOUT_MS, sessions } from '../sessionStore.js';
import { autenticar } from '../services/authService.js';
import { criarLimiteLogin } from '../middlewares/loginRateLimit.js';

const router = Router();

const createSessionCookie = (sessionId) =>
    `sessionId=${sessionId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=1800`;

// POST /login  { usuario, senha }
router.post('/login', criarLimiteLogin(), async (req, res) => {
    const usuario =
        typeof req.body?.usuario === 'string' ? req.body.usuario.trim() : '';
    const senha = typeof req.body?.senha === 'string' ? req.body.senha : '';

    if (!usuario || !senha) {
        return res
            .status(400)
            .json({ success: false, message: 'Informe usuário e senha.' });
    }

    if ([...usuario].length > 50) {
        return res.status(400).json({
            success: false,
            message: 'Informe usuário e senha válidos.',
        });
    }

    try {
        const r = await autenticar(usuario, senha, req.ip);
        if (r.ok) {
            const sessionId = randomUUID();
            const session = {
                usuario,
                perfil: r.perfil,
                exigeTrocaSenha: r.exigeTrocaSenha,
                createdAt: Date.now(),
                expiresAt: Date.now() + SESSION_TIMEOUT_MS,
            };

            sessions.set(sessionId, session);

            res.setHeader('Set-Cookie', createSessionCookie(sessionId));

            return res.status(200).json({
                success: true,
                message: 'Login validado',
                profile: r.perfil,
                user: {
                    nome: usuario,
                    perfil: r.perfil,
                    exigeTrocaSenha: Boolean(r.exigeTrocaSenha),
                },
                redirect: r.exigeTrocaSenha
                    ? '/html/troca-obrigatoria-senha.html'
                    : '/index.html',
            });
        }

        if (r.motivo === 'bloqueado') {
            const minutos = r.minutosRestantes;
            return res.status(429).json({
                success: false,
                bloqueado: true,
                message: `Muitas tentativas. Tente novamente em ${minutos} minuto${minutos === 1 ? '' : 's'}.`,
            });
        }

        // mensagem generica: nao diz se o erro foi no usuario ou na senha
        return res
            .status(401)
            .json({ success: false, message: 'Usuário ou senha inválidos.' });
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
