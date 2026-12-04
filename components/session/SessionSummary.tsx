import React, { useMemo } from 'react';
import { EloHistoryEntry, Match, Player, Tournament, TournamentType } from '../../types.ts';
import Card from '../ui/Card.tsx';
import HIGButton from '../ui/HIGButton.tsx';
import TpraBracketView from '../TpraBracketView.tsx';
import { formatPlayerName } from '../../utils/format.ts';
import { groupMatchesByPlayerSets } from '../../services/beatTheBoxService.ts';

interface SessionSummaryProps {
    day: Tournament;
    matches: Match[];
    /** Già limitato dal server alla giornata della sessione. */
    eloHistory: EloHistoryEntry[];
    getPlayerById: (id: string) => Player | undefined;
    onPrint: () => void;
    printing?: boolean;
}

const PHASE_LABELS: Record<string, string> = {
    round_of_32: 'Sedicesimi di finale',
    round_of_16: 'Ottavi di finale',
    quarterfinal: 'Quarti di finale',
    semifinal: 'Semifinali',
    final_1_2: 'Finale 1°-2° posto',
    final_3_4: 'Finale 3°-4° posto',
    finalina: 'Finalina',
    consolation: 'Consolazione',
    consolation_final: 'Finale di consolazione',
    direct_elimination_round: 'Tabellone',
};

const groupLetter = (n: number) => String.fromCharCode(64 + n);

/** Raggruppa le partite come nel resto dell'app: box (Beat the Box / Personale), gironi, turni, fasi finali. */
const groupMatches = (day: Tournament, matches: Match[]): [string, Match[]][] => {
    const groups = new Map<string, Match[]>();
    const add = (key: string, m: Match) => {
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(m);
    };

    let rest = matches;
    if (day.type === TournamentType.BeatTheBox || day.type === TournamentType.TorneoPersonale) {
        const { boxes, phaseMatches } = groupMatchesByPlayerSets(matches);
        Array.from(boxes.entries()).sort((a, b) => a[0] - b[0]).forEach(([n, list]) => list.forEach(m => add(`Box ${n}`, m)));
        rest = phaseMatches;
    }

    rest.forEach(m => {
        if (m.phase && m.phase !== 'ordinary' && PHASE_LABELS[m.phase]) add(PHASE_LABELS[m.phase], m);
        else if (m.groupNumber) add(`Girone ${groupLetter(m.groupNumber)}`, m);
        else if (m.roundNumber) add(`Turno ${m.roundNumber}`, m);
        else add('Partite', m);
    });
    return Array.from(groups.entries());
};

const formatDelta = (delta: number) => {
    const rounded = Math.round(delta * 10) / 10;
    return `${rounded >= 0 ? '+' : '−'}${Math.abs(rounded).toLocaleString('it-IT')}`;
};

/** Riepilogo in sola lettura della giornata completata: variazioni ELO e risultati. La classifica completa è nel PDF. */
const SessionSummary: React.FC<SessionSummaryProps> = ({ day, matches, eloHistory, getPlayerById, onPrint, printing = false }) => {
    const teamName = (ids: string[]) => ids.map(id => formatPlayerName(getPlayerById(id))).join(' & ');

    const eloRows = useMemo(() =>
        eloHistory
            .map(h => ({ ...h, player: getPlayerById(h.playerId) }))
            .sort((a, b) => b.delta - a.delta),
        [eloHistory, getPlayerById]);

    const groups = useMemo(() => groupMatches(day, matches), [day, matches]);

    return (
        <div className="space-y-4">
            <Card title="Giornata completata">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                    I risultati sono salvati e l'ELO è stato aggiornato. La classifica completa è nel PDF di riepilogo.
                </p>
                <div className="mt-4">
                    <HIGButton variant="filled" size="large" onClick={onPrint} disabled={printing}>
                        {printing ? 'Preparazione stampa…' : 'Stampa riepilogo'}
                    </HIGButton>
                </div>
            </Card>

            {eloRows.length > 0 && (
                <Card title="Variazioni ELO">
                    <ul className="divide-y divide-slate-200/70 dark:divide-white/10">
                        {eloRows.map(row => (
                            <li
                                key={`${row.eventId}-${row.playerId}`}
                                className="flex items-center justify-between gap-3 py-2.5 min-h-[44px]"
                                aria-label={`${formatPlayerName(row.player)}: da ${Math.round(row.eloBefore)} a ${Math.round(row.eloAfter)}, ${row.delta >= 0 ? 'più' : 'meno'} ${Math.abs(Math.round(row.delta * 10) / 10).toLocaleString('it-IT')}`}
                            >
                                <span className="min-w-0 truncate text-sm font-semibold text-slate-900 dark:text-white" aria-hidden="true">
                                    {formatPlayerName(row.player)}
                                </span>
                                <span className="shrink-0 text-sm tabular-nums text-slate-600 dark:text-slate-300" aria-hidden="true">
                                    {Math.round(row.eloBefore)} → {Math.round(row.eloAfter)}
                                    <span className={`ml-2 font-bold ${row.delta >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                        {formatDelta(row.delta)}
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ul>
                </Card>
            )}

            {day.type === TournamentType.EliminazioneDiretta && (
                <Card title="Tabellone">
                    <TpraBracketView tournament={day} matches={matches} readOnly />
                </Card>
            )}

            {day.type !== TournamentType.EliminazioneDiretta && groups.map(([label, list]) => (
                <Card key={label} title={label}>
                    <ul className="divide-y divide-slate-200/70 dark:divide-white/10">
                        {list.map(m => (
                            <li key={m.id} className="flex items-center justify-between gap-3 py-2.5 min-h-[44px]">
                                <div className="min-w-0 text-sm">
                                    <div className={`truncate ${m.winner === 'team1' ? 'font-bold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}>
                                        {teamName(m.team1)}
                                        {m.winner === 'team1' && <span className="sr-only">, vincitore</span>}
                                    </div>
                                    <div className={`truncate ${m.winner === 'team2' ? 'font-bold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}>
                                        {teamName(m.team2)}
                                        {m.winner === 'team2' && <span className="sr-only">, vincitore</span>}
                                    </div>
                                </div>
                                <div className="shrink-0 flex gap-2 text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                                    {(m.sets || []).length === 0
                                        ? <span>—</span>
                                        : (m.sets || []).map((s, i) => <span key={i}>{s.team1}-{s.team2}</span>)}
                                </div>
                            </li>
                        ))}
                    </ul>
                </Card>
            ))}
        </div>
    );
};

export default SessionSummary;
