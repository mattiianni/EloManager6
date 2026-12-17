import { Player, Match } from '../types.ts';

export interface CustomBoxData {
  boxNumber: number;
  courtNumber: number;
  players: Player[];
  pairs?: [Player, Player][];
  matches: Match[];
  /** Girone con Ritorno: primo turno del ritorno (le partite da questo turno in poi sono di ritorno). */
  firstReturnRound?: number;
}

export interface BoxStandingItem {
  id: string;
  displayName: string;
  points: number;
  gamesWon: number;
  gamesLost: number;
  diff: number;
  rank: number;
  player?: Player;
  pair?: [Player, Player];
}

export interface IndividualStandingItem {
  player: Player;
  eloChange: number;
  rank: number;
  gamesWon: number;
  gamesLost: number;
  winPercentage: number;
}

const formatShort = (p?: Player) => (p ? `${p.name.charAt(0)}. ${p.surname}` : 'TBD');

/**
 * Distribuisce i giocatori singoli nei Box in base all'ELO con distribuzione a serpentina.
 * Ogni Box contiene 4 o 5 giocatori (se 5 giocatori, 1 riposa a turno nei 5 match).
 */
export function distributeSinglesIntoBoxes(
  players: Player[],
  numCampi: number,
  tournamentDate: string,
  startingElos?: Map<string, number>
): CustomBoxData[] {
  const sortedPlayers = [...players].sort((a, b) => {
    const eloA = startingElos?.get(a.id) ?? a.currentElo;
    const eloB = startingElos?.get(b.id) ?? b.currentElo;
    return eloB - eloA;
  });

  const fields = Math.max(1, numCampi);
  // Un box per campo, con 4 o 5 giocatori. Mantieni i limiti anche per chiamate fuori dal costruttore.
  const numBoxes = Math.max(1, Math.ceil(sortedPlayers.length / 5), Math.min(fields, Math.floor(sortedPlayers.length / 4)));
  const boxesPlayers: Player[][] = Array.from({ length: numBoxes }, () => []);

  // Serpentine distribution
  sortedPlayers.forEach((player, idx) => {
    const cycle = Math.floor(idx / numBoxes);
    const rem = idx % numBoxes;
    const boxIdx = cycle % 2 === 1 ? numBoxes - 1 - rem : rem;
    boxesPlayers[boxIdx].push(player);
  });

  return boxesPlayers.map((boxPList, bIdx) => {
    const boxNumber = bIdx + 1;
    const courtNumber = (bIdx % fields) + 1;
    const matches: Match[] = [];

    if (boxPList.length === 5) {
      // 5 giocatori: 5 partite/turni, ciascuno gioca 4 partite e riposa 1 volta
      const [p1, p2, p3, p4, p5] = boxPList;
      const pairings5: [Player, Player, Player, Player][] = [
        [p1, p2, p3, p4], // p5 riposa
        [p1, p3, p2, p5], // p4 riposa
        [p1, p5, p2, p4], // p3 riposa
        [p1, p4, p3, p5], // p2 riposa
        [p2, p3, p4, p5], // p1 riposa
      ];

      pairings5.forEach((pair, roundIdx) => {
        matches.push({
          id: `box-${boxNumber}-m${roundIdx + 1}`,
          date: tournamentDate,
          team1: [pair[0].id, pair[1].id],
          team2: [pair[2].id, pair[3].id],
          sets: [{ team1: 0, team2: 0 }],
          winner: null,
          phase: 'group',
          groupNumber: boxNumber,
          courtNumber,
          roundNumber: roundIdx + 1,
          tournamentId: 'temp',
        } as Match);
      });
    } else if (boxPList.length >= 4) {
      // 4 giocatori: 3 partite (tutti contro tutti)
      const [p1, p2, p3, p4] = boxPList;
      matches.push({
        id: `box-${boxNumber}-m1`,
        date: tournamentDate,
        team1: [p1.id, p2.id],
        team2: [p3.id, p4.id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'group',
        groupNumber: boxNumber,
        courtNumber,
        roundNumber: 1,
        tournamentId: 'temp',
      } as Match);

      matches.push({
        id: `box-${boxNumber}-m2`,
        date: tournamentDate,
        team1: [p1.id, p3.id],
        team2: [p2.id, p4.id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'group',
        groupNumber: boxNumber,
        courtNumber,
        roundNumber: 2,
        tournamentId: 'temp',
      } as Match);

      matches.push({
        id: `box-${boxNumber}-m3`,
        date: tournamentDate,
        team1: [p1.id, p4.id],
        team2: [p2.id, p3.id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'group',
        groupNumber: boxNumber,
        courtNumber,
        roundNumber: 3,
        tournamentId: 'temp',
      } as Match);
    }

    return {
      boxNumber,
      courtNumber,
      players: boxPList,
      matches,
    };
  });
}

/**
 * Genera un unico torneo Americano continuo (tutti con tutti a rotazione individuale).
 * Crea una struttura compatibile (1 raggruppamento globale "Americano") con i match divisi per turno/giornata.
 */
export function generateAmericanoMatchesForCustomFlow(
  players: Player[],
  numCampi: number,
  tournamentDate: string,
  startingElos?: Map<string, number>
): CustomBoxData {
  const sortedPlayers = [...players].sort((a, b) => {
    const eloA = startingElos?.get(a.id) ?? a.currentElo;
    const eloB = startingElos?.get(b.id) ?? b.currentElo;
    return eloB - eloA;
  });

  const n = sortedPlayers.length;
  if (n < 4) {
    return {
      boxNumber: 1,
      courtNumber: 1,
      players: sortedPlayers,
      matches: [],
    };
  }

  const fields = Math.max(1, numCampi);
  // Numero di turni: n - 1 (se pari) oppure n (se dispari per garantire rotazione completa)
  const rounds = n % 2 === 0 ? n - 1 : n;

  // Massimo di giocatori attivi per turno
  const maxActivePlayers = Math.min(n, fields * 4);
  const playersPerRound = Math.floor(maxActivePlayers / 4) * 4;
  const benchedPerRound = n - playersPerRound;

  const benchedCounts = new Map<string, number>();
  const partnerHistory = new Map<string, Set<string>>();

  sortedPlayers.forEach(p => {
    benchedCounts.set(p.id, 0);
    partnerHistory.set(p.id, new Set());
  });

  let currentArrangement = [...sortedPlayers];

  const rotate = (arr: Player[]): Player[] => {
    if (arr.length <= 1) return arr;
    const fixed = arr[0];
    const rest = arr.slice(1);
    const last = rest.pop() as Player;
    return [fixed, last, ...rest];
  };

  const matches: Match[] = [];
  let matchIdCounter = 1;

  for (let r = 0; r < rounds; r++) {
    let activePlayers: Player[] = [];

    if (benchedPerRound > 0) {
      const sortedByBenched = [...currentArrangement].sort((a, b) => {
        const bA = benchedCounts.get(a.id) || 0;
        const bB = benchedCounts.get(b.id) || 0;
        return bA - bB;
      });

      const benchedThisRound = sortedByBenched.slice(0, benchedPerRound);
      benchedThisRound.forEach(p => {
        benchedCounts.set(p.id, (benchedCounts.get(p.id) || 0) + 1);
      });

      const benchedIds = new Set(benchedThisRound.map(p => p.id));
      activePlayers = currentArrangement.filter(p => !benchedIds.has(p.id));
    } else {
      activePlayers = [...currentArrangement];
    }

    const numActive = activePlayers.length;
    const roundPairs: [Player, Player][] = [];
    for (let i = 0; i < numActive / 2; i++) {
      const p1 = activePlayers[i];
      const p2 = activePlayers[numActive - 1 - i];
      roundPairs.push([p1, p2]);

      partnerHistory.get(p1.id)?.add(p2.id);
      partnerHistory.get(p2.id)?.add(p1.id);
    }

    let pairsForMatching = [...roundPairs];
    if (r % 2 === 1 && pairsForMatching.length > 2) {
      pairsForMatching = [
        roundPairs[0],
        ...roundPairs.slice(2),
        roundPairs[1]
      ];
    }

    const matchesCount = Math.floor(pairsForMatching.length / 2);
    for (let i = 0; i < matchesCount; i++) {
      const pair1 = pairsForMatching[i * 2];
      const pair2 = pairsForMatching[i * 2 + 1];

      if (pair1 && pair2) {
        matches.push({
          id: `americano-m${matchIdCounter++}`,
          date: tournamentDate,
          team1: [pair1[0].id, pair1[1].id],
          team2: [pair2[0].id, pair2[1].id],
          sets: [{ team1: 0, team2: 0 }],
          winner: null,
          phase: 'group',
          groupNumber: 1,
          courtNumber: (i % fields) + 1,
          roundNumber: r + 1,
          tournamentId: 'temp',
        } as Match);
      }
    }

    currentArrangement = rotate(currentArrangement);
  }

  return {
    boxNumber: 1,
    courtNumber: 1,
    players: sortedPlayers,
    matches,
  };
}

/**
 * Distribuisce le coppie fisse nei Box in base all'ELO medio con distribuzione a serpentina.
 */
export function distributePairsIntoBoxes(
  pairs: [Player, Player][],
  numCampi: number,
  tournamentDate: string
): CustomBoxData[] {
  const sortedPairs = [...pairs].sort((a, b) => {
    const avgA = (a[0].currentElo + a[1].currentElo) / 2;
    const avgB = (b[0].currentElo + b[1].currentElo) / 2;
    return avgB - avgA;
  });

  const numBoxes = Math.min(Math.max(1, numCampi), Math.max(1, sortedPairs.length));
  const boxesPairs: [Player, Player][][] = Array.from({ length: numBoxes }, () => []);

  sortedPairs.forEach((pair, idx) => {
    const cycle = Math.floor(idx / numBoxes);
    const rem = idx % numBoxes;
    const boxIdx = cycle % 2 === 1 ? numBoxes - 1 - rem : rem;
    boxesPairs[boxIdx].push(pair);
  });

  return boxesPairs.map((pairList, bIdx) => {
    const boxNumber = bIdx + 1;
    const courtNumber = (bIdx % Math.max(1, numCampi)) + 1;
    const matches: Match[] = [];

    let matchIdx = 1;
    for (let i = 0; i < pairList.length; i++) {
      for (let j = i + 1; j < pairList.length; j++) {
        matches.push({
          id: `box-${boxNumber}-m${matchIdx}`,
          date: tournamentDate,
          team1: [pairList[i][0].id, pairList[i][1].id],
          team2: [pairList[j][0].id, pairList[j][1].id],
          sets: [{ team1: 0, team2: 0 }],
          winner: null,
          phase: 'group',
          groupNumber: boxNumber,
          courtNumber,
          roundNumber: matchIdx,
          tournamentId: 'temp',
        } as Match);
        matchIdx++;
      }
    }

    return {
      boxNumber,
      courtNumber,
      players: pairList.flatMap(p => [p[0], p[1]]),
      pairs: pairList,
      matches,
    };
  });
}

/**
 * Calcola le classifiche dei box: Vittoria = 3 pt, Pareggio = 1 pt, Sconfitta = 0 pt,
 * ordinamento: punti DESC, differenza games DESC, games vinti DESC.
 */
export function calculateStandingsForBoxes(
  boxesData: CustomBoxData[],
  isSingles: boolean
): Record<number, BoxStandingItem[]> {
  const standingsByBox: Record<number, BoxStandingItem[]> = {};

  boxesData.forEach(box => {
    if (isSingles) {
      const statsMap = new Map<string, {
        player: Player;
        points: number;
        gamesWon: number;
        gamesLost: number;
      }>();

      box.players.forEach(p => {
        statsMap.set(p.id, { player: p, points: 0, gamesWon: 0, gamesLost: 0 });
      });

      box.matches.forEach(m => {
        if (!m.winner) return;
        const t1 = (m.sets || []).reduce((s, x) => s + (x.team1 || 0), 0);
        const t2 = (m.sets || []).reduce((s, x) => s + (x.team2 || 0), 0);

        m.team1.forEach(pId => {
          const st = statsMap.get(pId);
          if (st) {
            if (m.winner === 'team1') st.points += 3;
            else if (m.winner === 'draw') st.points += 1;
            st.gamesWon += t1;
            st.gamesLost += t2;
          }
        });

        m.team2.forEach(pId => {
          const st = statsMap.get(pId);
          if (st) {
            if (m.winner === 'team2') st.points += 3;
            else if (m.winner === 'draw') st.points += 1;
            st.gamesWon += t2;
            st.gamesLost += t1;
          }
        });
      });

      const list: BoxStandingItem[] = Array.from(statsMap.values()).map(s => ({
        id: s.player.id,
        player: s.player,
        displayName: formatShort(s.player),
        points: s.points,
        gamesWon: s.gamesWon,
        gamesLost: s.gamesLost,
        diff: s.gamesWon - s.gamesLost,
        rank: 0,
      }));

      list.sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.diff !== a.diff) return b.diff - a.diff;
        return b.gamesWon - a.gamesWon;
      });

      list.forEach((item, idx) => { item.rank = idx + 1; });
      standingsByBox[box.boxNumber] = list;
    } else {
      // Pairs mode
      const pairList = box.pairs || [];
      const statsList: BoxStandingItem[] = pairList.map(pair => {
        const pairKey = [pair[0].id, pair[1].id].sort().join('-');
        return {
          id: pairKey,
          pair,
          displayName: `${pair[0].surname}/${pair[1].surname}`,
          points: 0,
          gamesWon: 0,
          gamesLost: 0,
          diff: 0,
          rank: 0,
        };
      });

      box.matches.forEach(m => {
        if (!m.winner) return;
        const t1 = (m.sets || []).reduce((s, x) => s + (x.team1 || 0), 0);
        const t2 = (m.sets || []).reduce((s, x) => s + (x.team2 || 0), 0);

        const key1 = [...m.team1].sort().join('-');
        const key2 = [...m.team2].sort().join('-');

        const p1Stats = statsList.find(s => s.id === key1);
        const p2Stats = statsList.find(s => s.id === key2);

        if (p1Stats) {
          if (m.winner === 'team1') p1Stats.points += 3;
          else if (m.winner === 'draw') p1Stats.points += 1;
          p1Stats.gamesWon += t1;
          p1Stats.gamesLost += t2;
        }

        if (p2Stats) {
          if (m.winner === 'team2') p2Stats.points += 3;
          else if (m.winner === 'draw') p2Stats.points += 1;
          p2Stats.gamesWon += t2;
          p2Stats.gamesLost += t1;
        }
      });

      statsList.forEach(s => { s.diff = s.gamesWon - s.gamesLost; });

      statsList.sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.diff !== a.diff) return b.diff - a.diff;
        return b.gamesWon - a.gamesWon;
      });

      statsList.forEach((item, idx) => { item.rank = idx + 1; });
      standingsByBox[box.boxNumber] = statsList;
    }
  });

  return standingsByBox;
}

