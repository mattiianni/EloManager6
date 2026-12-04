/**
 * Calendario dell'Americano (giocatori singoli che cambiano compagno a ogni turno).
 *
 * Obiettivi, in ordine di importanza:
 * 1. riposi equi: riposa chi ha riposato meno (differenza massima 1);
 * 2. compagni: nessun compagno ripetuto finché ne esistono di nuovi;
 * 3. avversari: incontri tra le stesse persone distribuiti il più possibile.
 *
 * Se tutti giocano ogni turno si usa il "metodo del cerchio", che garantisce "ognuno con tutti, una volta";
 * con i riposi i compagni vengono scelti con un abbinamento a costo minimo. Il risultato è deterministico:
 * stessi giocatori, campi e turni → stesso calendario (serve anche per la stampa del foglio in bianco).
 */

export interface AmericanoScheduledMatch {
    team1: [string, string];
    team2: [string, string];
    roundNumber: number;
}

type Pair = [string, string];

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** Abbinamento perfetto a costo minimo: esaustivo fino a `exhaustiveLimit` elementi, altrimenti avido + scambi. */
function minCostPerfectMatching<T>(items: T[], cost: (a: T, b: T) => number, exhaustiveLimit: number): [T, T][] {
    const n = items.length;
    if (n === 0) return [];
    if (n <= exhaustiveLimit) {
        let best: [T, T][] = [];
        let bestCost = Infinity;
        const used = new Array(n).fill(false);
        const current: [T, T][] = [];
        const search = (acc: number) => {
            if (acc >= bestCost) return;
            const first = used.indexOf(false);
            if (first === -1) {
                bestCost = acc;
                best = current.slice();
                return;
            }
            used[first] = true;
            for (let j = first + 1; j < n; j++) {
                if (used[j]) continue;
                used[j] = true;
                current.push([items[first], items[j]]);
                search(acc + cost(items[first], items[j]));
                current.pop();
                used[j] = false;
            }
            used[first] = false;
        };
        search(0);
        return best;
    }
    // Avido: ogni elemento libero si abbina al libero più conveniente
    const free = items.slice();
    const result: [T, T][] = [];
    while (free.length > 1) {
        const a = free.shift() as T;
        let bestIdx = 0;
        let bestC = Infinity;
        free.forEach((b, idx) => {
            const c = cost(a, b);
            if (c < bestC) { bestC = c; bestIdx = idx; }
        });
        result.push([a, free.splice(bestIdx, 1)[0]]);
    }
    // Scambi migliorativi tra due coppie finché il costo scende
    let improved = true;
    while (improved) {
        improved = false;
        for (let i = 0; i < result.length; i++) {
            for (let j = i + 1; j < result.length; j++) {
                const [a, b] = result[i];
                const [c, d] = result[j];
                const now = cost(a, b) + cost(c, d);
                const alt1 = cost(a, c) + cost(b, d);
                const alt2 = cost(a, d) + cost(b, c);
                if (alt1 < now && alt1 <= alt2) { result[i] = [a, c]; result[j] = [b, d]; improved = true; }
                else if (alt2 < now) { result[i] = [a, d]; result[j] = [b, c]; improved = true; }
            }
        }
    }
    return result;
}

/** Spareggio tra compagni possibili (solo con i riposi): come pesare quante volte si sono già affrontati. */
type PartnerTieBreak = 'prefer-new-opponents' | 'prefer-known-opponents' | 'ignore-opponents';

