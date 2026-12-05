/**
 * Stampa del riepilogo di una giornata (estratta da TournamentsPage senza cambiarne l'output).
 * Usata da Tornei, da Risultati e dalla sessione breve, così ogni formato stampa ovunque lo stesso foglio.
 */
import { calculateTournamentStandings, calculateFinalStandingsForRoundRobinFinali } from './tournamentService.ts';
import { printTournamentReport, printBeatTheBoxComplete, printBeatTheBoxBlank, printCustomTournamentBlank, printCustomTournamentComplete, printTorneoLiberoComplete, printGironiTournament, printTpraTournamentReport, printTeamTournamentRoundRobinSchedule, printTeamTournamentReport, printTeamTournamentMatchdayReport, isIOS } from './printService.ts';
import { calculateAllBoxStandings, createFinalsMatches, groupMatchesByPlayerSets, resolveBeatBoxPlayoffType } from './beatTheBoxService.ts';
import { Tournament, TournamentType, Match, Player, TournamentStandingEntry, TeamTournamentConfig, TeamTournamentFixture, TeamTournamentTeam, TeamTournamentMatchday } from '../types.ts';
import { getTournamentDisplayName } from '../utils/tournamentLabels.ts';
import { showHIGAlert } from '../utils/higDialogService.ts';
import { buildCustomPairsPrintData, orderPlayoffBracket, orderQuartersBySeeds, seedQualifiers } from '../utils/customTournamentFlowLogic.ts';

export interface PrintDeps {
    matches: Match[];
    tournaments: Tournament[];
    getPlayerById: (id: string) => Player | undefined;
    teamApi: {
        getTeamTournamentMatchdayByTournamentDayId: (tournamentDayId: string) => Promise<TeamTournamentMatchday>;
        getTeamTournamentConfig: (tournamentId: string) => Promise<TeamTournamentConfig>;
        getTeamTournamentTeams: (tournamentId: string) => Promise<TeamTournamentTeam[]>;
        getTeamTournamentMatchdays: (rootTournamentId: string) => Promise<TeamTournamentMatchday[]>;
        getTeamTournamentFixtures: (rootTournamentId: string) => Promise<TeamTournamentFixture[]>;
    };
}

