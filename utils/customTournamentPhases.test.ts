import { describe, it, expect } from 'vitest';
import { Player, Match, FieldPosition } from '../types.ts';
import {
  resolveCustomFirstPhase,
  generateGironeForCustomFlow,
  generateQuarterfinalsMatches,
  generateSemifinalsFromQuarterfinals,
  calculateStandingsForBoxes,
  generateSemifinalsMatches,
  generateFinalsMatchesFromBoxes,
  seedQualifiers,
  qualifyingPerGroup,
  BoxStandingItem,
  buildCustomPairsPrintData,
  distributePairsIntoBoxes,
  generateFinalsMatchesFromSemifinals,
  orderPlayoffBracket,
  orderQuartersBySeeds,
  rebuildCustomTournamentFromMatches,
  resolveCustomResumeStep,
  normalizeCustomConfigForPrint,
  generateAmericanoMatchesForCustomFlow,
  distributeSinglesIntoBoxes,
} from './customTournamentFlowLogic.ts';
import { processBeatTheBoxData } from '../services/tournamentPrintDispatcher.ts';
import { validateCustomFlow } from './customTournamentValidator.ts';

const player = (n: number, elo = 1500): Player => ({
  id: `p${n}`, name: `N${n}`, surname: `S${n}`, currentElo: elo, initialElo: elo, position: FieldPosition.Indifferente,
});
const makePairs = (count: number): [Player, Player][] =>
  Array.from({ length: count }, (_, i) => [player(i * 2 + 1, 1600 - i * 10), player(i * 2 + 2, 1600 - i * 10)]);
const pairKey = (ids: string[]) => [...ids].sort().join('-');
const matchKey = (m: Match) => [pairKey(m.team1), pairKey(m.team2)].sort().join(' vs ');

/** Risultato: vince sempre la coppia con l'ELO più alto (prima nell'elenco), così la classifica è prevedibile. */
const playByOrder = (matches: Match[], order: string[]): Match[] =>
  matches.map(m => {
    const r1 = order.indexOf(pairKey(m.team1));
    const r2 = order.indexOf(pairKey(m.team2));
    return { ...m, sets: [{ team1: r1 < r2 ? 6 : 2, team2: r1 < r2 ? 2 : 6 }], winner: r1 < r2 ? 'team1' : 'team2' } as Match;
  });

describe('Torneo Personale: fase iniziale', () => {
  it('è la prima fase a classifica configurata; senza, Box come prima', () => {
    expect(resolveCustomFirstPhase(['girone', 'ritorno', 'semifinali', 'finali'])).toBe('girone');
    expect(resolveCustomFirstPhase(['torneotto', 'finali'])).toBe('torneotto');
    expect(resolveCustomFirstPhase(['americano', 'finali'])).toBe('americano');
    expect(resolveCustomFirstPhase(['box', 'quarti', 'semifinali', 'finali'])).toBe('box');
    expect(resolveCustomFirstPhase(['semifinali', 'finali'])).toBe('box');
    expect(resolveCustomFirstPhase(undefined)).toBe('box');
  });
});

