import { describe, expect, it } from 'vitest';
import { TournamentType } from '../types.ts';
import { canAutoCompleteAfterSingleMatch } from './singleMatchAutoComplete.ts';

describe('chiusura automatica dopo un risultato inserito dalle card di Tornei', () => {
    it('Messicano: mai (i turni successivi non esistono ancora; prima: "Errore durante il salvataggio")', () => {
        expect(canAutoCompleteAfterSingleMatch(TournamentType.Mexican)).toBe(false);
    });

    it('formati a fasi successive: mai', () => {
        for (const t of [TournamentType.TorneoPersonale, TournamentType.GironiFaseFinale, TournamentType.RoundRobinFinali, TournamentType.BeatTheBox]) {
            expect(canAutoCompleteAfterSingleMatch(t)).toBe(false);
        }
    });

    it('formati con tutte le partite fin dall\'inizio: sì, come prima', () => {
        for (const t of [TournamentType.TorneOtto, TournamentType.Americano, TournamentType.TorneoLibero]) {
            expect(canAutoCompleteAfterSingleMatch(t)).toBe(true);
        }
    });
});
