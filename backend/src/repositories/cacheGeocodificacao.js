import { setTimeout as aguardar } from 'node:timers/promises';
import { db } from '../config/db.js';

async function buscar(conexao, chave) {
    const [[registro]] = await conexao.execute(
        'SELECT latitude, longitude FROM CacheGeocodificacao WHERE chave = ?',
        [chave]
    );
    if (!registro) return undefined;
    if (registro.latitude === null) return null;
    return {
        latitude: Number(registro.latitude),
        longitude: Number(registro.longitude),
    };
}

export async function consultarComCache(chave, consultar) {
    const existente = await buscar(db, chave);
    if (existente !== undefined) return existente;

    const conexao = await db.getConnection();
    const trava = 'vigia.nominatim';
    let bloqueada = false;
    try {
        // A trava é compartilhada pelos processos que usam o mesmo MySQL.
        const [[linha]] = await conexao.execute(
            'SELECT GET_LOCK(?, 30) AS obtida',
            [trava]
        );
        bloqueada = linha.obtida === 1;
        if (!bloqueada)
            throw new Error('Geocodificador ocupado. Tente novamente.');
        const atual = await buscar(conexao, chave);
        if (atual !== undefined) return atual;

        // Mesmo após reinício, toda consulta externa começa ao menos 1 s após a anterior.
        await aguardar(1000);
        const ponto = await consultar();
        await conexao.execute(
            'INSERT INTO CacheGeocodificacao (chave, latitude, longitude) VALUES (?, ?, ?)',
            [chave, ponto?.latitude ?? null, ponto?.longitude ?? null]
        );
        return ponto;
    } finally {
        try {
            if (bloqueada)
                await conexao.execute('SELECT RELEASE_LOCK(?)', [trava]);
            conexao.release();
        } catch {
            conexao.destroy();
        }
    }
}