/**
 * Genera le semifinali dai risultati dei box.
 */
export function generateSemifinalsMatches(
  boxStandings: Record<number, BoxStandingItem[]>,
  isSingles: boolean,
  tournamentDate: string
): Match[] {
  const boxNumbers = Object.keys(boxStandings).map(Number).sort((a, b) => a - b);

  if (isSingles) {
    if (boxNumbers.length === 2) {
      const box1 = boxStandings[1] || [];
      const box2 = boxStandings[2] || [];

      if (box1.length < 4 || box2.length < 4) return [];

      // Semifinale 1: A1 + B2 vs A2 + B1
      const sf1: Match = {
        id: 'sf-1',
        date: tournamentDate,
        team1: [box1[0].id, box2[1].id],
        team2: [box1[1].id, box2[0].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'semifinal',
        roundNumber: 1,
        courtNumber: 1,
        tournamentId: 'temp',
      } as Match;

      // Semifinale 2: A3 + B4 vs A4 + B3
      const sf2: Match = {
        id: 'sf-2',
        date: tournamentDate,
        team1: [box1[2].id, box2[3].id],
        team2: [box1[3].id, box2[2].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'semifinal',
        roundNumber: 1,
        courtNumber: 2,
        tournamentId: 'temp',
      } as Match;

      return [sf1, sf2];
    } else {
      // 3 o 4 box di singoli: classifica globale e top 8
      const allPlayers = Object.values(boxStandings).flat();
      allPlayers.sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.diff !== a.diff) return b.diff - a.diff;
        return b.gamesWon - a.gamesWon;
      });

      if (allPlayers.length < 8) return [];

      const sf1: Match = {
        id: 'sf-1',
        date: tournamentDate,
        team1: [allPlayers[0].id, allPlayers[7].id],
        team2: [allPlayers[3].id, allPlayers[4].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'semifinal',
        roundNumber: 1,
        courtNumber: 1,
        tournamentId: 'temp',
      } as Match;

      const sf2: Match = {
        id: 'sf-2',
        date: tournamentDate,
        team1: [allPlayers[1].id, allPlayers[6].id],
        team2: [allPlayers[2].id, allPlayers[5].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'semifinal',
        roundNumber: 1,
        courtNumber: 2,
        tournamentId: 'temp',
      } as Match;

      return [sf1, sf2];
    }
  } else {
    // Pairs mode
    if (boxNumbers.length === 2) {
      const box1 = boxStandings[1] || [];
      const box2 = boxStandings[2] || [];

      if (!box1[0]?.pair || !box2[0]?.pair || !box1[1]?.pair || !box2[1]?.pair) return [];

      const sf1: Match = {
        id: 'sf-1',
        date: tournamentDate,
        team1: [box1[0].pair[0].id, box1[0].pair[1].id],
        team2: [box2[1].pair[0].id, box2[1].pair[1].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'semifinal',
        roundNumber: 1,
        courtNumber: 1,
        tournamentId: 'temp',
      } as Match;

      const sf2: Match = {
        id: 'sf-2',
        date: tournamentDate,
        team1: [box2[0].pair[0].id, box2[0].pair[1].id],
        team2: [box1[1].pair[0].id, box1[1].pair[1].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'semifinal',
        roundNumber: 1,
        courtNumber: 2,
        tournamentId: 'temp',
      } as Match;

      return [sf1, sf2];
    } else if (boxNumbers.length === 3) {
      // 3 box a coppie: le 3 prime + la migliore seconda
      const firsts = [boxStandings[1]?.[0], boxStandings[2]?.[0], boxStandings[3]?.[0]].filter(Boolean);
      const seconds = [boxStandings[1]?.[1], boxStandings[2]?.[1], boxStandings[3]?.[1]].filter(Boolean);

      const sortByScore = (a: BoxStandingItem, b: BoxStandingItem) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.diff !== a.diff) return b.diff - a.diff;
        return b.gamesWon - a.gamesWon;
      };

      firsts.sort(sortByScore);
      seconds.sort(sortByScore);

      const seed1 = firsts[0];
      const seed2 = firsts[1];
      const seed3 = firsts[2];
      const seed4 = seconds[0];

      if (!seed1?.pair || !seed2?.pair || !seed3?.pair || !seed4?.pair) return [];

      const sf1: Match = {
        id: 'sf-1',
        date: tournamentDate,
        team1: [seed1.pair[0].id, seed1.pair[1].id],
        team2: [seed4.pair[0].id, seed4.pair[1].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'semifinal',
        roundNumber: 1,
        courtNumber: 1,
        tournamentId: 'temp',
      } as Match;

      const sf2: Match = {
        id: 'sf-2',
        date: tournamentDate,
        team1: [seed2.pair[0].id, seed2.pair[1].id],
        team2: [seed3.pair[0].id, seed3.pair[1].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'semifinal',
        roundNumber: 1,
        courtNumber: 2,
        tournamentId: 'temp',
      } as Match;

      return [sf1, sf2];
    } else if (boxNumbers.length === 1) {
      // 1 box a 4 coppie
      const box1 = boxStandings[1] || [];
      if (box1.length < 4 || !box1[0]?.pair || !box1[1]?.pair || !box1[2]?.pair || !box1[3]?.pair) return [];

      const sf1: Match = {
        id: 'sf-1',
        date: tournamentDate,
        team1: [box1[0].pair[0].id, box1[0].pair[1].id],
        team2: [box1[3].pair[0].id, box1[3].pair[1].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'semifinal',
        roundNumber: 1,
        courtNumber: 1,
        tournamentId: 'temp',
      } as Match;

      const sf2: Match = {
        id: 'sf-2',
        date: tournamentDate,
        team1: [box1[1].pair[0].id, box1[1].pair[1].id],
        team2: [box1[2].pair[0].id, box1[2].pair[1].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'semifinal',
        roundNumber: 1,
        courtNumber: 2,
        tournamentId: 'temp',
      } as Match;

      return [sf1, sf2];
    }
  }

  return [];
}

/**
 * Genera le finali direttamente dai Box (quando non sono previste semifinali).
 */
export function generateFinalsMatchesFromBoxes(
  boxStandings: Record<number, BoxStandingItem[]>,
  isSingles: boolean,
  tournamentDate: string
): Match[] {
  const boxNumbers = Object.keys(boxStandings).map(Number).sort((a, b) => a - b);

  if (isSingles) {
    if (boxNumbers.length === 1) {
      // 1 Gruppo (es. Americano a classifica unica o singolo box)
      const box1 = boxStandings[1] || [];
      if (box1.length < 4) return [];

      const matches: Match[] = [];
      // Finale 1°-2° posto: 1° & 4° vs 2° & 3°
      matches.push({
        id: 'final-1-2',
        date: tournamentDate,
        team1: [box1[0].id, box1[3].id],
        team2: [box1[1].id, box1[2].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'final_1_2',
        roundNumber: 1,
        courtNumber: 1,
        tournamentId: 'temp',
      } as Match);

      // Se ci sono almeno 8 giocatori, genera anche finale 3°-4° posto (tra 5°, 6°, 7°, 8°)
      if (box1.length >= 8) {
        matches.push({
          id: 'final-3-4',
          date: tournamentDate,
          team1: [box1[4].id, box1[7].id],
          team2: [box1[5].id, box1[6].id],
          sets: [{ team1: 0, team2: 0 }],
          winner: null,
          phase: 'final_3_4',
          roundNumber: 1,
          courtNumber: 2,
          tournamentId: 'temp',
        } as Match);
      }

      return matches;
    } else if (boxNumbers.length === 2) {
      const box1 = boxStandings[1] || [];
      const box2 = boxStandings[2] || [];
      if (box1.length < 4 || box2.length < 4) return [];

      const final1: Match = {
        id: 'final-1-2',
        date: tournamentDate,
        team1: [box1[0].id, box2[1].id],
        team2: [box1[1].id, box2[0].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'final_1_2',
        roundNumber: 1,
        courtNumber: 1,
        tournamentId: 'temp',
      } as Match;

      const final3: Match = {
        id: 'final-3-4',
        date: tournamentDate,
        team1: [box1[2].id, box2[3].id],
        team2: [box1[3].id, box2[2].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'final_3_4',
        roundNumber: 1,
        courtNumber: 2,
        tournamentId: 'temp',
      } as Match;

      return [final1, final3];
    } else {
      // 3 o 4 Box di singoli: classifica generale
      const allPlayers = Object.values(boxStandings).flat();
      allPlayers.sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.diff !== a.diff) return b.diff - a.diff;
        return b.gamesWon - a.gamesWon;
      });

      if (allPlayers.length < 8) return [];

      const final1: Match = {
        id: 'final-1-2',
        date: tournamentDate,
        team1: [allPlayers[0].id, allPlayers[3].id],
        team2: [allPlayers[1].id, allPlayers[2].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'final_1_2',
        roundNumber: 1,
        courtNumber: 1,
        tournamentId: 'temp',
      } as Match;

      const final3: Match = {
        id: 'final-3-4',
        date: tournamentDate,
        team1: [allPlayers[4].id, allPlayers[7].id],
        team2: [allPlayers[5].id, allPlayers[6].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'final_3_4',
        roundNumber: 1,
        courtNumber: 2,
        tournamentId: 'temp',
      } as Match;

      return [final1, final3];
    }
  } else {
    // Pairs mode
    if (boxNumbers.length === 1) {
      const box1 = boxStandings[1] || [];
      if (box1.length < 2 || !box1[0]?.pair || !box1[1]?.pair) return [];

      const matches: Match[] = [];
      matches.push({
        id: 'final-1-2',
        date: tournamentDate,
        team1: [box1[0].pair[0].id, box1[0].pair[1].id],
        team2: [box1[1].pair[0].id, box1[1].pair[1].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'final_1_2',
        roundNumber: 1,
        courtNumber: 1,
        tournamentId: 'temp',
      } as Match);

      if (box1.length >= 4 && box1[2]?.pair && box1[3]?.pair) {
        matches.push({
          id: 'final-3-4',
          date: tournamentDate,
          team1: [box1[2].pair[0].id, box1[2].pair[1].id],
          team2: [box1[3].pair[0].id, box1[3].pair[1].id],
          sets: [{ team1: 0, team2: 0 }],
          winner: null,
          phase: 'final_3_4',
          roundNumber: 1,
          courtNumber: 2,
          tournamentId: 'temp',
        } as Match);
      }

      return matches;
    } else if (boxNumbers.length === 2) {
      const box1 = boxStandings[1] || [];
      const box2 = boxStandings[2] || [];

      if (!box1[0]?.pair || !box2[0]?.pair || !box1[1]?.pair || !box2[1]?.pair) return [];

      const final1: Match = {
        id: 'final-1-2',
        date: tournamentDate,
        team1: [box1[0].pair[0].id, box1[0].pair[1].id],
        team2: [box2[0].pair[0].id, box2[0].pair[1].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'final_1_2',
        roundNumber: 1,
        courtNumber: 1,
        tournamentId: 'temp',
      } as Match;

      const final3: Match = {
        id: 'final-3-4',
        date: tournamentDate,
        team1: [box1[1].pair[0].id, box1[1].pair[1].id],
        team2: [box2[1].pair[0].id, box2[1].pair[1].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'final_3_4',
        roundNumber: 1,
        courtNumber: 2,
        tournamentId: 'temp',
      } as Match;

      return [final1, final3];
    } else if (boxNumbers.length === 3) {
      const firsts = [boxStandings[1]?.[0], boxStandings[2]?.[0], boxStandings[3]?.[0]].filter(Boolean);
      const seconds = [boxStandings[1]?.[1], boxStandings[2]?.[1], boxStandings[3]?.[1]].filter(Boolean);

      const sortByScore = (a: BoxStandingItem, b: BoxStandingItem) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.diff !== a.diff) return b.diff - a.diff;
        return b.gamesWon - a.gamesWon;
      };

      firsts.sort(sortByScore);
      seconds.sort(sortByScore);

      if (!firsts[0]?.pair || !firsts[1]?.pair || !firsts[2]?.pair || !seconds[0]?.pair) return [];

      const final1: Match = {
        id: 'final-1-2',
        date: tournamentDate,
        team1: [firsts[0].pair[0].id, firsts[0].pair[1].id],
        team2: [firsts[1].pair[0].id, firsts[1].pair[1].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'final_1_2',
        roundNumber: 1,
        courtNumber: 1,
        tournamentId: 'temp',
      } as Match;

      const final3: Match = {
        id: 'final-3-4',
        date: tournamentDate,
        team1: [firsts[2].pair[0].id, firsts[2].pair[1].id],
        team2: [seconds[0].pair[0].id, seconds[0].pair[1].id],
        sets: [{ team1: 0, team2: 0 }],
        winner: null,
        phase: 'final_3_4',
        roundNumber: 1,
        courtNumber: 2,
        tournamentId: 'temp',
      } as Match;

      return [final1, final3];
    }
  }

  return [];
}

/**
 * Genera le finali dopo che le semifinali sono state completate.
 */
export function generateFinalsMatchesFromSemifinals(
  semifinalMatches: Match[],
  tournamentDate: string
): Match[] {
  if (semifinalMatches.length < 2) return [];

  const sf1 = semifinalMatches[0];
  const sf2 = semifinalMatches[1];

  const sf1WinnerTeam = sf1.winner === 'team1' ? sf1.team1 : sf1.team2;
  const sf1LoserTeam = sf1.winner === 'team1' ? sf1.team2 : sf1.team1;
  const sf2WinnerTeam = sf2.winner === 'team1' ? sf2.team1 : sf2.team2;
  const sf2LoserTeam = sf2.winner === 'team1' ? sf2.team2 : sf2.team1;

  const final1: Match = {
    id: 'final-1-2',
    date: tournamentDate,
    team1: sf1WinnerTeam,
    team2: sf2WinnerTeam,
    sets: [{ team1: 0, team2: 0 }],
    winner: null,
    phase: 'final_1_2',
    roundNumber: 1,
    courtNumber: 1,
    tournamentId: 'temp',
  } as Match;

  const final3: Match = {
    id: 'final-3-4',
    date: tournamentDate,
    team1: sf1LoserTeam,
    team2: sf2LoserTeam,
    sets: [{ team1: 0, team2: 0 }],
    winner: null,
    phase: 'final_3_4',
    roundNumber: 1,
    courtNumber: 2,
    tournamentId: 'temp',
  } as Match;

  return [final1, final3];
}

/**
 * Calcola le classifiche individuali per tutti i giocatori (usate nella stampa BeatTheBoxComplete).
 */
export function computeIndividualStandings(
  boxesData: CustomBoxData[],
  allMatches: Match[]
): IndividualStandingItem[] {
  const playerStats = new Map<string, { player: Player; gamesWon: number; gamesLost: number }>();

  // Inizializza tutti i giocatori
  boxesData.forEach(box => {
    box.players.forEach(p => {
      if (!playerStats.has(p.id)) {
        playerStats.set(p.id, { player: p, gamesWon: 0, gamesLost: 0 });
      }
    });
  });

  allMatches.forEach(m => {
    if (!m.winner) return;
    const t1 = (m.sets || []).reduce((s, x) => s + (x.team1 || 0), 0);
    const t2 = (m.sets || []).reduce((s, x) => s + (x.team2 || 0), 0);

    m.team1.forEach(pid => {
      const stats = playerStats.get(pid);
      if (stats) {
        stats.gamesWon += t1;
        stats.gamesLost += t2;
      }
    });

    m.team2.forEach(pid => {
      const stats = playerStats.get(pid);
      if (stats) {
        stats.gamesWon += t2;
        stats.gamesLost += t1;
      }
    });
  });

  const list: IndividualStandingItem[] = Array.from(playerStats.values()).map(s => {
    const totalGames = s.gamesWon + s.gamesLost;
    const winPercentage = totalGames > 0 ? (s.gamesWon / totalGames) * 100 : 0;
    return {
      player: s.player,
      eloChange: 0,
      rank: 0,
      gamesWon: s.gamesWon,
      gamesLost: s.gamesLost,
      winPercentage,
    };
  });

  list.sort((a, b) => {
    const diffA = a.gamesWon - a.gamesLost;
    const diffB = b.gamesWon - b.gamesLost;
    if (diffB !== diffA) return diffB - diffA;
    return b.gamesWon - a.gamesWon;
  });

  list.forEach((item, idx) => { item.rank = idx + 1; });
  return list;
}

/**
 * Tipo di fase finale del foglio in bianco di un Torneo Personale, dalle fasi configurate.
 * Una fase che contiene "semi" (es. 'semifinali') → semifinali; altrimenti, o senza configurazione,
 * solo finali (stesso ripiego di Tornei: ['box','finali']).
 */
export function resolveCustomBlankPlayoffType(customFlowConfig: { phases?: string[] } | null | undefined): 'semifinals' | 'finals_only' {
    const phases = Array.isArray(customFlowConfig?.phases) ? customFlowConfig!.phases : [];
    return phases.some(p => String(p).toLowerCase().includes('semi')) ? 'semifinals' : 'finals_only';
}

// -------------------------------------------------------------
// Fase iniziale, Girone Italiano / TorneOtto (con Ritorno), Quarti di Finale
// -------------------------------------------------------------

export type CustomFirstPhase = 'box' | 'americano' | 'girone' | 'torneotto';

const FIRST_PHASES: CustomFirstPhase[] = ['girone', 'torneotto', 'box', 'americano'];

/**
 * Fase iniziale del Torneo Personale: la prima fase a classifica configurata (Girone, TorneOtto, Box o Americano).
 * Senza fase a classifica si gioca a Box, come prima.
 */
export function resolveCustomFirstPhase(phases: readonly string[] | null | undefined): CustomFirstPhase {
  const found = (phases || []).find(p => (FIRST_PHASES as string[]).includes(p));
  return (found as CustomFirstPhase) || 'box';
}

/**
 * Girone all'italiana tra coppie fisse (usato anche dal TorneOtto: 4 coppie, 3 partite a testa).
 * Calendario con il metodo del cerchio; ogni giornata è divisa in turni da al massimo `numCampi` partite.
 * Con `withReturn` si gioca anche il ritorno: stesse partite, squadre invertite, turni successivi all'andata.
 */
export function generateGironeForCustomFlow(
  pairs: [Player, Player][],
  numCampi: number,
  tournamentDate: string,
  withReturn = false
): CustomBoxData {
  const sortedPairs = [...pairs].sort((a, b) => {
    const avgA = (a[0].currentElo + a[1].currentElo) / 2;
    const avgB = (b[0].currentElo + b[1].currentElo) / 2;
    return avgB - avgA;
  });
  const fields = Math.max(1, numCampi || 1);
  const n = sortedPairs.length;
  const box: CustomBoxData = {
    boxNumber: 1,
    courtNumber: 1,
    players: sortedPairs.flatMap(p => [p[0], p[1]]),
    pairs: sortedPairs,
    matches: [],
  };
  if (n < 2) return box;

  const slots: ([Player, Player] | null)[] = [...sortedPairs];
  if (n % 2 === 1) slots.push(null);
  const size = slots.length;

  // Giornate di andata (metodo del cerchio, primo elemento fisso)
  const legRounds: [[Player, Player], [Player, Player]][][] = [];
  let current = [...slots];
  for (let r = 0; r < size - 1; r++) {
    const round: [[Player, Player], [Player, Player]][] = [];
    for (let i = 0; i < size / 2; i++) {
      const a = current[i];
      const b = current[size - 1 - i];
      if (a && b) round.push(r % 2 === 1 && i === 0 ? [b, a] : [a, b]);
    }
    legRounds.push(round);
    const rest = current.slice(1);
    rest.unshift(rest.pop() as [Player, Player] | null);
    current = [current[0], ...rest];
  }

  const legs = withReturn ? [false, true] : [false];
  let turn = 0;
  let matchIdx = 1;
  legs.forEach(isReturn => {
    if (isReturn) box.firstReturnRound = turn + 1;
    legRounds.forEach(round => {
      for (let start = 0; start < round.length; start += fields) {
        turn++;
        round.slice(start, start + fields).forEach(([a, b], k) => {
          const [t1, t2] = isReturn ? [b, a] : [a, b];
          box.matches.push({
            id: `girone-m${matchIdx++}`,
            date: tournamentDate,
            team1: [t1[0].id, t1[1].id],
            team2: [t2[0].id, t2[1].id],
            sets: [{ team1: 0, team2: 0 }],
            winner: null,
            phase: 'group',
            groupNumber: 1,
            courtNumber: k + 1,
            roundNumber: turn,
            tournamentId: 'temp',
          } as Match);
        });
      }
    });
  });

  return box;
}

const compareStanding = (a: BoxStandingItem, b: BoxStandingItem) => {
  if (b.points !== a.points) return b.points - a.points;
  if (b.diff !== a.diff) return b.diff - a.diff;
  return b.gamesWon - a.gamesWon;
};

/**
 * Ordine di merito dopo la fase iniziale: con un solo gruppo è la sua classifica; con più box prima tutti i primi,
 * poi tutti i secondi e così via, a parità di posizione per punti, differenza games e games vinti.
 */
export function seedQualifiers(boxStandings: Record<number, BoxStandingItem[]>): BoxStandingItem[] {
  const groups = Object.keys(boxStandings).map(Number).sort((a, b) => a - b).map(k => boxStandings[k] || []);
  const maxLen = Math.max(0, ...groups.map(g => g.length));
  const seeds: BoxStandingItem[] = [];
  for (let pos = 0; pos < maxLen; pos++) {
    seeds.push(...groups.map(g => g[pos]).filter((s): s is BoxStandingItem => !!s).sort(compareStanding));
  }
  return seeds;
}

const teamIdsOf = (item: BoxStandingItem, isSingles: boolean): string[] | null => {
  if (isSingles) return item.id ? [item.id] : null;
  return item.pair ? [item.pair[0].id, item.pair[1].id] : null;
};

/**
 * Quarti di finale dai migliori 8 (coppie) o 16 (giocatori singoli) della fase iniziale.
 * Tabellone: QF1 1ª-8ª, QF2 4ª-5ª, QF3 2ª-7ª, QF4 3ª-6ª (le vincenti di QF1/QF2 e QF3/QF4 si incontrano in semifinale).
 * Coppie da 2 box: incroci A1-B4, B2-A3, B1-A4, A2-B3. Singoli: le squadre uniscono il k° e il (17-k)° classificato.
 */
export function generateQuarterfinalsMatches(
  boxStandings: Record<number, BoxStandingItem[]>,
  isSingles: boolean,
  tournamentDate: string,
  numCampi = 4
): Match[] {
  const fields = Math.max(1, numCampi || 1);
  let teams: string[][] = [];

  const boxNumbers = Object.keys(boxStandings).map(Number).sort((a, b) => a - b);
  if (!isSingles && boxNumbers.length === 2) {
    const a = boxStandings[boxNumbers[0]] || [];
    const b = boxStandings[boxNumbers[1]] || [];
    if (a.length < 4 || b.length < 4) return [];
    // Ordine di tabellone già incrociato: [A1, B4, B2, A3, B1, A4, A2, B3]
    const order = [a[0], b[3], b[1], a[2], b[0], a[3], a[1], b[2]];
    const ids = order.map(s => teamIdsOf(s, false));
    if (ids.some(t => !t)) return [];
    return [0, 1, 2, 3].map(i => buildQuarter(i, ids[i * 2]!, ids[i * 2 + 1]!, tournamentDate, fields));
  }

  const seeds = seedQualifiers(boxStandings);
  if (isSingles) {
    if (seeds.length < 16) return [];
    for (let k = 0; k < 8; k++) teams.push([seeds[k].id, seeds[15 - k].id]);
  } else {
    if (seeds.length < 8) return [];
    const ids = seeds.slice(0, 8).map(s => teamIdsOf(s, false));
    if (ids.some(t => !t)) return [];
    teams = ids as string[][];
  }
  // Teste di serie 1..8 → QF1 1-8, QF2 4-5, QF3 2-7, QF4 3-6
  const bracket: [number, number][] = [[0, 7], [3, 4], [1, 6], [2, 5]];
  return bracket.map(([x, y], i) => buildQuarter(i, teams[x], teams[y], tournamentDate, fields));
}

function buildQuarter(i: number, team1: string[], team2: string[], tournamentDate: string, fields: number): Match {
  return {
    id: `qf-${i + 1}`,
    date: tournamentDate,
    team1: team1 as [string, string],
    team2: team2 as [string, string],
    sets: [{ team1: 0, team2: 0 }],
    winner: null,
    phase: 'quarterfinal',
    roundNumber: 1,
    courtNumber: (i % fields) + 1,
    tournamentId: 'temp',
  } as Match;
}

/** Semifinali dalle vincenti dei quarti: SF1 = QF1 vs QF2, SF2 = QF3 vs QF4. Servono 4 quarti decisi. */
export function generateSemifinalsFromQuarterfinals(quarterfinals: Match[], tournamentDate: string): Match[] {
  const decided = (m?: Match) => !!m && (m.winner === 'team1' || m.winner === 'team2');
  if (quarterfinals.length !== 4 || !quarterfinals.every(decided)) return [];
  const w = (m: Match) => (m.winner === 'team1' ? m.team1 : m.team2);
  return [[0, 1], [2, 3]].map(([x, y], i) => ({
    id: `sf-${i + 1}`,
    date: tournamentDate,
    team1: w(quarterfinals[x]),
    team2: w(quarterfinals[y]),
    sets: [{ team1: 0, team2: 0 }],
    winner: null,
    phase: 'semifinal',
    roundNumber: 1,
    courtNumber: i + 1,
    tournamentId: 'temp',
  } as Match));
}

/**
 * Quante posizioni di ogni gruppo vanno evidenziate come qualificate nella classifica della fase iniziale.
 * I casi già esistenti (Box, Americano senza quarti) restano come prima.
 */
export function qualifyingPerGroup(opts: {
  firstPhase: CustomFirstPhase;
  isSingles: boolean;
  numGroups: number;
  hasQuarters: boolean;
  hasSemifinals: boolean;
  hasFinals: boolean;
}): number {
  const { firstPhase, isSingles, numGroups, hasQuarters, hasSemifinals, hasFinals } = opts;
  const groups = Math.max(1, numGroups);
  if (hasQuarters) return Math.ceil((isSingles ? 16 : 8) / groups);
  if (firstPhase === 'girone' || firstPhase === 'torneotto') {
    return hasSemifinals || hasFinals ? 4 : 2;
  }
  const isAmericano = isSingles && firstPhase === 'americano';
  return hasSemifinals ? (isAmericano ? 8 : 2) : hasFinals ? (isAmericano ? 4 : 2) : 2;
}

// -------------------------------------------------------------
// Stampa da Tornei di un Torneo Personale a coppie fisse
// -------------------------------------------------------------

const KNOCKOUT_PHASES = new Set(['quarterfinal', 'semifinal', 'final_1_2', 'final_3_4', 'finalina', 'consolation', 'consolation_final']);

const withWinnerFromSets = (m: Match): Match => {
  if (m.winner) return m;
  const sets = m.sets || [];
  const t1 = sets.reduce((s, x) => s + (Number(x.team1) || 0), 0);
  const t2 = sets.reduce((s, x) => s + (Number(x.team2) || 0), 0);
  if (t1 === 0 && t2 === 0) return m;
  return { ...m, winner: t1 === t2 ? 'draw' : t1 > t2 ? 'team1' : 'team2' } as Match;
};

export interface CustomPairsPrintData {
  boxes: CustomBoxData[];
  boxStandings: { boxNumber: number; standings: { player: Player; points: number; gamesWon: number; gamesLost: number; gameDifference: number; rank: number }[] }[];
  quarterfinalMatches: Match[];
  semifinalMatches: Match[];
  finalMatches: Match[];
  individualStandings: IndividualStandingItem[];
}

/**
 * Ricostruisce dalle partite salvate i dati di stampa di un Torneo Personale a coppie fisse (Girone, TorneOtto o Box).
 * Le partite della fase iniziale si riconoscono dalla fase salvata; i box sono i gruppi di coppie che si sono
 * affrontate tra loro (il Girone è un unico gruppo). L'ordine delle partite in DB non è affidabile: quarti e
 * semifinali sono rimessi in ordine di tabellone (la finale 1°-2° ha in Squadra A la vincente della Semifinale 1).
 */
export function buildCustomPairsPrintData(
  matches: Match[],
  getPlayerById: (id: string) => Player | undefined
): CustomPairsPrintData {
  const { standingsByBox: _ignored, ...data } = rebuildCustomTournamentFromMatches(matches, getPlayerById, false);
  return data;
}

export interface RebuiltCustomTournament extends CustomPairsPrintData {
  standingsByBox: Record<number, BoxStandingItem[]>;
}

/**
 * Ricostruisce un Torneo Personale (coppie fisse o singoli) dalle partite salvate: fase iniziale divisa nei suoi
 * gruppi e fasi finali in ordine di tabellone. Coppie fisse: un gruppo = le coppie che si sono affrontate tra loro
 * (Girone/TorneOtto = un gruppo solo). Singoli: un gruppo = i giocatori che hanno giocato insieme (un Box da 4 o da 5;
 * l'Americano è un gruppo solo). I gruppi seguono il numero di box salvato (groupNumber).
 * Con `numCampi` (ripresa del torneo) assegna anche i campi alle partite, che in DB non sono salvati.
 */
export function rebuildCustomTournamentFromMatches(
  matches: Match[],
  getPlayerById: (id: string) => Player | undefined,
  isSingles: boolean,
  numCampi?: number
): RebuiltCustomTournament {
  const all = matches.map(withWinnerFromSets);
  const groupMatches = all
    .filter(m => !KNOCKOUT_PHASES.has(String(m.phase || '')))
    .sort((a, b) => (a.roundNumber || 0) - (b.roundNumber || 0) || String(a.id).localeCompare(String(b.id)));

  // Gruppi collegati da almeno una partita (union-find): sulle coppie (coppie fisse) o sui giocatori (singoli)
  const parent = new Map<string, string>();
  const find = (k: string): string => {
    if (!parent.has(k)) parent.set(k, k);
    const p = parent.get(k)!;
    if (p === k) return k;
    const r = find(p);
    parent.set(k, r);
    return r;
  };
  const union = (x: string, y: string) => {
    const r1 = find(x);
    const r2 = find(y);
    if (r1 !== r2) parent.set(r2, r1);
  };
  const pairKey = (t: string[]) => [...t].sort().join('-');
  const unitsOf = (m: Match): string[] => (isSingles ? [...m.team1, ...m.team2] : [pairKey(m.team1), pairKey(m.team2)]);
  const pairIds = new Map<string, [string, string]>();
  const unitOrder: string[] = [];
  groupMatches.forEach(m => {
    if (!isSingles) {
      pairIds.set(pairKey(m.team1), [m.team1[0], m.team1[1]]);
      pairIds.set(pairKey(m.team2), [m.team2[0], m.team2[1]]);
    }
    const units = unitsOf(m);
    units.forEach(u => { if (!unitOrder.includes(u)) unitOrder.push(u); });
    units.slice(1).forEach(u => union(units[0], u));
  });
  const rootOfMatch = (m: Match) => find(unitsOf(m)[0]);

  const rootOrder: string[] = [];
  groupMatches.forEach(m => {
    const r = rootOfMatch(m);
    if (!rootOrder.includes(r)) rootOrder.push(r);
  });
  // Numero di box salvato (groupNumber): l'ordine delle partite in DB non basta a dire quale box è il primo
  const minGroup = (root: string) => Math.min(...groupMatches
    .filter(m => rootOfMatch(m) === root)
    .map(m => (Number(m.groupNumber) > 0 ? Number(m.groupNumber) : Infinity)));
  rootOrder.sort((a, b) => minGroup(a) - minGroup(b));

  const fallbackPlayer = (id: string): Player =>
    getPlayerById(id) || ({ id, name: 'Giocatore', surname: '', currentElo: 1500, initialElo: 1500, position: 'Indifferente' } as unknown as Player);
  const fields = numCampi && numCampi > 0 ? numCampi : undefined;

  const boxes: CustomBoxData[] = rootOrder.map((root, i) => {
    const units = unitOrder.filter(u => find(u) === root);
    let boxMatches = groupMatches.filter(m => rootOfMatch(m) === root);
    const courtNumber = fields ? (i % fields) + 1 : i + 1;
    if (fields) {
      if (rootOrder.length === 1) {
        // Gruppo unico (Girone, TorneOtto, Americano): campi 1..N dentro ogni turno
        const seenInRound = new Map<number, number>();
        boxMatches = boxMatches.map(m => {
          const r = m.roundNumber || 0;
          const k = seenInRound.get(r) || 0;
          seenInRound.set(r, k + 1);
          return { ...m, courtNumber: (k % fields) + 1 } as Match;
        });
      } else {
        boxMatches = boxMatches.map(m => ({ ...m, courtNumber } as Match));
      }
    }
    const box: CustomBoxData = isSingles
      ? { boxNumber: i + 1, courtNumber, players: units.map(fallbackPlayer), matches: boxMatches }
      : (() => {
          const pairs = units.map(k => pairIds.get(k)!.map(fallbackPlayer) as [Player, Player]);
          return { boxNumber: i + 1, courtNumber, players: pairs.flat(), pairs, matches: boxMatches };
        })();
    if (!isSingles && rootOrder.length === 1) {
      // Girone con Ritorno: il primo turno in cui una sfida si ripete è il primo turno del ritorno
      const seen = new Set<string>();
      const repeat = boxMatches.find(m => {
        const k = [pairKey(m.team1), pairKey(m.team2)].sort().join('|');
        if (seen.has(k)) return true;
        seen.add(k);
        return false;
      });
      if (repeat && repeat.roundNumber) box.firstReturnRound = repeat.roundNumber;
    }
    return box;
  });

  const standingsByBox = calculateStandingsForBoxes(boxes, isSingles);
  const boxStandings = boxes.map(b => ({
    boxNumber: b.boxNumber,
    standings: (standingsByBox[b.boxNumber] || []).map(s => ({
      player: s.player || ({ id: s.id, name: s.displayName, surname: '', currentElo: 1500, initialElo: 1500, position: 'Indifferente' } as unknown as Player),
      points: s.points,
      gamesWon: s.gamesWon,
      gamesLost: s.gamesLost,
      gameDifference: s.diff,
      rank: s.rank,
    })),
  }));

  const finals = all.filter(m => m.phase === 'final_1_2' || m.phase === 'final_3_4')
    .sort((a, b) => (a.phase === 'final_1_2' ? 0 : 1) - (b.phase === 'final_1_2' ? 0 : 1));
  const ordered = orderPlayoffBracket(
    all.filter(m => m.phase === 'quarterfinal'),
    all.filter(m => m.phase === 'semifinal'),
    finals
  );
  // L'ordine in DB non è quello di inserimento. Con la finale 1°-2° collegata alle semifinali vale il tabellone
  // ricavato dalla finale; altrimenti quarti e semifinali tornano nell'ordine in cui il flusso li genera.
  const final12 = finals.find(m => m.phase === 'final_1_2');
  const rawSemis = all.filter(m => m.phase === 'semifinal');
  const semiWinnerKey = (m: Match) => (m.winner === 'team1' ? pairKey(m.team1) : m.winner === 'team2' ? pairKey(m.team2) : '');
  const semisLinkedToFinal = !!final12 && rawSemis.length === 2 && rawSemis.some(sm => semiWinnerKey(sm) === pairKey(final12.team1));
  let semis = ordered.semifinals;
  let quarters = ordered.quarterfinals;
  if (quarters.length > 0 && !(ordered.quartersOrdered && semisLinkedToFinal)) {
    // Ordine del tabellone dalla classifica (teste di serie 1-8, 4-5, 2-7, 3-6)
    quarters = all.filter(m => m.phase === 'quarterfinal');
    const boxNums = Object.keys(standingsByBox).map(Number).sort((a, b) => a - b);
    if (!isSingles && boxNums.length === 2) {
      // Incroci dei 2 box: QF1 A1-B4, QF2 B2-A3, QF3 B1-A4, QF4 A2-B3
      const a = standingsByBox[boxNums[0]] || [];
      const b = standingsByBox[boxNums[1]] || [];
      const slots = [[a[0], b[3]], [b[1], a[2]], [b[0], a[3]], [a[1], b[2]]].map(t => t.map(x => x?.id));
      const slotOf = (q: Match) => {
        const i = slots.findIndex(ids => ids.includes(pairKey(q.team1)) || ids.includes(pairKey(q.team2)));
        return i === -1 ? 9 : i;
      };
      quarters = [...quarters].sort((x, y) => slotOf(x) - slotOf(y));
    } else {
      quarters = orderQuartersBySeeds(quarters, seedQualifiers(standingsByBox).map(sd => sd.id));
    }
  }
  if (rawSemis.length === 2 && !semisLinkedToFinal) {
    // Semifinale 1 = quella che il flusso genera per prima (dai quarti, oppure dalla classifica della fase iniziale)
    const expected = quarters.length === 4
      ? generateSemifinalsFromQuarterfinals(quarters, '')
      : generateSemifinalsMatches(standingsByBox, isSingles, '');
    const sig = (m: Match) => [pairKey(m.team1), pairKey(m.team2)].sort().join('|');
    const pos = (m: Match) => {
      const i = expected.findIndex(e => sig(e) === sig(m));
      return i === -1 ? 9 : i;
    };
    if (expected.length === 2) semis = [...rawSemis].sort((x, y) => pos(x) - pos(y));
  }
  const withCourt = (list: Match[]) => (fields ? list.map((m, i) => ({ ...m, courtNumber: m.courtNumber || (i % fields) + 1 } as Match)) : list);

  return {
    boxes,
    boxStandings,
    standingsByBox,
    quarterfinalMatches: withCourt(quarters),
    semifinalMatches: withCourt(semis),
    finalMatches: withCourt(finals),
    individualStandings: computeIndividualStandings(boxes, all),
  };
}

/** Passo da cui riprendere un Torneo Personale salvato "in corso": l'ultima fase che ha partite salvate. */
export function resolveCustomResumeStep(data: {
  quarterfinalMatches: Match[];
  semifinalMatches: Match[];
  finalMatches: Match[];
}): 'boxes' | 'quarters' | 'semifinals' | 'finals' {
  if (data.finalMatches.length > 0) return 'finals';
  if (data.semifinalMatches.length > 0) return 'semifinals';
  if (data.quarterfinalMatches.length > 0) return 'quarters';
  return 'boxes';
}

/**
 * Configurazione per la stampa: la fase iniziale (Girone, TorneOtto, Box, Americano) va in testa, perché la
 * stampa legge la prima fase per l'intestazione. Riguarda le configurazioni salvate prima della regola "fase
 * iniziale per prima"; senza fase iniziale la configurazione resta com'è.
 */
export function normalizeCustomConfigForPrint<T extends { phases?: string[] }>(config: T): T {
  const phases = config?.phases || [];
  const first = phases.find(p => (FIRST_PHASES as string[]).includes(p));
  if (!first || phases[0] === first) return config;
  return { ...config, phases: [first, ...phases.filter(p => p !== first)] };
}

/**
 * Ordine di tabellone di quarti e semifinali lette dal DB (dove l'ordine non è quello di inserimento):
 * Semifinale 1 = quella vinta dalla Squadra A della finale 1°-2°; i quarti seguono le squadre delle semifinali
 * (QF1 e QF2 → Semifinale 1, QF3 e QF4 → Semifinale 2). Se i collegamenti mancano, l'ordine resta quello ricevuto.
 */
export function orderPlayoffBracket(
  quarterfinals: Match[],
  semifinals: Match[],
  finals: Match[]
): { quarterfinals: Match[]; semifinals: Match[]; quartersOrdered: boolean } {
  const key = (t: string[]) => [...t].sort().join('-');
  const winnerKey = (m: Match) => (m.winner === 'team1' ? key(m.team1) : m.winner === 'team2' ? key(m.team2) : '');
  const final12 = finals.find(m => m.phase === 'final_1_2');

  let semis = [...semifinals];
  if (semis.length === 2) {
    const first = final12 ? semis.find(s => winnerKey(s) === key(final12.team1)) : undefined;
    if (first) semis = [first, semis.find(s => s !== first)!];
    else semis.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  }

  let quarters = [...quarterfinals];
  let quartersOrdered = false;
  if (quarters.length === 4 && semis.length === 2) {
    const byWinner = semis.flatMap(s => [key(s.team1), key(s.team2)]).map(k => quarters.find(q => winnerKey(q) === k));
    if (byWinner.every(Boolean) && new Set(byWinner).size === 4) {
      quarters = byWinner as Match[];
      quartersOrdered = true;
    }
  }
  return { quarterfinals: quarters, semifinals: semis, quartersOrdered };
}

/**
 * Ordine di tabellone dei quarti dalla classifica (teste di serie 1-8, 4-5, 2-7, 3-6) quando le semifinali non sono
 * ancora decise. Una squadra vale la miglior posizione tra la coppia (coppie fisse) o tra i suoi due giocatori (singoli).
 */
export function orderQuartersBySeeds(quarterfinals: Match[], seedIds: string[]): Match[] {
  const pos = (team: string[]) => {
    const asPair = seedIds.indexOf([...team].sort().join('-'));
    const asPlayers = team.map(id => seedIds.indexOf(id)).filter(i => i >= 0);
    const all = [asPair, ...asPlayers].filter(i => i >= 0);
    return all.length ? Math.min(...all) : 99;
  };
  // Posizione 0-based della miglior testa di serie → quarto (singoli: squadra k = k° e (17-k)°, quindi conta il migliore)
  const slotOfSeed = [0, 2, 3, 1, 1, 3, 2, 0];
  const slot = (q: Match) => slotOfSeed[Math.min(pos(q.team1), pos(q.team2))] ?? 9;
  return [...quarterfinals].sort((a, b) => slot(a) - slot(b));
}
