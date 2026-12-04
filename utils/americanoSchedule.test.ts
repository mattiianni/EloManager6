import { describe, expect, it } from 'vitest';
import { generateBalancedAmericanoSchedule, AmericanoScheduledMatch } from './americanoSchedule.ts';

// Algoritmo precedente (fino alla 6.14.1), solo come riferimento per il confronto
function legacySchedule(ids: string[], fields: number, rounds: number): AmericanoScheduledMatch[] {
    const n = ids.length;
    const ppr = Math.floor(Math.min(n, fields * 4) / 4) * 4;
    const bpr = n - ppr;
    const bc = new Map(ids.map(id => [id, 0]));
    let arr = ids.slice();
    const rot = (a: string[]) => { const r = a.slice(1); const l = r.pop() as string; return [a[0], l, ...r]; };
    const out: AmericanoScheduledMatch[] = [];
    for (let r = 0; r < rounds; r++) {
        let act: string[];
        if (bpr > 0) {
            const s = [...arr].sort((a, b) => (bc.get(a) || 0) - (bc.get(b) || 0));
            const ben = new Set(s.slice(0, bpr));
            ben.forEach(p => bc.set(p, (bc.get(p) || 0) + 1));
            act = arr.filter(p => !ben.has(p));
        } else act = arr.slice();
        const rp: [string, string][] = [];
        for (let i = 0; i < act.length / 2; i++) rp.push([act[i], act[act.length - 1 - i]]);
        let pm = rp.slice();
        if (r % 2 === 1 && pm.length > 2) pm = [rp[0], ...rp.slice(2), rp[1]];
        for (let i = 0; i < Math.floor(pm.length / 2); i++) out.push({ team1: pm[2 * i], team2: pm[2 * i + 1], roundNumber: r + 1 });
        arr = rot(arr);
    }
    return out;
}

const key = (a: string, b: string) => [a, b].sort().join('|');

function metrics(ids: string[], ms: AmericanoScheduledMatch[]) {
    const partners = new Map<string, number>();
    const opponents = new Map<string, number>();
    const played = new Map<string, number>(ids.map(id => [id, 0]));
    for (const m of ms) {
        for (const t of [m.team1, m.team2]) partners.set(key(t[0], t[1]), (partners.get(key(t[0], t[1])) || 0) + 1);
        for (const a of m.team1) for (const b of m.team2) opponents.set(key(a, b), (opponents.get(key(a, b)) || 0) + 1);
        [...m.team1, ...m.team2].forEach(p => played.set(p, (played.get(p) || 0) + 1));
    }
    const totalPairs = ids.length * (ids.length - 1) / 2;
    return {
        repeatedPartners: [...partners.values()].reduce((s, v) => s + (v - 1), 0),
        maxOpponent: Math.max(0, ...opponents.values()),
        neverFaced: totalPairs - opponents.size,
        playedSpread: Math.max(...played.values()) - Math.min(...played.values()),
    };
}

const players = (n: number) => Array.from({ length: n }, (_, i) => `p${String(i).padStart(2, '0')}`);
const CASES: [number, number, number][] = [
    [4, 1, 3], [5, 1, 5], [6, 1, 5], [7, 1, 6], [8, 2, 7], [8, 2, 3], [8, 1, 7], [9, 2, 8], [10, 2, 9],
    [10, 2, 4], [11, 2, 10], [12, 3, 11], [12, 2, 11], [12, 3, 5], [16, 4, 15], [20, 5, 19], [24, 6, 23],
];

describe('Americano — calendario equilibrato', () => {
    it.each(CASES)('%i giocatori, %i campi, %i turni: struttura valida', (n, f, r) => {
        const ids = players(n);
        const ms = generateBalancedAmericanoSchedule(ids, f, r);
        const byRound = new Map<number, AmericanoScheduledMatch[]>();
        ms.forEach(m => byRound.set(m.roundNumber, [...(byRound.get(m.roundNumber) || []), m]));
        expect(byRound.size).toBe(r);
        for (const list of byRound.values()) {
            expect(list.length).toBeLessThanOrEqual(f);
            const used = list.flatMap(m => [...m.team1, ...m.team2]);
            expect(new Set(used).size).toBe(used.length); // nessuno gioca due partite nello stesso turno
        }
        expect(metrics(ids, ms).playedSpread).toBeLessThanOrEqual(1); // riposi equi
    });

    it.each(CASES)('%i giocatori, %i campi, %i turni: mai peggio dell\'algoritmo precedente', (n, f, r) => {
        const ids = players(n);
        const now = metrics(ids, generateBalancedAmericanoSchedule(ids, f, r));
        const before = metrics(ids, legacySchedule(ids, f, r));
        expect(now.repeatedPartners).toBeLessThanOrEqual(before.repeatedPartners);
        expect(now.maxOpponent).toBeLessThanOrEqual(before.maxOpponent);
        expect(now.neverFaced).toBeLessThanOrEqual(before.neverFaced);
    });

    it('turni completi con tutti in campo: ognuno con tutti, una volta', () => {
        for (const [n, f] of [[4, 1], [8, 2], [12, 3], [16, 4]] as const) {
            const ids = players(n);
            expect(metrics(ids, generateBalancedAmericanoSchedule(ids, f, n - 1)).repeatedPartners).toBe(0);
        }
    });

    it('casi con riposi (prima con compagni ripetuti): nessun compagno ripetuto', () => {
        for (const [n, f, r] of [[10, 2, 9], [9, 2, 8], [6, 1, 5], [7, 1, 6], [8, 1, 7], [11, 2, 10], [12, 2, 11]] as const) {
            const ids = players(n);
            expect(metrics(ids, generateBalancedAmericanoSchedule(ids, f, r)).repeatedPartners).toBe(0);
        }
    });

    it('12 giocatori su 3 campi: avversari distribuiti (prima fino a 8 volte la stessa persona)', () => {
        const ids = players(12);
        expect(metrics(ids, generateBalancedAmericanoSchedule(ids, 3, 11)).maxOpponent).toBeLessThanOrEqual(3);
    });

    it('calendari lunghi restano veloci (il calendario si ricalcola nello schermo del torneo)', () => {
        for (const [n, f, r] of [[13, 2, 12], [16, 2, 15], [24, 6, 23]] as const) {
            const start = performance.now();
            generateBalancedAmericanoSchedule(players(n), f, r);
            expect(performance.now() - start).toBeLessThan(500);
        }
    });

    it('deterministico: stessi giocatori, campi e turni → stesso calendario', () => {
        const ids = players(10);
        expect(generateBalancedAmericanoSchedule(ids, 2, 9)).toEqual(generateBalancedAmericanoSchedule(ids, 2, 9));
    });

    it('meno di 4 giocatori: errore come prima', () => {
        expect(() => generateBalancedAmericanoSchedule(players(3), 1, 2)).toThrow();
    });
});
