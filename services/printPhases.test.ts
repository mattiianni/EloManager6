import { distributeSinglesIntoBoxes, generateGironeForCustomFlow, rebuildCustomTournamentFromMatches } from '../utils/customTournamentFlowLogic.ts';
import { printTournamentDay } from './tournamentPrintDispatcher.ts';
import type { CustomTournamentFlowConfig } from '../types/customTournament.ts';
import { describe, expect, it, vi } from 'vitest';
import {
    partitionMatchesByPhase,
    printCustomTournamentBlank,
    printCustomTournamentComplete,
    printBeatTheBoxBlank,
    printBeatTheBoxComplete,
    printTournamentStatistics,
    printRanking
} from './printService.ts';
import { generateRoundRobinPdfHtml } from '../formats/roundRobinFinali/printer.ts';
import { generateAmericanoPdfHtml } from '../formats/americano/printer.ts';
import { printMexicanTournamentReport, generateMexicanPdfHtml } from '../formats/messicano/printer.ts';
import { Match, Player, FieldPosition, TournamentType, Tournament } from '../types.ts';

const match = (id: string, phase: Match['phase'], score: [number, number]): Match => ({
    id,
    date: '2026-08-01',
    team1: [`${id}-1`, `${id}-2`],
    team2: [`${id}-3`, `${id}-4`],
    sets: [{ team1: score[0], team2: score[1] }],
    winner: score[0] === score[1] ? 'draw' : score[0] > score[1] ? 'team1' : 'team2',
    phase,
});

const mockPlayer = (id: string, name: string, surname: string, elo = 1500): Player => ({
    id,
    name,
    surname,
    currentElo: elo,
    initialElo: elo,
    position: FieldPosition.Indifferente,
});

function capturePrintHtml(printFn: () => void): string {
    let captured = '';
    const mockDoc = {
        open: vi.fn(),
        write: vi.fn((html: string) => { captured = html; }),
        close: vi.fn(),
    };
    const mockWin = {
        document: mockDoc,
        focus: vi.fn(),
        close: vi.fn(),
        location: { replace: vi.fn() },
    };
    const originalWindow = (globalThis as any).window;
    const originalDoc = (globalThis as any).document;
    (globalThis as any).window = {
        open: vi.fn().mockReturnValue(mockWin),
        navigator: { userAgent: 'Macintosh' },
    };
    (globalThis as any).document = mockDoc;
    try {
        printFn();
    } finally {
        if (originalWindow) {
            (globalThis as any).window = originalWindow;
        } else {
            delete (globalThis as any).window;
        }
        if (originalDoc) {
            (globalThis as any).document = originalDoc;
        } else {
            delete (globalThis as any).document;
        }
    }
    return captured;
}

describe('PDF phase partition', () => {
    it('mantiene indipendenti gironi, quarti, semifinali e finali anche con risultati parziali', () => {
        const matches = [
            match('g1', 'group', [6, 4]),
            match('g2', 'group', [0, 0]),
            match('q1', 'quarterfinal', [6, 3]),
            match('q2', 'quarterfinal', [0, 0]),
            match('s1', 'semifinal', [0, 0]),
            match('f1', 'final_1_2', [0, 0]),
        ];
        const phases = partitionMatchesByPhase(matches);
        expect(phases.regular.map(item => item.id)).toEqual(['g1', 'g2']);
        expect(phases.quarterfinals.map(item => item.id)).toEqual(['q1', 'q2']);
        expect(phases.semifinals.map(item => item.id)).toEqual(['s1']);
        expect(phases.finals.map(item => item.id)).toEqual(['f1']);
    });
});