function buildSchedule(ids: string[], fields: number, rounds: number, tieBreak: PartnerTieBreak): AmericanoScheduledMatch[] {
    const n = ids.length;

    const maxActive = Math.min(n, Math.max(1, fields) * 4);
    const playersPerRound = Math.floor(maxActive / 4) * 4;
    const benchPerRound = n - playersPerRound;

    const rests = new Map<string, number>(ids.map(id => [id, 0]));
    const partnerCount = new Map<string, number>();
    const opponentCount = new Map<string, number>();
    const get = (m: Map<string, number>, a: string, b: string) => m.get(pairKey(a, b)) || 0;
    const inc = (m: Map<string, number>, a: string, b: string) => m.set(pairKey(a, b), get(m, a, b) + 1);

    // Disposizione per il metodo del cerchio (usata quando tutti giocano)
    let circle = ids.slice();
    const rotate = (arr: string[]) => {
        if (arr.length <= 2) return arr;
        const rest = arr.slice(1);
        const last = rest.pop() as string;
        return [arr[0], last, ...rest];
    };

    const roundGames: [Pair, Pair][][] = [];

    for (let r = 0; r < rounds; r++) {
        // 1) Riposi: chi ha riposato meno; a parità, rotazione nell'ordine del sorteggio
        let active: string[];
        if (benchPerRound > 0) {
            const order = ids
                .map((id, idx) => ({ id, rest: rests.get(id) || 0, tie: (idx - r * benchPerRound % n + n * 4) % n }))
                .sort((a, b) => a.rest - b.rest || a.tie - b.tie);
            const benched = new Set(order.slice(0, benchPerRound).map(o => o.id));
            benched.forEach(id => rests.set(id, (rests.get(id) || 0) + 1));
            active = ids.filter(id => !benched.has(id));
        } else {
            active = ids.slice();
        }

        // 2) Compagni
        let pairs: Pair[];
        if (benchPerRound === 0) {
            pairs = [];
            for (let i = 0; i < circle.length / 2; i++) pairs.push([circle[i], circle[circle.length - 1 - i]]);
            circle = rotate(circle);
        } else {
            // Costo: compagno già avuto pesa molto; a parità decide lo spareggio scelto
            const tie = (a: string, b: string) => {
                const opp = get(opponentCount, a, b);
                if (tieBreak === 'prefer-new-opponents') return opp;
                if (tieBreak === 'prefer-known-opponents') return Math.max(0, 50 - opp);
                return 0;
            };
            pairs = minCostPerfectMatching(
                active,
                (a, b) => 1000 * get(partnerCount, a, b) ** 2 + tie(a, b),
                12
            ) as Pair[];
        }

        // 3) Avversari: coppie contro coppie minimizzando gli incontri ripetuti (costo quadratico)
        const gameCost = (p: Pair, q: Pair) => {
            let c = 0;
            for (const a of p) for (const b of q) c += (get(opponentCount, a, b) + 1) ** 2;
            return c;
        };
        const games = minCostPerfectMatching(pairs, gameCost, 8);

        for (const [p, q] of games) {
            inc(partnerCount, p[0], p[1]);
            inc(partnerCount, q[0], q[1]);
            for (const a of p) for (const b of q) inc(opponentCount, a, b);
        }
        roundGames.push(games as [Pair, Pair][]);
    }

    // 4) Rifinitura: con i compagni ormai fissati, si rivedono le partite di ogni turno tenendo conto
    //    di TUTTI gli altri turni (non solo dei precedenti). Il costo totale non può che scendere.
    const dec = (a: string, b: string) => opponentCount.set(pairKey(a, b), get(opponentCount, a, b) - 1);
    for (let pass = 0; pass < 4; pass++) {
        let changed = false;
        roundGames.forEach((games, r) => {
            const before = games.map(([p, q]) => `${pairKey(p[0], p[1])}>${pairKey(q[0], q[1])}`).join(',');
            games.forEach(([p, q]) => { for (const a of p) for (const b of q) dec(a, b); });
            const pairs = games.flatMap(([p, q]) => [p, q]);
            const gameCost = (p: Pair, q: Pair) => {
                let c = 0;
                for (const a of p) for (const b of q) c += (get(opponentCount, a, b) + 1) ** 2;
                return c;
            };
            const current = games.reduce((sum, [p, q]) => sum + gameCost(p, q), 0);
            const candidate = minCostPerfectMatching(pairs, gameCost, 8) as [Pair, Pair][];
            const candidateCost = candidate.reduce((sum, [p, q]) => sum + gameCost(p, q), 0);
            const chosen = candidateCost < current ? candidate : games;
            chosen.forEach(([p, q]) => { for (const a of p) for (const b of q) inc(opponentCount, a, b); });
            roundGames[r] = chosen;
            const after = chosen.map(([p, q]) => `${pairKey(p[0], p[1])}>${pairKey(q[0], q[1])}`).join(',');
            if (after !== before) changed = true;
        });
        if (!changed) break;
    }

    const matches: AmericanoScheduledMatch[] = [];
    roundGames.forEach((games, r) => {
        games.forEach(([p, q]) => matches.push({ team1: [p[0], p[1]], team2: [q[0], q[1]], roundNumber: r + 1 }));
    });
    return matches;
}

/** Punteggio di un calendario: confronto in ordine di importanza (più basso = migliore). */
function scheduleScore(ids: string[], matches: AmericanoScheduledMatch[]): number[] {
    const partners = new Map<string, number>();
    const opponents = new Map<string, number>();
    for (const m of matches) {
        for (const t of [m.team1, m.team2]) partners.set(pairKey(t[0], t[1]), (partners.get(pairKey(t[0], t[1])) || 0) + 1);
        for (const a of m.team1) for (const b of m.team2) opponents.set(pairKey(a, b), (opponents.get(pairKey(a, b)) || 0) + 1);
    }
    const repeatedPartners = [...partners.values()].reduce((sum, v) => sum + v - 1, 0);
    const maxOpponent = Math.max(0, ...opponents.values());
    const neverFaced = ids.length * (ids.length - 1) / 2 - opponents.size;
    const sumSquares = [...opponents.values()].reduce((sum, v) => sum + v * v, 0);
    return [repeatedPartners, maxOpponent, neverFaced, sumSquares];
}

