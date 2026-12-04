import { TournamentType } from '../types.ts';

/**
 * Inserimento di un singolo risultato dalle card di Tornei: si può chiudere il torneo quando tutte le partite
 * presenti hanno un risultato SOLO se il formato ha già tutte le partite fin dall'inizio.
 * I formati a fasi o a turni generati strada facendo si concludono dal loro flusso "In Corso".
 */
const FORMATS_WITH_LATER_PHASES: ReadonlySet<string> = new Set([
    TournamentType.GironiFaseFinale,
    TournamentType.RoundRobinFinali,
    TournamentType.BeatTheBox,
    TournamentType.Mexican,
    TournamentType.TorneoPersonale,
]);

export function canAutoCompleteAfterSingleMatch(tournamentType: string | undefined): boolean {
    return !!tournamentType && !FORMATS_WITH_LATER_PHASES.has(tournamentType);
}
