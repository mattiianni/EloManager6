import { Player, Match, TournamentStandingEntry, SetScore } from '../types.ts';

/**
 * BEAT THE BOX SERVICE
 */

export interface BoxData {
    boxNumber: number;
    players: Player[];
    matches: Omit<Match, 'id' | 'tournamentId'>[];
}

export interface BoxStanding {
    boxNumber: number;
    standings: {
        player: Player;
        points: number;
        gamesWon: number;
        gamesLost: number;
        gameDifference: number;
        rank: number;
    }[];
}

export function distributePlayersIntoBoxes(pairs: [Player, Player][]): Player[][] {
    if (!pairs || pairs.length < 4 || pairs.length % 2 !== 0) {
        throw new Error('Beat the Box richiede un numero pari di coppie (minimo 4 coppie).');
    }
    const numBoxes = Math.floor(pairs.length / 2);
    const boxes: Player[][] = Array(numBoxes).fill(null).map(() => []);
    
    for (let i = 0; i < numBoxes; i++) {
        const firstSeedPair = pairs[i];
        const lastSeedPair = pairs[pairs.length - 1 - i];
        boxes[i] = [...firstSeedPair, ...lastSeedPair];
    }
    
    return boxes;
}

export function createBoxMatches(boxPlayers: Player[], date: string): Omit<Match, 'id' | 'tournamentId'>[] {
    const [p1, p2, p3, p4] = boxPlayers;
    return [
        { date, team1: [p1.id, p2.id], team2: [p3.id, p4.id], sets: [], winner: null },
        { date, team1: [p1.id, p3.id], team2: [p2.id, p4.id], sets: [], winner: null },
        { date, team1: [p1.id, p4.id], team2: [p2.id, p3.id], sets: [], winner: null },
    ];
}

export function createAllBoxMatches(boxes: Player[][], date: string): BoxData[] {
    return boxes.map((boxPlayers, index) => ({
        boxNumber: index + 1,
        players: boxPlayers,
        matches: createBoxMatches(boxPlayers, date),
    }));
}

export function calculateBoxStandings(boxMatches: Match[], boxPlayers: Player[]): BoxStanding['standings'] {
    const playerStats = new Map<string, { player: Player; points: number; gamesWon: number; gamesLost: number; }>();
    
    boxPlayers.forEach(player => {
        playerStats.set(player.id, { player, points: 0, gamesWon: 0, gamesLost: 0 });
    });
    
    boxMatches.forEach(match => {
        if (!match.winner) return;
        const team1Games = match.sets.reduce((sum, set) => sum + set.team1, 0);
        const team2Games = match.sets.reduce((sum, set) => sum + set.team2, 0);
        
        match.team1.forEach(playerId => {
            const stats = playerStats.get(playerId);
            if (stats) {
                if (match.winner === 'team1') stats.points += 3;
                else if (match.winner === 'draw') stats.points += 1;
                stats.gamesWon += team1Games;
                stats.gamesLost += team2Games;
            }
        });
        
        match.team2.forEach(playerId => {
            const stats = playerStats.get(playerId);
            if (stats) {
                if (match.winner === 'team2') stats.points += 3;
                else if (match.winner === 'draw') stats.points += 1;
                stats.gamesWon += team2Games;
                stats.gamesLost += team1Games;
            }
        });
    });
    
    const standings = Array.from(playerStats.values())
        .map(stats => ({
            player: stats.player,
            points: stats.points,
            gamesWon: stats.gamesWon,
            gamesLost: stats.gamesLost,
            gameDifference: stats.gamesWon - stats.gamesLost,
            rank: 0,
        }))
        .sort((a, b) => {
            if (b.points !== a.points) return b.points - a.points;
            return b.gameDifference - a.gameDifference;
        });
    
    standings.forEach((standing, index) => {
        standing.rank = index + 1;
    });
    
    return standings;
}

export function groupMatchesByPlayerSets(matches: Match[]): { boxes: Map<number, Match[]>, phaseMatches: Match[] } {
    const quadGroups = new Map<string, Match[]>();

    matches.forEach(match => {
        const quadKey = [...match.team1, ...match.team2].sort().join(',');
        if (!quadGroups.has(quadKey)) {
            quadGroups.set(quadKey, []);
        }
        quadGroups.get(quadKey)!.push(match);
    });

    const boxes = new Map<number, Match[]>();
    const phaseMatches: Match[] = [];
    let boxNum = 1;

    quadGroups.forEach((groupMatches) => {
        const uniquePlayers = new Set(groupMatches.flatMap(m => [...m.team1, ...m.team2]));
        if (groupMatches.length >= 3 && uniquePlayers.size === 4) {
            boxes.set(boxNum++, groupMatches.slice(0, 3));
            if (groupMatches.length > 3) {
                phaseMatches.push(...groupMatches.slice(3));
            }
        } else {
            phaseMatches.push(...groupMatches);
        }
    });

    return { boxes, phaseMatches };
}

