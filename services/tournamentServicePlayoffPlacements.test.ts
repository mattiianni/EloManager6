import { describe, expect, it } from 'vitest';
import { applyPlayoffPlacements } from './tournamentService.ts';
import type { Match, Player, TournamentStandingEntry } from '../types.ts';

const player = (id: string) => ({ id, name: id }) as unknown as Player;
const entry = (a: string, b: string, points: number): TournamentStandingEntry => ({
    team: [player(a), player(b)], teamId: `${a}-${b}`, points, gamesWon: 0, gamesLost: 0, gameDifference: 0,
});
const match = (team1: [string, string], team2: [string, string], winner: 'team1' | 'team2' | undefined, phase?: string) =>
    ({ id: `${team1}-${team2}`, team1, team2, winner, phase, sets: [], date: '' }) as unknown as Match;

// Classifica per punti dei gironi: A prima, poi B, C, D, E
const standings = [entry('a1', 'a2', 9), entry('b1', 'b2', 7), entry('c1', 'c2', 6), entry('d1', 'd2', 4), entry('e1', 'e2', 1)];

describe('applyPlayoffPlacements (Gironi + Fase Finale)', () => {
    it('podio deciso da finale e finalina, il resto per punti', () => {
        const matches = [
            match(['a1', 'a2'], ['b1', 'b2'], undefined),
            // Finale 1°-2°: vince D contro A; finalina: vince C contro B (coppie scritte in ordine diverso)
            match(['a2', 'a1'], ['d1', 'd2'], 'team2', 'final_1_2'),
            match(['b1', 'b2'], ['c2', 'c1'], 'team2', 'final_3_4'),
        ];
        expect(applyPlayoffPlacements(standings, matches).map(e => e.teamId)).toEqual(['d1-d2', 'a1-a2', 'c1-c2', 'b1-b2', 'e1-e2']);
    });

    it('senza finalina decisa: solo i primi due posti dalla finale', () => {
        const matches = [match(['b1', 'b2'], ['c1', 'c2'], 'team1', 'final_1_2')];
        expect(applyPlayoffPlacements(standings, matches).map(e => e.teamId)).toEqual(['b1-b2', 'c1-c2', 'a1-a2', 'd1-d2', 'e1-e2']);
    });

    it('finale assente o non decisa: classifica invariata', () => {
        expect(applyPlayoffPlacements(standings, [])).toEqual(standings);
        expect(applyPlayoffPlacements(standings, [match(['a1', 'a2'], ['b1', 'b2'], undefined, 'final_1_2')])).toEqual(standings);
    });
});
