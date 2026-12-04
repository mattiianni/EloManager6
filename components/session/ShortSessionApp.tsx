import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { PadelStoreProvider, usePadelStore } from '../../hooks/usePadelStore.tsx';
import { useAuth } from '../../hooks/useAuth.tsx';
import { HIGDialogHost } from '../ui/HIGDialogHost.tsx';
import HIGButton from '../ui/HIGButton.tsx';
import Card from '../ui/Card.tsx';
import MatchesPage from '../../pages/MatchesPage.tsx';
import TeamTournamentMatchdayPage from '../../pages/TeamTournamentMatchdayPage.tsx';
import TpraBracketView from '../TpraBracketView.tsx';
import SessionSummary from './SessionSummary.tsx';
import { Tournament, TournamentType } from '../../types.ts';
import { getTournamentDisplayName } from '../../utils/tournamentLabels.ts';
import { formatRemaining, getSessionClock } from '../../utils/sessionClock.ts';
import { installSessionFetchGuard, SESSION_DENIED_EVENT } from '../../utils/sessionFetchGuard.ts';
import { requestHIGConfirmation, showHIGAlert } from '../../utils/higDialogService.ts';
import { printTournamentDay } from '../../services/tournamentPrintDispatcher.ts';

const CLOCK_TICK_MS = 30 * 1000;