export function calculateAllBoxStandings(allMatches: Match[], boxesData: BoxData[]): BoxStanding[] {
    return boxesData.map((boxData, boxIdx) => {
        const boxPlayerIds = new Set(boxData.players.map(p => p.id));
        const boxMatches = allMatches.filter(m => {
            const matchPlayerIds = [...m.team1, ...m.team2];
            return matchPlayerIds.every(id => boxPlayerIds.has(id));
        });
        const standings = calculateBoxStandings(boxMatches, boxData.players);
        return { boxNumber: boxData.boxNumber, standings };
    });
}

// ==========================================
// 2 BOX (4 COPPIE)
// ==========================================
export function createFinalsFor2Boxes(boxStandings: BoxStanding[], date: string): Omit<Match, 'id' | 'tournamentId'>[] {
    const box1 = boxStandings[0].standings;
    const box2 = boxStandings[1].standings;
    
    return [
        {
            date,
            team1: [box1[0].player.id, box2[1].player.id],
            team2: [box2[0].player.id, box1[1].player.id],
            phase: 'final_1_2',
            sets: [], winner: null,
        },
        {
            date,
            team1: [box1[2].player.id, box2[3].player.id],
            team2: [box2[2].player.id, box1[3].player.id],
            phase: 'final_3_4',
            sets: [], winner: null,
        }
    ];
}

/**
 * 2 box (4 coppie, 8 persone) con SEMIFINALI — tabellone "1 contro 4".
 * Le 4 squadre sono miste tra i due box (nessuno ripete il compagno del girone):
 *   T1 = A1+B2   T2 = B1+A2   T3 = A3+B4   T4 = B3+A4
 * Le posizioni derivano SOLO dai piazzamenti nei box (non dai punti combinati), così il foglio in bianco
 * stampato prima del torneo coincide sempre con il flusso.
 *   Semifinale 1: T1 contro T4     Semifinale 2: T2 contro T3
 *   Finale 1°-2°: vincitori        Finale 3°-4°: sconfitti      (nessuna consolazione: giocano tutti)
 */
export function createSemifinalsAndFinalsFor2Boxes(
    boxStandings: BoxStanding[],
    date: string,
    semifinalResults?: { sf1Winner: 'team1' | 'team2', sf2Winner: 'team1' | 'team2' }
): { semifinals: Omit<Match, 'id' | 'tournamentId'>[]; finals: Omit<Match, 'id' | 'tournamentId'>[] } {
    const getSafeId = (boxIdx: number, rankIdx: number) => {
        const p = boxStandings[boxIdx]?.standings[rankIdx]?.player;
        return p ? p.id : `dummy-${boxIdx}-${rankIdx}`;
    };

    // Box A = indice 0, Box B = indice 1; rankIdx 0 = 1° del box
    const t1: [string, string] = [getSafeId(0, 0), getSafeId(1, 1)]; // A1 + B2
    const t2: [string, string] = [getSafeId(1, 0), getSafeId(0, 1)]; // B1 + A2
    const t3: [string, string] = [getSafeId(0, 2), getSafeId(1, 3)]; // A3 + B4
    const t4: [string, string] = [getSafeId(1, 2), getSafeId(0, 3)]; // B3 + A4

    const semifinals: Omit<Match, 'id' | 'tournamentId'>[] = [
        { date, team1: t1, team2: t4, phase: 'semifinal', sets: [], winner: null },
        { date, team1: t2, team2: t3, phase: 'semifinal', sets: [], winner: null },
    ];

    const finals: Omit<Match, 'id' | 'tournamentId'>[] = [];
    if (semifinalResults) {
        const sf1 = semifinals[0];
        const sf2 = semifinals[1];
        finals.push({
            date,
            team1: semifinalResults.sf1Winner === 'team1' ? sf1.team1 : sf1.team2,
            team2: semifinalResults.sf2Winner === 'team1' ? sf2.team1 : sf2.team2,
            phase: 'final_1_2',
            sets: [], winner: null,
        });
        finals.push({
            date,
            team1: semifinalResults.sf1Winner === 'team1' ? sf1.team2 : sf1.team1,
            team2: semifinalResults.sf2Winner === 'team1' ? sf2.team2 : sf2.team1,
            phase: 'final_3_4',
            sets: [], winner: null,
        });
    }

    return { semifinals, finals };
}