describe('Girone Italiano (prima veniva ignorato e si giocavano i Box: 4 coppie su 2 campi → 2 box da 2)', () => {
  it('4 coppie su 2 campi: un solo girone, 6 partite, tutti contro tutti una volta, 3 turni da 2 partite', () => {
    const box = generateGironeForCustomFlow(makePairs(4), 2, '2026-12-05');
    expect(box.pairs).toHaveLength(4);
    expect(box.matches).toHaveLength(6);
    expect(new Set(box.matches.map(matchKey)).size).toBe(6);
    expect(new Set(box.matches.map(m => m.roundNumber))).toEqual(new Set([1, 2, 3]));
    box.matches.forEach(m => expect(m.phase).toBe('group'));
  });

  it('ogni turno: nessuna coppia gioca due volte e al massimo tante partite quanti i campi', () => {
    for (const [n, fields] of [[5, 1], [6, 2], [7, 2], [8, 3], [8, 4], [10, 2]]) {
      const box = generateGironeForCustomFlow(makePairs(n), fields, '2026-12-05');
      expect(box.matches).toHaveLength((n * (n - 1)) / 2);
      expect(new Set(box.matches.map(matchKey)).size).toBe((n * (n - 1)) / 2);
      const byTurn = new Map<number, Match[]>();
      box.matches.forEach(m => byTurn.set(m.roundNumber!, [...(byTurn.get(m.roundNumber!) || []), m]));
      byTurn.forEach(ms => {
        expect(ms.length).toBeLessThanOrEqual(fields);
        const ids = ms.flatMap(m => [...m.team1, ...m.team2]);
        expect(new Set(ids).size).toBe(ids.length);
        ms.forEach(m => expect(m.courtNumber).toBeLessThanOrEqual(fields));
      });
    }
  });

  it('con Ritorno: partite raddoppiate, stesse sfide a squadre invertite, ritorno dopo tutta l\'andata', () => {
    const box = generateGironeForCustomFlow(makePairs(4), 2, '2026-12-05', true);
    expect(box.matches).toHaveLength(12);
    expect(box.firstReturnRound).toBe(4);
    const andata = box.matches.filter(m => m.roundNumber! < 4);
    const ritorno = box.matches.filter(m => m.roundNumber! >= 4);
    expect(andata).toHaveLength(6);
    expect(ritorno).toHaveLength(6);
    andata.forEach(a => {
      expect(ritorno.some(r => pairKey(r.team1) === pairKey(a.team2) && pairKey(r.team2) === pairKey(a.team1))).toBe(true);
    });
  });

  it('girone a 4 coppie → semifinali 1ª-4ª e 2ª-3ª, finali dirette 1ª-2ª e 3ª-4ª', () => {
    const pairs = makePairs(4);
    const order = pairs.map(p => pairKey([p[0].id, p[1].id]));
    const box = generateGironeForCustomFlow(pairs, 2, '2026-12-05');
    const played = { ...box, matches: playByOrder(box.matches, order) };
    const standings = calculateStandingsForBoxes([played], false);
    expect(standings[1].map(s => s.id)).toEqual(order);
    const sf = generateSemifinalsMatches(standings, false, '2026-12-05');
    expect(sf.map(m => [pairKey(m.team1), pairKey(m.team2)])).toEqual([[order[0], order[3]], [order[1], order[2]]]);
    const finals = generateFinalsMatchesFromBoxes(standings, false, '2026-12-05');
    expect(finals.map(m => [m.phase, pairKey(m.team1), pairKey(m.team2)])).toEqual([
      ['final_1_2', order[0], order[1]],
      ['final_3_4', order[2], order[3]],
    ]);
  });
});

describe('TorneOtto: 4 coppie, 3 partite a testa', () => {
  it('6 partite, ogni coppia ne gioca 3', () => {
    const box = generateGironeForCustomFlow(makePairs(4), 2, '2026-12-05');
    const played = new Map<string, number>();
    box.matches.forEach(m => [m.team1, m.team2].forEach(t => played.set(pairKey(t), (played.get(pairKey(t)) || 0) + 1)));
    expect([...played.values()]).toEqual([3, 3, 3, 3]);
  });
});