const formatDayDate = (date: string) => {
    try {
        return new Date(date).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch {
        return '';
    }
};

/**
 * Schermata della "sessione breve": solo la giornata concessa, in una UI minima.
 * Il motore è quello normale dell'app (stesse schermate di inserimento, fasi, Bypass, completamento, stampa);
 * il server limita comunque ogni richiesta alla sola giornata.
 */
const SessionShell: React.FC = () => {
    const { session, logout, refreshSession } = useAuth();
    const store = usePadelStore();
    const { tournaments, matches, eloHistory, loading, fetchData, getPlayerById } = store;
    const [now, setNow] = useState(() => Date.now());
    const [flowOpen, setFlowOpen] = useState(false);
    const [tournamentToOpen, setTournamentToOpen] = useState<string | null>(null);
    const [printing, setPrinting] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    const day: Tournament | undefined = useMemo(
        () => tournaments.find(t => t.id === session?.tournamentId),
        [tournaments, session?.tournamentId]
    );
    const dayMatches = useMemo(() => matches.filter(m => m.tournamentId === day?.id), [matches, day?.id]);
    const title = day ? getTournamentDisplayName(day, tournaments) : 'Sessione breve';
    const clock = session ? getSessionClock(session.expiresAt, now) : null;

    // Orologio: aggiornamento periodico + uscita esatta alla scadenza
    useEffect(() => {
        const id = window.setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
        return () => window.clearInterval(id);
    }, []);
    useEffect(() => {
        if (!session) return;
        const ms = new Date(session.expiresAt).getTime() - Date.now();
        const id = window.setTimeout(() => setNow(Date.now()), Math.max(0, ms) + 500);
        return () => window.clearTimeout(id);
    }, [session]);

    // Avviso a 15 minuti (una sola volta) e uscita alla scadenza: i risultati già salvati restano
    useEffect(() => {
        if (!session || !clock) return;
        if (clock.expired) {
            logout('La sessione breve è scaduta. I risultati salvati sono al sicuro.');
            return;
        }
        if (clock.warning) {
            const flag = `padel_elo_session_warned_${session.id}`;
            let warned = false;
            try { warned = sessionStorage.getItem(flag) === '1'; } catch { /* storage non disponibile */ }
            if (!warned) {
                try { sessionStorage.setItem(flag, '1'); } catch { /* storage non disponibile */ }
                showHIGAlert(`La sessione scade tra ${formatRemaining(clock.remainingMs)}. Salva i risultati inseriti.`, { title: 'Sessione in scadenza' });
            }
        }
    }, [clock?.expired, clock?.warning, session, logout]); // eslint-disable-line react-hooks/exhaustive-deps

    // Ritorno in primo piano (iOS sospende i timer): ricontrollo sessione, orologio e dati
    useEffect(() => {
        const onVisible = () => {
            if (document.visibilityState !== 'visible') return;
            setNow(Date.now());
            refreshSession();
            // I dati si aggiornano solo senza inserimenti aperti, per non perdere punteggi non salvati
            if (!flowOpen) fetchData();
        };
        document.addEventListener('visibilitychange', onVisible);
        return () => document.removeEventListener('visibilitychange', onVisible);
    }, [flowOpen, refreshSession, fetchData]);

    // Risposte "sola lettura" o "non consentito" dal server
    useEffect(() => {
        // Il flusso mostra già il suo messaggio di errore: qui si aggiornano solo i dati
        // (es. giornata completata da un altro dispositivo → riepilogo in sola lettura)
        const onDenied = () => { fetchData(); };
        window.addEventListener(SESSION_DENIED_EVENT, onDenied);
        return () => window.removeEventListener(SESSION_DENIED_EVENT, onDenied);
    }, [fetchData]);

    const handleExit = async () => {
        const ok = await requestHIGConfirmation('I risultati già salvati restano. Puoi rientrare con lo stesso codice o link fino alla scadenza.', {
            title: 'Esci dalla sessione', confirmLabel: 'Esci',
        });
        if (ok) logout();
    };

    const handlePrint = async () => {
        if (!day || printing) return;
        setPrinting(true);
        try {
            await printTournamentDay(day, {
                matches,
                tournaments,
                getPlayerById,
                teamApi: {
                    getTeamTournamentMatchdayByTournamentDayId: store.getTeamTournamentMatchdayByTournamentDayId,
                    getTeamTournamentConfig: store.getTeamTournamentConfig,
                    getTeamTournamentTeams: store.getTeamTournamentTeams,
                    getTeamTournamentMatchdays: store.getTeamTournamentMatchdays,
                    getTeamTournamentFixtures: store.getTeamTournamentFixtures,
                },
            });
        } catch (error) {
            showHIGAlert(`Errore durante la stampa: ${error instanceof Error ? error.message : ''}`);
        } finally {
            setPrinting(false);
        }
    };

    const handleRefresh = async () => {
        if (refreshing) return;
        setRefreshing(true);
        try { await fetchData(); } finally { setRefreshing(false); }
    };

    // Uscita da un flusso (salvataggio o completamento): si rileggono i dati e si torna alla giornata
    const handleFlowExit = useCallback(() => {
        setFlowOpen(false);
        fetchData();
    }, [fetchData]);

    const openDay = () => {
        if (!day) return;
        setFlowOpen(true);
        setTournamentToOpen(day.id);
    };

    const isCompleted = day?.status === 'completed';
    const hasResults = dayMatches.some(m => m.winner || (m.sets || []).some(s => Number(s.team1) > 0 || Number(s.team2) > 0));
    const subtitle = day
        ? [day.type, formatDayDate(day.date), day.club].filter(Boolean).join(' · ')
        : '';

    let body: React.ReactNode;
    if (!day) {
        body = (
            <Card title={loading ? 'Caricamento…' : 'Giornata non disponibile'}>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                    {loading ? 'Sto caricando la giornata.' : 'La giornata di questa sessione non è più disponibile.'}
                </p>
                {!loading && (
                    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                        <HIGButton variant="tinted" size="large" onClick={handleRefresh} disabled={refreshing}>{refreshing ? 'Aggiornamento…' : 'Aggiorna'}</HIGButton>
                        <HIGButton variant="plain" size="large" onClick={handleExit}>Esci</HIGButton>
                    </div>
                )}
            </Card>
        );
    } else if (isCompleted) {
        body = <SessionSummary day={day} matches={dayMatches} eloHistory={eloHistory} getPlayerById={getPlayerById} onPrint={handlePrint} printing={printing} />;
    } else if (day.type === TournamentType.TorneoASquadre) {
        body = (
            <TeamTournamentMatchdayPage
                sessionMode
                setActivePage={handleFlowExit as any}
                rootTournamentId={day.teamTournamentRootId || null}
                tournamentDayId={day.id}
                onNavigateToTeamTournamentSummary={() => undefined}
                clearNavigationState={() => undefined}
            />
        );
    } else if (day.type === TournamentType.EliminazioneDiretta) {
        body = (
            <div className="space-y-4">
                <Card title="Giornata da completare">
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                        Tocca una partita del tabellone per inserire il risultato. Quando tutte le partite sono giocate, completa la giornata.
                    </p>
                    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                        <HIGButton variant="tinted" size="large" onClick={handlePrint} disabled={printing}>{printing ? 'Preparazione stampa…' : 'Stampa'}</HIGButton>
                        <HIGButton variant="plain" size="large" onClick={handleRefresh} disabled={refreshing}>{refreshing ? 'Aggiornamento…' : 'Aggiorna'}</HIGButton>
                    </div>
                </Card>
                <TpraBracketView tournament={day} matches={dayMatches} />
            </div>
        );
    } else {
        body = (
            <>
                {(
                    <Card title="Giornata da completare">
                        <p className="text-sm text-slate-600 dark:text-slate-300">
                            Inserisci i risultati, calcola le fasi successive e completa la giornata. Puoi interrompere e riprendere in qualsiasi momento: i risultati salvati restano.
                        </p>
                        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                            <HIGButton variant="filled" size="large" onClick={openDay}>
                                {hasResults ? 'Riprendi inserimento' : 'Inserisci risultati'}
                            </HIGButton>
                            <HIGButton variant="tinted" size="large" onClick={handlePrint} disabled={printing}>{printing ? 'Preparazione stampa…' : 'Stampa'}</HIGButton>
                            <HIGButton variant="plain" size="large" onClick={handleRefresh} disabled={refreshing} aria-label="Aggiorna i dati della giornata">{refreshing ? 'Aggiornamento…' : 'Aggiorna'}</HIGButton>
                        </div>
                    </Card>
                )}
                <MatchesPage
                    sessionMode
                    tournamentToOpen={tournamentToOpen}
                    setTournamentToOpen={setTournamentToOpen}
                    onNavigateToTeamTournamentMatchdayResults={() => undefined}
                    setActivePage={handleFlowExit}
                />
            </>
        );
    }

    return (
        <div className="app-viewport-h flex flex-col overflow-hidden bg-app text-slate-900 dark:text-white">
            <header
                className="shrink-0 border-b border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111827]"
                style={{ paddingTop: 'env(safe-area-inset-top)' }}
            >
                <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-2.5">
                    <div className="min-w-0">
                        <h1 className="truncate text-[17px] font-semibold leading-tight">{title}</h1>
                        {subtitle && <p className="truncate text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
                        {clock && !clock.expired && (
                            <p className={`text-xs ${clock.warning ? 'font-semibold text-rose-600 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400'}`}>
                                Scade tra {formatRemaining(clock.remainingMs)}
                            </p>
                        )}
                    </div>
                    <HIGButton variant="plain" size="regular" onClick={handleExit} aria-label="Esci dalla sessione breve">
                        Esci
                    </HIGButton>
                </div>
            </header>
            <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
                <div className="mx-auto max-w-3xl space-y-4 px-4 pt-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}>
                    {body}
                </div>
            </main>
        </div>
    );
};

const ShortSessionApp: React.FC = () => {
    // Tema come il resto dell'app al primo avvio: segue l'impostazione del dispositivo
    useEffect(() => {
        if (!window.matchMedia) return;
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const apply = () => document.documentElement.classList.toggle('dark', mq.matches);
        apply();
        mq.addEventListener('change', apply);
        return () => mq.removeEventListener('change', apply);
    }, []);

    // Le chiamate dirette (fetch) in sessione: 401 → uscita, sola lettura → avviso
    useEffect(() => installSessionFetchGuard(), []);

    // Schermata caricata: la ricarica automatica (file dell'app non più presente) torna disponibile
    useEffect(() => {
        try { sessionStorage.removeItem('padel_elo_session_chunk_reload'); } catch { /* storage non disponibile */ }
    }, []);

    return (
        <PadelStoreProvider bootstrapUrl="/api/session/data">
            <HIGDialogHost />
            <SessionShell />
        </PadelStoreProvider>
    );
};

export default ShortSessionApp;
