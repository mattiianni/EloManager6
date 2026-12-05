import { describe, expect, it } from 'vitest';
import { collectTournamentPlayerIds, evaluateSessionRequest, SESSION_CODES } from './sessionScope.js';

const TID = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const M1 = '33333333-3333-4333-8333-333333333333';
const M_EXT = '44444444-4444-4444-8444-444444444444';
const ROOT = '55555555-5555-4555-8555-555555555555';
const MD = '66666666-6666-4666-8666-666666666666';

const ctx = (over = {}) => ({
    tournamentId: TID, tournamentType: 'Beat the Box', isCompleted: false,
    matchIds: new Set([M1]), playerIds: new Set(['p1', 'p2', 'p3', 'p4']), ...over,
});
const teamCtx = (over = {}) => ctx({ tournamentType: 'Torneo a Squadre', teamRootId: ROOT, teamMatchdayId: MD, ...over });
const ev = (method: string, path: string, body?: any, c: any = ctx()) => evaluateSessionRequest({ method, path, body }, c);

describe('evaluateSessionRequest — consentito', () => {
    it('verify e dati della sessione', () => {
        expect(ev('POST', '/api/auth/verify').allowed).toBe(true);
        expect(ev('GET', '/api/session/data').allowed).toBe(true);
    });
    it('creazione partita della giornata con giocatori della giornata', () => {
        expect(ev('POST', '/api/matches', { tournamentId: TID, team1: ['p1', 'p2'], team2: ['p3', 'p4'] }).allowed).toBe(true);
    });
    it('aggiornamento a gruppi (anche Bypass) su partite e giocatori della giornata', () => {
        expect(ev('PUT', '/api/matches', { matchUpdates: [{ matchId: M1, sets: [], team1: ['p1', 'p3'], team2: ['p2', 'p4'] }] }).allowed).toBe(true);
    });
    it('Messicano, completamento, cascade-reset sulla giornata', () => {
        expect(ev('PUT', '/api/tournaments/mexican-progress', { tournamentId: TID, updates: [{ matchId: M1 }], newMatches: [{ team1: ['p1', 'p2'], team2: ['p3', 'p4'] }] }).allowed).toBe(true);
        expect(ev('PUT', '/api/tournaments/complete', { tournamentId: TID }).allowed).toBe(true);
        expect(ev('POST', '/api/tournaments/cascade-reset', { tournamentId: TID, phaseMatchIds: [M1] }).allowed).toBe(true);
    });
    it('Torneo a Squadre: giornata, letture del torneo, salvataggio risultati', () => {
        expect(ev('GET', `/api/team-tournament-matchdays/by-tournament/${TID}`, undefined, teamCtx()).allowed).toBe(true);
        for (const part of ['config', 'teams', 'fixtures', 'matchdays']) {
            expect(ev('GET', `/api/team-tournaments/${ROOT}/${part}`, undefined, teamCtx()).allowed).toBe(true);
        }
        expect(ev('PUT', `/api/team-tournament-matchdays/${MD}/results`, { subMatches: [] }, teamCtx()).allowed).toBe(true);
    });
});

describe('evaluateSessionRequest — negato (403)', () => {
    const denied = (r: any) => { expect(r.allowed).toBe(false); expect(r.status).toBe(403); expect(r.code).toBe(SESSION_CODES.FORBIDDEN); };
    it('tutto il resto dell\'app', () => {
        denied(ev('GET', '/api/data'));
        denied(ev('POST', '/api/players', {}));
        denied(ev('PUT', '/api/players', {}));
        denied(ev('DELETE', '/api/matches', {}));
        denied(ev('DELETE', '/api/tournaments', {}));
        denied(ev('PUT', '/api/tournaments', { id: TID, playoffsCustomized: true }));
        denied(ev('POST', '/api/tournaments/bulk-matches', {}));
        denied(ev('POST', '/api/tournaments/starting-elos', {}));
        denied(ev('GET', '/api/admin/workspaces'));
        denied(ev('POST', '/api/reset-all-elo', {}));
        denied(ev('GET', '/api/players/search?q=a'));
    });
    it('metodo sbagliato, slash finale, maiuscole', () => {
        denied(ev('GET', '/api/matches'));
        denied(ev('POST', '/api/matches/', { tournamentId: TID, team1: ['p1', 'p2'], team2: ['p3', 'p4'] }));
        denied(ev('POST', '/API/matches', { tournamentId: TID, team1: ['p1', 'p2'], team2: ['p3', 'p4'] }));
    });
    it('amichevole (senza torneo) o altra giornata', () => {
        denied(ev('POST', '/api/matches', { team1: ['p1', 'p2'], team2: ['p3', 'p4'] }));
        denied(ev('POST', '/api/matches', { tournamentId: OTHER, team1: ['p1', 'p2'], team2: ['p3', 'p4'] }));
        denied(ev('PUT', '/api/tournaments/complete', { tournamentId: OTHER }));
        denied(ev('PUT', '/api/tournaments/mexican-progress', { tournamentId: OTHER }));
        denied(ev('POST', '/api/tournaments/cascade-reset', { tournamentId: OTHER, phaseMatchIds: [] }));
    });
    it('giocatori o partite esterni alla giornata', () => {
        denied(ev('POST', '/api/matches', { tournamentId: TID, team1: ['p1', 'X'], team2: ['p3', 'p4'] }));
        denied(ev('PUT', '/api/matches', { matchUpdates: [{ matchId: M_EXT, sets: [] }] }));
        denied(ev('PUT', '/api/matches', { matchUpdates: [{ matchId: M1, sets: [], team1: ['p1', 'X'], team2: ['p2', 'p4'] }] }));
        denied(ev('PUT', '/api/matches', { matchUpdates: [] }));
        denied(ev('POST', '/api/tournaments/cascade-reset', { tournamentId: TID, phaseMatchIds: [M_EXT] }));
        denied(ev('PUT', '/api/tournaments/mexican-progress', { tournamentId: TID, updates: [{ matchId: M_EXT }] }));
    });
    it('Torneo a Squadre: id diversi, o giornata non a squadre', () => {
        denied(ev('GET', `/api/team-tournament-matchdays/by-tournament/${OTHER}`, undefined, teamCtx()));
        denied(ev('GET', `/api/team-tournaments/${OTHER}/config`, undefined, teamCtx()));
        denied(ev('PUT', `/api/team-tournament-matchdays/${OTHER}/results`, {}, teamCtx()));
        denied(ev('GET', `/api/team-tournaments/${ROOT}/config`));
        denied(ev('POST', '/api/matches', { tournamentId: TID, team1: ['p1', 'p2'], team2: ['p3', 'p4'] }, teamCtx()));
    });
});

