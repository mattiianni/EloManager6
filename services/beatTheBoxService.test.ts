import { describe, expect, it } from 'vitest';
import { FieldPosition, Player } from '../types.ts';
import {
    BoxStanding,
    createFinalsMatches,
    createSemifinalsAndFinalsFor2Boxes,
    playoffTypeAllowsFinalsOnly,
    resolveBeatBoxPlayoffType,
} from './beatTheBoxService.ts';

const player = (id: string): Player => ({
    id, name: id, surname: 'X', position: FieldPosition.Indifferente, currentElo: 1500, initialElo: 1500,
} as Player);

const makeBox = (boxNumber: number, prefix: string): BoxStanding => ({
    boxNumber,
    standings: [0, 1, 2, 3].map(i => ({
        player: player(`${prefix}${i + 1}`), points: 3 - i, gamesWon: 0, gamesLost: 0, gameDifference: 0, rank: i + 1,
    })),
});
const boxes = (n: number) => Array.from({ length: n }, (_, i) => makeBox(i + 1, String.fromCharCode(65 + i)));
const sorted = (t: [string, string]) => [...t].sort().join('+');

describe('Beat the Box 8 persone (2 box) con semifinali — tabellone 1 contro 4', () => {
    const { semifinals, finals } = createSemifinalsAndFinalsFor2Boxes(boxes(2), '2026-11-20');

    it('semifinale 1 = A1+B2 contro B3+A4, semifinale 2 = B1+A2 contro A3+B4', () => {
        expect(semifinals).toHaveLength(2);
        expect(semifinals.every(m => m.phase === 'semifinal')).toBe(true);
        expect([sorted(semifinals[0].team1), sorted(semifinals[0].team2)]).toEqual(['A1+B2', 'A4+B3']);
        expect([sorted(semifinals[1].team1), sorted(semifinals[1].team2)]).toEqual(['A2+B1', 'A3+B4']);
    });

    it('tutti gli 8 giocatori compaiono una sola volta e nessuna coppia ripete il compagno del box', () => {
        const ids = semifinals.flatMap(m => [...m.team1, ...m.team2]);
        expect(new Set(ids).size).toBe(8);
        semifinals.forEach(m => [m.team1, m.team2].forEach(t => expect(t[0][0]).not.toBe(t[1][0])));
    });

    it('senza risultati non genera le finali', () => {
        expect(finals).toEqual([]);
    });

    it.each([
        ['team1', 'team1', 'A1+B2', 'A2+B1', 'A4+B3', 'A3+B4'],
        ['team2', 'team2', 'A4+B3', 'A3+B4', 'A1+B2', 'A2+B1'],
        ['team1', 'team2', 'A1+B2', 'A3+B4', 'A4+B3', 'A2+B1'],
        ['team2', 'team1', 'A4+B3', 'A2+B1', 'A1+B2', 'A3+B4'],
    ] as const)('finali con vincitori %s/%s', (w1, w2, f1a, f1b, f2a, f2b) => {
        const r = createSemifinalsAndFinalsFor2Boxes(boxes(2), '2026-11-20', { sf1Winner: w1, sf2Winner: w2 });
        expect(r.finals.map(m => m.phase)).toEqual(['final_1_2', 'final_3_4']);
        expect([sorted(r.finals[0].team1), sorted(r.finals[0].team2)]).toEqual([f1a, f1b]);
        expect([sorted(r.finals[1].team1), sorted(r.finals[1].team2)]).toEqual([f2a, f2b]);
    });
});

describe('createFinalsMatches — instradamento', () => {
    it('2 box solo finali: invariato (nessuna semifinale, 2 finali)', () => {
        const r = createFinalsMatches(2, boxes(2), '2026-11-20', undefined, 'finals_only');
        expect(r.semifinals).toBeUndefined();
        expect(r.finals.map(m => m.phase)).toEqual(['final_1_2', 'final_3_4']);
        expect([sorted(r.finals[0].team1), sorted(r.finals[0].team2)]).toEqual(['A1+B2', 'A2+B1']);
        expect([sorted(r.finals[1].team1), sorted(r.finals[1].team2)]).toEqual(['A3+B4', 'A4+B3']);
    });

    it('2 box con semifinali: 2 semifinali', () => {
        const r = createFinalsMatches(2, boxes(2), '2026-11-20', undefined, 'semifinals');
        expect(r.semifinals).toHaveLength(2);
    });

    it.each([5, 6])('%i box con "solo finali" non produce mai una fase finale vuota', (n) => {
        const r = createFinalsMatches(n, boxes(n), '2026-11-20', undefined, 'finals_only');
        expect((r.semifinals ?? []).length).toBeGreaterThan(0);
    });

    it('la scelta "solo finali" è prevista solo da 2 a 4 box', () => {
        expect([1, 2, 3, 4, 5, 6].map(playoffTypeAllowsFinalsOnly)).toEqual([false, true, true, true, false, false]);
    });
});