// Helper functions for Beat the Box
export const processBeatTheBoxData = (matches: Match[], getPlayerById: (id: string) => Player | undefined, tournament?: Tournament) => {
    // Use player-set grouping (order-independent) to separate box matches from phase matches
    const { boxes: groupedBoxes, phaseMatches: rawPhaseMatches } = groupMatchesByPlayerSets(matches);

    // Deduplicate phase matches to fix old DBs with duplicated finals
    const seenPhaseMatches = new Set<string>();
    const dedupedPhaseMatches = rawPhaseMatches.filter(m => {
        const signature = [...m.team1].sort().join(',') + '|' + [...m.team2].sort().join(',');
        const signatureReverse = [...m.team2].sort().join(',') + '|' + [...m.team1].sort().join(',');
        if (seenPhaseMatches.has(signature) || seenPhaseMatches.has(signatureReverse)) return false;
        seenPhaseMatches.add(signature);
        return true;
    });

    const numBoxes = groupedBoxes.size;
    const boxMatches = Array.from(groupedBoxes.values()).flat();

    // SE I MATCH NON HANNO WINNER (torneo vecchio o bug), calcolali dai set
    const boxMatchesWithWinner = boxMatches.map(match => {
        if (match.winner) return match;
        const sets = match.sets || [];
        if (sets.length === 0) return match;
        const team1Games = sets.reduce((sum, set) => sum + set.team1, 0);
        const team2Games = sets.reduce((sum, set) => sum + set.team2, 0);
        const winner = team1Games === team2Games ? 'draw' : (team1Games > team2Games ? 'team1' : 'team2');
        return { ...match, winner } as Match;
    });

    // Create boxes from player-set grouping
    const boxes: { boxNumber: number; players: Player[]; matches: Match[] }[] = [];
    groupedBoxes.forEach((bMatches, boxNum) => {
        const bMatchesWithWinner = bMatches.map(m => {
            if (m.winner) return m;
            const sets = m.sets || [];
            if (sets.length === 0) return m;
            const t1 = sets.reduce((sum, set) => sum + set.team1, 0);
            const t2 = sets.reduce((sum, set) => sum + set.team2, 0);
            return { ...m, winner: t1 === t2 ? 'draw' : (t1 > t2 ? 'team1' : 'team2') } as Match;
        });
        const playerIdsSet = new Set<string>();
        bMatchesWithWinner.forEach(m => {
            m.team1.forEach(id => playerIdsSet.add(id));
            m.team2.forEach(id => playerIdsSet.add(id));
        });
        boxes.push({
            boxNumber: boxNum,
            players: Array.from(playerIdsSet).map(id => getPlayerById(id)).filter((p): p is Player => p !== undefined),
            matches: bMatchesWithWinner
        });
    });

    // Calcola le classifiche usando calculateAllBoxStandings
    const boxStandings = calculateAllBoxStandings(boxMatchesWithWinner, boxes);

    // RIGENERAZIONE A RUNTIME DEI PLAYOFF per tornei in corso senza playoff salvati a DB
    let remainingMatches = [...dedupedPhaseMatches];

    if (tournament && tournament.status === 'scheduled' && remainingMatches.length === 0) {
        const playoffType = resolveBeatBoxPlayoffType(tournament.playoffType, numBoxes);
        if ((playoffType as string) !== 'no_finals') {
            const generated = createFinalsMatches(numBoxes, boxStandings, tournament.date, undefined, playoffType);
            const generatedSemis = generated.semifinals || [];
            const generatedFinals = generated.finals || [];

            const enrichGenerated = (m: any, idx: number, phaseName: string) => ({
                id: `generated-${phaseName}-${idx}`,
                tournamentId: tournament.id,
                date: tournament.date,
                team1: m.team1,
                team2: m.team2,
                sets: m.sets || [{ team1: 0, team2: 0 }],
                winner: null,
                phase: m.phase || phaseName,
                roundNumber: m.roundNumber || 4,
                createdAt: new Date().toISOString()
            } as Match);

            const enrichedSemis = generatedSemis.map((m: any, i: number) => enrichGenerated(m, i, 'semifinal'));
            const enrichedFinals = generatedFinals.map((m: any, i: number) => {
                let phase = 'consolation';
                if (generatedSemis.length > 0 && generatedFinals.length === 1) {
                    // If we generated semifinals but only 1 final, it means we don't know the finalists yet, so it's the consolation match.
                    phase = 'consolation';
                } else {
                    phase = i === 0 ? 'final_1_2' : (i === 1 ? 'final_3_4' : 'consolation');
                }
                return enrichGenerated(m, i, phase);
            });

            remainingMatches = [...enrichedSemis, ...enrichedFinals];
        }
    }

    // Separate semifinals and finals using the robust algorithm from MatchesPage
    let semifinalMatches: Match[] = [];
    let finalMatches: Match[] = [];

    if (remainingMatches.some(m => m.phase && m.phase !== 'ordinary')) {
        // Nuova logica basata sulla proprietà phase
        semifinalMatches = remainingMatches.filter(m => m.phase === 'semifinal');
        const phaseOrder: { [key: string]: number } = { 'final_1_2': 0, 'final_3_4': 1, 'consolation': 2, 'consolation_final': 3, 'finalina': 4 };
        finalMatches = remainingMatches
            .filter(m => m.phase && m.phase !== 'semifinal' && m.phase !== 'ordinary')
            .sort((a, b) => (phaseOrder[a.phase || ''] ?? 99) - (phaseOrder[b.phase || ''] ?? 99));
    } else {
        // Fallback per vecchi tornei pre-v6 senza phase
        if (remainingMatches.length >= 4) {
            const allPlayerOccurrences = new Map<string, number>();
            remainingMatches.forEach(m => {
                m.team1.concat(m.team2).forEach(p => {
                    allPlayerOccurrences.set(p, (allPlayerOccurrences.get(p) || 0) + 1);
                });
            });

            let consolazioneMatch: Match | null = null;
            const mainMatches: Match[] = [];

            remainingMatches.forEach(m => {
                // Partita Consolazione players only appear once across all phase matches
                const isConsolazione = m.team1.concat(m.team2).every(p => allPlayerOccurrences.get(p) === 1);
                if (isConsolazione) {
                    consolazioneMatch = m;
                } else {
                    mainMatches.push(m);
                }
            });

            if (mainMatches.length === 4) {
                let foundSemis = false;
                for (let i = 0; i < 4; i++) {
                    for (let j = i + 1; j < 4; j++) {
                        const s1 = mainMatches[i];
                        const s2 = mainMatches[j];

                        if (!s1.winner || !s2.winner || s1.winner === 'draw' || s2.winner === 'draw') continue;

                        const w1 = s1.winner === 'team1' ? s1.team1 : s1.team2;
                        const w2 = s2.winner === 'team1' ? s2.team1 : s2.team2;
                        const l1 = s1.winner === 'team1' ? s1.team2 : s1.team1;
                        const l2 = s2.winner === 'team1' ? s2.team2 : s2.team1;

                        const isMatchBetween = (m: Match, tA: string[], tB: string[]) => {
                            const m1 = [...m.team1].sort().join(',');
                            const m2 = [...m.team2].sort().join(',');
                            const a = [...tA].sort().join(',');
                            const b = [...tB].sort().join(',');
                            return (m1 === a && m2 === b) || (m1 === b && m2 === a);
                        };

                        const otherMatches = mainMatches.filter(m => m !== s1 && m !== s2);
                        const finale12 = otherMatches.find(m => isMatchBetween(m, w1, w2));
                        const finale34 = otherMatches.find(m => isMatchBetween(m, l1, l2));

                        if (finale12 && finale34) {
                            semifinalMatches = [s1, s2];
                            finalMatches = [finale12, finale34];
                            foundSemis = true;
                            break;
                        }
                    }
                    if (foundSemis) break;
                }

                if (!foundSemis) {
                    semifinalMatches = mainMatches.slice(0, 2);
                    finalMatches = mainMatches.slice(2);
                }
            } else {
                semifinalMatches = remainingMatches.slice(0, 2);
                finalMatches = remainingMatches.slice(2);
            }

            if (consolazioneMatch && finalMatches.length === 2) {
                finalMatches.push(consolazioneMatch);
            }
        } else if (remainingMatches.length === 2) {
            if (tournament?.playoffType === 'finals_only' || (numBoxes === 2 && tournament?.playoffType !== 'semifinals')) {
                finalMatches = remainingMatches;
            } else {
                semifinalMatches = remainingMatches;
            }
        } else {
            finalMatches = remainingMatches;
        }
    }

    // Calculate games won/lost for each player
    const playerStats = new Map<string, { gamesWon: number; gamesLost: number }>();

    matches.forEach(m => {
        if (!m.winner || m.winner === 'draw') return;
        const sets = m.sets || [];
        sets.forEach(set => {
            m.team1.forEach(pid => {
                const stats = playerStats.get(pid) || { gamesWon: 0, gamesLost: 0 };
                stats.gamesWon += set.team1;
                stats.gamesLost += set.team2;
                playerStats.set(pid, stats);
            });
            m.team2.forEach(pid => {
                const stats = playerStats.get(pid) || { gamesWon: 0, gamesLost: 0 };
                stats.gamesWon += set.team2;
                stats.gamesLost += set.team1;
                playerStats.set(pid, stats);
            });
        });
    });

    // Crea classifica individuale basata su statistiche
    const individualStandings: { player: Player; eloChange: number; gamesWon: number; gamesLost: number; winPercentage: number; rank: number }[] = [];

    boxes.forEach(box => {
        box.players.forEach(player => {
            const stats = playerStats.get(player.id) || { gamesWon: 0, gamesLost: 0 };
            const winPercentage = (stats.gamesWon + stats.gamesLost) > 0
                ? (stats.gamesWon / (stats.gamesWon + stats.gamesLost)) * 100
                : 0;

            individualStandings.push({
                player,
                eloChange: 0,
                gamesWon: stats.gamesWon,
                gamesLost: stats.gamesLost,
                winPercentage,
                rank: 0
            });
        });
    });

    individualStandings.sort((a, b) => {
        if (b.winPercentage !== a.winPercentage) {
            return b.winPercentage - a.winPercentage;
        }
        return b.gamesWon - a.gamesWon;
    });
    individualStandings.forEach((entry, idx) => {
        entry.rank = idx + 1;
    });

    return { boxes, boxStandings, semifinalMatches, finalMatches, individualStandings };
};

