import { describe, expect, it, vi } from 'vitest';
import { createStoreRefresh } from './storeRefresh.ts';

describe('Ricaricamento dati del circolo', () => {
    it('condivide solo richieste automatiche ancora in corso, anche in StrictMode', async () => {
        const refresh = createStoreRefresh();
        const load = vi.fn(async () => {});
        const first = refresh('/api/data', 'club', load, true);
        expect(refresh('/api/data', 'club', load, true)).toBe(first);
        await first;
        await refresh('/api/data', 'club', load, true);
        expect(load).toHaveBeenCalledTimes(2);
    });

    it('una scrittura forza una nuova lettura e la vecchia risposta non la rimuove', async () => {
        const refresh = createStoreRefresh();
        let finish!: () => void;
        const old = refresh('/api/data', 'club', async () => {}, true);
        const load = vi.fn(() => new Promise<void>(resolve => { finish = resolve; }));
        const afterSave = refresh('/api/data', 'club', load);
        expect(afterSave).not.toBe(old);
        await old;
        expect(refresh('/api/data', 'club', load, true)).toBe(afterSave);
        expect(load).toHaveBeenCalledTimes(1);
        finish();
        await afterSave;
    });

    it('separa circoli, sessioni brevi e istanze diverse', async () => {
        const refresh = createStoreRefresh();
        const load = vi.fn(async () => {});
        await Promise.all([
            refresh('/api/data', 'A', load, true),
            refresh('/api/data', 'B', load, true),
            refresh('/api/session/data', 'B', load, true),
            createStoreRefresh()('/api/session/data', 'B', load, true),
        ]);
        expect(load).toHaveBeenCalledTimes(4);
    });

    it('consente il nuovo tentativo dopo un errore', async () => {
        const refresh = createStoreRefresh();
        await expect(refresh('/api/data', 'A', async () => { throw Error('rete'); }, true)).rejects.toThrow('rete');
        const retry = vi.fn(async () => {});
        await refresh('/api/data', 'A', retry, true);
        expect(retry).toHaveBeenCalledOnce();
    });
});