describe('resolveBeatBoxPlayoffType', () => {
    it('valore salvato rispettato', () => {
        expect(resolveBeatBoxPlayoffType('semifinals', 2)).toBe('semifinals');
        expect(resolveBeatBoxPlayoffType('finals_only', 4)).toBe('finals_only');
    });
    it('assente: 2 box = solo finali (flusso storico), 3+ box = semifinali', () => {
        expect(resolveBeatBoxPlayoffType(undefined, 2)).toBe('finals_only');
        expect(resolveBeatBoxPlayoffType(null, 3)).toBe('semifinals');
        expect(resolveBeatBoxPlayoffType('', 4)).toBe('semifinals');
    });
});

import { applySemifinalTeamsToFinals, hasDecidedWinner } from './beatTheBoxService.ts';

describe('hasDecidedWinner — i pareggi non chiudono una fase finale', () => {
    it.each([
        [{ winner: 'team1' }, true],
        [{ winner: 'team2' }, true],
        [{ winner: 'draw' }, false],
        [{ winner: null }, false],
        [{}, false],
    ])('%j → %s', (m, expected) => {
        expect(hasDecidedWinner(m as any)).toBe(expected);
    });
});

describe('applySemifinalTeamsToFinals — finali dalle semifinali SALVATE (anche dopo Bypass)', () => {
    // Semifinali salvate con squadre DIVERSE da quelle "teoriche" delle classifiche (come dopo un Bypass)
    const savedSemis = [
        { team1: ['p1', 'p2'], team2: ['p3', 'p4'], winner: 'team2' },
        { team1: ['p5', 'p6'], team2: ['p7', 'p8'], winner: 'team1' },
    ];
    const generatedFinals = [
        { phase: 'final_1_2', team1: ['x1', 'x2'], team2: ['x3', 'x4'] },
        { phase: 'final_3_4', team1: ['x5', 'x6'], team2: ['x7', 'x8'] },
    ];

    it('1°-2° = vincitori delle semifinali salvate; 3°-4° = sconfitti', () => {
        const r = applySemifinalTeamsToFinals(generatedFinals, savedSemis);
        expect(r[0].team1).toEqual(['p3', 'p4']); // vince sf1 (team2)
        expect(r[0].team2).toEqual(['p5', 'p6']); // vince sf2 (team1)
        expect(r[1].team1).toEqual(['p1', 'p2']); // perde sf1
        expect(r[1].team2).toEqual(['p7', 'p8']); // perde sf2
    });

    it('la consolazione non viene toccata', () => {
        const withCons = [...generatedFinals, { phase: 'consolation', team1: ['c1', 'c2'], team2: ['c3', 'c4'] }];
        const r = applySemifinalTeamsToFinals(withCons, savedSemis);
        expect(r[2]).toEqual(withCons[2]);
    });

    it('semifinali non ancora decise (pareggio o senza esito): finali invariate', () => {
        const draw = [savedSemis[0], { ...savedSemis[1], winner: 'draw' }];
        expect(applySemifinalTeamsToFinals(generatedFinals, draw)).toEqual(generatedFinals);
        const none = [savedSemis[0], { ...savedSemis[1], winner: null }];
        expect(applySemifinalTeamsToFinals(generatedFinals, none)).toEqual(generatedFinals);
    });
});

import { checkPlayoffPhaseComplete, planBeatBoxResume } from './beatTheBoxService.ts';
import { Match } from '../types.ts';

