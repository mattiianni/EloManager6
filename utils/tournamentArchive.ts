/**
 * Sezioni della pagina Tornei: Attivi, Archiviati, Chiusi.
 * - Chiuso: scelto a mano con "Chiudi Torneo" → Chiudi; definitivo (basta una giornata chiusa).
 * - Archiviato: scelto a mano (tutte le giornate archiviate) oppure nessuna partita da oltre 2 mesi.
 *   Una nuova giornata con data recente lo riporta da sola tra gli Attivi.
 * Modulo puro: nessun accesso a rete o DB.
 */

export type TournamentSection = 'active' | 'archived' | 'closed';

interface DayLike {
  id: string;
  date: string;
  lifecycleState?: 'archived' | 'closed' | null;
}

interface MatchLike {
  tournamentId?: string;
  date?: string;
}

/** Mesi di inattività dopo cui un torneo passa da solo tra gli Archiviati. */
export const ARCHIVE_AFTER_MONTHS = 2;

const dayKey = (value: string | Date): string => {
  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(value || '').slice(0, 10);
};

/** Data (aaaa-mm-gg) di `months` mesi prima di `today`; a fine mese si ferma all'ultimo giorno valido (31/12 → 31/10, 30/04 → 28/02). */
export function monthsBefore(today: Date, months: number): string {
  const y = today.getFullYear();
  const m = today.getMonth() - months;
  const target = new Date(y, m, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(today.getDate(), lastDay));
  return dayKey(target);
}

/** Data dell'ultima attività del torneo: la partita o la giornata più recente. */
export function lastActivityDate(days: DayLike[], matches: MatchLike[]): string {
  const ids = new Set(days.map(d => d.id));
  const dates = [
    ...days.map(d => dayKey(d.date)),
    ...matches.filter(m => m.tournamentId && ids.has(m.tournamentId) && m.date).map(m => dayKey(m.date as string)),
  ].filter(Boolean);
  return dates.sort().pop() || '';
}

interface GroupLike {
  id: string;
  name: string;
  type?: string;
  giornataName?: string | null;
  teamTournamentRootId?: string | null;
  lifecycleState?: 'archived' | 'closed' | null;
}

/** Chiave del gruppo come nella pagina Tornei: serie (`giornataName || name`), Torneo a Squadre per radice. */
export const tournamentGroupKey = (t: GroupLike): string =>
  t.type === 'Torneo a Squadre' ? `team:${t.teamTournamentRootId || t.id}` : `name:${t.giornataName || t.name}`;

/** Vero se il torneo appartiene a un gruppo chiuso (basta una giornata chiusa): solo consultazione e stampa. */
export function isInClosedGroup(t: GroupLike, all: GroupLike[]): boolean {
  if (t.lifecycleState === 'closed') return true;
  const key = tournamentGroupKey(t);
  return all.some(o => o.lifecycleState === 'closed' && tournamentGroupKey(o) === key);
}

export function classifyTournamentGroup(days: DayLike[], matches: MatchLike[], today: Date): TournamentSection {
  if (days.length === 0) return 'active';
  if (days.some(d => d.lifecycleState === 'closed')) return 'closed';

  // Archiviato a mano: vale finché tutte le giornate sono archiviate; una nuova giornata (stato vuoto, qualunque data)
  // lo riattiva
  if (days.every(d => d.lifecycleState === 'archived')) return 'archived';

  const last = lastActivityDate(days, matches);
  if (last && last < monthsBefore(today, ARCHIVE_AFTER_MONTHS)) return 'archived';
  return 'active';
}
