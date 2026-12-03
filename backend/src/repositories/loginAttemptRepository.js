import { db } from '../config/db.js';

// Serializa tentativas do mesmo login, inclusive entre processos diferentes.
export async function comBloqueioLogin(login, executar) {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        await connection.execute(
            `INSERT INTO BloqueioLogin (login) VALUES (?)
             ON DUPLICATE KEY UPDATE login = BloqueioLogin.login`,
            [login]
        );
        const [[estado]] = await connection.execute(
            `SELECT falhas, bloqueado_ate,
                GREATEST(0, COALESCE(CEIL(TIMESTAMPDIFF(MICROSECOND,
                    CURRENT_TIMESTAMP(3), bloqueado_ate) / 60000000), 0))
                    AS minutos_restantes
             FROM BloqueioLogin WHERE login = ? FOR UPDATE`,
            [login]
        );
        const resultado = await executar(connection, estado);
        await connection.commit();
        return resultado;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

export async function salvarBloqueio(connection, login, falhas, minutos) {
    await connection.execute(
        `UPDATE BloqueioLogin SET falhas = ?,
            bloqueado_ate = IF(? > 0,
                DATE_ADD(CURRENT_TIMESTAMP(3), INTERVAL ? MINUTE), NULL),
            atualizado_em = CURRENT_TIMESTAMP(3)
         WHERE login = ?`,
        [falhas, minutos, minutos, login]
    );
}

export async function registrarTentativa(
    connection,
    login,
    usuarioId,
    ip,
    sucesso
) {
    // O nome email_tentado vem do modelo 001; guarda o login informado na tela.
    await connection.execute(
        `INSERT INTO TentativaLogin
            (email_tentado, fk_Usuario_id, ip_origem, sucesso)
         VALUES (?, ?, ?, ?)`,
        [login, usuarioId, ip, sucesso]
    );
}
