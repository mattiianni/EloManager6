/**
 * Regole delle "sessioni brevi" lato server (durata, scadenza, unicità del codice, token del link).
 * Funzioni pure: il confronto bcrypt viene iniettato, così i test non dipendono dal DB.
 */
import { createHash, randomBytes } from 'crypto';

export const SESSION_DURATIONS_HOURS = Object.freeze([6, 12, 24]);
export const DEFAULT_SESSION_HOURS = 6;
const CODE_RE = /^\d{6}$/;

export const isValidSessionCode = (code) => typeof code === 'string' && CODE_RE.test(code);

export const isValidSessionDuration = (hours) => SESSION_DURATIONS_HOURS.includes(Number(hours));

/** @returns {Date} */
export function computeExpiresAt(durationHours, now = new Date()) {
    if (!isValidSessionDuration(durationHours)) throw new Error('Durata non valida');
    return new Date(now.getTime() + Number(durationHours) * 3600 * 1000);
}

/**
 * La sessione è utilizzabile? (attiva, non revocata, non scaduta: alla scadenza esatta non lo è più)
 * @param {{ is_active?: boolean, revoked_at?: any, expires_at?: any } | null | undefined} row
 */
export function isSessionUsable(row, now = new Date()) {
    if (!row || row.is_active === false || row.revoked_at) return false;
    const expires = new Date(row.expires_at);
    return Number.isFinite(expires.getTime()) && expires.getTime() > now.getTime();
}

/** Secondi rimasti (per la scadenza del token di sessione). */
export function secondsUntil(expiresAt, now = new Date()) {
    return Math.max(0, Math.floor((new Date(expiresAt).getTime() - now.getTime()) / 1000));
}

/** Token casuale ad alta entropia per il link (mai il codice a 6 cifre). */
export const generateLinkToken = () => randomBytes(32).toString('base64url');

/** Nel DB si salva solo l'impronta del token del link. */
export const hashLinkToken = (token) => createHash('sha256').update(String(token)).digest('hex');

/**
 * Un codice è già in uso tra i codici ATTIVI? (sessioni brevi attive e codici di accesso attivi)
 * I codici di accesso storici senza `code_plain` si confrontano con l'hash tramite `compare` (bcrypt).
 * @param {string} code
 * @param {{ activeSessionCodes?: string[], activeAccessCodes?: Array<{code_plain?: string|null, code_hash?: string}>, compare?: (code: string, hash: string) => Promise<boolean> }} sources
 */
export async function isCodeInUse(code, { activeSessionCodes = [], activeAccessCodes = [], compare } = {}) {
    if (activeSessionCodes.includes(code)) return true;
    for (const ac of activeAccessCodes) {
        if (ac.code_plain) {
            if (ac.code_plain === code) return true;
        } else if (ac.code_hash && compare && await compare(code, ac.code_hash)) {
            return true;
        }
    }
    return false;
}
