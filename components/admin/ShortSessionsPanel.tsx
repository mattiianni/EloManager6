import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Card from '../ui/Card.tsx';
import HIGButton from '../ui/HIGButton.tsx';
import { HIGSegmentedControl } from '../ui/HIGSegmentedControl.tsx';
import { HIGSheet } from '../ui/HIGSheet.tsx';
import { requestHIGConfirmation, showHIGAlert } from '../../utils/higDialogService.ts';
import { getTournamentDisplayName } from '../../utils/tournamentLabels.ts';
import { buildSessionLink } from '../../utils/sessionToken.ts';
import { formatExpiryTime, formatRemaining } from '../../utils/sessionClock.ts';
import { Tournament } from '../../types.ts';

type AdminApi = (url: string, options?: RequestInit) => Promise<any>;

interface EligibleDay extends Tournament {
    workspaceId: string;
    workspaceName: string;
}

interface ActiveSession {
    id: string;
    code: string;
    tournamentId: string;
    workspaceId: string;
    workspaceName: string;
    durationHours: number;
    expiresAt: string;
    lastUsedAt: string | null;
    tournament: Tournament;
}

interface CreatedSession {
    code: string;
    link: string;
    expiresAt: string;
    dayLabel: string;
    workspaceName: string;
}

const DURATIONS = [6, 12, 24] as const;

// Stessi stili degli input della schermata del codice (nessuno stile nuovo)
const INPUT_CLASS = 'h-11 w-full rounded-xl border px-3 outline-none bg-slate-50 dark:bg-white/5 text-slate-900 dark:text-white';
const INPUT_OK = 'border-slate-200 dark:border-white/10 focus:border-[#0055D4] focus:ring-2 focus:ring-[#0055D4]/20';
const ERROR_TEXT = 'text-xs font-semibold text-red-600 dark:text-red-400';

const formatDate = (date: string) => {
    try { return new Date(date).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return ''; }
};

/** "alle 14:30" oppure "domani alle 14:30" quando la scadenza cade in un altro giorno. */
const formatExpiryPhrase = (expiresAt: string | Date, now: number) => {
    const exp = new Date(expiresAt);
    const today = new Date(now);
    const sameDay = exp.toDateString() === today.toDateString();
    const tomorrow = new Date(now + 24 * 3600 * 1000).toDateString() === exp.toDateString();
    const time = formatExpiryTime(exp);
    if (sameDay) return `alle ${time}`;
    if (tomorrow) return `domani alle ${time}`;
    return `il ${exp.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })} alle ${time}`;
};

const copyText = async (text: string) => {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        return false;
    }
};

/**
 * Tab "Sessione breve" del Pannello Admin: codice temporaneo + link legati a UNA giornata.
 * Chi entra vede solo quella giornata e può completarla; l'admin può revocare in ogni momento.
 */