export const calculateAmericanoStandings = (matches: Match[], getPlayerById: (id: string) => Player | undefined, scoringType?: 'games-diff' | 'points'): TournamentStandingEntry[] => {
    console.log(`🎯 TournamentsPage Americano: Starting calculation with ${matches.length} matches`);
    
    const playerStats = new Map<string, {
        player: Player;
        totalPoints: number;
        totalGamesWon: number;
        totalGamesLost: number;
        matchesPlayed: number;
    }>();

    // Get all unique players from matches (these are the draw players)
    const allPlayers = new Set<string>();
    matches.forEach(match => {
        [...match.team1, ...match.team2].forEach(playerId => allPlayers.add(playerId));
    });

    console.log(`🎯 TournamentsPage Americano: Found ${allPlayers.size} unique players in ${matches.length} matches`);

    // Initialize all players (only those who were in the draw)
    allPlayers.forEach(playerId => {
        const player = getPlayerById(playerId);
        if (player) {
            playerStats.set(playerId, {
                player,
                totalPoints: 0,
                totalGamesWon: 0,
                totalGamesLost: 0,
                matchesPlayed: 0
            });
        }
    });

    // Process each match
    matches.forEach(match => {
        const team1Players = match.team1.map(id => getPlayerById(id)).filter(Boolean) as Player[];
        const team2Players = match.team2.map(id => getPlayerById(id)).filter(Boolean) as Player[];
        
        if (team1Players.length === 2 && team2Players.length === 2 && match.sets) {
            const team1Games = match.sets.reduce((sum, set) => sum + set.team1, 0);
            const team2Games = match.sets.reduce((sum, set) => sum + set.team2, 0);
            
            [...team1Players, ...team2Players].forEach(player => {
                const stats = playerStats.get(player.id);
                if (stats) {
                    stats.matchesPlayed++;
                    
                    if (team1Players.includes(player)) {
                        stats.totalPoints += team1Games;
                        stats.totalGamesWon += team1Games;
                        stats.totalGamesLost += team2Games;
                    } else {
                        stats.totalPoints += team2Games;
                        stats.totalGamesWon += team2Games;
                        stats.totalGamesLost += team1Games;
                    }
                }
            });
        }
    });

    // Convert to standings array
    const standings: TournamentStandingEntry[] = Array.from(playerStats.values()).map(stats => {
        const gameDifference = stats.totalGamesWon - stats.totalGamesLost;
        const points = scoringType === 'points' ? stats.totalGamesWon : gameDifference;
        
        return {
            teamId: stats.player.id,
            team: [stats.player],
            points,
            gamesWon: stats.totalGamesWon,
            gamesLost: stats.totalGamesLost,
            gameDifference,
            matches: stats.matchesPlayed
        };
    });

    console.log(`🎯 TournamentsPage Americano: Created ${standings.length} standings entries`);
    
    return standings.sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        return b.gamesWon - a.gamesWon;
    });
};