describe('Quarti di Finale (prima venivano ignorati)', () => {
  it('girone a 8 coppie: 1ª-8ª, 4ª-5ª, 2ª-7ª, 3ª-6ª', () => {
    const pairs = makePairs(8);
    const order = pairs.map(p => pairKey([p[0].id, p[1].id]));
    const box = generateGironeForCustomFlow(pairs, 4, '2026-12-05');
    const standings = calculateStandingsForBoxes([{ ...box, matches: playByOrder(box.matches, order) }], false);
    const qf = generateQuarterfinalsMatches(standings, false, '2026-12-05', 4);
    expect(qf.map(m => [pairKey(m.team1), pairKey(m.team2)])).toEqual([
      [order[0], order[7]], [order[3], order[4]], [order[1], order[6]], [order[2], order[5]],
    ]);
    qf.forEach(m => expect(m.phase).toBe('quarterfinal'));
    expect(qf.map(m => m.courtNumber)).toEqual([1, 2, 3, 4]);
  });

  it('2 box a coppie: incroci A1-B4, B2-A3, B1-A4, A2-B3', () => {
    const item = (box: string, pos: number): BoxStandingItem => {
      const a = { ...player(0), id: `${box}${pos}a` };
      const b = { ...player(0), id: `${box}${pos}b` };
      return { id: `${box}${pos}`, pair: [a, b], displayName: '', points: 10 - pos, gamesWon: 0, gamesLost: 0, diff: 0, rank: pos };
    };
    const standings = { 1: [1, 2, 3, 4].map(p => item('A', p)), 2: [1, 2, 3, 4].map(p => item('B', p)) };
    const qf = generateQuarterfinalsMatches(standings, false, '2026-12-05', 2);
    const label = (t: string[]) => t[0].slice(0, 2);
    expect(qf.map(m => `${label(m.team1)}-${label(m.team2)}`)).toEqual(['A1-B4', 'B2-A3', 'B1-A4', 'A2-B3']);
    expect(qf.map(m => m.courtNumber)).toEqual([1, 2, 1, 2]);
  });

  it('singoli: 16 classificati, squadre k° + (17-k)°, tabellone 1-8, 4-5, 2-7, 3-6', () => {
    const list: BoxStandingItem[] = Array.from({ length: 16 }, (_, i) => ({
      id: `s${i + 1}`, player: player(i + 1), displayName: '', points: 100 - i, gamesWon: 0, gamesLost: 0, diff: 0, rank: i + 1,
    }));
    const qf = generateQuarterfinalsMatches({ 1: list }, true, '2026-12-05', 2);
    expect(qf.map(m => [m.team1, m.team2])).toEqual([
      [['s1', 's16'], ['s8', 's9']],
      [['s4', 's13'], ['s5', 's12']],
      [['s2', 's15'], ['s7', 's10']],
      [['s3', 's14'], ['s6', 's11']],
    ]);
  });

  it('partecipanti insufficienti: nessun quarto', () => {
    const pairs = makePairs(6);
    const box = generateGironeForCustomFlow(pairs, 2, '2026-12-05');
    expect(generateQuarterfinalsMatches(calculateStandingsForBoxes([box], false), false, '2026-12-05')).toEqual([]);
  });

  it('semifinali dalle vincenti: QF1 vs QF2, QF3 vs QF4; nessuna semifinale se un quarto non è deciso', () => {
    const qf = [1, 2, 3, 4].map(i => ({
      id: `qf-${i}`, team1: [`w${i}a`, `w${i}b`], team2: [`l${i}a`, `l${i}b`], sets: [{ team1: 6, team2: 3 }], winner: 'team1', phase: 'quarterfinal',
    })) as unknown as Match[];
    const sf = generateSemifinalsFromQuarterfinals(qf, '2026-12-05');
    expect(sf.map(m => [m.team1[0], m.team2[0], m.phase])).toEqual([['w1a', 'w2a', 'semifinal'], ['w3a', 'w4a', 'semifinal']]);
    expect(generateSemifinalsFromQuarterfinals([...qf.slice(0, 3), { ...qf[3], winner: 'draw' } as Match], '2026-12-05')).toEqual([]);
    expect(generateSemifinalsFromQuarterfinals(qf.slice(0, 3), '2026-12-05')).toEqual([]);
  });

  it('ordine di merito con più box: prima tutti i primi, poi tutti i secondi', () => {
    const it2 = (id: string, points: number): BoxStandingItem => ({ id, displayName: '', points, gamesWon: 0, gamesLost: 0, diff: 0, rank: 0 });
    const seeds = seedQualifiers({ 1: [it2('A1', 6), it2('A2', 3)], 2: [it2('B1', 9), it2('B2', 0)], 3: [it2('C1', 7), it2('C2', 4)] });
    expect(seeds.map(s => s.id)).toEqual(['B1', 'C1', 'A1', 'C2', 'A2', 'B2']);
  });
});