// ==========================================
// 3 BOX (6 COPPIE)
// ==========================================
export function createFinalsOnlyFor3Boxes(boxStandings: BoxStanding[], date: string): Omit<Match, 'id' | 'tournamentId'>[] {
    const getSafeId = (boxIdx: number, rankIdx: number) => {
        const p = boxStandings[boxIdx]?.standings[rankIdx]?.player;
        return p ? p.id : `dummy-${boxIdx}-${rankIdx}`;
    };

    const firsts = [0, 1, 2].map(i => ({ player: { id: getSafeId(i, 0) }, points: boxStandings[i]?.standings[0]?.points || 0, diff: boxStandings[i]?.standings[0]?.gameDifference || 0 }));
    const seconds = [0, 1, 2].map(i => ({ player: { id: getSafeId(i, 1) }, points: boxStandings[i]?.standings[1]?.points || 0, diff: boxStandings[i]?.standings[1]?.gameDifference || 0 }));
    const thirds = [0, 1, 2].map(i => ({ player: { id: getSafeId(i, 2) }, points: boxStandings[i]?.standings[2]?.points || 0, diff: boxStandings[i]?.standings[2]?.gameDifference || 0 }));
    const fourths = [0, 1, 2].map(i => ({ player: { id: getSafeId(i, 3) } }));

    seconds.sort((a, b) => (b.points !== a.points ? b.points - a.points : b.diff - a.diff));
    thirds.sort((a, b) => (b.points !== a.points ? b.points - a.points : b.diff - a.diff));
    
    const shuffledFirsts = [...firsts].sort(() => Math.random() - 0.5);
    
    return [
        {
            date,
            team1: [shuffledFirsts[0].player.id, seconds[0].player.id],
            team2: [shuffledFirsts[1].player.id, shuffledFirsts[2].player.id],
            phase: 'final_1_2',
            sets: [], winner: null,
        },
        {
            date,
            team1: [seconds[1].player.id, thirds[2].player.id],
            team2: [seconds[2].player.id, thirds[0].player.id],
            phase: 'final_3_4',
            sets: [], winner: null,
        },
        {
            date,
            team1: [fourths[0].player.id, thirds[1].player.id],
            team2: [fourths[1].player.id, fourths[2].player.id],
            phase: 'consolation',
            sets: [], winner: null,
        }
    ];
}

export function createSemifinalsAndFinalsFor3Boxes(
    boxStandings: BoxStanding[],
    date: string,
    semifinalResults?: { sf1Winner: 'team1' | 'team2', sf2Winner: 'team1' | 'team2' }
): { semifinals: Omit<Match, 'id' | 'tournamentId'>[]; finals: Omit<Match, 'id' | 'tournamentId'>[] } {
    
    const getSafeId = (boxIdx: number, rankIdx: number) => {
        const p = boxStandings[boxIdx]?.standings[rankIdx]?.player;
        return p ? p.id : `dummy-${boxIdx}-${rankIdx}`;
    };

    // Semifinali
    const semifinals: Omit<Match, 'id' | 'tournamentId'>[] = [
        {
            date,
            team1: [getSafeId(0, 0), getSafeId(1, 1)],
            team2: [getSafeId(1, 0), getSafeId(2, 1)],
            phase: 'semifinal',
            sets: [], winner: null,
        },
        {
            date,
            team1: [getSafeId(2, 0), getSafeId(0, 1)],
            team2: [
                [0, 1, 2].map(i => ({ id: getSafeId(i, 2), points: boxStandings[i]?.standings[2]?.points || 0, diff: boxStandings[i]?.standings[2]?.gameDifference || 0 })).sort((a, b) => b.points - a.points || b.diff - a.diff)[0].id,
                [0, 1, 2].map(i => ({ id: getSafeId(i, 2), points: boxStandings[i]?.standings[2]?.points || 0, diff: boxStandings[i]?.standings[2]?.gameDifference || 0 })).sort((a, b) => b.points - a.points || b.diff - a.diff)[1].id
            ],
            phase: 'semifinal',
            sets: [], winner: null,
        }
    ];

    const finals: Omit<Match, 'id' | 'tournamentId'>[] = [];
    
    // Consolazione (incrociata per evitare compagni dello stesso box)
    const thirdsList = [0, 1, 2].map(i => ({ id: getSafeId(i, 2), boxIdx: i, points: boxStandings[i]?.standings[2]?.points || 0, diff: boxStandings[i]?.standings[2]?.gameDifference || 0 }));
    thirdsList.sort((a, b) => b.points - a.points || b.diff - a.diff);
    const worstThird = thirdsList[2];
    
    const fourths = [0, 1, 2].map(i => ({ id: getSafeId(i, 3), boxIdx: i }));
    const worstThirdBoxIdx = worstThird.boxIdx;
    
    const fourthSameBox = fourths.find(f => f.boxIdx === worstThirdBoxIdx) || fourths[0];
    const fourthsOtherBoxes = fourths.filter(f => f.boxIdx !== worstThirdBoxIdx);
    
    const randomIndex = Math.random() < 0.5 ? 0 : 1;
    const partnerForWorstThird = fourthsOtherBoxes[randomIndex] || fourthsOtherBoxes[0];
    const remainingFourth = fourthsOtherBoxes[1 - randomIndex] || fourthsOtherBoxes[0];
    
    const consolationTeam1: [string, string] = [worstThird.id, partnerForWorstThird.id];
    const consolationTeam2: [string, string] = [fourthSameBox.id, remainingFourth.id];

    if (!semifinalResults) {
        finals.push({
            date,
            team1: consolationTeam1,
            team2: consolationTeam2,
            phase: 'consolation',
            sets: [], winner: null,
        });
    }

    if (semifinalResults) {
        const sf1 = semifinals[0];
        const sf2 = semifinals[1];
        
        finals.push({
            date,
            team1: semifinalResults.sf1Winner === 'team1' ? sf1.team1 : sf1.team2,
            team2: semifinalResults.sf2Winner === 'team1' ? sf2.team1 : sf2.team2,
            phase: 'final_1_2',
            sets: [], winner: null,
        });
        
        finals.push({
            date,
            team1: semifinalResults.sf1Winner === 'team1' ? sf1.team2 : sf1.team1,
            team2: semifinalResults.sf2Winner === 'team1' ? sf2.team2 : sf2.team1,
            phase: 'final_3_4',
            sets: [], winner: null,
        });

        finals.push({
            date,
            team1: consolationTeam1,
            team2: consolationTeam2,
            phase: 'consolation',
            sets: [], winner: null,
        });
    }

    return { semifinals, finals };
}