export function generateBalancedAmericanoSchedule(
    playerIds: string[],
    fields: number,
    rounds: number
): AmericanoScheduledMatch[] {
    const ids = Array.from(new Set(playerIds.filter(Boolean)));
    if (ids.length < 4) throw new Error('Americano requires at least 4 players');
    const tieBreaks: PartnerTieBreak[] = ['prefer-known-opponents', 'prefer-new-opponents', 'ignore-opponents'];
    let best: AmericanoScheduledMatch[] = [];
    let bestScore: number[] | null = null;
    for (const tieBreak of tieBreaks) {
        const candidate = buildSchedule(ids, fields, rounds, tieBreak);
        const score = scheduleScore(ids, candidate);
        const diff = bestScore ? score.findIndex((v, i) => v !== (bestScore as number[])[i]) : -1;
        const better = !bestScore || (diff >= 0 && score[diff] < bestScore[diff]);
        if (better) { best = candidate; bestScore = score; }
        // Senza riposi lo spareggio non conta: un solo tentativo basta
        if (ids.length <= Math.max(1, fields) * 4 && ids.length % 4 === 0) break;
    }
    return improveRoundByRound(ids, best);
}

/** Tutti i modi di dividere i giocatori di un turno in partite 2 contro 2 (solo per pochi giocatori). */
function allArrangements(players: string[]): [Pair, Pair][][] {
    if (players.length === 0) return [[]];
    const [a, ...rest] = players;
    const out: [Pair, Pair][][] = [];
    rest.forEach((partner, i) => {
        const others = rest.filter((_, j) => j !== i);
        // avversari: la coppia che contiene il primo degli altri giocatori
        const [c, ...rest2] = others;
        rest2.forEach((cPartner, k) => {
            const remaining = rest2.filter((_, j) => j !== k);
            for (const tail of allArrangements(remaining)) out.push([[[a, partner], [c, cPartner]], ...tail]);
        });
    });
    return out;
}

/**
 * Rifinitura finale per i calendari piccoli (fino a 8 giocatori in campo per turno): un turno alla volta
 * si provano tutte le combinazioni, anche scambiando chi riposa con chi gioca purché i riposi restino equi
 * (differenza massima 1), e si tiene la migliore, finché migliora.
 */
function improveRoundByRound(ids: string[], matches: AmericanoScheduledMatch[]): AmericanoScheduledMatch[] {
    const rounds = [...new Set(matches.map(m => m.roundNumber))].sort((a, b) => a - b);
    let current = matches;
    let currentScore = scheduleScore(ids, current);
    const isBetter = (a: number[], b: number[]) => {
        const i = a.findIndex((v, k) => v !== b[k]);
        return i >= 0 && a[i] < b[i];
    };
    for (let pass = 0; pass < 5; pass++) {
        let improved = false;
        for (const r of rounds) {
            const inRound = current.filter(m => m.roundNumber === r);
            const players = inRound.flatMap(m => [...m.team1, ...m.team2]);
            if (players.length > 8) continue;
            const benched = ids.filter(id => !players.includes(id));
            const others = current.filter(m => m.roundNumber !== r);
            // Stessi giocatori in campo, oppure (con un solo campo, per restare veloci) uno di chi riposa
            // al posto di uno di chi gioca
            const lineups: string[][] = [players];
            if (players.length <= 4) {
                for (const out of players) for (const inn of benched) lineups.push(players.map(p => (p === out ? inn : p)));
            }
            for (const lineup of lineups) {
                for (const arrangement of allArrangements(lineup)) {
                    const candidate = [
                        ...others,
                        ...arrangement.map(([p, q]) => ({ team1: p, team2: q, roundNumber: r })),
                    ].sort((x, y) => x.roundNumber - y.roundNumber);
                    if (playedSpread(ids, candidate) > 1) continue;
                    const score = scheduleScore(ids, candidate);
                    if (isBetter(score, currentScore)) {
                        current = candidate;
                        currentScore = score;
                        improved = true;
                    }
                }
            }
        }
        if (!improved) break;
    }
    return current;
}

/** Differenza tra chi ha giocato di più e chi di meno. */
function playedSpread(ids: string[], matches: AmericanoScheduledMatch[]): number {
    const played = new Map<string, number>(ids.map(id => [id, 0]));
    for (const m of matches) for (const p of [...m.team1, ...m.team2]) played.set(p, (played.get(p) || 0) + 1);
    return Math.max(...played.values()) - Math.min(...played.values());
}
