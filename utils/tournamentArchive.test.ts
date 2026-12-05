import { describe, it, expect } from 'vitest';
import { classifyTournamentGroup, monthsBefore, lastActivityDate, isInClosedGroup } from './tournamentArchive.ts';

const today = new Date(2026, 11, 5); // 05/12/2026
const day = (id: string, date: string, lifecycleState: 'archived' | 'closed' | null = null) => ({ id, date, lifecycleState });

describe('Tornei Archiviati: nessuna partita da oltre 2 mesi', () => {
  it('limite: 2 mesi esatti resta attivo, un giorno in più va negli archiviati', () => {
    expect(monthsBefore(today, 2)).toBe('2026-10-05');
    expect(classifyTournamentGroup([day('a', '2026-10-05T00:00:00.000Z')], [], today)).toBe('active');
    expect(classifyTournamentGroup([day('a', '2026-10-04T00:00:00.000Z')], [], today)).toBe('archived');
    expect(classifyTournamentGroup([day('a', '2026-11-30')], [], today)).toBe('active');
  });

  it('fine mese: 31/12 → 31/10, 30/04 → 28/02, gennaio → novembre dell\'anno prima', () => {
    expect(monthsBefore(new Date(2026, 11, 31), 2)).toBe('2026-10-31');
    expect(monthsBefore(new Date(2027, 3, 30), 2)).toBe('2027-02-28');
    expect(monthsBefore(new Date(2027, 0, 15), 2)).toBe('2026-11-15');
  });

  it('conta la partita più recente del torneo, anche se la giornata ha una data più vecchia', () => {
    const days = [day('a', '2026-08-01')];
    expect(classifyTournamentGroup(days, [{ tournamentId: 'a', date: '2026-11-20' }], today)).toBe('active');
    expect(classifyTournamentGroup(days, [{ tournamentId: 'altro', date: '2026-11-20' }], today)).toBe('archived');
    expect(lastActivityDate(days, [{ tournamentId: 'a', date: '2026-11-20' }])).toBe('2026-11-20');
  });

  it('torneo in corso vecchio: archiviato come gli altri (conta solo la data)', () => {
    expect(classifyTournamentGroup([{ ...day('a', '2026-07-01'), status: 'scheduled' } as any], [], today)).toBe('archived');
  });

  it('nuova giornata recente: il torneo archiviato torna attivo', () => {
    const days = [day('a', '2026-06-01'), day('b', '2026-06-08')];
    expect(classifyTournamentGroup(days, [], today)).toBe('archived');
    expect(classifyTournamentGroup([...days, day('c', '2026-12-04')], [], today)).toBe('active');
  });
});

describe('Archiviato a mano e Chiuso', () => {
  it('archiviato a mano: resta archiviato anche se recente, finché non arriva una nuova giornata', () => {
    const days = [day('a', '2026-11-20', 'archived'), day('b', '2026-11-27', 'archived')];
    expect(classifyTournamentGroup(days, [], today)).toBe('archived');
    expect(classifyTournamentGroup([...days, day('c', '2026-12-04')], [], today)).toBe('active');
  });

  it('archiviato a mano: una nuova giornata con data passata lo riattiva lo stesso', () => {
    const days = [day('a', '2026-11-20', 'archived'), day('b', '2026-11-27', 'archived')];
    expect(classifyTournamentGroup([...days, day('c', '2026-11-25')], [], today)).toBe('active');
  });

  it('chiuso: sempre chiuso, anche con una giornata nuova e recente', () => {
    const days = [day('a', '2026-11-20', 'closed'), day('b', '2026-12-04')];
    expect(classifyTournamentGroup(days, [], today)).toBe('closed');
  });

  it('giornata di un torneo chiuso (anche senza stato proprio): chiusa; altri tornei no', () => {
    const all = [
      { id: 'a', name: 'Lega', lifecycleState: 'closed' as const },
      { id: 'b', name: 'Lega', giornataName: 'Lega' },
      { id: 'c', name: 'Altro' },
      { id: 'r', name: 'Squadre', type: 'Torneo a Squadre', lifecycleState: 'closed' as const },
      { id: 'g', name: 'Giornata 1', type: 'Torneo a Squadre', teamTournamentRootId: 'r', giornataName: 'Giornata 1' },
    ];
    expect(isInClosedGroup(all[1], all)).toBe(true);
    expect(isInClosedGroup(all[2], all)).toBe(false);
    expect(isInClosedGroup(all[4], all)).toBe(true);
  });

  it('nessuna giornata: attivo', () => {
    expect(classifyTournamentGroup([], [], today)).toBe('active');
  });
});
