import { MATCH_OUTCOME, outcomeErrorMessage, validateMatchOutcome } from './matchOutcome.js';

/** Fasi a eliminazione delle fasi finali: i loro segnaposto vanno sempre considerati nel salvataggio. */
export const PLAYOFF_PHASES = ['quarterfinal', 'semifinal', 'final_1_2', 'final_3_4', 'finalina', 'consolation', 'consolation_final'];

interface PhaseSaveMatch {
    id: string;
    phase?: string | null;
    sets?: { team1: number; team2: number }[] | null;
}

export interface PhaseSaveInvalid<T> {
    match: T;
    message: string;
}

export interface PhaseSavePlan<T> {
    /** Partite già in DB da aggiornare con PUT (il server accetta anche risultati non inseriti). */
    toUpdate: T[];
    /** Partite nuove (id `temp…`) con un risultato valido: vanno create con POST. */
    toCreate: T[];
    /** Segnaposto nuovi senza risultato: nessuna POST (il server li rifiuterebbe), restano temporanei. */
    skipped: T[];
    /** Risultati non ammessi (pareggio in una fase a eliminazione, punteggio non valido): blocco prima di scrivere. */
    invalid: PhaseSaveInvalid<T>[];
}

const isTemp = (m: PhaseSaveMatch) => m.id.startsWith('temp');

const hasAnyScore = (m: PhaseSaveMatch) =>
    !!m.sets && m.sets.length > 0 && m.sets.some(s => (s.team1 || 0) > 0 || (s.team2 || 0) > 0);

/**
 * Decide cosa salvare di una fase (gironi, semifinali, finali) senza toccare la rete.
 * Regole: le partite di playoff si considerano sempre (anche 0-0, come prima); le altre solo se
 * hanno un punteggio. Un nuovo segnaposto 0-0 non viene inviato: il server lo rifiuterebbe con
 * NOT_ENTERED e bloccherebbe il salvataggio delle altre partite.
 */
export function planPhaseSave<T extends PhaseSaveMatch>(list: T[]): PhaseSavePlan<T> {
    const plan: PhaseSavePlan<T> = { toUpdate: [], toCreate: [], skipped: [], invalid: [] };
    for (const m of list) {
        const isPlayoff = PLAYOFF_PHASES.includes(String(m.phase || ''));
        if (!isPlayoff && !hasAnyScore(m)) continue;

        const outcome = validateMatchOutcome({ sets: m.sets || [], phase: m.phase || undefined });
        if (outcome.status === MATCH_OUTCOME.FORBIDDEN_DRAW || outcome.status === MATCH_OUTCOME.INVALID_SCORE) {
            plan.invalid.push({ match: m, message: outcomeErrorMessage(outcome.status) || 'Risultato non valido' });
            continue;
        }
        if (isTemp(m)) {
            if (outcome.status === MATCH_OUTCOME.NOT_ENTERED) plan.skipped.push(m);
            else plan.toCreate.push(m);
        } else {
            plan.toUpdate.push(m);
        }
    }
    return plan;
}

/** Sostituisce gli id temporanei con quelli reali restituiti dal server (anche se il salvataggio si è fermato a metà). */
export function applySavedIds<T extends { id: string }>(list: T[], savedIds: Map<string, string>): T[] {
    if (savedIds.size === 0) return list;
    return list.map(m => (savedIds.has(m.id) ? { ...m, id: savedIds.get(m.id) as string } : m));
}
