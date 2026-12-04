import { describe, expect, it } from 'vitest';
import {
    computeExpiresAt, generateLinkToken, hashLinkToken, isCodeInUse, isSessionUsable,
    isValidSessionCode, isValidSessionDuration, secondsUntil,
} from './shortSession.js';

const NOW = new Date('2026-12-04T10:00:00Z');

describe('durata e scadenza', () => {
    it('solo 6, 12 e 24 ore', () => {
        expect([6, 12, 24].every(isValidSessionDuration)).toBe(true);
        expect([0, 1, 8, 48, '6x' as any].some(isValidSessionDuration)).toBe(false);
        expect(computeExpiresAt(6, NOW).toISOString()).toBe('2026-12-04T16:00:00.000Z');
        expect(computeExpiresAt(24, NOW).toISOString()).toBe('2026-12-05T10:00:00.000Z');
        expect(() => computeExpiresAt(8, NOW)).toThrow();
    });
    it('sessione utilizzabile: attiva, non revocata, non scaduta (alla scadenza esatta non più)', () => {
        const exp = '2026-12-04T16:00:00Z';
        expect(isSessionUsable({ is_active: true, expires_at: exp }, NOW)).toBe(true);
        expect(isSessionUsable({ is_active: false, expires_at: exp }, NOW)).toBe(false);
        expect(isSessionUsable({ is_active: true, revoked_at: NOW, expires_at: exp }, NOW)).toBe(false);
        expect(isSessionUsable({ is_active: true, expires_at: exp }, new Date(exp))).toBe(false);
        expect(isSessionUsable(null, NOW)).toBe(false);
    });
    it('secondi rimasti per il token', () => {
        expect(secondsUntil('2026-12-04T11:00:00Z', NOW)).toBe(3600);
        expect(secondsUntil('2026-12-04T09:00:00Z', NOW)).toBe(0);
    });
});

describe('codice e link', () => {
    it('codice di 6 cifre', () => {
        expect(isValidSessionCode('123456')).toBe(true);
        expect(['12345', '1234567', 'abcdef', '12 456'].some(isValidSessionCode)).toBe(false);
    });
    it('token del link ad alta entropia e salvato come impronta', () => {
        const t = generateLinkToken();
        expect(t.length).toBeGreaterThanOrEqual(40);
        expect(generateLinkToken()).not.toBe(t);
        expect(hashLinkToken(t)).toMatch(/^[0-9a-f]{64}$/);
        expect(hashLinkToken(t)).toBe(hashLinkToken(t));
    });
});

describe('isCodeInUse — unicità tra i codici attivi', () => {
    const compare = async (code: string, hash: string) => hash === `hash:${code}`;
    it('uguale a una sessione attiva', async () => {
        expect(await isCodeInUse('111111', { activeSessionCodes: ['111111'] })).toBe(true);
    });
    it('uguale a un codice di accesso attivo in chiaro', async () => {
        expect(await isCodeInUse('222222', { activeAccessCodes: [{ code_plain: '222222', code_hash: 'x' }] })).toBe(true);
    });
    it('codice di accesso storico solo con hash: confronto bcrypt', async () => {
        expect(await isCodeInUse('333333', { activeAccessCodes: [{ code_plain: null, code_hash: 'hash:333333' }], compare })).toBe(true);
        expect(await isCodeInUse('444444', { activeAccessCodes: [{ code_plain: null, code_hash: 'hash:333333' }], compare })).toBe(false);
    });
    it('codice libero (sessioni scadute non vengono passate tra le attive)', async () => {
        expect(await isCodeInUse('555555', { activeSessionCodes: ['111111'], activeAccessCodes: [{ code_plain: '222222' }], compare })).toBe(false);
    });
});