describe('evaluateSessionRequest — giornata completata = sola lettura (409)', () => {
    const done = ctx({ isCompleted: true });
    const ro = (r: any) => { expect(r.allowed).toBe(false); expect(r.status).toBe(409); expect(r.code).toBe(SESSION_CODES.READ_ONLY); };
    it('letture ancora consentite', () => {
        expect(ev('GET', '/api/session/data', undefined, done).allowed).toBe(true);
        expect(ev('POST', '/api/auth/verify', undefined, done).allowed).toBe(true);
    });
    it('ogni scrittura (niente ricalcolo ELO, niente reset)', () => {
        ro(ev('POST', '/api/matches', { tournamentId: TID, team1: ['p1', 'p2'], team2: ['p3', 'p4'] }, done));
        ro(ev('PUT', '/api/matches', { matchUpdates: [{ matchId: M1, sets: [] }] }, done));
        ro(ev('PUT', '/api/tournaments/complete', { tournamentId: TID }, done));
        ro(ev('POST', '/api/tournaments/cascade-reset', { tournamentId: TID, phaseMatchIds: [M1] }, done));
        ro(ev('PUT', '/api/tournaments/mexican-progress', { tournamentId: TID }, done));
        ro(ev('PUT', `/api/team-tournament-matchdays/${MD}/results`, {}, teamCtx({ isCompleted: true })));
    });
});

describe('collectTournamentPlayerIds', () => {
    it('giocatori delle partite e del tabellone (oggetti giocatore)', () => {
        const ids = collectTournamentPlayerIds({
            matches: [{ team1: ['p1', 'p2'], team2: ['p3', 'p4'] }],
            finalStandings: { bracket: [{ id: 'n1', team1: [{ id: 'p5', name: 'A' }, { id: 'p6', name: 'B' }], team2: [{ id: 'p7' }, { id: 'p8' }] }] },
        });
        expect([...ids].sort()).toEqual(['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8']);
    });
    it('senza tabellone: solo le partite', () => {
        expect(collectTournamentPlayerIds({ matches: [] }).size).toBe(0);
    });
});

describe('evaluateSessionRequest — Torneo Personale in corso (custom-progress)', () => {
    const body = (over = {}) => ({ tournamentId: TID, matches: [{ id: M1, team1: ['p1', 'p2'], team2: ['p3', 'p4'] }], ...over });
    it('consentito sulla giornata con i suoi giocatori', () => {
        expect(ev('PUT', '/api/tournaments/custom-progress', body()).allowed).toBe(true);
    });
    it('negato su altra giornata, senza partite o con giocatori esterni; sola lettura se completata', () => {
        expect(ev('PUT', '/api/tournaments/custom-progress', body({ tournamentId: OTHER })).allowed).toBe(false);
        expect(ev('PUT', '/api/tournaments/custom-progress', body({ matches: [] })).allowed).toBe(false);
        expect(ev('PUT', '/api/tournaments/custom-progress', body({ matches: [{ team1: ['p1', 'x9'], team2: ['p3', 'p4'] }] })).allowed).toBe(false);
        expect((ev('PUT', '/api/tournaments/custom-progress', body(), ctx({ isCompleted: true })) as any).code).toBe(SESSION_CODES.READ_ONLY);
    });
});
