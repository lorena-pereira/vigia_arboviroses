
import { db } from '../config/db.js';

export async function buscarUsuarioAtivo(login) {
    const [usuarios] = await db.execute(
        `SELECT id, nome, login, senha_hash, perfil, ativo,
                deve_trocar_senha
         FROM Usuario
         WHERE login = ? AND ativo = TRUE
         LIMIT 1`,
        [login]
    );

    return usuarios[0] || null;
}

export async function atualizarSenhaHash(login, senhaHash) {
    const [resultado] = await db.execute(
        `UPDATE Usuario
         SET senha_hash = ?, deve_trocar_senha = FALSE
         WHERE login = ? AND ativo = TRUE`,
        [senhaHash, login]
    );

    return resultado.affectedRows === 1;
}