describe('Classifica della fase iniziale: posizioni qualificate evidenziate', () => {
  it('casi esistenti invariati; Girone/TorneOtto e Quarti con i numeri giusti', () => {
    const base = { isSingles: false, numGroups: 2, hasQuarters: false, hasSemifinals: true, hasFinals: true };
    expect(qualifyingPerGroup({ ...base, firstPhase: 'box' })).toBe(2);
    expect(qualifyingPerGroup({ ...base, firstPhase: 'americano', isSingles: true, numGroups: 1 })).toBe(8);
    expect(qualifyingPerGroup({ ...base, firstPhase: 'americano', isSingles: true, numGroups: 1, hasSemifinals: false })).toBe(4);
    expect(qualifyingPerGroup({ ...base, firstPhase: 'girone', numGroups: 1 })).toBe(4);
    expect(qualifyingPerGroup({ ...base, firstPhase: 'girone', numGroups: 1, hasQuarters: true })).toBe(8);
    expect(qualifyingPerGroup({ ...base, firstPhase: 'box', hasQuarters: true })).toBe(4);
    expect(qualifyingPerGroup({ ...base, firstPhase: 'box', isSingles: true, numGroups: 4, hasQuarters: true })).toBe(4);
  });
});

describe('Costruttore: nuove regole sulla sequenza', () => {
  it('una sola fase iniziale, in testa', () => {
    expect(validateCustomFlow(['girone', 'box', 'finali'], 'pairs', 6, 2).errors.join(' ')).toContain('una sola fase iniziale');
    expect(validateCustomFlow(['semifinali', 'girone', 'finali'], 'pairs', 6, 2).errors.join(' ')).toContain('deve essere la prima');
    expect(validateCustomFlow(['girone', 'semifinali', 'finali'], 'pairs', 6, 2).isValid).toBe(true);
  });

  it('nessuna fase ripetuta', () => {
    expect(validateCustomFlow(['girone', 'finali', 'finali'], 'pairs', 6, 2).errors.join(' ')).toContain('una sola volta');
  });

  it('Ritorno subito dopo Girone o TorneOtto', () => {
    expect(validateCustomFlow(['girone', 'ritorno', 'semifinali', 'finali'], 'pairs', 6, 2).isValid).toBe(true);
    expect(validateCustomFlow(['torneotto', 'ritorno', 'finali'], 'pairs', 4, 2).isValid).toBe(true);
    expect(validateCustomFlow(['girone', 'semifinali', 'ritorno', 'finali'], 'pairs', 6, 2).errors.join(' ')).toContain('subito dopo');
  });

  it('i Quarti richiedono le Semifinali', () => {
    expect(validateCustomFlow(['girone', 'quarti', 'finali'], 'pairs', 8, 4).errors.join(' ')).toContain('servono le Semifinali');
    expect(validateCustomFlow(['girone', 'quarti', 'semifinali', 'finali'], 'pairs', 8, 4).isValid).toBe(true);
  });
});