// ==========================================
// 4+ BOX (8+ COPPIE)
// ==========================================
export function createFinalsOnlyFor4Boxes(boxStandings: BoxStanding[], date: string): Omit<Match, 'id' | 'tournamentId'>[] {
    const getSafePlayerId = (boxIdx: number, rankIdx: number) => {
        const p = boxStandings[boxIdx]?.standings[rankIdx]?.player;
        return p ? p.id : `dummy-${boxIdx}-${rankIdx}`;
    };

    const firsts = [0, 1, 2, 3].map(i => getSafePlayerId(i, 0));
    const seconds = [0, 1, 2, 3].map(i => getSafePlayerId(i, 1));
    const thirds = [0, 1, 2, 3].map(i => getSafePlayerId(i, 2));
    const fourths = [0, 1, 2, 3].map(i => getSafePlayerId(i, 3));
    
    return [
        {
            date,
            team1: [firsts[0], firsts[1]],
            team2: [firsts[2], firsts[3]],
            phase: 'final_1_2',
            sets: [], winner: null,
        },
        {
            date,
            team1: [seconds[0], seconds[1]],
            team2: [seconds[2], seconds[3]],
            phase: 'final_3_4',
            sets: [], winner: null,
        },
        {
            date,
            team1: [thirds[0], thirds[1]],
            team2: [thirds[2], thirds[3]],
            phase: 'consolation',
            sets: [], winner: null,
        },
        {
            date,
            team1: [fourths[0], fourths[1]],
            team2: [fourths[2], fourths[3]],
            phase: 'consolation',
            sets: [], winner: null,
        }
    ];
}

