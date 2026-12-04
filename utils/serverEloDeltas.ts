/**
 * Le variazioni ELO mostrate nei riepiloghi di fine giornata devono essere quelle applicate dal server
 * (storico `elo_history`), non un ricalcolo nel browser con regole semplificate.
 * Il calcolo locale resta solo come riserva se lo storico non è disponibile.
 */

interface StandingWithElo {
    player: { id: string };
    eloChange: number;
    rank: number;
}

interface EloHistoryLike {
    eventId: string;
    playerId: string;
    delta: number;
}

/** Variazione totale per giocatore registrata dal server per una giornata. */
export function serverDeltasForEvent(history: EloHistoryLike[], eventId: string): Map<string, number> {
    const deltas = new Map<string, number>();
    history.forEach(h => {
        if (h.eventId !== eventId) return;
        deltas.set(h.playerId, (deltas.get(h.playerId) || 0) + Number(h.delta || 0));
    });
    return deltas;
}

/**
 * Sostituisce `eloChange` con il valore del server dove disponibile, poi riordina e rinumera.
 * Senza dati del server restituisce la classifica invariata.
 */
export function applyServerEloDeltas<T extends StandingWithElo>(standings: T[], serverDeltas: Map<string, number>): T[] {
    if (serverDeltas.size === 0) return standings;
    return standings
        .map(s => (serverDeltas.has(s.player.id) ? { ...s, eloChange: serverDeltas.get(s.player.id) as number } : s))
        .sort((a, b) => b.eloChange - a.eloChange)
        .map((s, idx) => ({ ...s, rank: idx + 1 }));
}