describe('Stampa da Tornei di un Torneo Personale a coppie (prima: girone stampato come tante "Finaline 3°/4°")', () => {
  const pairs = makePairs(8);
  const order = pairs.map(p => pairKey([p[0].id, p[1].id]));
  const byId = new Map(pairs.flat().map(p => [p.id, p]));
  const getPlayer = (id: string) => byId.get(id);
  const win = (m: Match): Match => ({ ...m, sets: [{ team1: 6, team2: 3 }], winner: 'team1' } as Match);

  const box = generateGironeForCustomFlow(pairs, 4, '2026-12-05');
  const groupPlayed = playByOrder(box.matches, order);
  const standings = calculateStandingsForBoxes([{ ...box, matches: groupPlayed }], false);
  const qf = generateQuarterfinalsMatches(standings, false, '2026-12-05', 4).map(win);
  const sf = generateSemifinalsFromQuarterfinals(qf, '2026-12-05').map(win);
  const finals = generateFinalsMatchesFromSemifinals(sf, '2026-12-05').map(win);
  // In DB l'ordine delle partite non è quello di inserimento: le mescolo
  const saved = [...finals, ...sf.reverse(), ...qf.slice().reverse(), ...groupPlayed.slice().reverse()]
    .map((m, i) => ({ ...m, id: `db-${(i * 7919) % 97}` }));

  it('il vecchio raggruppamento (Beat the Box) non trova nessun girone con le coppie', () => {
    expect(processBeatTheBoxData(saved, getPlayer).boxes).toHaveLength(0);
  });

  it('girone unico con 28 partite, classifica corretta', () => {
    const data = buildCustomPairsPrintData(saved, getPlayer);
    expect(data.boxes).toHaveLength(1);
    expect(data.boxes[0].matches).toHaveLength(28);
    expect(data.boxes[0].pairs).toHaveLength(8);
    expect(data.boxStandings[0].standings.map(s => s.points)).toEqual([21, 18, 15, 12, 9, 6, 3, 0]);
  });

  it('quarti, semifinali e finali in ordine di tabellone', () => {
    const data = buildCustomPairsPrintData(saved, getPlayer);
    expect(data.quarterfinalMatches.map(m => pairKey(m.team1))).toEqual(qf.map(m => pairKey(m.team1)));
    expect(data.semifinalMatches.map(m => pairKey(m.team1))).toEqual(generateSemifinalsFromQuarterfinals(qf, '').map(m => pairKey(m.team1)));
    expect(data.finalMatches.map(m => m.phase)).toEqual(['final_1_2', 'final_3_4']);
  });

  it('quarti senza semifinali ancora: ordine dalla classifica (1-8, 4-5, 2-7, 3-6)', () => {
    const onlyQf = [...qf.slice().reverse(), ...groupPlayed].map(m => ({ ...m, winner: m.phase === 'quarterfinal' ? null : m.winner } as Match));
    const data = buildCustomPairsPrintData(onlyQf, getPlayer);
    expect(data.quarterfinalMatches.map(m => [pairKey(m.team1), pairKey(m.team2)])).toEqual(qf.map(m => [pairKey(m.team1), pairKey(m.team2)]));
  });

  it('Box a coppie: un box per gruppo di coppie che si sono affrontate', () => {
    const boxes = distributePairsIntoBoxes(makePairs(6), 2, '2026-12-05');
    const data = buildCustomPairsPrintData(boxes.flatMap(b => b.matches).reverse(), getPlayer);
    expect(data.boxes.map(b => b.pairs?.length).sort()).toEqual([3, 3]);
    expect(data.boxes.map(b => b.matches.length)).toEqual([3, 3]);
  });
});

describe('Stampa da Tornei, singoli: quarti in ordine di tabellone (prima: ordine del DB, il "Quarto 1" era il terzo)', () => {
  it('quarti e semifinali riordinati dai collegamenti con semifinali e finale', () => {
    const list: BoxStandingItem[] = Array.from({ length: 16 }, (_, i) => ({
      id: `s${i + 1}`, player: player(i + 1), displayName: '', points: 100 - i, gamesWon: 0, gamesLost: 0, diff: 0, rank: i + 1,
    }));
    const win = (m: Match): Match => ({ ...m, sets: [{ team1: 6, team2: 4 }], winner: 'team1' } as Match);
    const qf = generateQuarterfinalsMatches({ 1: list }, true, '2026-12-05', 4).map(win);
    const sf = generateSemifinalsFromQuarterfinals(qf, '2026-12-05').map(win);
    const finals = generateFinalsMatchesFromSemifinals(sf, '2026-12-05');
    const res = orderPlayoffBracket([qf[2], qf[0], qf[3], qf[1]], [sf[1], sf[0]], finals);
    expect(res.quarterfinals.map(m => m.team1)).toEqual(qf.map(m => m.team1));
    expect(res.semifinals.map(m => m.team1)).toEqual(sf.map(m => m.team1));
    expect(res.quartersOrdered).toBe(true);
  });
});

