import { describe, expect, it } from 'vitest';
import { applySavedIds, planPhaseSave } from './phaseSave.ts';

const m = (id: string, phase: string | null, t1: number, t2: number) => ({ id, phase, sets: [{ team1: t1, team2: t2 }] });

describe('planPhaseSave — salvataggio di una fase senza blocchi né duplicati', () => {
    it('segnaposto nuovo 0-0 di playoff: nessuna POST (prima il server rispondeva 400 e bloccava tutto)', () => {
        const p = planPhaseSave([m('temp-sf-0', 'semifinal', 6, 3), m('temp-sf-1', 'semifinal', 0, 0)]);
        expect(p.toCreate.map(x => x.id)).toEqual(['temp-sf-0']);
        expect(p.skipped.map(x => x.id)).toEqual(['temp-sf-1']);
        expect(p.invalid).toEqual([]);
    });
    it('partita di playoff già salvata senza risultato: aggiornata con PUT come prima', () => {
        expect(planPhaseSave([m('db-1', 'final_1_2', 0, 0)]).toUpdate.map(x => x.id)).toEqual(['db-1']);
    });
    it('pareggio in semifinale: bloccato prima di scrivere', () => {
        const p = planPhaseSave([m('temp-sf-0', 'semifinal', 6, 3), m('db-2', 'semifinal', 4, 4)]);
        expect(p.invalid).toHaveLength(1);
        expect(p.invalid[0].message).toBe('Questa partita deve avere un vincitore');
    });
    it('partite di girone senza punteggio: ignorate; con punteggio: salvate (pareggio ammesso)', () => {
        const p = planPhaseSave([m('temp-g-0', null, 0, 0), m('temp-g-1', null, 4, 4)]);
        expect(p.toCreate.map(x => x.id)).toEqual(['temp-g-1']);
        expect(p.skipped).toEqual([]);
    });
});

describe('applySavedIds — id reali anche dopo un errore a metà', () => {
    it('la prima POST riuscita prende l\'id reale, la seconda fallita resta temporanea', () => {
        const list = [{ id: 'temp-final-0' }, { id: 'temp-final-1' }, { id: 'db-9' }];
        const r = applySavedIds(list, new Map([['temp-final-0', 'real-1']]));
        expect(r.map(x => x.id)).toEqual(['real-1', 'temp-final-1', 'db-9']);
    });
    it('nessun id salvato: stessa lista', () => {
        const list = [{ id: 'temp-final-0' }];
        expect(applySavedIds(list, new Map())).toBe(list);
    });
});