const ShortSessionsPanel: React.FC<{ adminApi: AdminApi }> = ({ adminApi }) => {
    const [days, setDays] = useState<EligibleDay[]>([]);
    const [siblings, setSiblings] = useState<(Tournament & { workspaceId?: string })[]>([]);
    const [sessions, setSessions] = useState<ActiveSession[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [pickerOpen, setPickerOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [selectedDayId, setSelectedDayId] = useState<string | null>(null);
    const [code, setCode] = useState('');
    const [codeError, setCodeError] = useState<string | null>(null);
    const [durationIdx, setDurationIdx] = useState(0);
    const [creating, setCreating] = useState(false);
    const [created, setCreated] = useState<CreatedSession | null>(null);
    const [copyFeedback, setCopyFeedback] = useState('');
    const [now, setNow] = useState(() => Date.now());
    const feedbackTimer = useRef<number | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setLoadError(null);
        try {
            const [eligible, active] = await Promise.all([
                adminApi('/api/admin/short-sessions/eligible-days'),
                adminApi('/api/admin/short-sessions'),
            ]);
            setDays(eligible.days || []);
            setSiblings(eligible.siblings || []);
            setSessions(active.sessions || []);
        } catch (error) {
            setLoadError(error instanceof Error ? error.message : 'Errore di connessione');
        } finally {
            setLoading(false);
        }
    }, [adminApi]);

    useEffect(() => { load(); }, [load]);
    useEffect(() => {
        const id = window.setInterval(() => setNow(Date.now()), 30000);
        return () => {
            window.clearInterval(id);
            if (feedbackTimer.current) window.clearTimeout(feedbackTimer.current);
        };
    }, []);

    // Etichetta standard della giornata (come nel resto dell'app), calcolata nel suo workspace
    const labelFor = useCallback((t: Tournament & { workspaceId?: string }) => {
        const sameWorkspace = siblings.filter(s => s.workspaceId === t.workspaceId);
        return getTournamentDisplayName(t, sameWorkspace.length > 0 ? sameWorkspace : [t]);
    }, [siblings]);

    const selectedDay = days.find(d => d.id === selectedDayId) || null;
    const durationHours = DURATIONS[durationIdx];
    const expiryPreview = formatExpiryPhrase(new Date(now + durationHours * 3600 * 1000), now);

    const groupedDays = useMemo(() => {
        const q = search.trim().toLowerCase();
        const groups = new Map<string, EligibleDay[]>();
        days.forEach(d => {
            const label = labelFor(d);
            const series = d.giornataName || d.name;
            const haystack = `${label} ${series} ${d.workspaceName} ${d.type} ${d.club || ''}`.toLowerCase();
            if (q && !haystack.includes(q)) return;
            const key = `${d.workspaceName} · ${series}`;
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key)!.push(d);
        });
        return Array.from(groups.entries());
    }, [days, search, labelFor]);

    // Le sessioni scadute (non ancora rimosse dal server) non si mostrano
    const visibleSessions = sessions.filter(s => new Date(s.expiresAt).getTime() > now);

    const codeValid = /^\d{6}$/.test(code);
    const canCreate = !!selectedDay && codeValid && !creating;
    const missingHint = !selectedDay && !codeValid
        ? 'Scegli una giornata e inserisci un codice di 6 cifre.'
        : !selectedDay ? 'Scegli una giornata.' : !codeValid ? 'Inserisci un codice di 6 cifre.' : '';

    const openPicker = () => {
        setSearch('');
        setPickerOpen(true);
    };

    const showFeedback = (text: string) => {
        setCopyFeedback('');
        if (feedbackTimer.current) window.clearTimeout(feedbackTimer.current);
        // Svuotare e reimpostare fa ripetere l'annuncio a VoiceOver anche per lo stesso testo
        window.setTimeout(() => setCopyFeedback(text), 50);
        feedbackTimer.current = window.setTimeout(() => setCopyFeedback(''), 3000);
    };

    const handleCreate = async () => {
        if (!selectedDay || !codeValid) return;
        setCreating(true);
        setCodeError(null);
        try {
            const res: { session: { code: string; expiresAt: string }; linkToken: string } = await adminApi('/api/admin/short-sessions', {
                method: 'POST',
                body: JSON.stringify({ code, tournamentId: selectedDay.id, durationHours }),
            });
            setCreated({
                code: res.session.code,
                link: buildSessionLink(window.location.origin, res.linkToken),
                expiresAt: res.session.expiresAt,
                dayLabel: labelFor(selectedDay),
                workspaceName: selectedDay.workspaceName,
            });
            setCode('');
            setSelectedDayId(null);
            setCopyFeedback('');
            await load();
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Errore nella creazione della sessione';
            if (/codice/i.test(message) && /uso/i.test(message)) {
                setCodeError(message);
            } else {
                showHIGAlert(message);
                if (/completata/i.test(message)) load();
            }
        } finally {
            setCreating(false);
        }
    };

    const handleRevoke = async (s: ActiveSession) => {
        const ok = await requestHIGConfirmation(
            'Il codice e il link smettono di funzionare subito e i dispositivi collegati escono. I risultati già salvati restano.',
            { title: `Revocare la sessione ${s.code}?`, confirmLabel: 'Revoca', destructive: true }
        );
        if (!ok) return;
        try {
            await adminApi(`/api/admin/short-sessions/${s.id}`, { method: 'DELETE' });
            await load();
        } catch (error) {
            showHIGAlert(`Errore nella revoca: ${error instanceof Error ? error.message : ''}`);
        }
    };

    const handleCopy = async (text: string, what: string) => {
        showFeedback((await copyText(text)) ? `${what} copiato` : 'Copia non riuscita: seleziona il testo e copialo');
    };

    const handleShare = async () => {
        if (!created) return;
        try {
            await navigator.share({
                title: 'Sessione breve',
                text: `${created.dayLabel} — codice ${created.code} (valido fino ${formatExpiryPhrase(created.expiresAt, Date.now())})`,
                url: created.link,
            });
        } catch (error) {
            // Annullare la condivisione non è un errore
            if ((error as any)?.name !== 'AbortError') showHIGAlert('Condivisione non riuscita: usa "Copia link".');
        }
    };

    const canShare = typeof navigator !== 'undefined' && typeof (navigator as any).share === 'function';
    const sessionDayLabel = (s: ActiveSession) => labelFor({ ...s.tournament, workspaceId: s.workspaceId } as any);

    return (
        <div className="space-y-4">
            <Card title="Nuova sessione breve">
                <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">
                    Chi usa il codice o il link vede solo la giornata scelta e può completarla: risultati, fasi, completamento e stampa.
                </p>

                <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Giornata</div>
                <button
                    type="button"
                    onClick={openPicker}
                    aria-haspopup="dialog"
                    className={`${INPUT_CLASS} ${INPUT_OK} flex min-h-[44px] h-auto items-center justify-between gap-3 py-2 text-left`}
                >
                    <span className="min-w-0">
                        <span className={`block truncate text-base ${selectedDay ? 'font-semibold' : 'text-slate-500 dark:text-slate-400'}`}>
                            {selectedDay ? labelFor(selectedDay) : (loading ? 'Caricamento…' : 'Scegli la giornata')}
                        </span>
                        {selectedDay && (
                            <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                                {selectedDay.workspaceName} · {selectedDay.type} · {formatDate(selectedDay.date)}
                            </span>
                        )}
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-[#0055D4] dark:text-sky-300">{selectedDay ? 'Cambia' : 'Scegli'}</span>
                </button>

                <div className="mt-4">
                    <label htmlFor="short-session-code" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Codice (6 cifre)
                    </label>
                    <input
                        id="short-session-code"
                        type="text"
                        inputMode="numeric"
                        pattern="\d{6}"
                        maxLength={6}
                        autoComplete="off"
                        value={code}
                        onChange={e => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setCodeError(null); }}
                        aria-invalid={!!codeError}
                        aria-describedby={codeError ? 'short-session-code-error' : undefined}
                        className={`${INPUT_CLASS} font-mono text-lg font-bold tracking-wider tabular-nums ${codeError ? 'border-red-500' : INPUT_OK}`}
                        placeholder="000000"
                    />
                    {codeError && <p id="short-session-code-error" role="alert" className={`mt-1.5 ${ERROR_TEXT}`}>{codeError}</p>}
                </div>

                <div className="mt-4">
                    <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Durata</div>
                    <HIGSegmentedControl segments={['6 ore', '12 ore', '24 ore']} selectedIndex={durationIdx} onChange={setDurationIdx} />
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">Scade {expiryPreview}</p>
                </div>

                <div className="mt-5">
                    <HIGButton variant="filled" size="large" onClick={handleCreate} disabled={!canCreate} fullWidth>
                        {creating ? 'Creazione…' : 'Crea sessione'}
                    </HIGButton>
                    {!canCreate && !creating && missingHint && (
                        <p className="mt-1.5 text-center text-xs text-slate-500 dark:text-slate-400">{missingHint}</p>
                    )}
                </div>
            </Card>

            <Card title={loading ? 'Sessioni attive' : `Sessioni attive (${visibleSessions.length})`}>
                {loadError ? (
                    <div>
                        <p role="alert" className={ERROR_TEXT}>Impossibile caricare le sessioni: {loadError}</p>
                        <div className="mt-3">
                            <HIGButton variant="tinted" size="regular" onClick={load}>Riprova</HIGButton>
                        </div>
                    </div>
                ) : visibleSessions.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">{loading ? 'Caricamento…' : 'Nessuna sessione attiva.'}</p>
                ) : (
                    <ul className="divide-y divide-slate-200/70 dark:divide-white/10">
                        {visibleSessions.map(s => {
                            const remaining = new Date(s.expiresAt).getTime() - now;
                            const completed = s.tournament.status === 'completed';
                            return (
                                <li key={s.id} className="flex items-center justify-between gap-3 py-3 min-h-[44px]">
                                    <div className="min-w-0">
                                        <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                            {sessionDayLabel(s)} · {formatDate(s.tournament.date)}
                                        </div>
                                        <div className="truncate text-xs text-slate-600 dark:text-slate-300">
                                            {s.workspaceName} · codice <span className="font-mono font-bold tracking-wider">{s.code}</span> · scade tra {formatRemaining(remaining)}
                                        </div>
                                        <div className={`text-xs font-semibold ${completed ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300'}`}>
                                            {completed ? 'Giornata completata' : (s.lastUsedAt ? 'In uso' : 'Non ancora usata')}
                                        </div>
                                    </div>
                                    <HIGButton variant="destructive" size="regular" onClick={() => handleRevoke(s)} aria-label={`Revoca la sessione ${s.code}`}>
                                        Revoca
                                    </HIGButton>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </Card>

            {/* Scelta della giornata */}
            <HIGSheet
                isOpen={pickerOpen}
                onClose={() => setPickerOpen(false)}
                title="Scegli giornata"
                trailingAction={{ label: 'Fine', onPress: () => setPickerOpen(false), bold: true }}
            >
                <div className="px-4 pb-3">
                    <input
                        type="search"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Cerca giornata, torneo o circolo"
                        aria-label="Cerca giornata"
                        className={`${INPUT_CLASS} ${INPUT_OK} text-base`}
                    />
                </div>
                {loading ? (
                    <p className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">Caricamento…</p>
                ) : groupedDays.length === 0 ? (
                    <p className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                        {days.length === 0 ? 'Nessuna giornata da completare.' : 'Nessuna giornata trovata.'}
                    </p>
                ) : (
                    <div className="space-y-4 px-4 pb-4">
                        {groupedDays.map(([group, list]) => (
                            <section key={group} aria-label={group}>
                                <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{group}</h3>
                                <ul className="divide-y divide-slate-200/70 dark:divide-white/10 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5">
                                    {list.map(d => {
                                        const selected = d.id === selectedDayId;
                                        return (
                                            <li key={d.id}>
                                                <button
                                                    type="button"
                                                    aria-pressed={selected}
                                                    onClick={() => { setSelectedDayId(d.id); setPickerOpen(false); }}
                                                    className="flex w-full min-h-[44px] items-center justify-between gap-3 px-3 py-2.5 text-left"
                                                >
                                                    <span className="min-w-0">
                                                        <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">{labelFor(d)}</span>
                                                        <span className="block truncate text-xs text-slate-600 dark:text-slate-300">
                                                            {[d.type, formatDate(d.date), d.club].filter(Boolean).join(' · ')}
                                                        </span>
                                                    </span>
                                                    {selected && <span aria-hidden="true" className="shrink-0 text-base font-bold text-[#0055D4] dark:text-sky-300">✓</span>}
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </section>
                        ))}
                    </div>
                )}
            </HIGSheet>

            {/* Sessione creata: in un foglio, così su iPhone non finisce fuori schermo */}
            <HIGSheet
                isOpen={!!created}
                onClose={() => setCreated(null)}
                title="Sessione creata"
                trailingAction={{ label: 'Fine', onPress: () => setCreated(null), bold: true }}
            >
                {created && (
                    <div className="px-4 pb-6">
                        <div className="text-center">
                            <span className="sr-only">Codice {created.code.split('').join(' ')}</span>
                            <div aria-hidden="true" className="font-mono text-4xl font-black tracking-wider tabular-nums text-slate-900 dark:text-white">
                                {created.code}
                            </div>
                            <p className="mt-1 text-sm text-slate-700 dark:text-slate-200">{created.dayLabel} · {created.workspaceName}</p>
                            <p className="text-xs text-slate-600 dark:text-slate-300">Valido fino {formatExpiryPhrase(created.expiresAt, now)}</p>
                        </div>
                        <div className="mt-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 px-3 py-2">
                            <p className="select-all break-all text-xs text-slate-700 dark:text-slate-200">{created.link}</p>
                        </div>
                        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                            {canShare && <HIGButton variant="filled" size="large" onClick={handleShare}>Condividi</HIGButton>}
                            <HIGButton variant="tinted" size="large" onClick={() => handleCopy(created.link, 'Link')}>Copia link</HIGButton>
                            <HIGButton variant="tinted" size="large" onClick={() => handleCopy(created.code, 'Codice')}>Copia codice</HIGButton>
                        </div>
                        <p className="mt-2 min-h-[1rem] text-center text-xs font-semibold text-emerald-700 dark:text-emerald-400" aria-live="polite">{copyFeedback}</p>
                        <p className="mt-1 text-center text-xs text-slate-600 dark:text-slate-300">
                            Il link si vede solo ora: copialo o condividilo prima di chiudere. Il codice resta visibile nell'elenco delle sessioni attive.
                        </p>
                    </div>
                )}
            </HIGSheet>
        </div>
    );
};

export default ShortSessionsPanel;