describe('Correzioni dal controllo del Senior Engineer', () => {
  it('stampa coppie a 2 box: Box 1 resta Box 1 qualunque sia l\'ordine del DB (prima: casuale)', () => {
    const boxes = distributePairsIntoBoxes(makePairs(8), 2, '2026-12-05');
    const box1Pairs = new Set(boxes[0].pairs!.map(p => pairKey([p[0].id, p[1].id])));
    const all = boxes.flatMap(b => b.matches);
    for (let seed = 1; seed <= 20; seed++) {
      const shuffled = [...all].map((m, i) => ({ ...m, id: `x${(i * 37 + seed * 11) % 101}` }))
        .sort((a, b) => a.id.localeCompare(b.id));
      const data = buildCustomPairsPrintData(shuffled, () => undefined);
      expect(new Set(data.boxes[0].pairs!.map(p => pairKey([p[0].id, p[1].id])))).toEqual(box1Pairs);
    }
  });

  it('stampa coppie a 2 box, quarti in corso: incroci A1-B4, B2-A3, B1-A4, A2-B3 anche se B1 batte A1', () => {
    const boxes = distributePairsIntoBoxes(makePairs(8), 2, '2026-12-05');
    const orderA = boxes[0].pairs!.map(p => pairKey([p[0].id, p[1].id]));
    const orderB = boxes[1].pairs!.map(p => pairKey([p[0].id, p[1].id]));
    // B1 con più punti di A1, così l'ordine di merito globale non coincide con gli incroci
    const played = [
      ...playByOrder(boxes[0].matches, orderA).map(m => ({ ...m, sets: [{ team1: m.winner === 'team1' ? 6 : 5, team2: m.winner === 'team1' ? 5 : 6 }] } as Match)),
      ...playByOrder(boxes[1].matches, orderB),
    ];
    const standings = calculateStandingsForBoxes(
      boxes.map((b, i) => ({ ...b, matches: played.filter(m => m.groupNumber === i + 1) })), false);
    const qf = generateQuarterfinalsMatches(standings, false, '2026-12-05', 2);
    const saved = [...qf].reverse().concat(played);
    const data = buildCustomPairsPrintData(saved, () => undefined);
    expect(data.quarterfinalMatches.map(m => pairKey(m.team1))).toEqual(qf.map(m => pairKey(m.team1)));
  });

  it('singoli, quarti senza semifinali: ordine 1-16, 4-13, 2-15, 3-14 dalla classifica', () => {
    const list: BoxStandingItem[] = Array.from({ length: 16 }, (_, i) => ({
      id: `s${i + 1}`, player: player(i + 1), displayName: '', points: 100 - i, gamesWon: 0, gamesLost: 0, diff: 0, rank: i + 1,
    }));
    const qf = generateQuarterfinalsMatches({ 1: list }, true, '2026-12-05', 4);
    const sorted = orderQuartersBySeeds([qf[3], qf[2], qf[0], qf[1]], list.map(x => x.id));
    expect(sorted.map(m => m.team1)).toEqual(qf.map(m => m.team1));
  });

  it('qualificate evidenziate: coppie con "americano" (configurazione non valida) come prima = 2', () => {
    expect(qualifyingPerGroup({ firstPhase: 'americano', isSingles: false, numGroups: 1, hasQuarters: false, hasSemifinals: true, hasFinals: true })).toBe(2);
  });
});

// Partite come arrivano dal DB: id reali, ordine qualsiasi, campo non salvato
const asSaved = (matches: Match[]): Match[] =>
  [...matches].reverse().map((m, i) => ({ ...m, id: `db-${i}`, courtNumber: undefined } as Match));
const playAll = (matches: Match[]): Match[] =>
  matches.map((m, i) => ({ ...m, sets: [{ team1: i % 2 ? 6 : 3, team2: i % 2 ? 3 : 6 }], winner: i % 2 ? 'team1' : 'team2' } as Match));

