import { describe, expect, it } from 'vitest';
import {
    buildSessionLink, parseSessionHash, selectActiveToken,
    SESSION_META_KEY, SESSION_TOKEN_KEY, WORKSPACE_TOKEN_KEY,
} from './sessionToken.ts';
import { formatRemaining, getSessionClock, SESSION_WARNING_MS } from './sessionClock.ts';
import { classifySessionResponse, requestHasAuthorization } from './sessionFetchGuard.ts';

const memStore = (init: Record<string, string> = {}) => {
    const data = new Map(Object.entries(init));
    return {
        getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
        removeItem: (k: string) => { data.delete(k); },
        has: (k: string) => data.has(k),
    };
};
const NOW = new Date('2026-12-04T10:00:00Z').getTime();
const meta = (expiresAt: string) => JSON.stringify({ id: 's', tournamentId: 't', expiresAt });

describe('selectActiveToken — il login normale non viene mai toccato', () => {
    it('sessione valida: ha la precedenza', () => {
        const ss = memStore({ [SESSION_TOKEN_KEY]: 'S', [SESSION_META_KEY]: meta('2026-12-04T16:00:00Z') });
        const ls = memStore({ [WORKSPACE_TOKEN_KEY]: 'W' });
        expect(selectActiveToken(ss, ls, NOW)).toEqual({ token: 'S', scope: 'session' });
        expect(ls.has(WORKSPACE_TOKEN_KEY)).toBe(true);
    });
    it('sessione scaduta: rimossa, si torna al login normale', () => {
        const ss = memStore({ [SESSION_TOKEN_KEY]: 'S', [SESSION_META_KEY]: meta('2026-12-04T09:00:00Z') });
        const ls = memStore({ [WORKSPACE_TOKEN_KEY]: 'W' });
        expect(selectActiveToken(ss, ls, NOW)).toEqual({ token: 'W', scope: 'workspace' });
        expect(ss.has(SESSION_TOKEN_KEY)).toBe(false);
    });
    it('nessun token', () => {
        expect(selectActiveToken(memStore(), memStore(), NOW)).toEqual({ token: null, scope: null });
    });
    it('storage non disponibile (navigazione privata): nessun errore', () => {
        const broken = { getItem: () => { throw new Error('denied'); }, removeItem: () => { throw new Error('denied'); } };
        expect(selectActiveToken(broken, broken, NOW)).toEqual({ token: null, scope: null });
    });
});

describe('link della sessione', () => {
    const token = 'a'.repeat(43);
    it('costruzione e lettura del frammento', () => {
        const link = buildSessionLink('https://app.example.it/', token);
        expect(link).toBe(`https://app.example.it/#sessione=${token}`);
        expect(parseSessionHash(new URL(link).hash)).toBe(token);
    });
    it('frammenti non validi', () => {
        expect(parseSessionHash('')).toBeNull();
        expect(parseSessionHash('#altro=1')).toBeNull();
        expect(parseSessionHash('#sessione=corto')).toBeNull();
    });
});

describe('orologio della sessione', () => {
    it('avviso a 15 minuti e scadenza', () => {
        const exp = new Date(NOW + SESSION_WARNING_MS + 60000).toISOString();
        expect(getSessionClock(exp, NOW).warning).toBe(false);
        expect(getSessionClock(exp, NOW + 120000).warning).toBe(true);
        expect(getSessionClock(exp, NOW + SESSION_WARNING_MS + 60000).expired).toBe(true);
    });
    it('tempo residuo leggibile', () => {
        expect(formatRemaining((60 + 52) * 60000)).toBe('1 h 52 min');
        expect(formatRemaining(120 * 60000)).toBe('2 h');
        expect(formatRemaining(12 * 60000 + 30000)).toBe('12 min');
        expect(formatRemaining(30000)).toBe('meno di 1 min');
        expect(formatRemaining(0)).toBe('scaduta');
    });
});

describe('classifySessionResponse', () => {
    it('401 su API → uscita; login e link esclusi', () => {
        expect(classifySessionResponse('/api/matches', 401)).toBe('expired');
        expect(classifySessionResponse('http://localhost:3000/api/session/data', 401)).toBe('expired');
        expect(classifySessionResponse('/api/auth/login', 401)).toBeNull();
        expect(classifySessionResponse('/api/auth/session-link', 401)).toBeNull();
    });
    it('401 di una richiesta SENZA credenziali (es. log della console) non chiude la sessione', () => {
        expect(classifySessionResponse('/api/log_frontend', 401, null, false)).toBeNull();
        expect(classifySessionResponse('/api/matches', 401, null, true)).toBe('expired');
    });
    it('riconosce l\'intestazione Authorization in ogni forma', () => {
        expect(requestHasAuthorization('/api/x', { headers: { Authorization: 'Bearer t' } })).toBe(true);
        expect(requestHasAuthorization('/api/x', { headers: { 'Content-Type': 'application/json' } })).toBe(false);
        expect(requestHasAuthorization('/api/x', { headers: [['authorization', 'Bearer t']] })).toBe(true);
        expect(requestHasAuthorization('/api/x', { headers: new Headers({ Authorization: 'Bearer t' }) })).toBe(true);
        expect(requestHasAuthorization('/api/x')).toBe(false);
    });
    it('409 sola lettura e 403 vietato solo con il codice di sessione', () => {
        expect(classifySessionResponse('/api/matches', 409, 'SESSION_READ_ONLY')).toBe('read_only');
        expect(classifySessionResponse('/api/data', 403, 'SESSION_FORBIDDEN')).toBe('forbidden');
        expect(classifySessionResponse('/api/matches', 409, 'ALTRO')).toBeNull();
        expect(classifySessionResponse('/index.html', 401)).toBeNull();
    });
});
