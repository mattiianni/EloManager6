import { describe, expect, it } from 'vitest';
import { applyServerEloDeltas, serverDeltasForEvent } from './serverEloDeltas.ts';

// Caso reale della prova del 04/12/2026: il popup mostrava il calcolo del browser (Carla +34,7, Elena −3,6),
// lo storico del server registrava Carla +24,7 ed Elena +7,3.
const local = [
    { player: { id: 'carla' }, eloChange: 34.7, rank: 1 },
    { player: { id: 'anna' }, eloChange: 6.4, rank: 2 },
    { player: { id: 'elena' }, eloChange: -3.6, rank: 3 },
    { player: { id: 'gina' }, eloChange: -39.3, rank: 4 },
];
const history = [
    { eventId: 'T', playerId: 'carla', delta: 24.7 },
    { eventId: 'T', playerId: 'anna', delta: 7.3 },
    { eventId: 'T', playerId: 'elena', delta: 7.3 },
    { eventId: 'T', playerId: 'gina', delta: -39.3 },
    { eventId: 'ALTRA', playerId: 'carla', delta: 99 },
];

describe('serverDeltasForEvent', () => {
    it('somma le variazioni della sola giornata richiesta', () => {
        const d = serverDeltasForEvent([...history, { eventId: 'T', playerId: 'gina', delta: 1 }], 'T');
        expect(d.get('carla')).toBe(24.7);
        expect(d.get('gina')).toBeCloseTo(-38.3);
        expect(d.has('x')).toBe(false);
    });
});

describe('applyServerEloDeltas — il riepilogo mostra l\'ELO reale', () => {
    it('sostituisce i valori del browser con quelli del server e riordina', () => {
        const r = applyServerEloDeltas(local, serverDeltasForEvent(history, 'T'));
        expect(r.map(s => [s.player.id, s.eloChange, s.rank])).toEqual([
            ['carla', 24.7, 1], ['anna', 7.3, 2], ['elena', 7.3, 3], ['gina', -39.3, 4],
        ]);
    });
    it('senza storico del server: classifica invariata (riserva)', () => {
        expect(applyServerEloDeltas(local, new Map())).toBe(local);
    });
    it('giocatore senza riga nello storico: resta il valore locale', () => {
        const r = applyServerEloDeltas(local, new Map([['carla', 10]]));
        expect(r.find(s => s.player.id === 'anna')?.eloChange).toBe(6.4);
        expect(r[0].player.id).toBe('carla');
    });
});