export function createSemifinalsAndFinalsFor4PlusBoxes(
    boxStandings: BoxStanding[],
    date: string,
    semifinalResults?: { sf1Winner: 'team1' | 'team2', sf2Winner: 'team1' | 'team2' }
): { semifinals: Omit<Match, 'id' | 'tournamentId'>[]; finals: Omit<Match, 'id' | 'tournamentId'>[] } {
    
    // Extraggo tutti i giocatori validi e li ordino per punti e differenza reti
    const allPlayersRanked = boxStandings.flatMap(b => b.standings).filter(s => s && s.player);
    allPlayersRanked.sort((a, b) => b.points - a.points || b.gameDifference - a.gameDifference);
    
    // Prendo i migliori 8 giocatori (4 coppie per le semifinali principali)
    const top8 = allPlayersRanked.slice(0, 8);
    
    // Prendo i successivi 8 (dal 9° al 16°) per eventuali semifinali di consolazione
    const next8 = allPlayersRanked.slice(8, 16);
    
    const getSafeId = (arr: typeof allPlayersRanked, index: number) => {
        return arr[index] ? arr[index].player.id : `dummy-${index}`;
    };

    const semifinals: Omit<Match, 'id' | 'tournamentId'>[] = [];
    
    // SF1: 1st & 8th vs 4th & 5th
    // SF2: 2nd & 7th vs 3rd & 6th
    semifinals.push({
        date,
        team1: [getSafeId(top8, 0), getSafeId(top8, 7)],
        team2: [getSafeId(top8, 3), getSafeId(top8, 4)],
        phase: 'semifinal',
        sets: [], winner: null,
    });
    
    semifinals.push({
        date,
        team1: [getSafeId(top8, 1), getSafeId(top8, 6)],
        team2: [getSafeId(top8, 2), getSafeId(top8, 5)],
        phase: 'semifinal',
        sets: [], winner: null,
    });
    
    const finals: Omit<Match, 'id' | 'tournamentId'>[] = [];
    
    if (semifinalResults) {
        const sf1 = semifinals[0];
        const sf2 = semifinals[1];
        
        // Final 1st/2nd place
        finals.push({
            date,
            team1: semifinalResults.sf1Winner === 'team1' ? sf1.team1 : sf1.team2,
            team2: semifinalResults.sf2Winner === 'team1' ? sf2.team1 : sf2.team2,
            phase: 'final_1_2',
            sets: [], winner: null,
        });
        
        // Final 3rd/4th place
        finals.push({
            date,
            team1: semifinalResults.sf1Winner === 'team1' ? sf1.team2 : sf1.team1,
            team2: semifinalResults.sf2Winner === 'team1' ? sf2.team2 : sf2.team1,
            phase: 'final_3_4',
            sets: [], winner: null,
        });

        // Partita Consolazione: uso il next8 per generare una finale di consolazione "secca"
        if (next8.length >= 4) {
             finals.push({
                 date,
                 team1: [getSafeId(next8, 0), getSafeId(next8, 3)],
                 team2: [getSafeId(next8, 1), getSafeId(next8, 2)],
                 phase: 'consolation',
                 sets: [], winner: null,
             });
        }
    }
    
    return { semifinals, finals };
}

// ==========================================
// MAIN ENTRY POINT
// ==========================================
export type PlayoffType = 'finals_only' | 'semifinals';

export function createFinalsMatches(
    numBoxes: number,
    boxStandings: BoxStanding[],
    date: string,
    semifinalResults?: { sf1Winner: 'team1' | 'team2', sf2Winner: 'team1' | 'team2' },
    playoffType: PlayoffType = 'finals_only'
): { semifinals?: Omit<Match, 'id' | 'tournamentId'>[]; finals: Omit<Match, 'id' | 'tournamentId'>[] } {
    
    if (numBoxes === 2) {
        if (playoffType === 'semifinals') {
            return createSemifinalsAndFinalsFor2Boxes(boxStandings, date, semifinalResults);
        }
        return { finals: createFinalsFor2Boxes(boxStandings, date) };
    } 
    
    if (numBoxes === 3) {
        if (playoffType === 'semifinals') {
            return createSemifinalsAndFinalsFor3Boxes(boxStandings, date, semifinalResults);
        } else {
            return { finals: createFinalsOnlyFor3Boxes(boxStandings, date) };
        }
    } 
    
    if (numBoxes === 4 && playoffType === 'finals_only') {
        return { finals: createFinalsOnlyFor4Boxes(boxStandings, date) };
    }
    
    // 5 o più box: sono definite solo le semifinali (le "sole finali" esistono fino a 4 box).
    // Con `finals_only` si procede comunque con le semifinali: mai una fase finale vuota.
    return createSemifinalsAndFinalsFor4PlusBoxes(boxStandings, date, semifinalResults);
}

/**
 * Tipo di fase finale di un torneo salvato. Se non è stato memorizzato: con 2 box (8 persone) il flusso storico
 * aveva solo le finali; da 3 box in su il valore storico è "semifinali".
 */
export function resolveBeatBoxPlayoffType(stored: string | null | undefined, numBoxes: number): PlayoffType {
    if (stored === 'semifinals' || stored === 'finals_only') return stored;
    return numBoxes === 2 ? 'finals_only' : 'semifinals';
}

/** Dal 5° box in su la scelta "Solo Finali" non è definita: la fase finale è sempre a semifinali. */
export function playoffTypeAllowsFinalsOnly(numBoxes: number): boolean {
    return numBoxes >= 2 && numBoxes <= 4;
}

export function isValidPairsCount(pairsCount: number): boolean {
    return pairsCount >= 4 && pairsCount % 2 === 0;
}

export function calculateNumBoxes(pairsCount: number): number {
    return pairsCount / 2;
}

