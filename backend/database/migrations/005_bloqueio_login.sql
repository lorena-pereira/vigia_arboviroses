/* 005: estado persistente do bloqueio de login.
   Reaplicável em bancos existentes; não altera nem apaga dados anteriores.
   A collation segue o banco, como Usuario.login na migration 001. */
CREATE TABLE IF NOT EXISTS BloqueioLogin (
    login VARCHAR(50) NOT NULL PRIMARY KEY,
    falhas TINYINT UNSIGNED NOT NULL DEFAULT 0,
    bloqueado_ate DATETIME(3),
    atualizado_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB;
