import bcrypt from 'bcryptjs';
import { buscarUsuarioAtivo } from '../repositories/userRepository.js';
import {
    comBloqueioLogin,
    salvarBloqueio,
    registrarTentativa,
} from '../repositories/loginAttemptRepository.js';

export const MAX_TENTATIVAS = 5;
export const MINUTOS_BLOQUEIO = 15;

// Converte os perfis do banco para os nomes usados pelo restante do sistema.
const PERFIS = {
    ADMINISTRADOR: 'admin',
    TECNICO: 'agente_vigilancia_epidemiologica',
    GESTOR: 'municipio',
    ENDEMIAS: 'agente_combate_endemias',
};

/**
 * Autentica o usuário utilizando MySQL e bcrypt.
 *
 * Resultado:
 * { ok: true, perfil, exigeTrocaSenha }
 * { ok: false, motivo: 'credenciais' }
 * { ok: false, motivo: 'bloqueado', minutosRestantes }
 */
export async function autenticar(usuario, senha, ip = null) {
    return comBloqueioLogin(usuario, async (connection, estado) => {
        const user = await buscarUsuarioAtivo(usuario, connection);
        if (Number(estado.minutos_restantes) > 0) {
            await registrarTentativa(
                connection,
                usuario,
                user?.id ?? null,
                ip,
                false
            );
            return {
                ok: false,
                motivo: 'bloqueado',
                minutosRestantes: Number(estado.minutos_restantes),
            };
        }

        const senhaCorreta =
            Boolean(user?.senha_hash) &&
            (await bcrypt.compare(senha, user.senha_hash));
        // Um bloqueio vencido começa uma nova contagem; sucesso também a zera.
        const falhasAnteriores = estado.bloqueado_ate ? 0 : estado.falhas;
        const falhas = senhaCorreta ? 0 : falhasAnteriores + 1;
        const minutos = falhas >= MAX_TENTATIVAS ? MINUTOS_BLOQUEIO : 0;
        await salvarBloqueio(connection, usuario, falhas, minutos);
        await registrarTentativa(
            connection,
            usuario,
            user?.id ?? null,
            ip,
            senhaCorreta
        );

        if (senhaCorreta) {
            return {
                ok: true,
                perfil: PERFIS[user.perfil] || user.perfil,
                exigeTrocaSenha: Boolean(user.deve_trocar_senha),
            };
        }
        if (minutos) {
            return {
                ok: false,
                motivo: 'bloqueado',
                minutosRestantes: minutos,
            };
        }
        return { ok: false, motivo: 'credenciais' };
    });
}