describe('Stampa da Tornei, singoli: Americano e Box da 5 (prima: partite stampate come finali)', () => {
  const lookup = (players: Player[]) => (id: string) => players.find(p => p.id === id);

  it('Americano singoli: un solo gruppo con tutti i giocatori e tutte le partite', () => {
    const players = Array.from({ length: 10 }, (_, i) => player(i + 1, 1700 - i * 10));
    const americano = generateAmericanoMatchesForCustomFlow(players, 2, '2026-12-05');
    const saved = asSaved(playAll(americano.matches));
    // Prima: il raggruppamento Beat the Box non trovava box da 4 e mandava le partite tra le finali
    expect(processBeatTheBoxData(saved, lookup(players)).finalMatches.length).toBeGreaterThan(0);
    const data = rebuildCustomTournamentFromMatches(saved, lookup(players), true);
    expect(data.boxes).toHaveLength(1);
    expect(data.boxes[0].players).toHaveLength(10);
    expect(data.boxes[0].matches).toHaveLength(saved.length);
    expect(data.finalMatches).toHaveLength(0);
    expect(data.semifinalMatches).toHaveLength(0);
  });

  it('Box singoli da 5 e da 4: due box nell\'ordine salvato, 5 e 3 partite', () => {
    const players = Array.from({ length: 9 }, (_, i) => player(i + 1, 1700 - i * 10));
    const boxes = distributeSinglesIntoBoxes(players, 2, '2026-12-05');
    const saved = asSaved(playAll(boxes.flatMap(b => b.matches)));
    const data = rebuildCustomTournamentFromMatches(saved, lookup(players), true);
    expect(data.boxes.map(b => b.players.length)).toEqual([5, 4]);
    expect(data.boxes.map(b => b.matches.length)).toEqual([5, 3]);
    expect(data.boxes[0].players.map(p => p.id).sort()).toEqual(boxes[0].players.map(p => p.id).sort());
    expect(data.finalMatches).toHaveLength(0);
  });

  it('le partite delle fasi finali non entrano nei box', () => {
    const players = Array.from({ length: 8 }, (_, i) => player(i + 1, 1700 - i * 10));
    const boxes = distributeSinglesIntoBoxes(players, 2, '2026-12-05');
    const box1 = boxes[0].players.map(p => p.id);
    const semi = { id: 'sf', date: '2026-12-05', team1: [box1[0], box1[1]], team2: [box1[2], box1[3]], sets: [{ team1: 6, team2: 4 }], winner: 'team1', phase: 'semifinal' } as Match;
    const data = rebuildCustomTournamentFromMatches([...asSaved(playAll(boxes.flatMap(b => b.matches))), semi], lookup(players), true);
    expect(data.boxes.map(b => b.matches.length)).toEqual([3, 3]);
    expect(data.semifinalMatches.map(m => m.id)).toEqual(['sf']);
  });
});