export const printTeamTournament = async (tournament: Tournament, deps: PrintDeps) => {
    const { getTeamTournamentMatchdayByTournamentDayId, getTeamTournamentConfig, getTeamTournamentTeams, getTeamTournamentMatchdays, getTeamTournamentFixtures } = deps.teamApi;
    const preOpenedWindow = isIOS() ? null : window.open('', '_blank');
    try {
        // If this is a saved "giornata" (child tournament), print the calendar for that giornata
        if (tournament.giornataName) {
            const matchday = await getTeamTournamentMatchdayByTournamentDayId(tournament.id);
            const rootId = matchday.rootTournamentId;
            const [config, teams, allMatchdays, fixtures] = await Promise.all([
                getTeamTournamentConfig(rootId),
                getTeamTournamentTeams(rootId),
                getTeamTournamentMatchdays(rootId),
                getTeamTournamentFixtures(rootId),
            ]);
            if (!config) {
                preOpenedWindow?.close();
                showHIGAlert('Configurazione torneo non trovata.');
                return;
            }

            printTeamTournamentMatchdayReport(
                { name: tournament.name, club: tournament.club, type: TournamentType.TorneoASquadre },
                config,
                teams,
                allMatchdays,
                matchday,
                fixtures,
                preOpenedWindow
            );
            return;
        }

        // Otherwise, print the global team tournament report from the root.
        const rootId = tournament.teamTournamentRootId || tournament.id;
        const [config, teams, matchdays, fixtures] = await Promise.all([
            getTeamTournamentConfig(rootId),
            getTeamTournamentTeams(rootId),
            getTeamTournamentMatchdays(rootId),
            getTeamTournamentFixtures(rootId),
        ]);

        if (!config) {
            preOpenedWindow?.close();
            showHIGAlert('Configurazione torneo non trovata.');
            return;
        }

        if ((config.format === 'ROUND ROBIN' && config.schedule) || config.format === 'ELIMINAZIONE DIRETTA') {
            printTeamTournamentReport(
                { name: tournament.name, club: tournament.club, type: TournamentType.TorneoASquadre },
                config,
                teams,
                matchdays,
                fixtures,
                preOpenedWindow
            );
        } else {
            // Fallback reserved for older/unimplemented formats.
            preOpenedWindow?.close();
            printTeamTournamentRoundRobinSchedule(tournament, config, teams);
        }
    } catch (error) {
        preOpenedWindow?.close();
        throw error;
    }
};