describe('Verifica Completezza PDF - Singoli e Coppie (Tutte le fasi incluse)', () => {
    const players: Player[] = Array.from({ length: 8 }, (_, i) =>
        mockPlayer(`p${i + 1}`, `Player`, `${i + 1}`, 1500 + i * 20)
    );
    const getPlayer = (id: string) => players.find(p => p.id === id);

    it('1. printCustomTournamentBlank (Singoli, 2 Box): include Box, Semifinali, Finali e notazione A1..A4/B1..B4', () => {
        const boxes = [
            {
                boxNumber: 1,
                players: players.slice(0, 4),
                matches: [
                    { date: '2026-10-15', team1: ['p1', 'p2'] as [string, string], team2: ['p3', 'p4'] as [string, string], sets: [], winner: null },
                    { date: '2026-10-15', team1: ['p1', 'p3'] as [string, string], team2: ['p2', 'p4'] as [string, string], sets: [], winner: null },
                ]
            },
            {
                boxNumber: 2,
                players: players.slice(4, 8),
                matches: [
                    { date: '2026-10-15', team1: ['p5', 'p6'] as [string, string], team2: ['p7', 'p8'] as [string, string], sets: [], winner: null },
                    { date: '2026-10-15', team1: ['p5', 'p7'] as [string, string], team2: ['p6', 'p8'] as [string, string], sets: [], winner: null },
                ]
            }
        ];

        const html = capturePrintHtml(() => {
            printCustomTournamentBlank(
                { name: 'Torneo Personale Singoli', club: 'Circolo Test', date: '2026-10-15' },
                { phases: ['box', 'semifinali', 'finali'], playerMode: 'singles', numCampi: 2 },
                boxes,
                getPlayer
            );
        });

        // Verifica che tutte le fasi siano presenti
        expect(html).toContain('BOX 1');
        expect(html).toContain('BOX 2');
        expect(html).toContain('CLASSIFICA BOX 1');
        expect(html).toContain('CLASSIFICA BOX 2');
        // Badge canonici A1..A4 e B1..B4
        expect(html).toContain('A1');
        expect(html).toContain('A2');
        expect(html).toContain('B1');
        expect(html).toContain('B2');
        // Sezione Semifinali completa con accoppiamenti canonici 2vs2
        expect(html).toContain('SEMIFINALI');
        expect(html).toContain('A1 + B2');
        expect(html).toContain('A2 + B1');
        expect(html).toContain('A3 + B4');
        expect(html).toContain('A4 + B3');
        // Sezione Finali
        expect(html).toContain('FINALI');
        expect(html).toContain('FINALE 1°/2° POSTO');
        expect(html).toContain('FINALINA 3°/4° POSTO');
    });

    it('2. printBeatTheBoxBlank (2 Box): include Box, Semifinali con A1+B2/A2+B1 e Finali', () => {
        const boxes = [
            {
                boxNumber: 1,
                players: players.slice(0, 4),
                matches: [
                    { date: '2026-10-15', team1: ['p1', 'p2'] as [string, string], team2: ['p3', 'p4'] as [string, string], sets: [], winner: null },
                ]
            },
            {
                boxNumber: 2,
                players: players.slice(4, 8),
                matches: [
                    { date: '2026-10-15', team1: ['p5', 'p6'] as [string, string], team2: ['p7', 'p8'] as [string, string], sets: [], winner: null },
                ]
            }
        ];

        const html = capturePrintHtml(() => {
            printBeatTheBoxBlank(
                { name: 'Beat the Box', club: 'Circolo Test', date: '2026-10-15', type: TournamentType.BeatTheBox },
                boxes,
                getPlayer,
                'semifinals'
            );
        });

        // Verifica fasi Box e Classifica Box con badge
        expect(html).toContain('BOX 1');
        expect(html).toContain('BOX 2');
        expect(html).toContain('CLASSIFICA BOX 1');
        expect(html).toContain('CLASSIFICA BOX 2');
        expect(html).toContain('A1');
        expect(html).toContain('B1');
        // Verifica Semifinali con accoppiamenti 2vs2 (non 1vs1)
        expect(html).toContain('SEMIFINALI');
        expect(html).toContain('A1 + B2');
        expect(html).toContain('A2 + B1');
        // Verifica Finali
        expect(html).toContain('FASE FINALE - 1°/2° POSTO');
        expect(html).toContain('FASE FINALE - 3°/4° POSTO');

        // Verifica assenza di vecchie emoji e presenza icone SVG moderne Apple HIG
        expect(html).not.toContain('📦');
        expect(html).not.toContain('🏆');
        expect(html).not.toContain('🥉');
        expect(html).toContain('<svg');
        expect(html).toContain('#0055D4');
    });

    it('3. printCustomTournamentComplete: include tutte le fasi con punteggi e classifica individuale', () => {
        const boxes = [
            {
                boxNumber: 1,
                players: players.slice(0, 4),
                matches: [
                    { id: 'm1', date: '2026-10-15', team1: ['p1', 'p2'] as [string, string], team2: ['p3', 'p4'] as [string, string], sets: [{ team1: 6, team2: 2 }], winner: 'team1' as const, tournamentId: 't1' },
                ]
            },
            {
                boxNumber: 2,
                players: players.slice(4, 8),
                matches: [
                    { id: 'm2', date: '2026-10-15', team1: ['p5', 'p6'] as [string, string], team2: ['p7', 'p8'] as [string, string], sets: [{ team1: 6, team2: 3 }], winner: 'team1' as const, tournamentId: 't1' },
                ]
            }
        ];

        const boxStandings = [
            {
                boxNumber: 1,
                standings: [
                    { player: players[0], points: 3, gameDifference: 4 },
                    { player: players[1], points: 3, gameDifference: 4 },
                ]
            },
            {
                boxNumber: 2,
                standings: [
                    { player: players[4], points: 3, gameDifference: 3 },
                    { player: players[5], points: 3, gameDifference: 3 },
                ]
            }
        ];

        const sfMatches: Match[] = [
            { id: 'sf1', date: '2026-10-15', team1: ['p1', 'p6'], team2: ['p2', 'p5'], sets: [{ team1: 6, team2: 4 }], winner: 'team1', tournamentId: 't1', phase: 'semifinal' },
        ];
        const finalMatches: Match[] = [
            { id: 'f1', date: '2026-10-15', team1: ['p1', 'p6'], team2: ['p3', 'p8'], sets: [{ team1: 6, team2: 2 }], winner: 'team1', tournamentId: 't1', phase: 'final_1_2' },
        ];

        const individualStandings = players.map((p, i) => ({
            player: p,
            eloChange: 15 - i * 4,
            rank: i + 1,
            gamesWon: 18 - i * 2,
            gamesLost: 10 + i * 2,
            winPercentage: 60 - i * 5,
        }));

        const html = capturePrintHtml(() => {
            printCustomTournamentComplete(
                { id: 't1', name: 'Torneo Personale Singoli', club: 'Circolo Test', date: '2026-10-15', type: TournamentType.TorneoPersonale, status: 'completed', matchIds: ['m1', 'm2', 'sf1', 'f1'] },
                { phases: ['box', 'semifinali', 'finali'], playerMode: 'singles', numCampi: 2 },
                boxes,
                boxStandings,
                sfMatches,
                finalMatches,
                individualStandings,
                getPlayer
            );
        });

        expect(html).toContain('BOX 1');
        expect(html).toContain('BOX 2');
        expect(html).toContain('SEMIFINALI');
        expect(html).toContain('FINALI');
        expect(html).toContain('CLASSIFICA INDIVIDUALE GENERALE');
        expect(html).not.toContain('📦');
        expect(html).not.toContain('🏆');
        expect(html).not.toContain('🥉');
        expect(html).toContain('<svg');
    });

    it('4. printBeatTheBoxComplete: include tutte le fasi, classifica individuale, classifica squadre con icone SVG e senza emoji old', () => {
        const boxes = [
            {
                boxNumber: 1,
                players: players.slice(0, 4),
                matches: [
                    { id: 'm1', date: '2026-10-15', team1: ['p1', 'p2'] as [string, string], team2: ['p3', 'p4'] as [string, string], sets: [{ team1: 6, team2: 2 }], winner: 'team1' as const, tournamentId: 't1' },
                ]
            },
            {
                boxNumber: 2,
                players: players.slice(4, 8),
                matches: [
                    { id: 'm2', date: '2026-10-15', team1: ['p5', 'p6'] as [string, string], team2: ['p7', 'p8'] as [string, string], sets: [{ team1: 6, team2: 3 }], winner: 'team1' as const, tournamentId: 't1' },
                ]
            }
        ];

        const boxStandings = [
            {
                boxNumber: 1,
                standings: [
                    { player: players[0], points: 3, gameDifference: 4 },
                    { player: players[1], points: 3, gameDifference: 4 },
                ]
            },
            {
                boxNumber: 2,
                standings: [
                    { player: players[4], points: 3, gameDifference: 3 },
                    { player: players[5], points: 3, gameDifference: 3 },
                ]
            }
        ];

        const sfMatches: Match[] = [
            { id: 'sf1', date: '2026-10-15', team1: ['p1', 'p6'], team2: ['p2', 'p5'], sets: [{ team1: 6, team2: 4 }], winner: 'team1', tournamentId: 't1', phase: 'semifinal' },
        ];
        const finalMatches: Match[] = [
            { id: 'f1', date: '2026-10-15', team1: ['p1', 'p6'], team2: ['p3', 'p8'], sets: [{ team1: 6, team2: 2 }], winner: 'team1', tournamentId: 't1', phase: 'final_1_2' },
        ];

        const individualStandings = players.map((p, i) => ({
            player: p,
            eloChange: 15 - i * 4,
            rank: i + 1,
            gamesWon: 18 - i * 2,
            gamesLost: 10 + i * 2,
            winPercentage: 60 - i * 5,
        }));

        const html = capturePrintHtml(() => {
            printBeatTheBoxComplete(
                { id: 't1', name: 'Beat the Box', club: 'Circolo Test', date: '2026-10-15', type: TournamentType.BeatTheBox, status: 'completed', matchIds: ['m1', 'm2', 'sf1', 'f1'] },
                boxes,
                boxStandings,
                sfMatches,
                finalMatches,
                individualStandings,
                getPlayer
            );
        });

        expect(html).toContain('BOX 1');
        expect(html).toContain('BOX 2');
        expect(html).toContain('SEMIFINALI');
        expect(html).toContain('FINALI');
        expect(html).toContain('CLASSIFICA SQUADRE FINALE');
        expect(html).toContain('CLASSIFICA INDIVIDUALE GENERALE');
        // Verifica assenza di vecchie emoji e presenza icone SVG moderne
        expect(html).not.toContain('📦');
        expect(html).not.toContain('🏆');
        expect(html).not.toContain('🥉');
        expect(html).not.toContain('🥇');
        expect(html).not.toContain('🥈');
        expect(html).not.toContain('📊');
        expect(html).toContain('<svg');
        expect(html).toContain('#0055D4');
    });

    it('5. generateRoundRobinPdfHtml: include icone SVG moderne, Apple HIG palette e zero emoji legacy', () => {
        const tournament: Tournament = {
            id: 'rr-1',
            name: 'Torneo Round Robin Test',
            club: 'Circolo Padel',
            date: '2026-10-15',
            type: TournamentType.RoundRobinFinali,
            status: 'completed',
            matchIds: ['m1', 'm2', 'sf1', 'f1'],
            roundRobinFields: 2,
            roundRobinPlayoffType: 'semifinals',
        };

        const matches: Match[] = [
            { id: 'm1', date: '2026-10-15', team1: ['p1', 'p2'], team2: ['p3', 'p4'], sets: [{ team1: 6, team2: 4 }], winner: 'team1', tournamentId: 'rr-1', roundNumber: 1 },
            { id: 'm2', date: '2026-10-15', team1: ['p5', 'p6'], team2: ['p7', 'p8'], sets: [{ team1: 6, team2: 3 }], winner: 'team1', tournamentId: 'rr-1', roundNumber: 1 },
            { id: 'sf1', date: '2026-10-15', team1: ['p1', 'p2'], team2: ['p5', 'p6'], sets: [{ team1: 6, team2: 2 }], winner: 'team1', tournamentId: 'rr-1', phase: 'semifinal' },
            { id: 'f1', date: '2026-10-15', team1: ['p1', 'p2'], team2: ['p3', 'p4'], sets: [{ team1: 6, team2: 1 }], winner: 'team1', tournamentId: 'rr-1', phase: 'final_1_2' },
        ];

        const html = generateRoundRobinPdfHtml(tournament, matches, getPlayer);

        expect(html).toContain('PARTITE ROUND ROBIN');
        expect(html).toContain('CLASSIFICA ROUND ROBIN');
        expect(html).toContain('SEMIFINALI');
        expect(html).toContain('FINALI');
        expect(html).toContain('CLASSIFICA DEFINITIVA');

        // Verifica icone SVG moderne e assenza di emoji legacy
        expect(html).not.toContain('⚡');
        expect(html).not.toContain('🏆');
        expect(html).not.toContain('🥇');
        expect(html).not.toContain('🥈');
        expect(html).not.toContain('🥉');
        expect(html).not.toContain('🎾');
        expect(html).not.toContain('📊');
        expect(html).toContain('<svg');
        expect(html).toContain('#0055D4');
        expect(html).not.toContain('#1e3a6e');
    });

    it('6. printTournamentStatistics: include icone SVG moderne, Apple HIG palette e zero colore legacy 1e3a6e', () => {
        const stats = {
            tournament: { name: 'Torneo Autunno', club: 'Padel Club Roma' },
            isPartial: false,
            periodo: { inizio: '01.10.2026', fine: '15.10.2026' },
            numeroGiornate: 4,
            totalePartite: 24,
            totaleGamesDisputati: 210,
            mediaGamesPerPartita: 8.75,
            giocatoriPartecipanti: 8,
            top5: [
                { player: players[0], eloTorneo: 1620, variazioneElo: 45, gamesWon: 36, gamesLost: 18 },
                { player: players[1], eloTorneo: 1580, variazioneElo: 25, gamesWon: 32, gamesLost: 20 },
            ],
            giocatoreConPiuGamesVinti: [{ player: players[0], games: 36 }],
            giocatoreConPiuGamesPersi: [{ player: players[7], games: 35 }],
            coppiaFrequente: [{ players: [players[0], players[1]], partite: 5 }],
            serieVittorie: [{ player: players[0], vittorie: 6 }],
            upset: [{ count: 1, details: ['Mario Rossi b. Luigi Verdi'] }],
            maggiorGuadagnoElo: [{ player: players[0], guadagno: 45 }],
            peggiorPerditaElo: [{ player: players[7], perdita: 30 }],
            mvp: [{ player: players[0], vittorieGiornate: 3 }],
            gameWinRate: [{ player: players[0], percentage: 66.7 }],
            gameRatio: [{ player: players[0], ratio: 2.0 }],
            partiteVinte: [{ player: players[0], wins: 6 }],
            eloPerPartita: [{ player: players[0], eloPerMatch: 7.5 }],
            upsetPercentage: [{ player: players[0], percentage: 20.0 }],
            migliorCoppiaWinRate: [{ players: [players[0], players[1]], winRate: 80.0, partite: 5 }],
            serieSconfitte: [{ player: players[7], sconfitte: 4 }],
            resilienza: [{ player: players[7], perditaMedia: 5.0 }],
            form: [{ player: players[0], form: 'V-V-V' }],
            clutchPerformance: [{ player: players[0], clutchMatches: 3, clutchWinRate: 100 }],
            difesaFerrea: [{ player: players[0], wins: 6, avgGameDifference: 3.0 }],
        };

        const html = capturePrintHtml(() => {
            printTournamentStatistics(stats);
        });

        expect(html).toContain('Statistiche Torneo');
        expect(html).toContain('INFORMAZIONI GENERALI');
        expect(html).toContain('GIOCATORI • TOP 5');
        expect(html).toContain('STATISTICHE DETTAGLIATE');
        expect(html).toContain('PREMI SIMBOLICI');

        // Nessun colore legacy #1e3a6e e presenza icone SVG moderne
        expect(html).not.toContain('#1e3a6e');
        expect(html).toContain('<svg');
        expect(html).toContain('#0055D4');
        expect(html).toContain('#059669');
    });

    it('7. printRanking: include icone SVG moderne, Apple HIG palette, rank badges e zero icone old/emoji/#1e3a6e', () => {
        const rankingData = players.map((p, idx) => ({
            ...p,
            rank: idx + 1,
            lastDelta: idx === 0 ? 12.5 : idx === 1 ? -8.2 : null,
            matchesPlayed: 10,
            matchesWon: 7,
            matchesLost: 3,
            gamesWon: 54,
            gamesLost: 32,
            winPercentage: 70,
            presencePercentage: 100,
        }));

        const html = capturePrintHtml(() => {
            printRanking(
                rankingData as any,
                [],
                [],
                [],
                null,
                0,
                undefined
            );
        });

        expect(html).toContain('Classifica Generale ELO');
        expect(html).toContain('Tutti i Giocatori Attivi');
        expect(html).toContain('1°');
        expect(html).toContain('2°');
        expect(html).toContain('3°');

        // Zero emoji o icone old
        expect(html).not.toContain('🥇');
        expect(html).not.toContain('🥈');
        expect(html).not.toContain('🥉');
        expect(html).not.toContain('⬇️');
        expect(html).not.toContain('📊');

        // Presenza icone SVG moderne e stili Apple HIG
        expect(html).toContain('<svg');
        expect(html).toContain('#0055D4');
        expect(html).not.toContain('#1e3a6e');
    });

    it('8. printMexicanTournamentReport: include turni JIT, classifica individuale, stili Apple HIG, icone SVG moderne e zero emoji legacy (in bianco e completato)', () => {
        const tourn: Tournament = {
            id: 't-mex-test',
            name: 'Torneo Messicano Milano',
            club: 'Milano Padel Club',
            date: '2026-11-09',
            type: TournamentType.Mexican,
            status: 'completed',
            mexicanFields: 2,
            mexicanRounds: 3,
            mexicanScoringType: 'games-diff',
            matchIds: ['m1', 'm2']
        };

        const matches: Match[] = [
            {
                id: 'm1',
                date: '2026-11-09',
                team1: ['p1', 'p4'],
                team2: ['p2', 'p3'],
                sets: [{ team1: 6, team2: 3 }],
                winner: 'team1',
                roundNumber: 1,
                courtNumber: 1
            },
            {
                id: 'm2',
                date: '2026-11-09',
                team1: ['p5', 'p8'],
                team2: ['p6', 'p7'],
                sets: [{ team1: 6, team2: 4 }],
                winner: 'team1',
                roundNumber: 1,
                courtNumber: 2
            }
        ];

        // 1. Report Completato via printMexicanTournamentReport
        const completedHtml = capturePrintHtml(() => {
            printMexicanTournamentReport(tourn, matches, getPlayer, undefined, false);
        });

        expect(completedHtml).toContain('Torneo Messicano Milano');
        expect(completedHtml).toContain('Milano Padel Club');
        expect(completedHtml).toContain('Torneo Messicano (JIT Coppie Mobili)');
        expect(completedHtml).toContain('TURNI E PARTITE SUI CAMPI');
        expect(completedHtml).toContain('CLASSIFICA INDIVIDUALE');
        expect(completedHtml).toContain('Campo 1');
        expect(completedHtml).toContain('Campo 2');
        expect(completedHtml).toContain('1°');
        expect(completedHtml).toContain('2°');
        expect(completedHtml).toContain('3°');

        // Stile Apple HIG
        expect(completedHtml).toContain('<svg');
        expect(completedHtml).toContain('#0055D4');
        expect(completedHtml).not.toContain('#1e3a6e');

        // Zero emoji legacy
        expect(completedHtml).not.toContain('🏆');
        expect(completedHtml).not.toContain('📦');
        expect(completedHtml).not.toContain('🥇');
        expect(completedHtml).not.toContain('🥈');
        expect(completedHtml).not.toContain('🥉');
        expect(completedHtml).not.toContain('📅');

        // 2. Report in Bianco (Tabellone vuoto)
        const blankHtml = capturePrintHtml(() => {
            printMexicanTournamentReport(tourn, matches, getPlayer, undefined, true);
        });

        expect(blankHtml).toContain('Tabellone Vuoto');
        expect(blankHtml).not.toContain('[1° Class.]');
        expect(blankHtml).not.toContain('[2° Class.]');
        expect(blankHtml).toContain('score-box');
        expect(blankHtml).toContain('score-box-blank');
        expect(blankHtml).not.toContain('CLASSIFICA INDIVIDUALE');
        expect(blankHtml).toContain('<svg');
        expect(blankHtml).toContain('#0055D4');
        expect(blankHtml).not.toContain('🏆');
        expect(blankHtml).not.toContain('🥇');
    });

    it('9. Coerenza stampe in bianco: Beat the Box, Americano, Round Robin e Messicano non mostrano classifiche spoiler e usano caselle punteggio bianche', () => {
        const dummyPlayers = Array.from({ length: 8 }, (_, i) => mockPlayer(`p${i + 1}`, `Nome${i + 1}`, `Cognome${i + 1}`));
        const getP = (id: string) => dummyPlayers.find(p => p.id === id);

        // A. Americano in bianco
        const americanoTourn: Tournament = {
            id: 'ame-blank',
            name: 'Americano Sociale',
            club: 'Circolo Padel',
            date: '2026-11-13',
            type: TournamentType.Americano,
            status: 'scheduled',
            matchIds: ['m1'],
            americanoFields: 2,
            americanoScoringType: 'games-diff',
        };
        const blankMatches: Match[] = [
            { id: 'm1', date: '2026-11-13', team1: ['p1', 'p2'], team2: ['p3', 'p4'], sets: [], winner: null, tournamentId: 'ame-blank', roundNumber: 1 }
        ];
        const ameHtml = generateAmericanoPdfHtml(americanoTourn, blankMatches, getP);
        expect(ameHtml).toContain('Tabellone Vuoto');
        expect(ameHtml).not.toContain('CLASSIFICA DEFINITIVA INDIVIDUALE');

        // B. Round Robin in bianco
        const rrTourn: Tournament = {
            id: 'rr-blank',
            name: 'Round Robin Sociale',
            club: 'Circolo Padel',
            date: '2026-11-13',
            type: TournamentType.RoundRobinFinali,
            status: 'scheduled',
            matchIds: ['m1'],
            roundRobinFields: 2,
        };
        const rrHtml = generateRoundRobinPdfHtml(rrTourn, blankMatches, getP);
        expect(rrHtml).toContain('Tabellone Vuoto');
        expect(rrHtml).not.toContain('CLASSIFICA DEFINITIVA');
        expect(rrHtml).not.toContain('CLASSIFICA ROUND ROBIN');

        // C. Beat the Box in bianco
        const btbTourn = { name: 'BTB Test', club: 'Padel Club', date: '2026-11-13', type: TournamentType.BeatTheBox };
        const boxes = [
            { boxNumber: 1, players: dummyPlayers.slice(0, 4), matches: blankMatches },
            { boxNumber: 2, players: dummyPlayers.slice(4, 8), matches: blankMatches },
        ];
        const btbHtml = capturePrintHtml(() => {
            printBeatTheBoxBlank(btbTourn as any, boxes, getP);
        });
        expect(btbHtml).toContain('score-box-blank');
        expect(btbHtml).toContain('background: #ffffff !important');
    });

    it('10. Regressioni grafiche PDF (v6.13.7): Statistiche a tabelle, Beat the Box blu + Diff Games, Semifinali (A1+B2)', () => {
        const getP = (id: string) => players.find(p => p.id === id);

        // 1. Beat the Box in bianco con semifinali: verifica prefissi (A1+B2) centrati e score-box-blank
        const btbTourn = { name: 'BTB 8 Giocatori', club: 'Padel Club', date: '2026-11-28', type: TournamentType.BeatTheBox };
        const blankMatches: Match[] = [
            { id: 'm1', date: '2026-11-28', team1: ['p1', 'p2'], team2: ['p3', 'p4'], sets: [], winner: null, tournamentId: 'btb-1', roundNumber: 1 },
        ];
        const boxes = [
            { boxNumber: 1, players: players.slice(0, 4), matches: blankMatches },
            { boxNumber: 2, players: players.slice(4, 8), matches: blankMatches },
        ];
        const btbBlankHtml = capturePrintHtml(() => {
            printBeatTheBoxBlank(btbTourn as any, boxes, getP, 'semifinals');
        });
        expect(btbBlankHtml).toContain('(A1+B2)');
        expect(btbBlankHtml).toContain('(A2+B1)');
        expect(btbBlankHtml).toContain('height: 24px; line-height: 24px;');
        expect(btbBlankHtml).toContain('<span class="score-box-blank">');

        // 2. Beat the Box Completo: verifica punteggi blu #0284c7 (nessun override bianco) e colonna Diff Games
        const completedMatches: Match[] = [
            { id: 'm1', date: '2026-11-28', team1: [players[0].id, players[1].id], team2: [players[2].id, players[3].id], sets: [{ team1: 6, team2: 2 }], winner: 'team1', tournamentId: 'btb-2', roundNumber: 1 },
        ];
        const completedBoxes = [
            { boxNumber: 1, players: players.slice(0, 4), matches: completedMatches },
        ];
        const indivStandings = players.slice(0, 4).map((p, idx) => ({
            player: p,
            eloChange: idx === 0 ? 10 : -5,
            rank: idx + 1,
            gamesWon: 12 - idx * 2,
            gamesLost: 6 + idx * 2,
            winPercentage: 50,
        }));
        const btbCompleteHtml = capturePrintHtml(() => {
            printBeatTheBoxComplete(
                { id: 'btb-2', name: 'BTB Finito', club: 'Padel Club', date: '2026-11-28', type: TournamentType.BeatTheBox, status: 'completed', matchIds: ['m1'] } as any,
                completedBoxes,
                [],
                [],
                [],
                indivStandings,
                getP
            );
        });
        expect(btbCompleteHtml).toContain('background-color: #0284c7');
        expect(btbCompleteHtml).not.toContain('color: #0f172a !important');
        expect(btbCompleteHtml).toContain('Diff Games');
        expect(btbCompleteHtml).toContain('+6');
        expect(btbCompleteHtml).not.toContain('% Vitt.');

        // 3. Statistiche Torneo: nessun @media print annidato, layout a tabella
        const stats = {
            tournament: { name: 'Torneo Autunno', club: 'Padel Club Roma' },
            isPartial: false,
            periodo: { inizio: '01.10.2026', fine: '15.10.2026' },
            numeroGiornate: 2,
            totalePartite: 12,
            totaleGamesDisputati: 100,
            mediaGamesPerPartita: 8.3,
            giocatoriPartecipanti: 8,
            top5: [{ player: players[0], eloTorneo: 1550, variazioneElo: 20, gamesWon: 20, gamesLost: 10 }],
            giocatoreConPiuGamesVinti: [{ player: players[0], games: 20 }],
            giocatoreConPiuGamesPersi: [{ player: players[1], games: 15 }],
            coppiaFrequente: [],
            serieVittorie: [],
            upset: [{ count: 0, details: [] }],
            maggiorGuadagnoElo: [],
            peggiorPerditaElo: [],
            mvp: [],
            gameWinRate: [],
            gameRatio: [],
            partiteVinte: [],
            eloPerPartita: [],
            upsetPercentage: [],
            migliorCoppiaWinRate: [],
            serieSconfitte: [],
            resilienza: [],
            form: [],
            clutchPerformance: [],
            difesaFerrea: [],
        };
        const statsHtml = capturePrintHtml(() => {
            printTournamentStatistics(stats);
        });
        expect(statsHtml).toContain('layout-grid-table');
        expect(statsHtml).not.toContain('.info-grid');
        expect(statsHtml).not.toContain('WebKit Print Fix for Grids');
    });
});