describe('checkPlayoffPhaseComplete — pareggi e risultati mancanti', () => {
    it('tutto deciso', () => {
        expect(checkPlayoffPhaseComplete([{ winner: 'team1' }, { winner: 'team2' }], 'semifinali').ok).toBe(true);
    });
    it('pareggio: messaggio specifico', () => {
        const r = checkPlayoffPhaseComplete([{ winner: 'team1' }, { winner: 'draw', sets: [{ team1: 5, team2: 5 }] }], 'semifinali');
        expect(r.ok).toBe(false);
        expect(r.reason).toBe('draw');
        expect(r.message).toBe('Nelle semifinali non sono ammessi pareggi: modifica il punteggio.');
    });
    it('risultato mancante', () => {
        const r = checkPlayoffPhaseComplete([{ winner: 'team1' }, { winner: null }], 'finali');
        expect(r.reason).toBe('missing');
        expect(r.message).toBe('Inserisci i risultati di tutte le finali.');
    });
    it('pareggio + mancante: vince il messaggio del pareggio', () => {
        expect(checkPlayoffPhaseComplete([{ winner: 'draw', sets: [{ team1: 3, team2: 3 }] }, { winner: null }], 'finali').reason).toBe('draw');
    });
});

describe('planBeatBoxResume — ripresa delle fasi finali', () => {
    let seq = 0;
    const mk = (phase: string | null, t1: [string, string], t2: [string, string], winner: Match['winner'] = null): Match => ({
        id: `db-${++seq}`, tournamentId: 't', date: '2026-12-04', team1: t1, team2: t2, phase: phase as any,
        sets: winner ? [{ team1: winner === 'team1' ? 6 : (winner === 'draw' ? 3 : 2), team2: winner === 'team2' ? 6 : 3 }] : [{ team1: 0, team2: 0 }],
        winner,
    } as Match);
    const base = (numBoxes: number, storedPlayoffType: string | null, phaseMatches: Match[], tournamentStatus = 'scheduled') =>
        planBeatBoxResume({ numBoxes, storedPlayoffType, phaseMatches, standings: boxes(numBoxes), date: '2026-12-04', tournamentId: 't', tournamentStatus });

    it('2 box solo finali: riprende le 2 finali salvate', () => {
        const f1 = mk('final_1_2', ['A1', 'B2'], ['B1', 'A2']);
        const f2 = mk('final_3_4', ['A3', 'B4'], ['B3', 'A4']);
        const r = base(2, 'finals_only', [f1, f2]);
        expect(r.action).toBe('finals');
        expect(r.expectedTotal).toBe(2);
        expect(r.semifinals).toEqual([]);
        expect(r.finals.map(m => m.id)).toEqual([f1.id, f2.id]);
    });

    it('2 box con semifinali decise e senza finali: finali generate dalle semifinali salvate', () => {
        const s1 = mk('semifinal', ['A1', 'B2'], ['B3', 'A4'], 'team2');
        const s2 = mk('semifinal', ['B1', 'A2'], ['A3', 'B4'], 'team1');
        const r = base(2, 'semifinals', [s1, s2]);
        expect(r.action).toBe('finals');
        expect(r.expectedTotal).toBe(4);
        expect(r.finals.map(m => m.phase)).toEqual(['final_1_2', 'final_3_4']);
        expect(r.finals[0].team1).toEqual(['B3', 'A4']);
        expect(r.finals[0].team2).toEqual(['B1', 'A2']);
        expect(r.finals.every(m => m.id.startsWith('temp-final'))).toBe(true);
    });

    it('2 box: dopo Bypass le finali usano le squadre REALI delle semifinali', () => {
        const s1 = mk('semifinal', ['A1', 'A2'], ['B1', 'B2'], 'team1');
        const s2 = mk('semifinal', ['A3', 'A4'], ['B3', 'B4'], 'team2');
        const r = base(2, 'semifinals', [s1, s2]);
        expect(r.finals[0].team1).toEqual(['A1', 'A2']);
        expect(r.finals[0].team2).toEqual(['B3', 'B4']);
        expect(r.finals[1].team1).toEqual(['B1', 'B2']);
        expect(r.finals[1].team2).toEqual(['A3', 'A4']);
    });

    it('semifinale pareggiata: resta nella fase semifinali', () => {
        const s1 = mk('semifinal', ['A1', 'B2'], ['B3', 'A4'], 'draw');
        const s2 = mk('semifinal', ['B1', 'A2'], ['A3', 'B4'], 'team1');
        expect(base(2, 'semifinals', [s1, s2]).action).toBe('semifinals');
    });

    it('4 box "solo finali" (regressione): nessuna schermata semifinali vuota', () => {
        const rows = [
            mk('final_1_2', ['A1', 'B1'], ['C1', 'D1']), mk('final_3_4', ['A2', 'B2'], ['C2', 'D2']),
            mk('consolation', ['A3', 'B3'], ['C3', 'D3']), mk('consolation', ['A4', 'B4'], ['C4', 'D4']),
        ];
        const r = base(4, null, rows);
        expect(r.action).toBe('finals');
        expect(r.playoffType).toBe('finals_only');
        expect(r.semifinals).toEqual([]);
        expect(r.finals.map(m => m.id)).toEqual(rows.map(m => m.id));
    });

    it('4 box con semifinali: 5 partite attese, finali + consolazione generate', () => {
        const s1 = mk('semifinal', ['A1', 'D2'], ['B2', 'C1'], 'team1');
        const s2 = mk('semifinal', ['B1', 'C2'], ['A2', 'D1'], 'team2');
        const r = base(4, 'semifinals', [s1, s2]);
        expect(r.expectedTotal).toBe(5);
        expect(r.action).toBe('finals');
        expect(r.finals.map(m => m.phase)).toEqual(['final_1_2', 'final_3_4', 'consolation']);
    });

    it('3 box con semifinali (bug preesistente): le semifinali non diventano finali', () => {
        const s1 = mk('semifinal', ['A1', 'B2'], ['B1', 'C2'], 'team1');
        const s2 = mk('semifinal', ['C1', 'A2'], ['A3', 'B3'], 'team1');
        const r = base(3, 'semifinals', [s1, s2]);
        expect(r.expectedTotal).toBe(5);
        expect(r.semifinals.map(m => m.id)).toEqual([s1.id, s2.id]);
        expect(r.finals.map(m => m.phase)).toEqual(['final_1_2', 'final_3_4', 'consolation']);
    });

    it('dati storici senza fase, 3 box con 5 righe: prime 2 = semifinali, resto = finali salvate', () => {
        const rows = [
            mk(null, ['A1', 'B2'], ['B1', 'C2'], 'team1'), mk(null, ['C1', 'A2'], ['A3', 'B3'], 'team2'),
            mk(null, ['A1', 'B2'], ['A3', 'B3']), mk(null, ['B1', 'C2'], ['C1', 'A2']), mk(null, ['C3', 'A4'], ['B4', 'C4']),
        ];
        const r = base(3, null, rows);
        expect(r.semifinals.map(m => m.id)).toEqual([rows[0].id, rows[1].id]);
        expect(r.finals.map(m => m.id)).toEqual(rows.slice(2).map(m => m.id));
    });

    it('dati storici senza fase, 3 box con 3 righe: solo finali', () => {
        const rows = [mk(null, ['A1', 'B1'], ['C1', 'A2']), mk(null, ['B2', 'C2'], ['A3', 'B3']), mk(null, ['C3', 'A4'], ['B4', 'C4'])];
        const r = base(3, null, rows);
        expect(r.playoffType).toBe('finals_only');
        expect(r.semifinals).toEqual([]);
        expect(r.finals.map(m => m.id)).toEqual(rows.map(m => m.id));
    });

    it('dati misti: semifinali salvate come "ordinary" + finali con fase → nessuna schermata vuota', () => {
        const f12 = mk('final_1_2', ['A1', 'D2'], ['A2', 'D1']);
        const f34 = mk('final_3_4', ['B2', 'C1'], ['B1', 'C2']);
        const cons = mk('consolation', ['A3', 'B3'], ['C3', 'D3']);
        const o1 = mk('ordinary', ['A1', 'D2'], ['B2', 'C1'], 'team1');
        const o2 = mk('ordinary', ['B1', 'C2'], ['A2', 'D1'], 'team2');
        const r = base(4, 'semifinals', [f12, f34, cons, o1, o2]);
        expect(r.semifinals.map(m => m.id)).toEqual([o1.id, o2.id]);
        expect(r.action).toBe('finals');
        expect(r.finals.map(m => m.id)).toEqual([f12.id, f34.id, cons.id]);
    });

    it('torneo completato con tutte le fasi giocate: editor', () => {
        const rows = [mk('final_1_2', ['A1', 'B2'], ['B1', 'A2'], 'team1'), mk('final_3_4', ['A3', 'B4'], ['B3', 'A4'], 'team2')];
        expect(base(2, 'finals_only', rows, 'completed').action).toBe('editor');
    });
});

