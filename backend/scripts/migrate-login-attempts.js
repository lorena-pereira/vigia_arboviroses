import { readFile } from 'node:fs/promises';
import { db } from '../src/config/db.js';

try {
    const sql = await readFile(
        new URL(
            '../database/migrations/005_bloqueio_login.sql',
            import.meta.url
        ),
        'utf8'
    );
    await db.query(sql);
    console.log('Migration 005 aplicada: bloqueio de login persistente.');
} finally {
    await db.end();
}