export function sortPairsByElo(pairs: [Player, Player][]): [Player, Player][] {
    return [...pairs].sort((a, b) => {
        const eloA = (a[0].currentElo + a[1].currentElo) / 2;
        const eloB = (b[0].currentElo + b[1].currentElo) / 2;
        return eloB - eloA;
    });
}

export function createIndividualStandings(
    allPlayers: Player[],
    eloChanges: Map<string, number>
): Array<{ player: Player; eloChange: number; rank: number }> {
    return allPlayers
        .map(player => ({ player, eloChange: eloChanges.get(player.id) || 0, rank: 0 }))
        .sort((a, b) => b.eloChange - a.eloChange)
        .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export function getAllPlayersFromBoxes(boxes: Player[][]): Player[] {
    return boxes.flat();
}

// ==========================================
// HELPER DI COERENZA (semifinali salvate → finali)
// ==========================================

/** True solo se la partita ha un vincitore reale: i pareggi non chiudono una fase finale. */
export function hasDecidedWinner(match: { winner?: string | null }): boolean {
    return match.winner === 'team1' || match.winner === 'team2';
}

/**
 * Riallinea le squadre delle finali 1°-2° e 3°-4° alle squadre REALI delle due semifinali
 * (vincitori per la 1°-2°, sconfitti per la 3°-4°). Serve quando le semifinali sono state
 * salvate (anche con Bypass) e le finali vanno ricostruite: non si ricalcolano dalle classifiche.
 * Le altre fasi (consolazione) restano invariate.
 */
export function applySemifinalTeamsToFinals<T extends { phase?: string | null; team1: any; team2: any }>(
    finals: T[],
    semifinals: { team1: any; team2: any; winner?: string | null }[]
): T[] {
    if (semifinals.length < 2 || !hasDecidedWinner(semifinals[0]) || !hasDecidedWinner(semifinals[1])) {
        return finals;
    }
    const [sf1, sf2] = semifinals;
    const winnerOf = (m: { team1: any; team2: any; winner?: string | null }) => (m.winner === 'team1' ? m.team1 : m.team2);
    const loserOf = (m: { team1: any; team2: any; winner?: string | null }) => (m.winner === 'team1' ? m.team2 : m.team1);
    return finals.map(f => {
        if (f.phase === 'final_1_2') return { ...f, team1: winnerOf(sf1), team2: winnerOf(sf2) };
        if (f.phase === 'final_3_4') return { ...f, team1: loserOf(sf1), team2: loserOf(sf2) };
        return f;
    });
}

/**
 * Controlla che una fase finale (semifinali o finali) sia chiudibile: ogni partita deve avere
 * un vincitore reale. Il pareggio ha la precedenza sul risultato mancante, così l'utente
 * riceve il messaggio che spiega cosa correggere.
 */
export function checkPlayoffPhaseComplete(
    matches: { winner?: string | null; sets?: { team1: number; team2: number }[] | null }[],
    phase: 'semifinali' | 'finali'
): { ok: boolean; reason: 'draw' | 'missing' | null; message: string } {
    // Un "pareggio" 0-0 è una partita non ancora giocata: va segnalata come risultato mancante
    const isRealDraw = (m: { winner?: string | null; sets?: { team1: number; team2: number }[] | null }) =>
        m.winner === 'draw' && (m.sets || []).some(s => (Number(s.team1) || 0) > 0 || (Number(s.team2) || 0) > 0);
    if (matches.some(isRealDraw)) {
        return { ok: false, reason: 'draw', message: `Nelle ${phase} non sono ammessi pareggi: modifica il punteggio.` };
    }
    if (!matches.every(hasDecidedWinner)) {
        return { ok: false, reason: 'missing', message: `Inserisci i risultati di tutte le ${phase}.` };
    }
    return { ok: true, reason: null, message: '' };
}

// ==========================================
// RIPRESA DELLE FASI FINALI (logica pura)
// ==========================================

const BTB_FINAL_PHASES = ['final_1_2', 'final_3_4', 'consolation', 'consolation_final', 'finalina'];

type ResumeMatch = Match;

export interface BeatBoxResumePlan {
    /** 'editor' = torneo completato e chiuso; 'semifinals' / 'finals' = fase da riaprire. */
    action: 'editor' | 'semifinals' | 'finals';
    playoffType: PlayoffType;
    expectedTotal: number;
    semifinals: ResumeMatch[];
    finals: ResumeMatch[];
}

const DUMMY_SF_RESULTS = { sf1Winner: 'team1' as const, sf2Winner: 'team1' as const };

/** Struttura delle fasi finali prevista dal generatore per un tipo: quante partite e se ci sono semifinali. */
function describePlayoff(numBoxes: number, standings: BoxStanding[], date: string, type: PlayoffType) {
    const gen = createFinalsMatches(numBoxes, standings, date, DUMMY_SF_RESULTS, type);
    const semis = gen.semifinals?.length || 0;
    return { hasSemis: semis > 0, total: semis + gen.finals.length };
}

const playersOf = (m: { team1: string[]; team2: string[] }) => [...m.team1, ...m.team2];

/**
 * Unisce le partite generate con quelle già in DB: prima per fase (consolazioni multiple in ordine),
 * poi le righe senza fase nell'ordine del DB; le posizioni rimaste diventano temporanee.
 * Le righe in DB non abbinate vengono comunque mantenute in coda (nessun dato perso).
 */
function mergeWithDb(
    generated: Omit<Match, 'id' | 'tournamentId'>[],
    dbRows: ResumeMatch[],
    tournamentId: string,
    tempPrefix: string
): ResumeMatch[] {
    const used = new Set<ResumeMatch>();
    const slots: (ResumeMatch | null)[] = generated.map(g => {
        const byPhase = dbRows.find(r => !used.has(r) && r.phase && r.phase === g.phase);
        if (byPhase) { used.add(byPhase); return byPhase; }
        return null;
    });
    const phaseless = dbRows.filter(r => !used.has(r) && (!r.phase || r.phase === 'ordinary'));
    const result = slots.map((slot, i) => {
        if (slot) return slot;
        const legacy = phaseless.shift();
        if (legacy) { used.add(legacy); return legacy; }
        return { ...generated[i], id: `${tempPrefix}-${i}`, tournamentId } as ResumeMatch;
    });
    dbRows.forEach(r => { if (!used.has(r)) result.push(r); });
    return result;
}

/**
 * Decide da quale fase riprendere un Beat the Box con partite di fase già salvate.
 * - Il tipo di fase finale viene da `resolveBeatBoxPlayoffType`; i conteggi attesi dal generatore.
 * - Righe con fase: semifinali e finali si riconoscono dalla fase; righe 'ordinary' (vecchio salvataggio
 *   senza fase) riempiono prima i posti di semifinale mancanti, poi le finali.
 * - Righe senza fase (dati storici): si sceglie il tipo il cui numero di partite coincide; prime 2 = semifinali.
 * - Le finali da generare usano le squadre delle semifinali salvate (anche dopo Bypass).
 */
export function planBeatBoxResume(params: {
    numBoxes: number;
    storedPlayoffType: string | null | undefined;
    phaseMatches: ResumeMatch[];
    standings: BoxStanding[];
    date: string;
    tournamentId: string;
    tournamentStatus: string;
}): BeatBoxResumePlan {
    const { numBoxes, storedPlayoffType, phaseMatches, standings, date, tournamentId, tournamentStatus } = params;
    const resolved = resolveBeatBoxPlayoffType(storedPlayoffType, numBoxes);
    const alternative: PlayoffType = resolved === 'semifinals' ? 'finals_only' : 'semifinals';

    let playoffType = resolved;
    let semis: ResumeMatch[] = [];
    let finalsDb: ResumeMatch[] = [];

    const hasPhases = phaseMatches.some(m => m.phase && m.phase !== 'ordinary');
    if (hasPhases) {
        const semisDb = phaseMatches.filter(m => m.phase === 'semifinal');
        const typedFinals = phaseMatches.filter(m => m.phase && BTB_FINAL_PHASES.includes(m.phase));
        const ordinary = phaseMatches.filter(m => !m.phase || m.phase === 'ordinary');
        const resolvedHasSemis = describePlayoff(numBoxes, standings, date, resolved).hasSemis;
        // Semifinali: righe 'semifinal', oppure righe 'ordinary' (vecchio salvataggio senza fase) se il tipo le prevede
        const usesSemis = semisDb.length > 0 || (resolvedHasSemis && ordinary.length > 0);
        if (usesSemis) {
            if (!describePlayoff(numBoxes, standings, date, resolved).hasSemis) playoffType = alternative;
            const fill = ordinary.splice(0, Math.max(0, 2 - semisDb.length));
            semis = [...semisDb, ...fill];
        } else if (resolvedHasSemis && typedFinals.length > 0) {
            const storedExplicitSemis = storedPlayoffType === 'semifinals';
            const alternativeHasSemis = describePlayoff(numBoxes, standings, date, alternative).hasSemis;
            if (!storedExplicitSemis && !alternativeHasSemis) {
                // Tipo non salvato e solo finali in DB: il torneo è stato giocato "solo finali"
                playoffType = alternative;
            } else {
                // Semifinali previste ma non salvate (versioni precedenti: "Procedi" non le salvava):
                // le finali già in DB si riprendono così come sono, senza generarne altre.
                finalsDb = [...typedFinals, ...ordinary];
                const total = describePlayoff(numBoxes, standings, date, playoffType).total;
                const done = phaseMatches.every(m => m.winner && m.sets && m.sets.length > 0);
                if (tournamentStatus === 'completed' && done) {
                    return { action: 'editor', playoffType, expectedTotal: total, semifinals: [], finals: finalsDb };
                }
                return { action: 'finals', playoffType, expectedTotal: total, semifinals: [], finals: finalsDb };
            }
        }
        finalsDb = [...typedFinals, ...ordinary];
    } else {
        const n = phaseMatches.length;
        const resolvedInfo = describePlayoff(numBoxes, standings, date, resolved);
        const altInfo = describePlayoff(numBoxes, standings, date, alternative);
        if (n !== resolvedInfo.total && n === altInfo.total) playoffType = alternative;
        const info = playoffType === resolved ? resolvedInfo : altInfo;
        if (info.hasSemis) {
            semis = phaseMatches.slice(0, 2);
            finalsDb = phaseMatches.slice(2);
        } else {
            finalsDb = [...phaseMatches];
        }
    }

    const info = describePlayoff(numBoxes, standings, date, playoffType);
    const allRowsDone = phaseMatches.every(m => m.winner && m.sets && m.sets.length > 0);
    if (tournamentStatus === 'completed' && phaseMatches.length >= info.total && allRowsDone) {
        return { action: 'editor', playoffType, expectedTotal: info.total, semifinals: semis, finals: finalsDb };
    }

    if (!info.hasSemis) {
        const generated = createFinalsMatches(numBoxes, standings, date, undefined, playoffType).finals;
        return {
            action: 'finals', playoffType, expectedTotal: info.total, semifinals: [],
            finals: mergeWithDb(generated, finalsDb, tournamentId, 'temp-final'),
        };
    }

    // Con semifinali: completa i posti mancanti con le semifinali generate che non si sovrappongono
    if (semis.length < 2) {
        const generatedSemis = createFinalsMatches(numBoxes, standings, date, undefined, playoffType).semifinals || [];
        const usedPlayers = new Set(semis.flatMap(playersOf));
        generatedSemis.forEach((g, i) => {
            if (semis.length >= 2) return;
            if (playersOf(g).some(p => usedPlayers.has(p))) return;
            semis.push({ ...g, id: `temp-sf-${i}`, tournamentId } as ResumeMatch);
            playersOf(g).forEach(p => usedPlayers.add(p));
        });
    }

    const semisDecided = semis.length === 2 && semis.every(m => hasDecidedWinner(m) && m.sets && m.sets.length > 0);
    if (!semisDecided) {
        return { action: 'semifinals', playoffType, expectedTotal: info.total, semifinals: semis, finals: [] };
    }

    const sfResults = {
        sf1Winner: semis[0].winner as 'team1' | 'team2',
        sf2Winner: semis[1].winner as 'team1' | 'team2',
    };
    const generatedFinals = applySemifinalTeamsToFinals(
        createFinalsMatches(numBoxes, standings, date, sfResults, playoffType).finals,
        semis
    );
    return {
        action: 'finals', playoffType, expectedTotal: info.total, semifinals: semis,
        finals: mergeWithDb(generatedFinals, finalsDb, tournamentId, 'temp-final'),
    };
}

/**
 * "Procedi alle Finali" rigenera le finali dalle semifinali: se per la stessa fase esiste già una partita
 * salvata (es. dopo Indietro → Procedi), se ne riusa l'id per non creare un doppione in DB. Il punteggio
 * salvato si tiene solo se le squadre non sono cambiate.
 */
export function reuseSavedFinalIds<T extends { id: string; phase?: string | null; team1: string[]; team2: string[]; sets?: any; winner?: any }>(
    newFinals: T[],
    savedRows: { id: string; phase?: string | null; team1: string[]; team2: string[]; sets?: any; winner?: any }[]
): T[] {
    const used = new Set<string>();
    const key = (t: string[]) => [...t].sort().join(',');
    return newFinals.map(f => {
        const saved = savedRows.find(r => !used.has(r.id) && r.phase && r.phase === f.phase);
        if (!saved) return f;
        used.add(saved.id);
        const sameTeams = key(saved.team1) === key(f.team1) && key(saved.team2) === key(f.team2);
        return {
            ...f,
            id: saved.id,
            sets: sameTeams ? saved.sets : f.sets,
            winner: sameTeams ? saved.winner : (f.winner ?? null),
        };
    });
}