describe('Ripresa di un Torneo Personale "in corso" (prima: solo correzione risultati, niente fase successiva)', () => {
  const pairs = makePairs(4);
  const allPlayers = pairs.flat();
  const lookup = (id: string) => allPlayers.find(p => p.id === id);

  it('Girone con Ritorno: un solo gruppo, primo turno del ritorno e campi ricostruiti', () => {
    const girone = generateGironeForCustomFlow(pairs, 2, '2026-12-05', true);
    const data = rebuildCustomTournamentFromMatches(asSaved(girone.matches), lookup, false, 2);
    expect(data.boxes).toHaveLength(1);
    expect(data.boxes[0].pairs).toHaveLength(4);
    expect(data.boxes[0].firstReturnRound).toBe(girone.firstReturnRound);
    // Campi: in ogni turno 1 e 2, come nel calendario generato
    const byRound = new Map<number, number[]>();
    data.boxes[0].matches.forEach(m => byRound.set(m.roundNumber!, [...(byRound.get(m.roundNumber!) || []), m.courtNumber!]));
    byRound.forEach(courts => expect(courts.sort()).toEqual([1, 2]));
  });

  it('passo da cui riprendere: l\'ultima fase con partite salvate', () => {
    const m = (phase: string) => ({ id: phase, phase } as Match);
    expect(resolveCustomResumeStep({ quarterfinalMatches: [], semifinalMatches: [], finalMatches: [] })).toBe('boxes');
    expect(resolveCustomResumeStep({ quarterfinalMatches: [m('quarterfinal')], semifinalMatches: [], finalMatches: [] })).toBe('quarters');
    expect(resolveCustomResumeStep({ quarterfinalMatches: [m('quarterfinal')], semifinalMatches: [m('semifinal')], finalMatches: [] })).toBe('semifinals');
    expect(resolveCustomResumeStep({ quarterfinalMatches: [], semifinalMatches: [m('semifinal')], finalMatches: [m('final_1_2')] })).toBe('finals');
  });

  it('semifinali salvate: tornano come semifinali con id e risultati salvati', () => {
    const girone = playByOrder(generateGironeForCustomFlow(pairs, 2, '2026-12-05').matches, pairs.map(p => pairKey(p.map(x => x.id))));
    const box = { boxNumber: 1, courtNumber: 1, players: allPlayers, pairs, matches: girone };
    const semis = generateSemifinalsMatches(calculateStandingsForBoxes([box], false), false, '2026-12-05')
      .map((s, i) => ({ ...s, id: `db-sf-${i}`, sets: [{ team1: 6, team2: 1 }], winner: 'team1' } as Match));
    const data = rebuildCustomTournamentFromMatches([...asSaved(girone), ...semis], lookup, false, 2);
    expect(data.semifinalMatches.map(m => m.id).sort()).toEqual(['db-sf-0', 'db-sf-1']);
    expect(data.boxes[0].matches).toHaveLength(6);
    expect(resolveCustomResumeStep(data)).toBe('semifinals');
  });
});

describe('Ripresa: semifinali in ordine di tabellone senza finale (prima: ordine del DB, Semifinale 1 e 2 scambiate)', () => {
  const pairs = makePairs(4);
  const allPlayers = pairs.flat();
  const lookup = (id: string) => allPlayers.find(p => p.id === id);
  it('la Semifinale 1 è quella generata per prima (1ª contro 4ª), anche se in DB arriva dopo', () => {
    const order = pairs.map(p => pairKey(p.map(x => x.id)));
    const girone = playByOrder(generateGironeForCustomFlow(pairs, 2, '2026-12-05').matches, order);
    const box = { boxNumber: 1, courtNumber: 1, players: allPlayers, pairs, matches: girone };
    const generated = generateSemifinalsMatches(calculateStandingsForBoxes([box], false), false, '2026-12-05');
    // In DB: la Semifinale 2 ha l'id "minore" e arriva per prima
    const saved = [
      { ...generated[1], id: 'a-sf' },
      { ...generated[0], id: 'z-sf', sets: [{ team1: 6, team2: 3 }], winner: 'team1' },
    ] as Match[];
    const data = rebuildCustomTournamentFromMatches([...asSaved(girone), ...saved], lookup, false, 2);
    expect(data.semifinalMatches.map(m => m.id)).toEqual(['z-sf', 'a-sf']);
  });
});

describe('Stampa: configurazioni vecchie con la fase iniziale non in testa (prima: intestazione "Box")', () => {
  it('la fase iniziale va in testa, il resto resta in ordine', () => {
    expect(normalizeCustomConfigForPrint({ phases: ['semifinali', 'girone', 'ritorno', 'finali'] }).phases)
      .toEqual(['girone', 'semifinali', 'ritorno', 'finali']);
  });
  it('configurazioni già corrette o senza fase iniziale restano identiche', () => {
    const ok = { phases: ['americano', 'semifinali'] };
    expect(normalizeCustomConfigForPrint(ok)).toBe(ok);
    const none = { phases: ['semifinali', 'finali'] };
    expect(normalizeCustomConfigForPrint(none)).toBe(none);
  });
});
