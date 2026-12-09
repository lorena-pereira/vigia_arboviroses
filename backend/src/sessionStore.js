import session from 'express-session';
import expressMySQLSession from 'express-mysql-session';
import { db } from './config/db.js';

export const SESSION_COOKIE_NAME = 'sessionId';
export const SESSION_TIMEOUT_MS = 8 * 60 * 60 * 1000; // 8 horas
export const SESSION_WARNING_MS = 5 * 60 * 1000; // 5 minutos

export const SESSION_COOKIE_OPTIONS = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
};

export function clearSessionCookie(res) {
    res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS);
}

const MySQLStore = expressMySQLSession(session);

export const sessionStore = new MySQLStore(
    {
        clearExpired: process.env.NODE_ENV !== 'test',
        checkExpirationInterval: 15 * 60 * 1000,
        expiration: SESSION_TIMEOUT_MS,
        createDatabaseTable: true,
    },
    db
);

export const sessionMiddleware = session({
    name: SESSION_COOKIE_NAME,
    secret:
        process.env.SESSION_SECRET ||
        (process.env.NODE_ENV !== 'production'
            ? 'dev-secret-local'
            : undefined),
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
        ...SESSION_COOKIE_OPTIONS,
        maxAge: SESSION_TIMEOUT_MS,
    },
});