import { reuseSavedFinalIds } from './beatTheBoxService.ts';

describe('correzioni dopo la revisione', () => {
    let seq = 100;
    const mk = (phase: string | null, t1: [string, string], t2: [string, string], winner: Match['winner'] = null): Match => ({
        id: `db-${++seq}`, tournamentId: 't', date: '2026-12-04', team1: t1, team2: t2, phase: phase as any,
        sets: winner ? [{ team1: winner === 'team1' ? 6 : 2, team2: winner === 'team2' ? 6 : 3 }] : [{ team1: 0, team2: 0 }],
        winner,
    } as Match);
    const plan = (numBoxes: number, stored: string | null, rows: Match[], status = 'scheduled') =>
        planBeatBoxResume({ numBoxes, storedPlayoffType: stored, phaseMatches: rows, standings: boxes(numBoxes), date: '2026-12-04', tournamentId: 't', tournamentStatus: status });

    it('partita 0-0 (non giocata): "inserisci i risultati", non "pareggio"', () => {
        const r = checkPlayoffPhaseComplete([{ winner: 'draw', sets: [{ team1: 0, team2: 0 }] }], 'semifinali');
        expect(r.reason).toBe('missing');
        expect(checkPlayoffPhaseComplete([{ winner: 'draw', sets: [{ team1: 4, team2: 4 }] }], 'semifinali').reason).toBe('draw');
    });

    it('R1: 4 box "semifinali" salvato, in DB solo le finali (semifinali mai salvate): finali riprese così come sono', () => {
        const rows = [mk('final_1_2', ['A1', 'D2'], ['A2', 'D1']), mk('final_3_4', ['B2', 'C1'], ['B1', 'C2']), mk('consolation', ['A3', 'B3'], ['C3', 'D3'])];
        const r = plan(4, 'semifinals', rows);
        expect(r.action).toBe('finals');
        expect(r.playoffType).toBe('semifinals');
        expect(r.finals.map(m => m.id)).toEqual(rows.map(m => m.id));
        expect(r.finals.some(m => m.id.startsWith('temp'))).toBe(false);
    });

    it('R1: 2 box "semifinali" salvato con solo la finale 1-2 in DB: nessuna finale inventata dalle classifiche', () => {
        const f12 = mk('final_1_2', ['A1', 'B2'], ['B1', 'A2']);
        const r = plan(2, 'semifinals', [f12]);
        expect(r.finals.map(m => m.id)).toEqual([f12.id]);
    });

    it('tipo NON salvato con solo finali in DB (4 box): resta "solo finali" con le 4 partite', () => {
        const rows = [mk('final_1_2', ['A1', 'B1'], ['C1', 'D1']), mk('final_3_4', ['A2', 'B2'], ['C2', 'D2']), mk('consolation', ['A3', 'B3'], ['C3', 'D3']), mk('consolation', ['A4', 'B4'], ['C4', 'D4'])];
        const r = plan(4, null, rows);
        expect(r.playoffType).toBe('finals_only');
        expect(r.finals.map(m => m.id)).toEqual(rows.map(m => m.id));
    });

    it('R2: Indietro → Procedi riusa gli id delle finali già salvate (niente doppioni)', () => {
        const saved = [
            { id: 'real-12', phase: 'final_1_2', team1: ['A1', 'B2'], team2: ['B1', 'A2'], sets: [{ team1: 6, team2: 2 }], winner: 'team1' },
            { id: 'real-34', phase: 'final_3_4', team1: ['A3', 'B4'], team2: ['B3', 'A4'], sets: [{ team1: 1, team2: 6 }], winner: 'team2' },
        ];
        const regenerated = [
            { id: 'temp-final-0', phase: 'final_1_2', team1: ['B2', 'A1'], team2: ['A2', 'B1'], sets: [], winner: null },
            { id: 'temp-final-1', phase: 'final_3_4', team1: ['A3', 'A4'], team2: ['B3', 'B4'], sets: [], winner: null },
        ];
        const r = reuseSavedFinalIds(regenerated, saved);
        expect(r.map(m => m.id)).toEqual(['real-12', 'real-34']);
        expect(r[0].winner).toBe('team1');            // stesse squadre: punteggio salvato mantenuto
        expect(r[1].winner).toBe(null);               // squadre cambiate: punteggio da reinserire
        expect(r[1].team1).toEqual(['A3', 'A4']);
    });
});