describe('Torneo Personale — coerenza tra sorteggio, ripresa e stampa', () => {
    const details = { name: 'Coppa', club: 'Circolo', date: '2026-12-16' };
    const players = Array.from({ length: 20 }, (_, i) => mockPlayer(`s${i}`, 'Nome', `Cognome${i}`));
    const lookup = (id: string) => players.find(p => p.id === id);
    const quarters: CustomTournamentFlowConfig = {
        phases: ['box', 'quarti', 'semifinali', 'finali'], playerMode: 'singles', numCampi: 4
    };
    const draw = (count: number, fields = 4) => distributeSinglesIntoBoxes(players.slice(0, count), fields, details.date);

    it.each([16, 17, 19, 20])('%i singoli su quattro campi, turni e qualificazioni', count => {
        const boxes = draw(count);
        expect(boxes.map(b => b.courtNumber)).toEqual([1, 2, 3, 4]);
        expect(new Set(boxes.flatMap(b => b.players.map(p => p.id))).size).toBe(count);
        boxes.forEach((box, i) => {
            const five = i < count - 16;
            expect(box.players).toHaveLength(five ? 5 : 4);
            expect(box.matches).toHaveLength(five ? 5 : 3);
            for (const p of box.players) {
                expect(box.matches.filter(m => [...m.team1, ...m.team2].includes(p.id))).toHaveLength(five ? 4 : 3);
            }
        });
        const html = capturePrintHtml(() => printCustomTournamentBlank(details, quarters, boxes, lookup));
        expect(html.match(/Qualif\. Quarti/g)).toHaveLength(16);
        expect(html).not.toContain('Qualif. Semi');
        expect(html).not.toContain('CAMPO 5');
        expect(html.match(/Vincente QF[1-4]/g)).toEqual([1, 2, 3, 4].map(n => `Vincente QF${n}`));
    });

    it('due box da cinque hanno entrambi la quinta riga e solo quattro riferimenti per le semi', () => {
        const html = capturePrintHtml(() => printCustomTournamentBlank(details,
            { phases: ['box', 'semifinali', 'finali'], playerMode: 'singles', numCampi: 2 }, draw(10, 2), lookup));
        expect(html.match(/>5°<\/td>/g)).toHaveLength(2);
        expect(html).not.toMatch(/>[AB]5</);
        expect(html.match(/class="avoid-break keep-together"[^>]*>\s*<div[^>]*>[^]*?CLASSIFICA BOX [12]/g)).toHaveLength(2);
    });

    it.each([4, 8])('Girone di %i coppie, provenienza delle semifinaliste', count => {
        const pairs = Array.from({ length: count }, (_, i): [Player, Player] => [players[2*i], players[2*i+1]]);
        const group = generateGironeForCustomFlow(pairs, 2, details.date, count === 8);
        const html = capturePrintHtml(() => printCustomTournamentBlank(details, {
            playerMode: 'pairs', numCampi: 2, phases: count === 8
                ? ['girone', 'ritorno', 'quarti', 'semifinali', 'finali'] : ['girone', 'semifinali', 'finali']
        }, [group], lookup));
        expect(html).not.toMatch(/° Box [12]/);
        expect(html.match(/(?:Vincente QF\d|\dª classificata)/g)).toEqual(count === 8
            ? [1, 2, 3, 4].map(n => `Vincente QF${n}`) : [1, 4, 2, 3].map(n => `${n}ª classificata`));
    });

    it.each([4, 5])('riepilogo con %i box salvati su quattro campi, prima dei quarti', async numBoxes => {
        const tournament = { ...details, type: TournamentType.TorneoPersonale, id: 'temp', status: 'scheduled',
            customFlowConfig: quarters, matchIds: [] } as Tournament;
        // La versione 6.15.0 poteva salvare cinque box da quattro anche con soli quattro campi.
        const matches = draw(numBoxes * 4, numBoxes).flatMap(b => b.matches).reverse().map(m => ({
            ...m, courtNumber: undefined, sets: [{ team1: 6, team2: 3 }], winner: 'team1' as const
        }));
        const resumed = rebuildCustomTournamentFromMatches(matches, lookup, true, 4);
        expect(resumed.boxes).toHaveLength(numBoxes);
        let done: Promise<void> | undefined;
        const html = capturePrintHtml(() => {
            done = printTournamentDay(tournament, { tournaments: [tournament], matches, getPlayerById: lookup, teamApi: {
                getTeamTournamentMatchdayByTournamentDayId: vi.fn(), getTeamTournamentConfig: vi.fn(),
                getTeamTournamentTeams: vi.fn(), getTeamTournamentMatchdays: vi.fn(), getTeamTournamentFixtures: vi.fn()
            } });
        });
        await done;
        for (const box of resumed.boxes) expect(html).toContain(`BOX ${box.boxNumber} • CAMPO ${box.courtNumber}`);
        expect(html).not.toMatch(/Semifinale [12]|CAMPO 5/);
        const blank = capturePrintHtml(() => printCustomTournamentBlank(details, quarters, resumed.boxes, lookup));
        expect(blank).not.toContain('CAMPO 5');
    });

    it('tre box di Coppie Fisse qualificano le prime e solo la migliore seconda', () => {
        const boxes = [1, 2, 3].map(n => ({
            boxNumber: n, courtNumber: n, players: players.slice(6 * (n - 1), 6 * n), matches: []
        }));
        const html = capturePrintHtml(() => printCustomTournamentBlank(details, {
            playerMode: 'pairs', numCampi: 3, phases: ['box', 'semifinali', 'finali']
        }, boxes, lookup));
        expect(html.match(/Qualif\. Semi/g)).toHaveLength(3);
        expect(html.match(/Solo la migliore 2ª/g)).toHaveLength(3);
        expect(html).toContain('Migliore 2ª');
    });
});