export const printTournamentDay = async (tournament: Tournament, deps: PrintDeps) => {
    const { matches, tournaments, getPlayerById } = deps;
    const tournamentMatches = matches.filter(m => m.tournamentId === tournament.id);
    const displayName = getTournamentDisplayName(tournament, tournaments);

    if (tournament.type === TournamentType.TorneoASquadre) {
        try {
            await printTeamTournament(tournament, deps);
        } catch (error) {
            console.error('Failed to print team tournament:', error);
        }
        return;
    }
    
    // Handle Beat the Box tournaments
    if (tournament.type === TournamentType.BeatTheBox) {
        const hasAnyResults = tournamentMatches.some(m => m.winner || (m.sets && m.sets.some(s => Number(s.team1 || 0) > 0 || Number(s.team2 || 0) > 0)));
        if (!hasAnyResults) {
            // Print blank score sheet for scheduled tournaments
            // FILTRA SOLO I BOX MATCHES (escludi semifinali e finali)
            
            // Use player-set grouping (order-independent)
            const { boxes: groupedPrintBoxes } = groupMatchesByPlayerSets(tournamentMatches);
            const boxes: { boxNumber: number; players: Player[]; matches: Match[] }[] = [];
            groupedPrintBoxes.forEach((bMatches, boxNum) => {
                const playerIdsSet = new Set<string>();
                bMatches.forEach(m => {
                    m.team1.forEach(id => playerIdsSet.add(id));
                    m.team2.forEach(id => playerIdsSet.add(id));
                });
                boxes.push({
                    boxNumber: boxNum,
                    players: Array.from(playerIdsSet).map(id => getPlayerById(id)).filter((p): p is Player => p !== undefined),
                    matches: bMatches
                });
            });
            
            printBeatTheBoxBlank({ ...tournament, name: displayName } as any, boxes, getPlayerById as any, (tournament as any).playoffType);
        } else {
            // Print complete report for completed or in-progress tournaments with scores
            const { boxes, boxStandings, semifinalMatches, finalMatches, individualStandings } = processBeatTheBoxData(tournamentMatches, getPlayerById as any, tournament);
            
            // USA SEMPRE I DATI RICALCOLATI (stesso algoritmo dell'UI)
            printBeatTheBoxComplete(tournament, boxes, boxStandings, semifinalMatches, finalMatches, individualStandings, getPlayerById, displayName);
        }
        return;
    }

    // Handle Torneo Personale (Custom Tournament)
    if (tournament.type === TournamentType.TorneoPersonale) {
        const hasAnyResults = tournamentMatches.some(m => m.winner || (m.sets && m.sets.some(s => Number(s.team1 || 0) > 0 || Number(s.team2 || 0) > 0)));
        const customConfig: any = (tournament as any).customFlowConfig || {
            phases: ['box', 'finali'],
            playerMode: (tournament as any).playerMode || 'pairs',
            numCampi: (tournament as any).numCampi || 1,
        };

        // Coppie fisse (Girone, TorneOtto, Box a coppie): fase iniziale e fasi finali ricostruite dalla fase salvata.
        // Singoli: come prima (raggruppamento Beat the Box); i Quarti sono tenuti a parte, non tra le finali.
        const isPairsMode = (customConfig?.playerMode || (tournament as any).playerMode) === 'pairs';
        const quarterfinalsSingles = isPairsMode ? [] : tournamentMatches.filter(m => m.phase === 'quarterfinal');
        // Singoli con Quarti (tornei nuovi, fasi sempre salvate): i box si ricostruiscono solo dalle partite di
        // fase iniziale (una semifinale tra i 4 giocatori di un box non deve finire nel box) e le fasi finali si
        // prendono dalla fase salvata, senza rigenerare semifinali "a runtime" dalla classifica dei box.
        const knockoutPhases = new Set(['quarterfinal', 'semifinal', 'final_1_2', 'final_3_4']);
        const singlesData = isPairsMode
            ? null
            : quarterfinalsSingles.length > 0
                ? {
                    ...processBeatTheBoxData(tournamentMatches.filter(m => !knockoutPhases.has(String(m.phase || ''))), getPlayerById as any),
                    semifinalMatches: tournamentMatches.filter(m => m.phase === 'semifinal'),
                    finalMatches: tournamentMatches
                        .filter(m => m.phase === 'final_1_2' || m.phase === 'final_3_4')
                        .sort((a, b) => (a.phase === 'final_1_2' ? 0 : 1) - (b.phase === 'final_1_2' ? 0 : 1)),
                }
                : processBeatTheBoxData(tournamentMatches, getPlayerById as any, tournament);
        const singlesBracket = singlesData && quarterfinalsSingles.length > 0
            ? orderPlayoffBracket(quarterfinalsSingles, singlesData.semifinalMatches, singlesData.finalMatches)
            : null;
        const { boxes, boxStandings, semifinalMatches, finalMatches, individualStandings, quarterfinalMatches } = isPairsMode
            ? buildCustomPairsPrintData(tournamentMatches, getPlayerById as any)
            : {
                ...singlesData!,
                semifinalMatches: singlesBracket ? singlesBracket.semifinals : singlesData!.semifinalMatches,
                quarterfinalMatches: !singlesBracket
                    ? quarterfinalsSingles
                    : singlesBracket.quartersOrdered
                        ? singlesBracket.quarterfinals
                        : orderQuartersBySeeds(quarterfinalsSingles, seedQualifiers(Object.fromEntries(
                            (singlesData!.boxStandings || []).map((b: any) => [b.boxNumber, (b.standings || []).map((st: any) => ({
                                id: st.player?.id, displayName: '', points: st.points, gamesWon: st.gamesWon,
                                gamesLost: st.gamesLost, diff: st.gameDifference, rank: st.rank,
                            }))])
                        )).map(x => x.id)),
            };

        if (!hasAnyResults) {
            printCustomTournamentBlank(
                { name: tournament.name, club: tournament.club, date: tournament.date },
                customConfig,
                boxes,
                getPlayerById as any,
                displayName
            );
        } else {
            printCustomTournamentComplete(
                tournament,
                customConfig,
                boxes,
                boxStandings,
                semifinalMatches,
                finalMatches,
                individualStandings as any,
                getPlayerById,
                displayName,
                quarterfinalMatches
            );
        }
        return;
    }

    // Handle Torneo Libero tournaments
    if (tournament.type === TournamentType.TorneoLibero) {
        // Extract unique pairs from matches
        const pairMap = new Map<string, [Player, Player]>();
        tournamentMatches.forEach(match => {
            const p1a = getPlayerById(match.team1[0]);
            const p1b = getPlayerById(match.team1[1]);
            const p2a = getPlayerById(match.team2[0]);
            const p2b = getPlayerById(match.team2[1]);
            
            if (p1a && p1b) {
                const key = [match.team1[0], match.team1[1]].sort().join('-');
                if (!pairMap.has(key)) {
                    pairMap.set(key, [p1a, p1b]);
                }
            }
            if (p2a && p2b) {
                const key = [match.team2[0], match.team2[1]].sort().join('-');
                if (!pairMap.has(key)) {
                    pairMap.set(key, [p2a, p2b]);
                }
            }
        });
        
        const pairs = Array.from(pairMap.values());
        
        // Determine mode by checking if same players appear in multiple pairs
        const playerPairCount = new Map<string, number>();
        pairs.forEach(pair => {
            pair.forEach(player => {
                playerPairCount.set(player.id, (playerPairCount.get(player.id) || 0) + 1);
            });
        });
        
        const isRotating = Array.from(playerPairCount.values()).some(count => count > 1);
        const mode: 'fixed' | 'rotating' = isRotating ? 'rotating' : 'fixed';
        
        printTorneoLiberoComplete(
            tournament,
            tournamentMatches,
            pairs,
            mode,
            getPlayerById,
            displayName
        );
        return;
    }
    
    const playoffType = tournament.roundRobinPlayoffType || tournament.round_robin_playoff_type || 'finals_only';
    let expectedPlayoffMatches = 0;
    if (tournament.status === 'completed') {
        if (playoffType === 'semifinals') expectedPlayoffMatches = 4;
        else if (playoffType === 'finals_only') expectedPlayoffMatches = 2;
    }
    const roundRobinMatchCountVal = tournament.type === TournamentType.RoundRobinFinali && tournamentMatches.length > expectedPlayoffMatches
        ? tournamentMatches.length - expectedPlayoffMatches
        : undefined;

    let standings: TournamentStandingEntry[];
    if (tournament.type === TournamentType.Americano) {
        standings = calculateAmericanoStandings(tournamentMatches, getPlayerById, tournament.americanoScoringType);
    } else if (tournament.type === TournamentType.RoundRobinFinali && roundRobinMatchCountVal) {
        standings = calculateFinalStandingsForRoundRobinFinali(tournamentMatches, roundRobinMatchCountVal, getPlayerById as any);
    } else {
        standings = calculateTournamentStandings(tournamentMatches, getPlayerById as any);
    }
    
    // For Americano tournaments, we need to get the americanoFields parameter
    // Use the actual americanoFields from the tournament data
    const americanoFields = tournament.type === TournamentType.Americano ? tournament.americanoFields : undefined;
    
    // For Round Robin + Finali tournaments, calculate the number of round robin matches
    const roundRobinMatchCount = roundRobinMatchCountVal;
    
    // Handle Eliminazione Diretta (TPRA) & Gironi + Fase Finale tournaments
    if (tournament.type === TournamentType.EliminazioneDiretta) {
        printTpraTournamentReport(tournament, tournamentMatches, getPlayerById as any, displayName);
    } else if (tournament.type === TournamentType.GironiFaseFinale) {
        printGironiTournament(tournament, tournamentMatches, getPlayerById, displayName);
    } else {
        printTournamentReport(tournament, standings, tournamentMatches, getPlayerById, americanoFields, tournament.americanoScoringType, roundRobinMatchCount, displayName, tournament.roundRobinFields);
    }
};
