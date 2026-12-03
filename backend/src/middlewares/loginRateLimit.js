import { rateLimit } from 'express-rate-limit';

export const JANELA_LOGIN_MS = 15 * 60 * 1000;
export const LIMITE_LOGIN_IP = 60;

// O limite por IP protege a rota; o bloqueio por login é persistido no MySQL.
export function criarLimiteLogin() {
    return rateLimit({
        windowMs: JANELA_LOGIN_MS,
        limit: LIMITE_LOGIN_IP,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: {
            success: false,
            bloqueado: true,
            message:
                'Muitas requisições de login. Aguarde 15 minutos e tente novamente.',
        },
    });
}
