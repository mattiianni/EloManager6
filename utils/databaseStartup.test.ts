import { describe, expect, it, vi } from 'vitest';
import { createDatabaseStartup } from './databaseStartup.js';

describe('Inizializzazione Neon', () => {
    it('con schema aggiornato esegue un solo controllo in lettura anche con richieste concorrenti', async () => {
        const sql = vi.fn(async (query: TemplateStringsArray) => {
            const statement = query.join('?');
            expect(statement.trim()).toMatch(/^SELECT/);
            expect(statement).not.toMatch(/\b(UPDATE|DELETE|CREATE|INSERT|ALTER)\b/i);
            return [{ ready: true }];
        });
        const migrate = vi.fn();
        const ready = createDatabaseStartup(sql, migrate);
        await Promise.all([ready(), ready(), ready()]);
        await ready();
        expect(sql).toHaveBeenCalledOnce();
        expect(migrate).not.toHaveBeenCalled();
    });

    it('attende il completamento della migrazione e verifica il risultato prima di servire i dati', async () => {
        let migrated = false;
        const sql = vi.fn(async () => [{ ready: migrated }]);
        const migrate = vi.fn(async () => { migrated = true; });
        const ready = createDatabaseStartup(sql, migrate);
        await Promise.all([ready(), ready()]);
        expect(migrate).toHaveBeenCalledOnce();
        expect(sql).toHaveBeenCalledTimes(2);
    });

    it('inizializza anche un database privo della tabella workspaces', async () => {
        const sql = vi.fn().mockRejectedValueOnce(Object.assign(Error('workspaces'), { code: '42P01' }))
            .mockResolvedValue([{ ready: true }]);
        const migrate = vi.fn();
        await createDatabaseStartup(sql, migrate)();
        expect(migrate).toHaveBeenCalledOnce();
    });

    it('un errore di rete non avvia migrazioni e consente di riprovare', async () => {
        const sql = vi.fn().mockRejectedValueOnce(Error('rete')).mockResolvedValue([{ ready: true }]);
        const migrate = vi.fn();
        const ready = createDatabaseStartup(sql, migrate);
        await expect(ready()).rejects.toThrow('rete');
        await ready();
        expect(migrate).not.toHaveBeenCalled();
    });

    it('uno schema ancora incompleto non viene memorizzato come pronto', async () => {
        const sql = vi.fn().mockResolvedValue([{ ready: false }]);
        const ready = createDatabaseStartup(sql, vi.fn());
        await expect(ready()).rejects.toThrow('incomplete');
        sql.mockResolvedValue([{ ready: true }]);
        await ready();
        expect(sql).toHaveBeenCalledTimes(3);
    });
});
