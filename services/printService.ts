import { RankingEntry, Tournament, TournamentStandingEntry, Match, Player, TournamentType, EloHistoryEntry, TeamTournamentConfig, TeamTournamentTeam, TeamTournamentSchedule, TeamTournamentMatchday, TeamTournamentPlayerEntry, TeamTournamentFixture } from '../types.ts';
import { CustomTournamentFlowConfig, PhaseBlockId, ALL_PHASE_BLOCKS } from '../types/customTournament.ts';
import { calculateTeamTournamentStandings, TeamTournamentStandingRow } from './teamTournamentService.ts';
import { getTournamentDisplayName, getTournamentSeriesKey } from '../utils/tournamentLabels.ts';
import { APP_MONTH, APP_VERSION } from '../constants.ts';
import { buildPlayerEloTimeline, formatLabel, sumPlayerEventEloDelta } from './eloEventsService.ts';
import { BracketNode, generateTpraBracket } from './tpraService.ts';
import { normalizeTournamentRounds } from '../utils/tournamentRounds.ts';
import { showHIGAlert } from '../utils/higDialogService.ts';
import { formatPlayerShortName } from '../utils/format.ts';
import { calculateTournamentLocalElo } from '../utils/tournamentElo.ts';
import { separateTournamentGroups } from '../utils/tournamentGroups.ts';
import { buildQuarterfinalPairings, selectGironiQualifiers } from '../utils/gironiPlayoffs.ts';

import { TournamentRegistry } from '../formats/registry.ts';
import { MAX_KEEP_TOGETHER_ROWS, normalizePrintBlocks, normalizePrintBlocksScript } from './printContract.ts';

export const MANROPE_PRINT_STYLESHEET = 'https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap';

export const escapeHtml = (value: unknown): string => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

export const printableTeamName = (
    players: Array<Pick<Player, 'name' | 'surname'> | undefined>,
    separator = ' & ',
): string => {
    if (players.some(player => !player)) return 'Da definire';
    const names = players.map(player => escapeHtml(`${player!.name || ''} ${player!.surname || ''}`.trim()));
    return names.every(Boolean) ? names.join(escapeHtml(separator)) : 'Da definire';
};

/**
 * Modern SVG vector icons for printouts (Apple HIG style)
 */
export const PDF_ICONS = {
    trophy: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -2px; margin-right: 5px; display: inline-block;"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`,
    box: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -2px; margin-right: 5px; display: inline-block;"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/><path d="M9 3v18"/><path d="M15 3v18"/></svg>`,
    medal: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -2px; margin-right: 5px; display: inline-block;"><path d="M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15"/><circle cx="12" cy="15" r="5"/></svg>`,
    standings: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -2px; margin-right: 5px; display: inline-block;"><path d="M3 3v18h18"/><path d="M7 16v-4"/><path d="M11 16V8"/><path d="M15 16v-6"/><path d="M19 16V4"/></svg>`,
    printer: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -2px; margin-right: 5px; display: inline-block;"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>`,
    zap: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -2px; margin-right: 5px; display: inline-block;"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
    calendar: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -2px; margin-right: 4px; display: inline-block;"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>`,
    calendarClean: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display: block; flex-shrink: 0;"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>`,
    users: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -2px; margin-right: 4px; display: inline-block;"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    target: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -2px; margin-right: 5px; display: inline-block;"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>`,
    chart: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -2px; margin-right: 5px; display: inline-block;"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
};

export const renderPrintDateBadge = (dateStr: string, label = 'Data:'): string => `
    <div style="display: inline-block; height: 24px; line-height: 24px; color: #0055D4; font-size: 11.5px; font-weight: 700; background: #eff6ff; padding: 0 12px; border-radius: 9999px; border: 1px solid #bfdbfe; margin-top: 4px; text-align: center; vertical-align: middle; box-sizing: border-box;">
        ${PDF_ICONS.calendar} ${label ? `${label} ` : ''}${escapeHtml(dateStr)}
    </div>
`;

const normalizedMatchPhase = (match: Match): string => String((match as Match & { phase?: string }).phase || '')
    .trim()
    .toLowerCase()
    .replace(/[-\s]+/g, '_');

export const partitionMatchesByPhase = (matches: Match[]) => {
    const quarterfinals = matches.filter(match => ['quarterfinal', 'quarterfinals'].includes(normalizedMatchPhase(match)));
    const semifinals = matches.filter(match => ['semifinal', 'semifinals'].includes(normalizedMatchPhase(match)));
    const finals = matches.filter(match => ['final', 'finals', 'final_1_2', 'final_3_4', 'finals1st2nd', 'finals3rd4th'].includes(normalizedMatchPhase(match)));
    const phaseIds = new Set([...quarterfinals, ...semifinals, ...finals].map(match => match.id));
    return {
        regular: matches.filter(match => !phaseIds.has(match.id)),
        quarterfinals,
        semifinals,
        finals,
        hasExplicitPhases: phaseIds.size > 0,
    };
};

const manropePrintLink = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="${MANROPE_PRINT_STYLESHEET}" rel="stylesheet">`;

export const waitForPrintFontsScript = `
    (function waitForPrintFonts() {
        if (!document.fonts) return Promise.resolve();
        return Promise.race([
            Promise.all([
                document.fonts.load('400 12px Manrope'),
                document.fonts.load('700 12px Manrope'),
                document.fonts.ready
            ]),
            new Promise(function(resolve) { setTimeout(resolve, 4000); })
        ]);
    })()
`;

const getTournamentTypeDisplayName = (type: TournamentType): string => {
    switch (type) {
        case TournamentType.TorneOtto:
            return "TorneOtto 30'";
        case TournamentType.Americano:
            return "Americano";
        case TournamentType.RoundRobinFinali:
            return "Round Robin + Finali";
        case TournamentType.TorneoLibero:
            return "Torneo Libero";
        case TournamentType.GironiFaseFinale:
            return "Gironi + Fase Finale";
        case TournamentType.BeatTheBox:
            return "Beat the Box";
        case TournamentType.TorneoASquadre:
            return "Torneo a Squadre";
        default:
            return type;
    }
};

type BlankFinalPhaseMatch = { left: string; right: string };

const renderBlankFinalPhaseBlock = (
    title: string,
    icon: string,
    matches: BlankFinalPhaseMatch[],
    palette: { background: string; border: string; color: string },
): string => `
    <div class="blank-final-phase avoid-break">
        <h3 style="font-size: 14px; font-weight: bold; margin: 12px 0 8px; padding: 4px 6px; background: ${palette.background}; border-left: 4px solid ${palette.border}; color: ${palette.color};">
            ${icon} ${title}
        </h3>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 11px;">
            <tbody>
                ${matches.map(match => `
                    <tr style="height: 22px;">
                        <td style="width: 37%; text-align: right; padding: 5px 6px; line-height: 1.3;">
                            <div style="font-size: 9px; color: #666; margin-bottom: 2px;">${match.left}</div>
                            <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 10px; display: inline-block; width: 85%; min-width: 120px; background: #fff;">&nbsp;</span>
                        </td>
                        <td style="text-align: center; width: 26%; padding: 5px 6px; white-space: nowrap;">
                            <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 8px; display: inline-block; background: #fff;">&nbsp;&nbsp;&nbsp;</span>
                            -
                            <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 8px; display: inline-block; background: #fff;">&nbsp;&nbsp;&nbsp;</span>
                        </td>
                        <td style="width: 37%; text-align: left; padding: 5px 6px; line-height: 1.3;">
                            <div style="font-size: 9px; color: #666; margin-bottom: 2px;">${match.right}</div>
                            <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 10px; display: inline-block; width: 85%; min-width: 120px; background: #fff;">&nbsp;</span>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    </div>
`;

const renderBlankFinalPhase = (includeSemifinals: boolean): string => `
    <div class="section-block blank-final-phases" style="margin: 20px 0;">
        ${includeSemifinals ? renderBlankFinalPhaseBlock(
            'FASE FINALE - SEMIFINALI',
            PDF_ICONS.zap,
            [
                { left: '1° Classificato', right: '4° Classificato' },
                { left: '2° Classificato', right: '3° Classificato' },
            ],
            { background: '#eff6ff', border: '#0284c7', color: '#0369a1' },
        ) : ''}
        ${renderBlankFinalPhaseBlock(
            'FASE FINALE - 1°/2° POSTO',
            PDF_ICONS.trophy,
            [{ left: includeSemifinals ? 'Vincitore SF A' : '1° Classificato', right: includeSemifinals ? 'Vincitore SF B' : '2° Classificato' }],
            { background: '#fff3e0', border: '#ff9800', color: '#d97706' },
        )}
        ${renderBlankFinalPhaseBlock(
            'FASE FINALE - 3°/4° POSTO',
            PDF_ICONS.medal,
            [{ left: includeSemifinals ? 'Perdente SF A' : '3° Classificato', right: includeSemifinals ? 'Perdente SF B' : '4° Classificato' }],
            { background: '#e8f5e8', border: '#4caf50', color: '#2e7d32' },
        )}
    </div>
`;

export const getPrintStyles = (fontImport: boolean = false) => `
    ${fontImport ? manropePrintLink : ''}
    <style>
        @media screen {
            body {
                font-family: 'Manrope', sans-serif;
                line-height: 1.5;
                color: #1c1c1e;
                font-size: 11px;
                background-color: #f2f2f7;
                -webkit-text-size-adjust: 100%;
                text-size-adjust: 100%;
            }
            .print-toolbar {
                position: sticky;
                top: 0;
                left: 0;
                right: 0;
                z-index: 9999;
                background: #0055D4;
                color: #ffffff;
                padding: calc(10px + env(safe-area-inset-top, 0px)) 16px 10px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                box-shadow: 0 2px 10px rgba(0, 85, 212, 0.25);
                font-family: 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif;
            }
            .print-toolbar-info {
                font-size: 13px;
                font-weight: 700;
                color: #ffffff;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                margin-right: 12px;
            }
            .print-toolbar-actions {
                display: flex;
                align-items: center;
                gap: 8px;
                flex-shrink: 0;
            }
            .print-btn-primary {
                background: #ffffff;
                color: #0055D4;
                border: none;
                border-radius: 8px;
                padding: 10px 16px;
                min-height: 44px;
                font-size: 13px;
                font-weight: 700;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                gap: 4px;
                box-shadow: 0 1px 3px rgba(0,0,0,0.12);
            }
            .print-btn-secondary {
                background: rgba(255, 255, 255, 0.18);
                color: #ffffff;
                border: 1px solid rgba(255, 255, 255, 0.3);
                border-radius: 8px;
                padding: 10px 14px;
                min-height: 44px;
                font-size: 13px;
                font-weight: 600;
                cursor: pointer;
            }
        }
        @media print {
            body {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
                -webkit-text-size-adjust: 100% !important;
                text-size-adjust: 100% !important;
                font-family: 'Manrope', sans-serif;
                color: #000000;
            }
            .no-print,
            .print-toolbar { display: none !important; }
        }
        .print-page {
            width: 100%;
            max-width: 190mm;
            margin: 0 auto;
        }
        /* Only small, explicitly marked units stay together. Long cards and
           sections must be allowed to continue on the following page. */
        .avoid-break,
        .keep-together,
        .match-row {
            break-inside: avoid;
            page-break-inside: avoid;
        }
        .whitespace-nowrap {
            white-space: nowrap;
        }
        h2,
        h3,
        .section-title {
            break-after: avoid;
            page-break-after: avoid;
        }
        tr, thead, tfoot {
            break-inside: avoid;
            page-break-inside: avoid;
        }
        td {
            white-space: normal;
            overflow-wrap: anywhere;
        }
        th { white-space: nowrap; }
        @media screen {
            .print-page {
                max-width: 1100px;
                margin: 0 auto;
            }
        }
        @media print {
            .print-page {
                max-width: none;
            }
            h2,
            h3,
            .section-title {
                break-after: avoid;
                page-break-after: avoid;
            }
        }
        table {
            width: 100%;
            border-collapse: separate;
            border-spacing: 0;
            margin-top: 8px;
            margin-bottom: 14px;
            font-size: 11px;
            border-radius: 6px;
            overflow: hidden;
            border: 1px solid #cbd5e1;
        }
        th, td {
            border-bottom: 1px solid #e2e8f0;
            border-right: 1px solid #e2e8f0;
            padding: 4px 6px;
            text-align: left;
            vertical-align: middle;
            line-height: 16px;
            height: 24px;
            color: #0f172a;
            box-sizing: border-box;
        }
        th:last-child, td:last-child { border-right: none; }
        tr:last-child td { border-bottom: none; }
        th {
            background-color: #f1f5f9;
            font-weight: 700;
            color: #0f172a;
            text-transform: uppercase;
            font-size: 9.5px;
            letter-spacing: 0.04em;
        }
        h1, h2, h3 { color: #0f172a; margin: 0; padding: 0; font-family: 'Manrope', sans-serif; }
        h1 { font-size: 22px; margin-bottom: 6px; font-weight: 800; letter-spacing: -0.02em; }
        h2 { font-size: 15px; margin-bottom: 6px; font-weight: 700; letter-spacing: -0.01em; color: #0284c7; }
        h3 {
            font-size: 13px;
            margin-top: 14px;
            margin-bottom: 6px;
            padding-bottom: 4px;
            border-bottom: 1px solid #cbd5e1;
            font-weight: 700;
        }
        .delta-positive { color: #16a34a !important; font-weight: 700; }
        .delta-negative { color: #dc2626 !important; font-weight: 700; }
        .player-name-cell { vertical-align: middle; font-weight: 600; line-height: 16px; }
        .score-box {
            display: inline-block;
            height: 20px;
            line-height: 20px;
            padding: 0 8px;
            background-color: #0284c7;
            border-radius: 4px;
            margin: 0 2px;
            font-weight: 800;
            font-size: 11px;
            color: #ffffff;
            text-align: center;
            vertical-align: middle;
            box-sizing: border-box;
        }
        .score-box-blank {
            display: inline-block !important;
            width: 28px !important;
            height: 20px !important;
            line-height: 20px !important;
            border: 1.5px solid #cbd5e1 !important;
            border-radius: 4px !important;
            background: #ffffff !important;
            background-color: #ffffff !important;
            color: transparent !important;
            text-align: center !important;
            vertical-align: middle !important;
            box-sizing: border-box !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
        }
    </style>
`;

// Detect iOS devices

export const formatScoreBoxes = (sets: any[], isScheduled: boolean = false) => {
    const blankBox = '<span class="score-box-blank" style="border: 1px solid #cbd5e1; border-radius: 4px; width: 28px; height: 20px; line-height: 20px; display: inline-block; text-align: center; font-size: 11px; color: #94a3b8; background: #f8fafc; vertical-align: middle; box-sizing: border-box;">&nbsp;&nbsp;&nbsp;</span>';
    const separator = '<span style="display: inline-block; color: #94a3b8; font-weight: bold; margin: 0 4px; vertical-align: middle; line-height: 20px;">-</span>';

    if (isScheduled || !sets || sets.length === 0) return `${blankBox} ${separator} ${blankBox}`;

    const isBlank = sets.every((s: any) => Number(s?.team1 || 0) === 0 && Number(s?.team2 || 0) === 0);
    if (isBlank) return `${blankBox} ${separator} ${blankBox}`;

    return sets.map((s: any) =>
        `<span class="score-box" style="background-color: #0284c7; color: #ffffff; height: 20px; line-height: 20px; padding: 0 8px; border-radius: 4px; font-weight: 800; font-size: 11px; display: inline-block; text-align: center; margin: 0 2px; vertical-align: middle; box-sizing: border-box;">${s.team1}-${s.team2}</span>`
    ).join('');
};

export const isIOS = (): boolean => {
    if (typeof navigator === 'undefined') return false;
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
           (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
};

export const isIPhone = (): boolean => {
    if (typeof navigator === 'undefined') return false;
    return /iPhone|iPod/.test(navigator.userAgent);
};

export const isIPhoneStandalone = (): boolean => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
    const iPhone = isIPhone();
    const standalone = Boolean(
        (navigator as any).standalone === true ||
        (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches)
    );
    return iPhone && standalone;
};

/** iPhone o iPad con l'app aggiunta alla schermata Home (PWA standalone). */
export const isIOSStandalone = (): boolean => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
    const standalone = Boolean(
        (navigator as any).standalone === true ||
        (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches)
    );
    return isIOS() && standalone;
};

/**
 * Normalizza il contenuto HTML per la stampa estraendo body e stili se il frammento fornito
 * include già tag <html>, <head> o <body>, evitando doppi documenti annidati.
 */
export const extractPrintBodyAndStyles = (content: string): { body: string; styles: string } => {
    let styles = '';
    const styleRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi;
    let match: RegExpExecArray | null;
    while ((match = styleRegex.exec(content)) !== null) {
        styles += '\n' + match[1];
    }

    const bodyMatch = content.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    let body = bodyMatch ? bodyMatch[1] : content.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');

    // Rimuove eventuali dichiarazioni DOCTYPE o tag html/head/body residui
    body = body
        .replace(/<!DOCTYPE[^>]*>/gi, '')
        .replace(/<\/?html[^>]*>/gi, '')
        .replace(/<head[^>]*>[\s\S]*?<\/head>/gi, '')
        .trim();

    return { body, styles };
};

/**
 * Estrae le regole @page top-level per evitare che vengano annidate dentro @media print
 * (sintassi non supportata da Safari/WebKit che causerebbe lo scarto dell'intero blocco di stile).
 */
const hoistTopLevelPageRules = (css: string): { pageRules: string; rest: string } => {
    let depth = 0;
    let pageRules = '';
    let rest = '';
    let i = 0;
    while (i < css.length) {
        const ch = css[i];
        if (depth === 0 && css.startsWith('@page', i)) {
            const open = css.indexOf('{', i);
            if (open !== -1) {
                let d = 1;
                let j = open + 1;
                while (j < css.length && d > 0) {
                    if (css[j] === '{') d++;
                    else if (css[j] === '}') d--;
                    j++;
                }
                if (d === 0) {
                    pageRules += css.slice(i, j) + '\n';
                    i = j;
                    continue;
                }
            }
        }
        if (ch === '{') depth++;
        else if (ch === '}') depth = Math.max(0, depth - 1);
        rest += ch;
        i++;
    }
    return { pageRules, rest };
};

/**
 * STAMPA SU iOS / iPadOS (sistema provato delle versioni 6.12.2 e 6.12.8):
 * Chiama window.print() direttamente nel documento attivo 150ms dopo il tap.
 * Questo scatena DIRETTAMENTE il foglio modale nativo AirPrint (UIPrintInteractionController)
 * con miniature a sinistra e opzioni a destra su iPad, senza aprire pagine HTML o schede vuote in Safari.
 * Pulizia del DOM su afterprint (con timeout di sicurezza a 120s).
 */
/**
 * Dopo una stampa nativa in PWA, WebKit può lasciare la pagina impaginata alla larghezza del foglio.
 * Riassegnare il viewport e notificare un resize forza il ricalcolo del layout a schermo.
 */
const restoreScreenLayoutAfterPrint = () => {
    try {
        const viewport = document.querySelector('meta[name="viewport"]');
        if (viewport) {
            const content = viewport.getAttribute('content') || '';
            viewport.setAttribute('content', content + ' ');
            requestAnimationFrame(() => viewport.setAttribute('content', content));
        }
        window.dispatchEvent(new Event('resize'));
    } catch (e) {
        console.error('restoreScreenLayoutAfterPrint error:', e);
    }
};

export const printInWindow = (title: string, content: string, pageStyles = ""): boolean => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    try {
        const existingRoot = document.getElementById('padel-print-root');
        if (existingRoot) existingRoot.remove();
        const existingStyle = document.getElementById('padel-print-style');
        if (existingStyle) existingStyle.remove();

        const { body: rawContent, styles: extractedStyles } = extractPrintBodyAndStyles(content);
        const cleanContent = rawContent.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');

        const basePrintCss = getPrintStyles(false).replace(/<style>/g, '').replace(/<\/style>/g, '');

        const hoistedPageStyles = hoistTopLevelPageRules(pageStyles);
        const hoistedExtracted = hoistTopLevelPageRules(extractedStyles);

        const styleEl = document.createElement('style');
        styleEl.id = 'padel-print-style';
        styleEl.textContent = `
            @page {
                size: A4;
                margin: 12mm 10mm;
            }
            ${hoistedPageStyles.pageRules}
            ${hoistedExtracted.pageRules}
            #padel-print-root {
                display: none !important;
            }
            @media print {
                html {
                    height: auto !important;
                    min-height: 0 !important;
                    overflow: visible !important;
                }
                #root {
                    display: none !important;
                }
                html, body {
                    width: 100% !important;
                    height: auto !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    background: #ffffff !important;
                    color: #000000 !important;
                    overflow: visible !important;
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                    font-family: 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif !important;
                }
                body > *:not(#padel-print-root) {
                    display: none !important;
                }
                #padel-print-root {
                    display: block !important;
                    position: static !important;
                    width: 100% !important;
                    height: auto !important;
                    background: #ffffff !important;
                    color: #000000 !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    overflow: visible !important;
                }
                ${basePrintCss}
                ${hoistedPageStyles.rest}
                ${hoistedExtracted.rest}
            }
        `;

        const printRoot = document.createElement('div');
        printRoot.id = 'padel-print-root';
        printRoot.innerHTML = cleanContent;

        document.head.appendChild(styleEl);
        document.body.appendChild(printRoot);

        // Regola 2 del contratto di stampa: i blocchi lunghi scorrono, le righe restano intere.
        normalizePrintBlocks(printRoot, MAX_KEEP_TOGETHER_ROWS);

        const originalTitle = document.title;
        if (title) {
            document.title = title;
        }

        let cleanedUp = false;
        const cleanup = () => {
            if (cleanedUp) return;
            cleanedUp = true;
            try {
                document.title = originalTitle;
                const r = document.getElementById('padel-print-root');
                if (r) r.remove();
                const st = document.getElementById('padel-print-style');
                if (st) st.remove();
                window.removeEventListener('afterprint', cleanup);
            } catch (e) {
                console.error('Print cleanup error:', e);
            }
        };

        if (isIOSStandalone()) {
            // PWA installata: window.print() ritorna subito e `afterprint` può arrivare PRIMA che iOS
            // impagini l'anteprima (che viene rigenerata a ogni cambio di opzioni o zoom). Rimuovere qui
            // il documento farebbe stampare la schermata dell'app. Nodo e stile restano quindi nel DOM
            // (a schermo sono invisibili) fino al primo tocco dell'utente dopo la chiusura del foglio.
            const startedAt = Date.now();
            const onUserReturn = () => {
                if (Date.now() - startedAt < 1000) return;
                document.removeEventListener('pointerdown', onUserReturn, true);
                cleanup();
                restoreScreenLayoutAfterPrint();
            };
            if (typeof document.addEventListener === 'function') {
                document.addEventListener('pointerdown', onUserReturn, true);
            }
            setTimeout(cleanup, 600000);
        } else {
            window.addEventListener('afterprint', cleanup);
            setTimeout(cleanup, 120000);
        }

        // Su iOS WebKit, window.print() DEVE essere invocato in modo rigorosamente SINCRONO
        // nel contesto dell'evento click/tap dell'utente.
        // Qualsiasi setTimeout (anche di pochi ms) distrugge la "user activation" e WebKit scarta silenziosamente la chiamata.
        void printRoot.offsetHeight;
        try {
            window.print();
        } catch (err) {
            console.error('window.print error:', err);
            cleanup();
            showHIGAlert('Impossibile avviare la stampa su iOS.');
        }

        return true;
    } catch (error) {
        console.error('printInWindow error:', error);
        showHIGAlert('Errore durante la preparazione della stampa.');
        return false;
    }
};

export type IOSPrintMode = 'pdf' | 'native' | 'blob';
export const IOS_PRINT_MODE_KEY = 'padel-print-native';

/**
 * Metodo di stampa usato da iPhone e iPad quando l'app è aggiunta alla Home (PWA standalone).
 * Si sceglie da Pannello Admin → "Diagnostica stampa iOS" (o da console con localStorage):
 *   (assente)  'pdf'    → PDF + foglio di condivisione (default, services/iosPdfPrint.ts).
 *                         Non usa window.print(): il documento dell'app non viene mai toccato.
 *   '1'        'native' → window.print() dentro l'app (printInWindow)
 *   'blob'     'blob'   → pagina Blob con auto-stampa: il metodo della 6.10.4 (ottobre 2026)
 * In Safari (app NON installata) la stampa resta sempre quella nativa: questa scelta non si applica.
 */
export const getIOSPrintMode = (): IOSPrintMode => {
    try {
        const value = typeof localStorage !== 'undefined' ? localStorage.getItem(IOS_PRINT_MODE_KEY) : null;
        return value === '1' ? 'native' : value === 'blob' ? 'blob' : 'pdf';
    } catch {
        return 'pdf';
    }
};

export const setIOSPrintMode = (mode: IOSPrintMode): void => {
    try {
        if (mode === 'pdf') localStorage.removeItem(IOS_PRINT_MODE_KEY);
        else localStorage.setItem(IOS_PRINT_MODE_KEY, mode === 'native' ? '1' : 'blob');
    } catch { /* storage non disponibile */ }
};

/**
 * Metodo di stampa iOS della 6.10.4: il tap apre in modo sincrono una pagina da Blob URL con il
 * documento; la pagina lancia window.print() al caricamento. In più rispetto alla 6.10.4 c'è la
 * barra con il pulsante "Stampa / Salva PDF": se iOS rifiuta l'auto-stampa (nessun gesto utente
 * nella nuova pagina), il tocco sul pulsante è un gesto valido.
 */
export const printViaBlobPage = (title: string, content: string, pageStyles = ""): boolean => {
    try {
        const { body: cleanBody, styles: extractedStyles } = extractPrintBodyAndStyles(content);
        const html = `
            <!DOCTYPE html>
            <html lang="it">
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=1024, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
                <title>${escapeHtml(title)}</title>
                <style>@page { size: A4; margin: 12mm 10mm; } ${pageStyles} ${extractedStyles}</style>
                ${getPrintStyles(true)}
            </head>
            <body>
                <div class="print-toolbar no-print">
                    <div class="print-toolbar-info"><strong>${escapeHtml(title)}</strong></div>
                    <div class="print-toolbar-actions">
                        <button type="button" onclick="window.print()" class="print-btn-primary">${PDF_ICONS.printer} Stampa / Salva PDF</button>
                        <button type="button" onclick="window.close()" class="print-btn-secondary">Chiudi</button>
                    </div>
                </div>
                ${cleanBody.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, (whole, code) => (/\.print\s*\(|triggerAutoPrint/.test(code) ? '' : whole))}
                <script>
                    window.addEventListener('load', function() {
                        try { ${normalizePrintBlocksScript} } catch (e) { console.error('normalizePrintBlocks error:', e); }
                        ${waitForPrintFontsScript}.finally(function() {
                            setTimeout(function() {
                                try { window.print(); } catch(e) { console.error('Print error:', e); }
                            }, 300);
                        });
                    });
                <\/script>
            </body>
            </html>
        `;
        const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
        const printWindow = window.open(url, '_blank');
        if (!printWindow) {
            URL.revokeObjectURL(url);
            showHIGAlert('Impossibile aprire la pagina di stampa. Verifica che i popup non siano bloccati.');
            return false;
        }
        setTimeout(() => URL.revokeObjectURL(url), 120000);
        return true;
    } catch (error) {
        console.error('printViaBlobPage error:', error);
        showHIGAlert('Errore durante la stampa.');
        return false;
    }
};

/**
 * Costruisce il documento HTML completo usato per generare il PDF su iPhone standalone.
 * Struttura e ordine degli stili sono IDENTICI a quelli della finestra di stampa desktop
 * (openPrintWindow): stesso HTML → stessa cascata CSS → stesso layout.
 * Vengono rimossi solo la toolbar e gli script di auto-stampa.
 */
export const buildPdfCaptureDocument = (title: string, content: string, pageStyles = ""): string => {
    const { body, styles: extractedStyles } = extractPrintBodyAndStyles(content);
    const cleanBody = body.replace(
        /<script\b[^>]*>([\s\S]*?)<\/script>/gi,
        (whole, code) => (/\.print\s*\(|triggerAutoPrint/.test(code) ? '' : whole),
    );
    return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>@page { size: A4; margin: 12mm 10mm; } ${pageStyles} ${extractedStyles}</style>
${getPrintStyles(true)}
</head>
<body>
${cleanBody}
</body>
</html>`;
};

// Stampa per iPhone e iPad in modalità Standalone (PWA installata sulla Home).
// Nel contenitore Web App window.print() è inaffidabile (iPhone: non apre AirPrint; iPad: stampa la
// schermata dell'app e lascia l'interfaccia in layout di stampa): generiamo un vero PDF
// e lo consegniamo al foglio di condivisione di iOS, che contiene l'azione "Stampa".
// Tutta la pipeline (iframe isolato, impaginazione, rasterizzazione, condivisione) vive in
// services/iosPdfPrint.ts ed è caricata solo quando serve.
export const printViaPdfShareForIPhone = async (title: string, content: string, pageStyles = ""): Promise<boolean> => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    try {
        const { printHtmlDocumentAsPdf } = await import('./iosPdfPrint.ts');
        return await printHtmlDocumentAsPdf({
            title,
            html: buildPdfCaptureDocument(title, content, pageStyles),
            onError: message => showHIGAlert(message),
            normalizeBlocks: root => { normalizePrintBlocks(root, MAX_KEEP_TOGETHER_ROWS); },
        });
    } catch (error) {
        console.error('printViaPdfShareForIPhone error:', error);
        showHIGAlert('Errore durante la preparazione del documento per la stampa.');
        return false;
    }
};

// Fallback printing for iframes/blobs: su iPhone PWA genera PDF AirPrint, su iPad/iOS usa printInWindow
const printViaIframe = (htmlContent: string, title = 'Stampa'): boolean => {
    if (isIOSStandalone()) {
        const mode = getIOSPrintMode();
        if (mode === 'blob') return printViaBlobPage(title, htmlContent);
        if (mode === 'pdf') {
            printViaPdfShareForIPhone(title, htmlContent);
            return true;
        }
    }
    if (isIOS()) {
        return printInWindow(title, htmlContent);
    }
    try {
        const { body: cleanBody, styles: extractedStyles } = extractPrintBodyAndStyles(htmlContent);
        const fullHtml = `
            <!DOCTYPE html>
            <html lang="it">
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=1024, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
                <title>${escapeHtml(title)}</title>
                <style>@page { size: A4; margin: 12mm 10mm; } ${extractedStyles}</style>
                ${getPrintStyles(true)}
            </head>
            <body>
                ${cleanBody}
                <script>
                    function triggerAutoPrint() {
                        try { ${normalizePrintBlocksScript} } catch (e) { console.error('normalizePrintBlocks error:', e); }
                        ${waitForPrintFontsScript}.finally(function() {
                            setTimeout(function() {
                                try { window.print(); } catch(e) { console.error('Print error:', e); }
                            }, 200);
                        });
                    }
                    if (document.readyState === 'complete') {
                        triggerAutoPrint();
                    } else {
                        window.addEventListener('load', triggerAutoPrint);
                    }
                <\/script>
            </body>
            </html>
        `;

        const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const printWindow = window.open(url, '_blank');

        if (!printWindow) {
            URL.revokeObjectURL(url);
            showHIGAlert('Impossibile aprire la finestra di stampa. Verifica che i popup non siano bloccati.');
            return false;
        }

        setTimeout(() => URL.revokeObjectURL(url), 120000);
        return true;
    } catch (error) {
        console.error('Error printing:', error);
        showHIGAlert('Errore durante la stampa.');
        return false;
    }
};

export const openPrintWindow = (title: string, content: string, pageStyles = "", existingWindow?: Window | null): boolean => {
    try {
        // Su iPhone PWA (Home Screen standalone), WebKit non gestisce UIPrintInteractionController:
        // generiamo il PDF (application/pdf) e usiamo la Web Share API nativa con opzione AirPrint.
        if (isIOSStandalone()) {
            const mode = getIOSPrintMode();
            if (mode !== 'native') {
                if (existingWindow) {
                    try { existingWindow.close(); } catch(e) {}
                }
                if (mode === 'blob') return printViaBlobPage(title, content, pageStyles);
                printViaPdfShareForIPhone(title, content, pageStyles);
                return true;
            }
        }

        const iOS = isIOS();

        if (iOS) {
            if (existingWindow) {
                try {
                    existingWindow.close();
                } catch (e) {
                    // ignore
                }
            }
            return printInWindow(title, content, pageStyles);
        }

        const { body: cleanBody, styles: extractedStyles } = extractPrintBodyAndStyles(content);

        const toolbarHtml = `
            <div class="print-toolbar no-print">
                <div class="print-toolbar-info"><strong>${escapeHtml(title)}</strong></div>
                <div class="print-toolbar-actions">
                    <button type="button" onclick="window.print()" class="print-btn-primary">${PDF_ICONS.printer} Stampa / Salva PDF</button>
                    <button type="button" onclick="window.close()" class="print-btn-secondary">Chiudi</button>
                </div>
            </div>
        `;

        const fullHtml = `
            <!DOCTYPE html>
            <html lang="it">
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=1024, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
                <title>${escapeHtml(title)}</title>
                <style>@page { size: A4; margin: 12mm 10mm; } ${pageStyles} ${extractedStyles}</style>
                ${getPrintStyles(true)}
            </head>
            <body>
                ${toolbarHtml}
                ${cleanBody}
                <script>
                    function triggerAutoPrint() {
                        try { ${normalizePrintBlocksScript} } catch (e) { console.error('normalizePrintBlocks error:', e); }
                        ${waitForPrintFontsScript}.finally(function() {
                            setTimeout(function() {
                                try {
                                    window.print();
                                    setTimeout(function() { window.close(); }, 100);
                                } catch(e) {
                                    console.error('Print error:', e);
                                    window.close();
                                }
                            }, 150);
                        });
                    }
                    if (document.readyState === 'complete') {
                        triggerAutoPrint();
                    } else {
                        window.addEventListener('load', triggerAutoPrint);
                    }
                <\/script>
            </body>
            </html>
        `;

        if (existingWindow) {
            existingWindow.document.open();
            existingWindow.document.write(fullHtml);
            existingWindow.document.close();
            return true;
        }

        // Desktop/Android: document.write in new window
        const printWindow = window.open('', '_blank');
        if (!printWindow) {
            showHIGAlert('Impossibile aprire la finestra di stampa. Verifica che i popup non siano bloccati.');
            return false;
        }
        printWindow.document.write(fullHtml);
        printWindow.document.close();
        return true;
    } catch (error) {
        console.error('Error opening print window:', error);
        showHIGAlert('Errore durante l\'apertura della finestra di stampa.');
        return false;
    }
};

export const printChart = (chartContainerId: string): boolean => {
    const chartContainer = document.getElementById(chartContainerId);
    if (!chartContainer) {
        console.error('Chart container not found');
        return false;
    }
    const chartHtml = chartContainer.innerHTML;
    console.log('🎯 Printing ELO History Chart with HTML length:', chartHtml.length);

    const pageStyles = `
        @page {
            size: A4 landscape;
            margin: 7.5mm;
        }
        @media print {
            @page {
                size: A4 landscape;
                margin: 7.5mm;
            }
            body {
                font-size: 8px;
                width: 100%;
                height: 100%;
                margin: 0;
                padding: 0;
            }
            h1 {
                font-size: 22px;
                margin: 0 0 5px 0;
            }
            #elo-chart-container {
                width: 100% !important;
                height: calc(100vh - 80px) !important;
                min-height: 160mm !important;
            }
            #elo-chart-container .recharts-responsive-container {
                width: 100% !important;
                height: 100% !important;
            }
            #elo-chart-container svg {
                width: 100% !important;
                height: 100% !important;
                overflow: visible !important;
            }
            /* Nasconde la legenda di Recharts nel PDF */
            #elo-chart-container .recharts-legend-wrapper {
                display: none !important;
            }
            /* Stile per la legenda personalizzata */
            .print-only table {
                border: none !important;
                margin: 5px 0 !important;
                width: 100% !important;
            }
            .print-only td {
                border: none !important;
                padding: 4px 8px !important;
                vertical-align: middle !important;
            }
            .print-only span {
                font-size: 11px !important;
                font-weight: bold !important;
            }
        }
        body {
            font-size: 8px;
        }
        h1 {
            font-size: 16px;
            margin: 0 0 5px 0;
        }
        /* Ensure chart fills available space on screen too */
        #elo-chart-container {
            width: 100%;
            min-height: 160mm;
        }
        #elo-chart-container .recharts-responsive-container {
            width: 100% !important;
            height: 100% !important;
        }
    `;

    const svgFixScript = `
        <script>
            (function() {
                var container = document.getElementById('${chartContainerId}');
                if (container) {
                    var svg = container.querySelector('svg.recharts-surface');
                    if (svg) {
                        var origW = svg.getAttribute('width');
                        var origH = svg.getAttribute('height');
                        if (origW && origH) {
                            svg.setAttribute('viewBox', '0 0 ' + origW + ' ' + origH);
                            svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
                            svg.removeAttribute('width');
                            svg.removeAttribute('height');
                            svg.style.width = '100%';
                            svg.style.height = '100%';
                        }
                    }
                    var wrapper = container.querySelector('.recharts-wrapper');
                    if (wrapper) {
                        wrapper.style.width = '100%';
                        wrapper.style.height = '100%';
                    }
                    container.style.width = '100%';
                    container.style.height = 'calc(100vh - 80px)';
                    container.style.minHeight = '160mm';
                }
            })();
        </script>
    `;

    const fullHtml = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta name="viewport" content="width=1024, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
            <title>Grafico Andamento Storico ELO</title>
            ${getPrintStyles(true)}
            <style>${pageStyles}</style>
        </head>
        <body>
            <h1>Grafico Andamento Storico ELO</h1>
            <div id="${chartContainerId}">
                ${chartHtml}
            </div>
            ${svgFixScript}
            <script>
                setTimeout(() => {
                    try {
                        window.print();
                        setTimeout(() => window.close(), 100);
                    } catch (e) {
                        console.error('Print error:', e);
                        window.close();
                    }
                }, 500);
            </script>
        </body>
        </html>
    `;

    // iOS / iPadOS: pagina Blob con auto-stampa (sistema 6.10.4)
    if (isIOS()) {
        return printViaIframe(fullHtml, 'Grafico ELO');
    }

    // Desktop/Android: use window.open
    try {
        const printWindow = window.open('', '_blank');

        if (!printWindow) {
            showHIGAlert('Per favore, abilita i popup del browser per stampare il PDF.');
            return false;
        }

        printWindow.document.write(fullHtml);
        printWindow.document.close();
        return true;
    } catch (error) {
        console.error('Error opening print window:', error);
        showHIGAlert('Errore durante l\'apertura della finestra di stampa.');
        return false;
    }
};

const PRINT_COLORS = ['#38bdf8', '#818cf8', '#f87171', '#fbbf24', '#4ade80', '#a78bfa', '#f472b6', '#2dd4bf'];

export const printEloChart = (
    chartData: { eventIndex: number; sourceLabel?: string; [playerId: string]: any }[],
    playerIds: string[],
    players: Player[],
): boolean => {
    if (chartData.length < 2 || playerIds.length === 0) return false;

    const colors = PRINT_COLORS;
    const svgWidth = 1000;
    const svgHeight = 630;
    const pad = { top: 20, right: 120, bottom: 45, left: 65 };
    const plotW = svgWidth - pad.left - pad.right;
    const plotH = svgHeight - pad.top - pad.bottom;

    // Y domain
    let yMin = Infinity, yMax = -Infinity;
    chartData.forEach(d => {
        playerIds.forEach(pid => {
            const v = d[pid];
            if (v !== undefined && v !== null) {
                if (v < yMin) yMin = v;
                if (v > yMax) yMax = v;
            }
        });
    });
    const yPadding = Math.max((yMax - yMin) * 0.1, 10);
    yMin = Math.floor(yMin - yPadding);
    yMax = Math.ceil(yMax + yPadding);
    const yRange = yMax - yMin || 1;

    // X domain
    const xMin = chartData[0].eventIndex;
    const xMax = chartData[chartData.length - 1].eventIndex;
    const xRange = xMax - xMin || 1;

    const toX = (idx: number) => pad.left + ((idx - xMin) / xRange) * plotW;
    const toY = (elo: number) => pad.top + plotH - ((elo - yMin) / yRange) * plotH;

    let svg = '';

    // Horizontal grid lines + Y labels
    const numYTicks = 8;
    for (let i = 0; i <= numYTicks; i++) {
        const val = yMin + (yRange * i / numYTicks);
        const y = toY(val);
        svg += `<line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${svgWidth - pad.right}" y2="${y.toFixed(1)}" stroke="#e0e0e0" stroke-dasharray="4,3"/>`;
        svg += `<text x="${pad.left - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#666" font-size="11" font-family="Manrope">${Number(val).toFixed(2)}</text>`;
    }

    // Vertical grid lines + X labels
    const maxLabels = 30;
    const step = chartData.length > maxLabels ? Math.ceil(chartData.length / maxLabels) : 1;
    chartData.forEach((d, i) => {
        const x = toX(d.eventIndex);
        svg += `<line x1="${x.toFixed(1)}" y1="${pad.top}" x2="${x.toFixed(1)}" y2="${svgHeight - pad.bottom}" stroke="#e0e0e0" stroke-dasharray="4,3"/>`;
        if (i % step === 0 || i === chartData.length - 1) {
            const defaultLabel = d.eventIndex >= 0 ? `G${d.eventIndex + 1}` : 'Start';
            const label = d.sourceLabel || defaultLabel;
            svg += `<text x="${x.toFixed(1)}" y="${svgHeight - pad.bottom + 16}" text-anchor="middle" fill="#666" font-size="10" font-family="Manrope">${label}</text>`;
        }
    });

    // Helper: monotone cubic spline (Catmull-Rom → cubic bezier path)
    const toSmoothPath = (pts: { x: number; y: number }[]): string => {
        if (pts.length < 2) return '';
        if (pts.length === 2) return `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)} L${pts[1].x.toFixed(1)},${pts[1].y.toFixed(1)}`;
        let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
        for (let i = 0; i < pts.length - 1; i++) {
            const p0 = pts[Math.max(0, i - 1)];
            const p1 = pts[i];
            const p2 = pts[i + 1];
            const p3 = pts[Math.min(pts.length - 1, i + 2)];
            const cp1x = p1.x + (p2.x - p0.x) / 6;
            const cp1y = p1.y + (p2.y - p0.y) / 6;
            const cp2x = p2.x - (p3.x - p1.x) / 6;
            const cp2y = p2.y - (p3.y - p1.y) / 6;
            d += ` C${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
        }
        return d;
    };

    // Player lines (smooth curves)
    playerIds.forEach((pid, idx) => {
        const color = colors[idx % colors.length];
        const validPoints = chartData.filter(d => d[pid] !== undefined && d[pid] !== null);
        if (validPoints.length === 0) return;

        const pts = validPoints.map(d => ({ x: toX(d.eventIndex), y: toY(d[pid]) }));
        const pathD = toSmoothPath(pts);
        svg += `<path d="${pathD}" fill="none" stroke="${color}" stroke-width="2"/>`;

        // Dots
        pts.forEach(p => {
            svg += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="${color}"/>`;
        });

        // End label: "ELO - Cognome"
        if (validPoints.length > 0) {
            const last = validPoints[validPoints.length - 1];
            const lastPt = pts[pts.length - 1];
            const player = players.find(p => p.id === pid);
            const surname = player ? player.surname : '';
            svg += `<text x="${(lastPt.x + 6).toFixed(1)}" y="${(lastPt.y + 4).toFixed(1)}" fill="${color}" font-size="9" font-weight="bold" font-family="Manrope">${Number(last[pid]).toFixed(2)} - ${surname}</text>`;
        }
    });

    // Axes
    svg += `<line x1="${pad.left}" y1="${pad.top}" x2="${pad.left}" y2="${svgHeight - pad.bottom}" stroke="#888" stroke-width="1"/>`;
    svg += `<line x1="${pad.left}" y1="${svgHeight - pad.bottom}" x2="${svgWidth - pad.right}" y2="${svgHeight - pad.bottom}" stroke="#888" stroke-width="1"/>`;

    const fullSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgWidth} ${svgHeight}" style="width:100%;height:auto;display:block;">${svg}</svg>`;

    const content = `
        <div id="landscape-content">
            <h1 style="text-align:center;font-size:16px;margin:0 0 6px 0;color:#333;font-family:'Manrope',sans-serif;">Grafico Andamento Storico ELO</h1>
            ${fullSvg}
        </div>
    `;

    const fullHtml = `<!DOCTYPE html><html>
<head>
    <meta name="viewport" content="width=1024, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>Grafico Andamento Storico ELO</title>
    <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;700&display=swap" rel="stylesheet">
    <style>
        @page { size: A4 landscape; margin: 18mm 20mm; }
        body {
            font-family: 'Manrope', sans-serif;
            margin: 0; padding: 0;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
        }
        @media print and (orientation: portrait) {
            @page { margin: 0; }
            body { margin: 0; padding: 0; overflow: hidden; }
            #landscape-content {
                transform-origin: top left;
                transform: rotate(-90deg) translateX(-100%);
                width: 267mm;
                padding: 15mm;
                box-sizing: border-box;
                position: absolute;
                top: 0; left: 0;
            }
        }
    </style>
</head><body>
    ${content}
</body></html>`;

    // iOS / iPadOS: pagina Blob con auto-stampa (sistema 6.10.4)
    if (isIOS()) {
        return printViaIframe(fullHtml, 'Grafico ELO');
    }

    // Desktop/Android: use window.open
    try {
        const printWindow = window.open('', '_blank');
        if (!printWindow) {
            showHIGAlert('Impossibile aprire la finestra di stampa. Verifica che i popup non siano bloccati.');
            return false;
        }

        printWindow.document.write(fullHtml + `
            <script>
                setTimeout(function() {
                    try {
                        window.print();
                        setTimeout(function() { window.close(); }, 100);
                    } catch(e) {
                        console.error(e);
                        window.close();
                    }
                }, 400);
            </script>
        `);
        printWindow.document.close();
        return true;
    } catch (error) {
        console.error('Error printing ELO chart:', error);
        showHIGAlert('Errore durante la stampa del grafico.');
        return false;
    }
};


const getDeltaArrow = (delta: number | null) => {
    if (delta === null || delta === 0) return '<span class="delta-neutral" style="color: #94a3b8; font-weight: 700;">—</span>';
    if (delta > 0) return `<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle; display: inline-block; margin-right: 2px;"><polyline points="18 15 12 9 6 15"/></svg>`;
    return `<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle; display: inline-block; margin-right: 2px;"><polyline points="6 9 12 15 18 9"/></svg>`;
};

export const printRanking = (
    rankingData: RankingEntry[],
    eloHistory: EloHistoryEntry[],
    matches: Match[],
    tournaments: Tournament[],
    selectedTournamentId?: string | null,
    presenceThreshold?: number,
    tournamentGiornate?: string[],
    selectedTeamTournamentMatchdayIds?: string[],
    teamMatchdays?: TeamTournamentMatchday[]
) => {
    // Include ALL players of the selected ranking (even if ELO delta is 0)
    // Players without history will still be shown with '-' details
    const playersForReport = rankingData;

    type RankingHistoryOutcome = 'win' | 'loss' | 'draw';

    const rankingColumnHeaders = `
        <tr>
            <th style="text-align: center; width: 7%;">Pos</th>
            <th style="width: 27%;">Giocatore</th>
            <th style="text-align: center; width: 11%;">ELO</th>
            <th style="text-align: center; width: 13%;">Ultima &Delta;</th>
            <th style="text-align: center; width: 9%;">Partite</th>
            <th style="text-align: center; width: 8%;">Vinte</th>
            <th style="text-align: center; width: 15%;">Games (V-P)</th>
            <th style="text-align: center; width: 10%;">% Vitt.</th>
        </tr>`;

    const outcomeDots = (outcomes: RankingHistoryOutcome[]): string => outcomes.length > 0
        ? outcomes.map(outcome => `<span class="outcome-dot outcome-${outcome}"></span>`).join('')
        : '<span class="history-no-results">—</span>';

    const eventOutcomesForPlayer = (
        player: RankingEntry,
        sourceEvents: Array<{ id: string; type: EloHistoryEntry['type'] }>,
    ): RankingHistoryOutcome[] => {
        const classicMatches = new Map<string, Match>();
        const eventMatchdays: TeamTournamentMatchday[] = [];

        sourceEvents.forEach(source => {
            if (source.type === 'tournament') {
                const tournamentMatches = matches.filter(match => match.tournamentId === source.id);
                if (tournamentMatches.length > 0) {
                    tournamentMatches.forEach(match => classicMatches.set(match.id, match));
                } else {
                    // Gli storici legacy/ricalcolati possono conservare il match ID
                    // pur usando il tipo "tournament".
                    const linkedMatch = matches.find(match => match.id === source.id);
                    if (linkedMatch) classicMatches.set(linkedMatch.id, linkedMatch);
                }
            } else if (source.type === 'match') {
                const match = matches.find(item => item.id === source.id);
                if (match) classicMatches.set(match.id, match);
            } else if (source.type === 'team_tournament_matchday') {
                const matchday = (teamMatchdays || []).find(item => item.id === source.id);
                if (matchday && !eventMatchdays.some(item => item.id === matchday.id)) {
                    eventMatchdays.push(matchday);
                }
            }
        });

        const classicOutcomes = Array.from(classicMatches.values())
            .sort((a, b) => (Number(a.roundNumber) || 0) - (Number(b.roundNumber) || 0)
                || String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
                || a.id.localeCompare(b.id))
            .flatMap(match => {
                const isTeam1 = match.team1.includes(player.id);
                const isTeam2 = match.team2.includes(player.id);
                if ((!isTeam1 && !isTeam2) || !match.winner) return [];
                if (match.winner === 'draw') return ['draw' as const];
                return [match.winner === (isTeam1 ? 'team1' : 'team2') ? 'win' as const : 'loss' as const];
            });

        const normalizedPlayerName = `${player.name} ${player.surname}`.trim().toLocaleLowerCase('it-IT');
        const teamOutcomes = eventMatchdays
            .sort((a, b) => (Number(a.roundNumber) || 0) - (Number(b.roundNumber) || 0)
                || a.date.localeCompare(b.date)
                || a.id.localeCompare(b.id))
            .flatMap(matchday => (matchday.subMatches || [])
                .filter(subMatch => !subMatch.cancelled && !!subMatch.winner)
                .sort((a, b) => a.matchIndex - b.matchIndex)
                .flatMap(subMatch => {
                    const team1HasPlayer = (subMatch.team1Players || []).some(entry => entry.id === player.id
                        || `${entry.name} ${entry.surname}`.trim().toLocaleLowerCase('it-IT') === normalizedPlayerName);
                    const team2HasPlayer = (subMatch.team2Players || []).some(entry => entry.id === player.id
                        || `${entry.name} ${entry.surname}`.trim().toLocaleLowerCase('it-IT') === normalizedPlayerName);
                    if (!team1HasPlayer && !team2HasPlayer) return [];
                    if (subMatch.winner === 'draw') return ['draw' as const];
                    return [subMatch.winner === (team1HasPlayer ? 'team1' : 'team2') ? 'win' as const : 'loss' as const];
                }));

        return [...classicOutcomes, ...teamOutcomes];
    };

    const tableRows = playersForReport.map(player => {
        const playerHistory = buildPlayerEloTimeline(
            player.id,
            eloHistory,
            matches,
            tournaments,
            teamMatchdays || [],
            { parentTournamentName: selectedTournamentId }
        );

        let rankBadge = `<span style="font-weight: 700; color: #64748b;">${player.rank}°</span>`;
        if (player.rank === 1) {
            rankBadge = `<span style="background: #fef3c7; color: #92400e; padding: 2px 7px; border-radius: 9999px; font-weight: 800; border: 1px solid #fde68a;">1°</span>`;
        } else if (player.rank === 2) {
            rankBadge = `<span style="background: #f1f5f9; color: #475569; padding: 2px 7px; border-radius: 9999px; font-weight: 800; border: 1px solid #cbd5e1;">2°</span>`;
        } else if (player.rank === 3) {
            rankBadge = `<span style="background: #ffedd5; color: #9a3412; padding: 2px 7px; border-radius: 9999px; font-weight: 800; border: 1px solid #fed7aa;">3°</span>`;
        }

        const lastDeltaValue = player.lastDelta === null
            ? '—'
            : `${player.lastDelta > 0 ? '+' : ''}${player.lastDelta.toFixed(2)}`;
        const playerRows = `
            <tr class="player-summary-row">
                <td style="text-align: center; white-space: nowrap;">${rankBadge}</td>
                <td><div class="player-name">${escapeHtml(`${player.name} ${player.surname}`)}</div></td>
                <td class="summary-number summary-elo">${player.currentElo.toFixed(2)}</td>
                <td class="summary-number summary-delta ${player.lastDelta !== null && player.lastDelta < 0 ? 'delta-negative' : 'delta-positive'}">${getDeltaArrow(player.lastDelta)} ${lastDeltaValue}</td>
                <td class="summary-number">${player.matchesPlayed ?? 0}</td>
                <td class="summary-number">${player.matchesWon ?? 0}</td>
                <td class="summary-number games-record">${player.gamesWon ?? 0} - ${player.gamesLost ?? 0}</td>
                <td class="summary-number">${(player.winPercentage ?? 0).toFixed(1)}%</td>
            </tr>`;
        const historyRows = playerHistory.map(entry => {
            const labelText = escapeHtml(formatLabel(entry, !selectedTournamentId));
            const deltaSign = entry.delta > 0 ? '+' : '';
            const formattedDate = new Date(entry.date).toLocaleDateString('it-IT', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
            });
            const outcomes = eventOutcomesForPlayer(player, entry.sourceEvents);
            return `
                <tr class="player-history-row">
                    <td colspan="8">
                        <div class="history-event">
                            <div class="history-label">${labelText} <span class="history-date">· ${formattedDate}</span></div>
                            <div class="outcome-dots" aria-label="${outcomes.length} partite">${outcomeDots(outcomes)}</div>
                            <strong class="history-delta ${entry.delta >= 0 ? 'delta-positive' : 'delta-negative'}">${deltaSign}${entry.delta.toFixed(2)}</strong>
                        </div>
                    </td>
                </tr>`;
        }).join('');

        return `${playerRows}${historyRows}`;
    });

    const tableRowsStr = tableRows.join('');

    // Get tournament info if filtered (by SERIES KEY)
    const selectedTournament = selectedTournamentId
        ? tournaments.find(t => (t.giornataName || t.name) === selectedTournamentId)
        : null;

    // Generate table rows with separator
    let tableRowsWithSeparator = '';
    playersForReport.forEach((player, idx) => {
        const prevPlayer = idx > 0 ? playersForReport[idx - 1] : null;
        const showSeparator = selectedTournamentId && presenceThreshold && presenceThreshold > 0 &&
            prevPlayer &&
            prevPlayer.presencePercentage && player.presencePercentage &&
            prevPlayer.presencePercentage >= presenceThreshold &&
            player.presencePercentage < presenceThreshold;

        if (showSeparator && tournamentGiornate) {
            const minGiornate = Math.ceil(presenceThreshold * tournamentGiornate.length / 100);
            tableRowsWithSeparator += `
                <tr style="background-color: #fffbeb; border-top: 2px solid #f59e0b; border-bottom: 2px solid #f59e0b;">
                    <td colspan="8" style="text-align: center; padding: 6px; font-weight: 800; color: #92400e; font-size: 10px; letter-spacing: 0.03em;">
                        SOGLIA PRESENZA ${presenceThreshold}% (${minGiornate} giornate su ${tournamentGiornate.length})
                    </td>
                </tr>
            `;
        }
        tableRowsWithSeparator += tableRows[idx];
    });

    const content = `
        <style>
            @page { size: A4; margin: 12mm 10mm; }
            body {
                font-family: 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                font-feature-settings: 'cv11', 'tnum', 'lnum';
                font-size: 11px;
                line-height: 1.4;
                margin: 0;
                padding: 10px;
                background: white;
                color: #0f172a;
            }
            h1 {
                font-size: 22px;
                margin: 0;
                color: #0f172a;
                font-weight: 800;
            }
            .separator {
                border-bottom: 2px solid #0055D4;
                margin: 14px 0 16px 0;
            }
            .date-info {
                color: #64748b;
                font-size: 11px;
            }
            .filter-info {
                background-color: #eff6ff;
                border-left: 4px solid #0055D4;
                border-radius: 4px;
                padding: 8px 12px;
                margin: 12px 0;
                font-size: 11px;
                color: #1e3a8a;
            }
            .filter-info strong {
                color: #1e3a8a;
            }
            table {
                width: 100%;
                border-collapse: separate;
                border-spacing: 0;
                table-layout: fixed;
                margin: 8px 0 16px 0;
                font-size: 11px;
                border: 1px solid #e2e8f0;
                border-radius: 6px;
                overflow: hidden;
            }
            thead {
                display: table-header-group !important;
                break-inside: auto !important;
                page-break-inside: auto !important;
            }
            tbody { display: table-row-group; }
            thead tr {
                break-inside: avoid !important;
                page-break-inside: avoid !important;
            }
            th {
                background-color: #f8fafc;
                color: #1e293b;
                padding: 7px 6px;
                text-align: left;
                font-weight: 700;
                font-size: 9.5px;
                border-bottom: 1px solid #cbd5e1;
                border-right: 1px solid #e2e8f0;
            }
            th:last-child {
                border-right: none;
            }
            td {
                padding: 7px 6px;
                border-bottom: 1px solid #e2e8f0;
                border-right: 1px solid #e2e8f0;
                vertical-align: top;
                font-size: 11px;
                line-height: 1.3;
                min-height: 20px;
            }
            td:last-child {
                border-right: none;
            }
            .court-cell {
                font-size: 9px;
                white-space: nowrap;
            }
            .delta-positive {
                color: #16a34a;
            }
            .delta-negative {
                color: #dc2626;
            }
            .player-summary-row {
                background: #f8fafc;
                border-top: 2px solid #cbd5e1;
                break-after: avoid;
                page-break-after: avoid;
            }
            .player-summary-row td {
                padding-top: 8px;
                padding-bottom: 8px;
                vertical-align: middle;
            }
            .player-name {
                font-size: 11px;
                font-weight: 800;
                color: #0f172a;
                overflow-wrap: anywhere;
            }
            .summary-number {
                text-align: center;
                vertical-align: middle;
                white-space: nowrap;
                font-size: 10px;
            }
            .summary-elo {
                font-size: 11px;
                font-weight: 800;
                color: #0055D4;
            }
            .summary-delta {
                font-size: 9px;
                font-weight: 700;
            }
            .games-record {
                font-variant-numeric: tabular-nums;
            }
            .player-history-row {
                background: #fff;
                break-inside: avoid !important;
                page-break-inside: avoid !important;
            }
            .player-history-row td {
                padding: 0 6px;
                border-bottom: 1px solid #f1f5f9;
                break-inside: avoid !important;
                page-break-inside: avoid !important;
            }
            .history-event {
                display: grid;
                grid-template-columns: minmax(0, 1fr) minmax(74px, auto) 64px;
                align-items: center;
                gap: 10px;
                min-height: 16px;
                padding: 1px 2px 1px 14px;
                font-size: 8px;
                line-height: 1.1;
                break-inside: avoid !important;
                page-break-inside: avoid !important;
            }
            .history-label {
                min-width: 0;
                color: #475569;
                font-weight: 600;
                overflow-wrap: anywhere;
            }
            .history-date {
                color: #64748b;
                white-space: nowrap;
                font-weight: 500;
            }
            .outcome-dots {
                display: flex;
                flex-wrap: wrap;
                justify-content: center;
                align-items: center;
                gap: 3px;
                min-height: 10px;
            }
            .outcome-dot {
                display: inline-block;
                width: 7px;
                height: 7px;
                border-radius: 50%;
                flex: 0 0 7px;
            }
            .outcome-win { background: #22c55e; }
            .outcome-loss { background: #ef4444; }
            .outcome-draw { background: #f59e0b; }
            .history-no-results {
                color: #94a3b8;
                font-size: 9px;
            }
            .history-delta {
                text-align: right;
                white-space: nowrap;
                font-size: 9px;
                font-variant-numeric: tabular-nums;
            }
            .footer {
                margin-top: 24px;
                padding-top: 10px;
                border-top: 1px solid #e2e8f0;
                font-size: 8.5px;
                color: #64748b;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
        </style>

        <div style="text-align: center; margin-bottom: 14px;">
            <h1>${PDF_ICONS.standings} ${selectedTournament ? `Classifica Giocatori (${escapeHtml(selectedTournament.giornataName || selectedTournament.name)})` : 'Classifica Generale ELO'}</h1>
            ${renderPrintDateBadge(new Date().toLocaleDateString('it-IT').replace(/\//g, '.'), 'Aggiornata al:')}
        </div>

        ${selectedTournament ? `
            <div class="filter-info" style="text-align: center;">
                <div style="font-size: 13px; font-weight: 800; margin-bottom: 2px;">${escapeHtml(selectedTournament.giornataName || selectedTournament.name)}</div>
                <div style="font-size: 11px; font-weight: 500; color: #3b82f6;">${escapeHtml(selectedTournament.club)}</div>
                ${tournamentGiornate && tournamentGiornate.length > 1 ? `<div style="font-size: 10px; margin-top: 4px; font-weight: 600;">Giornate totali: ${tournamentGiornate.length}</div>` : ''}
            </div>
        ` : `
            <div class="filter-info" style="text-align: center;">
                <div style="font-size: 13px; font-weight: 800;">Tutti i Giocatori Attivi</div>
                <div style="font-size: 11px; font-weight: 500; color: #3b82f6;">Riepilogo globale basato sui match registrati</div>
            </div>
        `}

        ${presenceThreshold && presenceThreshold > 0 && tournamentGiornate ? `
            <div class="filter-info" style="text-align: center; background-color: #fffbeb; border-left-color: #f59e0b; color: #92400e; border: 1px solid #fde68a;">
                <strong>Soglia Presenza Minima:</strong> ≥${presenceThreshold}% (almeno ${Math.ceil(presenceThreshold * tournamentGiornate.length / 100)} giornate su ${tournamentGiornate.length})
                <br/>
                <span style="font-size: 9.5px; opacity: 0.9;">I giocatori sotto la soglia sono posizionati dopo la riga di demarcazione</span>
            </div>
        ` : ''}

        <div class="separator"></div>

        <table class="ranking-table">
            <thead>
                ${rankingColumnHeaders}
            </thead>
            <tbody>
                ${tableRowsWithSeparator || tableRowsStr}
            </tbody>
        </table>

        <div class="footer">
            <div style="text-align: left;">
                Padel ELO Manager • Classifica ELO • Versione ${APP_VERSION} © Mattia Ianniello, ${APP_MONTH}
            </div>
            <div style="text-align: right; font-size: 8px;">
                Generato: ${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}, ${new Date().toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'})}
            </div>
        </div>
    `;

    const pageTitle = selectedTournament
        ? `Classifica Giocatori (${selectedTournament.giornataName || selectedTournament.name})`
        : 'Classifica Generale';
    return openPrintWindow(`${pageTitle}, ${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}`, content);
};

export const printTournamentReport = (
    tournament: Tournament,
    standings: TournamentStandingEntry[],
    matches: Match[],
    getPlayerById: (id: string) => Player | undefined,
    americanoFields?: number,
    americanoScoringType?: 'games-diff' | 'points',
    roundRobinMatchCount?: number,
    displayNameOverride?: string,
    roundRobinFields?: number
) => {
    const printer = TournamentRegistry.getPrinter(tournament.type);
    const content = printer.generatePdfHtml(tournament, matches, getPlayerById, displayNameOverride);
    if (typeof content !== 'string' || content === 'true' || content === 'false') {
        return true;
    }
    const displayName = displayNameOverride || tournament.name;
    return openPrintWindow(`${displayName.replace(' - ', ', ')}, Riepilogo Torneo, ${tournament.date}`, content);
};

export const printTeamTournamentRoundRobinSchedule = (
    tournament: Pick<Tournament, 'name' | 'club' | 'type'>,
    config: TeamTournamentConfig,
    teams: TeamTournamentTeam[]
): boolean => {
    if (tournament.type !== TournamentType.TorneoASquadre) {
        showHIGAlert('Formato torneo non supportato per la stampa a squadre.');
        return false;
    }

    const schedule = (config.schedule || null) as TeamTournamentSchedule | null;
    if (!schedule || schedule.kind !== 'round_robin') {
        showHIGAlert('Calendario non disponibile. Completa la configurazione o modifica un parametro per rigenerarlo.');
        return false;
    }

    const teamNameByNumber = (teamNumber: number) => {
        const team = teams.find(t => t.teamNumber === teamNumber);
        return escapeHtml(team?.name || `Squadra ${teamNumber}`);
    };

    // Defensive dedupe: some legacy/stale schedules could contain duplicates.
    const seenPairs = new Set<string>();
    const pairKey = (a: number, b: number) => `${Math.min(a, b)}-${Math.max(a, b)}`;

    const dayBlocks = schedule.days.map(day => {
        const byeLine = day.byeTeamNumber
            ? `<div class="bye-line">Riposa: <strong>${teamNameByNumber(day.byeTeamNumber)}</strong></div>`
            : '';

        const dayMatches = (day.matches || []).filter(match => {
            const key = pairKey(Number(match.team1Number), Number(match.team2Number));
            if (seenPairs.has(key)) return false;
            seenPairs.add(key);
            return true;
        });

        const matchRows = dayMatches.map(match => `
            <tr>
                <td style="text-align:center; width: 18%;">Partita ${match.matchNumber}</td>
                <td style="width: 41%;">${teamNameByNumber(match.team1Number)}</td>
                <td style="text-align:center; width: 41%;">${teamNameByNumber(match.team2Number)}</td>
            </tr>
        `).join('');

        return `
            <div class="day-block avoid-break">
                <h3>Giornata ${day.dayNumber} di ${schedule.days.length}</h3>
                ${byeLine}
                <table>
                    <thead>
                        <tr>
                            <th style="text-align:center; width: 18%;">Match</th>
                            <th style="width: 41%;">Squadra A</th>
                            <th style="text-align:center; width: 41%;">Squadra B</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${matchRows}
                    </tbody>
                </table>
            </div>
        `;
    }).join('');

	    const content = `
	        <style>
	            @page { size: A4; margin: 12mm 10mm; }
	            body {
	                font-family: 'Manrope', sans-serif;
                font-feature-settings: 'cv11', 'tnum', 'lnum';
	                font-size: 11px;
	                line-height: 1.3;
	                margin: 0;
	                padding: 0;
	                background: white;
	                -webkit-print-color-adjust: exact;
	                print-color-adjust: exact;
	            }
	            h1 {
	                font-size: 22px;
	                margin: 0 0 6px 0;
	                color: #111827;
	                font-weight: bold;
	                text-align: center;
	            }
	            h2 {
	                font-size: 14px;
	                margin: 0 0 10px 0;
	                color: #666;
	                font-weight: normal;
	                text-align: center;
	            }
            .separator { border-bottom: 3px solid #1e3a6e; margin: 16px 0; }
            .day-block { margin-bottom: 16px; }
            h3 {
                font-size: 13px;
                margin: 10px 0 5px 0;
                color: #000;
                font-weight: bold;
            }
            .bye-line {
                margin: 0 0 8px 0;
                font-size: 11px;
                color: #374151;
            }
            table { width: 100%; border-collapse: collapse; margin: 6px 0 12px 0; font-size: 11px; }
            th { background-color: #1e3a6e; color: white; padding: 6px 10px; text-align: left; font-weight: bold; font-size: 11px; border: 1px solid #1e3a6e; }
            td {
                padding: 5px 6px;
                border-bottom: 1px solid #e5e7eb;
                font-size: 11px;
            }
            tr:nth-child(even) { background-color: #f0f5ff; }
            .footer {
                margin-top: 14px;
                padding-top: 8px;
                border-top: 1px solid #e5e7eb;
                font-size: 8px;
                color: #666;
            }
        </style>
        <div class="print-page">
        <h1>${escapeHtml(tournament.name)}</h1>
        <h2>${escapeHtml(tournament.club)}</h2>
        <div class="separator"></div>
        ${dayBlocks}
        <div class="footer">
            <div style="text-align: left; margin-bottom: 4px;">Padel ELO Manager - Versione ${APP_VERSION} © Mattia Ianniello, ${APP_MONTH}</div>
            <div style="text-align: right; font-size: 8px;">${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}, ${new Date().toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'})}</div>
        </div>
        </div>
    `;

    const printTitle = `${tournament.name.replace(' - ', ', ')}, Calendario Round Robin, ${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}`;
    return openPrintWindow(printTitle, content);
};

export const printTeamTournamentMatchdayCalendar = (
    tournament: Pick<Tournament, 'name' | 'club' | 'type'>,
    matchday: Pick<TeamTournamentMatchday, 'date' | 'roundNumber' | 'matchesPerDay' | 'subMatches'>,
    team1Name: string,
    team2Name: string
): boolean => {
    if (tournament.type !== TournamentType.TorneoASquadre) {
        showHIGAlert('Formato torneo non supportato per la stampa a squadre.');
        return false;
    }

    // Copy the same visual language as other tournaments' blank printouts:
    // table layout + empty fields for handwriting results.
    const matchesContent = (matchday.subMatches || []).map((sm, idx) => {
        const t1Players = (sm.team1Players || []).map(p => `${escapeHtml(p.name)} ${escapeHtml(p.surname)}`.trim()).join(' & ');
        const t2Players = (sm.team2Players || []).map(p => `${escapeHtml(p.name)} ${escapeHtml(p.surname)}`.trim()).join(' & ');

        return `
            <tr style="height: 22px;">
                <td style="text-align: center; width: 25%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                    Partita ${idx + 1}
                </td>
                <td style="width: 32.5%; font-size: 12px; padding: 4px 5px; height: 22px; line-height: 1.2;">
                    ${t1Players}
                </td>
                <td style="text-align: center; width: 20%; font-size: 12px; padding: 4px 5px; height: 22px; line-height: 1.2;">
                    <span style="border: 1px solid #ccc; border-radius: 4px; padding: 4px 10px; display: inline-block; font-size: 13px;">&nbsp;</span>
                    -
                    <span style="border: 1px solid #ccc; border-radius: 4px; padding: 4px 10px; display: inline-block; font-size: 13px;">&nbsp;</span>
                </td>
                <td style="width: 32.5%; font-size: 12px; padding: 4px 5px; height: 22px; line-height: 1.2;">
                    ${t2Players}
                </td>
            </tr>
        `;
    }).join('');

	    const content = `
	        <style>
	            @page {
	                size: A4;
	                margin: 12mm 10mm;
	            }
	            body {
	                font-family: 'Manrope', sans-serif;
                font-feature-settings: 'cv11', 'tnum', 'lnum';
	                font-size: 11px;
	                line-height: 1.3;
	                margin: 0;
	                padding: 0;
	                background: white;
	                -webkit-print-color-adjust: exact;
	                print-color-adjust: exact;
	            }
	            h1 {
	                font-size: 22px;
	                margin: 0 0 10px 0;
	                color: #111827;
	                font-weight: bold;
	                text-align: center;
	            }
	            h2 {
	                font-size: 14px;
	                margin: 0 0 10px 0;
	                color: #666;
	                font-weight: normal;
	                text-align: center;
	            }
            .separator {
                border-bottom: 3px solid #1e3a6e;
                margin: 16px 0;
            }
            .meta {
                display: flex;
                justify-content: space-between;
                align-items: baseline;
                font-size: 11px;
                color: #374151;
                margin-bottom: 8px;
            }
            .big-vs {
                text-align: center;
                font-size: 14px;
                margin: 8px 0 12px 0;
                color: #111;
            }
            .big-team {
                font-weight: 700;
            }
            table {
                width: 100%;
                border-collapse: collapse;
            }
            th {
                background: #f8fafc;
                color: white;
                font-size: 11px;
                padding: 5px 6px;
                text-align: center;
                border: 1px solid #e5e7eb;
            }
            td {
                border: 1px solid #e5e7eb;
            }
            .footer {
                margin-top: 14px;
                padding-top: 8px;
                border-top: 1px solid #e5e7eb;
                font-size: 8px;
                color: #666;
            }
        </style>
        <div class="print-page">
        <h1>${escapeHtml(tournament.name)}</h1>
        <h2>${escapeHtml(tournament.club)}</h2>
        <div class="separator"></div>
        <div class="meta">
            <div>${new Date(matchday.date).toLocaleDateString('it-IT').replace(/\//g, '.')}</div>
            <div>${matchday.roundNumber ? `Giornata ${matchday.roundNumber}` : ''}</div>
        </div>
        <div class="big-vs">
            <span class="big-team">${team1Name}</span>
            <span style="font-weight: 400; margin: 0 8px;">vs</span>
            <span class="big-team">${team2Name}</span>
        </div>
        <table>
            <thead>
                <tr>
                    <th style="width: 15%;">&nbsp;</th>
                    <th style="width: 32.5%;">Squadra A</th>
                    <th style="width: 20%;">Risultato</th>
                    <th style="width: 32.5%;">Squadra B</th>
                </tr>
            </thead>
            <tbody>
                ${matchesContent}
            </tbody>
        </table>
        <div class="footer">
            <div style="text-align: left; margin-bottom: 4px;">Padel ELO Manager - Versione ${APP_VERSION} © Mattia Ianniello, ${APP_MONTH}</div>
            <div style="text-align: right; font-size: 8px;">${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}, ${new Date().toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'})}</div>
        </div>
        </div>
    `;

    const printTitle = `${tournament.name.replace(' - ', ', ')}, Calendario Giornata, ${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}`;
    return openPrintWindow(printTitle, content);
};

const teamTournamentScoreIsBlank = (sets: any): boolean => {
    if (!Array.isArray(sets) || sets.length === 0) return true;
    return sets.every((s: any) => Number(s?.team1 || 0) === 0 && Number(s?.team2 || 0) === 0);
};

const expectedTeamTournamentTotalMatchdays = (config: TeamTournamentConfig): number => {
    const schedule = (config.schedule || null) as TeamTournamentSchedule | null;
    const rr = (schedule && schedule.kind === 'round_robin' && Array.isArray(schedule.days))
        ? schedule.days.reduce((sum, d: any) => sum + ((Array.isArray(d?.matches) ? d.matches.length : 0)), 0)
        : 0;

    // Playoffs are part of the tournament; show them in the "Partite Giocate: X di Y" progress.
    // FINALI: 1 matchday (1-2)
    // SEMIFINALI E FINALI: 4 matchdays (2 semifinali + 2 finali)
    // QUARTI, SEMIFINALI E FINALI: 8 matchdays (4 quarti + 2 semifinali + 2 finali)
    let finals = 0;
    if (String(config.format || 'ROUND ROBIN') === 'ROUND ROBIN') {
        if (config.roundRobinFinalPhase === 'FINALI') finals = 1;
        if (config.roundRobinFinalPhase === 'SEMIFINALI E FINALI') finals = 4;
        if (config.roundRobinFinalPhase === 'QUARTI, SEMIFINALI E FINALI') finals = 8;
    }

    // Guard rails: if the tournament doesn't have enough teams, don't count an impossible finals phase.
    const teamCount = Number((config as any)?.initialTeamCount || 0);
    if (teamCount > 0 && teamCount < 4) finals = 0;
    if (teamCount > 0 && teamCount < 8 && config.roundRobinFinalPhase === 'QUARTI, SEMIFINALI E FINALI') finals = 0;

    return rr + finals;
};

const expectedTeamTournamentRoundRobinMatchdays = (config: TeamTournamentConfig): number => {
    const schedule = (config.schedule || null) as TeamTournamentSchedule | null;
    if (schedule && schedule.kind === 'round_robin' && Array.isArray(schedule.days)) {
        return schedule.days.reduce((sum, d: any) => sum + ((Array.isArray(d?.matches) ? d.matches.length : 0)), 0);
    }
    const teamCount = Number((config as any)?.initialTeamCount || 0);
    if (!Number.isFinite(teamCount) || teamCount < 2) return 0;
    return Math.floor((teamCount * (teamCount - 1)) / 2);
};

const renderTeamTournamentStandingsTable = (
    standings: TeamTournamentStandingRow[],
    scoringType: TeamTournamentConfig['scoringType'],
    title: string,
    progress?: { played: number; total: number; provisional: boolean },
    qualifiedTeamNumbers: number[] = []
) => {
    const keyLabel = scoringType === 'Differenza Games' ? 'Diff' : 'Pt';

    // Always show G - V - P and Win%
	    const thStyle = 'background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb;';
	    const header = `<tr>
	            <th style="${thStyle} text-align:center; font-size: 10px; padding: 6px 6px;">Pos</th>
	            <th style="${thStyle} text-align:left; font-size: 10px; padding: 6px 6px;">Squadra</th>
	            <th style="${thStyle} text-align:center; font-size: 10px; padding: 6px 6px;">${keyLabel}</th>
	            <th style="${thStyle} text-align:center; font-size: 10px; padding: 6px 6px;">G</th>
	            <th style="${thStyle} text-align:center; font-size: 10px; padding: 6px 6px;">V</th>
	            <th style="${thStyle} text-align:center; font-size: 10px; padding: 6px 6px;">P</th>
	            <th style="${thStyle} text-align:center; font-size: 10px; padding: 6px 6px;">%</th>
	            <th style="${thStyle} text-align:center; font-size: 10px; padding: 6px 6px;">GF</th>
	            <th style="${thStyle} text-align:center; font-size: 10px; padding: 6px 6px;">GS</th>
	        </tr>`;

    const rows = standings.map((r, idx) => {
        const winPct = r.played > 0 ? Math.round((r.won / r.played) * 100) : 0;
        const keyValue = scoringType === 'Differenza Games' ? (r.gamesDiff >= 0 ? `+${r.gamesDiff}` : `${r.gamesDiff}`) : String(r.points);
        const isQualified = qualifiedTeamNumbers.includes(r.teamNumber);
        // Round Robin standings: no medals here; only highlight qualified teams (if applicable).
        const rowStyle = isQualified ? 'background: #dcfce7;' : '';

        return `
            <tr style="height: 20px; ${rowStyle}">
                <td style="text-align:center; font-size: 10px; padding: 3px 4px;">${idx + 1}</td>
                <td style="font-size: 10px; padding: 3px 4px;">${r.teamName}</td>
                <td style="text-align:center; font-size: 10px; padding: 3px 4px;">${keyValue}</td>
                <td style="text-align:center; font-size: 10px; padding: 3px 4px;">${r.played}</td>
                <td style="text-align:center; font-size: 10px; padding: 3px 4px;">${r.won}</td>
                <td style="text-align:center; font-size: 10px; padding: 3px 4px;">${r.lost}</td>
                <td style="text-align:center; font-size: 10px; padding: 3px 4px;">${winPct}%</td>
                <td style="text-align:center; font-size: 10px; padding: 3px 4px;">${r.gamesFor}</td>
                <td style="text-align:center; font-size: 10px; padding: 3px 4px;">${r.gamesAgainst}</td>
            </tr>
        `;
    }).join('');

        const finalTitle = progress?.provisional ? 'Classifica Provvisoria' : 'Classifica Finale Round Robin';
    const progressLine = progress
        ? `<div style="margin: 0 0 6px 0; font-size: 10px; color: #6b7280; font-weight: 700;">
                Partite Giocate: ${progress.played} di ${progress.total}
           </div>`
        : '';

    return `
        <div class="section-block" style="margin-top: 14px;">
        <h3 style="font-size: 13px; font-weight: bold; margin: 0 0 4px 0;">${finalTitle}</h3>
        ${progressLine}
	        <table style="width: 100%; border-collapse: collapse;">
	            <thead>
	                ${header}
	            </thead>
            <tbody>
                ${rows}
            </tbody>
        </table>
        </div>
    `;
};

const renderTeamTournamentPlayerStandingsTable = (
    teams: TeamTournamentTeam[],
    matchdays: TeamTournamentMatchday[],
    provisional: boolean = false
): string => {
    const normalize = (s: string) => (s || '').trim().toLowerCase();
    const playerKey = (p: { name?: string; surname?: string }) => `${normalize(p.name || '')}|${normalize(p.surname || '')}`;

    const playerTeamMap = new Map<string, string>();
    teams.forEach(t => {
        (t.players || []).forEach(p => {
            playerTeamMap.set(playerKey(p), t.name || `Squadra ${t.teamNumber}`);
        });
    });

    type PlayerStats = {
        name: string;
        surname: string;
        teamName: string;
        matchesPlayed: number;
        matchesWon: number;
        matchesLost: number;
        gamesWon: number;
        gamesLost: number;
        gamesDiff: number;
        winPercentage: number;
    };

    const statsMap = new Map<string, PlayerStats>();
    const getStats = (p: { name?: string; surname?: string }) => {
        const key = playerKey(p);
        let s = statsMap.get(key);
        if (!s) {
            s = {
                name: p.name || '',
                surname: p.surname || '',
                teamName: playerTeamMap.get(key) || '—',
                matchesPlayed: 0,
                matchesWon: 0,
                matchesLost: 0,
                gamesWon: 0,
                gamesLost: 0,
                gamesDiff: 0,
                winPercentage: 0,
            };
            statsMap.set(key, s);
        }
        return s;
    };

    matchdays.forEach(md => {
        (md.subMatches || [])
            .filter(sm => !sm.cancelled && Array.isArray(sm.sets) && !teamTournamentScoreIsBlank(sm.sets))
            .forEach(sm => {
                const t1Games = (sm.sets || []).reduce((sum, set) => sum + Number(set.team1 || 0), 0);
                const t2Games = (sm.sets || []).reduce((sum, set) => sum + Number(set.team2 || 0), 0);
                const winner = (sm.winner && sm.winner !== 'draw')
                    ? sm.winner
                    : (t1Games === t2Games ? null : (t1Games > t2Games ? 'team1' : 'team2'));

                (sm.team1Players || []).forEach(p => {
                    const s = getStats(p);
                    s.matchesPlayed += 1;
                    s.gamesWon += t1Games;
                    s.gamesLost += t2Games;
                    if (winner === 'team1') s.matchesWon += 1;
                    else if (winner === 'team2') s.matchesLost += 1;
                });

                (sm.team2Players || []).forEach(p => {
                    const s = getStats(p);
                    s.matchesPlayed += 1;
                    s.gamesWon += t2Games;
                    s.gamesLost += t1Games;
                    if (winner === 'team2') s.matchesWon += 1;
                    else if (winner === 'team1') s.matchesLost += 1;
                });
            });
    });

    const sortedPlayers = Array.from(statsMap.values())
        .filter(p => p.matchesPlayed > 0)
        .map(p => {
            const diff = p.gamesWon - p.gamesLost;
            const pct = p.matchesPlayed > 0 ? Math.round((p.matchesWon / p.matchesPlayed) * 100) : 0;
            return { ...p, gamesDiff: diff, winPercentage: pct };
        })
        .sort((a, b) => {
            if (b.matchesWon !== a.matchesWon) return b.matchesWon - a.matchesWon;
            if (b.winPercentage !== a.winPercentage) return b.winPercentage - a.winPercentage;
            if (b.gamesDiff !== a.gamesDiff) return b.gamesDiff - a.gamesDiff;
            return b.gamesWon - a.gamesWon;
        });

    if (sortedPlayers.length === 0) return '';

    const thStyle = 'background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb;';
    const header = `<tr>
        <th style="${thStyle} text-align:center; font-size: 10px; padding: 6px 6px; width: 36px;">Pos</th>
        <th style="${thStyle} text-align:left; font-size: 10px; padding: 6px 6px;">Giocatore</th>
        <th style="${thStyle} text-align:left; font-size: 10px; padding: 6px 6px;">Squadra</th>
        <th style="${thStyle} text-align:center; font-size: 10px; padding: 6px 6px; width: 32px;">G</th>
        <th style="${thStyle} text-align:center; font-size: 10px; padding: 6px 6px; width: 32px;">V</th>
        <th style="${thStyle} text-align:center; font-size: 10px; padding: 6px 6px; width: 32px;">P</th>
        <th style="${thStyle} text-align:center; font-size: 10px; padding: 6px 6px; width: 42px;">%</th>
        <th style="${thStyle} text-align:center; font-size: 10px; padding: 6px 6px; width: 36px;">GF</th>
        <th style="${thStyle} text-align:center; font-size: 10px; padding: 6px 6px; width: 36px;">GS</th>
        <th style="${thStyle} text-align:center; font-size: 10px; padding: 6px 6px; width: 42px;">Diff</th>
    </tr>`;

    const rows = sortedPlayers.map((p, idx) => `
        <tr style="height: 20px;">
            <td style="text-align:center; font-size: 10px; padding: 3px 4px; border: 1px solid #e5e7eb;">${idx + 1}</td>
            <td style="font-size: 10px; padding: 3px 4px; border: 1px solid #e5e7eb; font-weight: 700;">${escapeHtml(p.name)} ${escapeHtml(p.surname)}</td>
            <td style="font-size: 10px; padding: 3px 4px; border: 1px solid #e5e7eb; color: #4b5563;">${p.teamName}</td>
            <td style="text-align:center; font-size: 10px; padding: 3px 4px; border: 1px solid #e5e7eb;">${p.matchesPlayed}</td>
            <td style="text-align:center; font-size: 10px; padding: 3px 4px; border: 1px solid #e5e7eb; font-weight: 700; color: #16a34a;">${p.matchesWon}</td>
            <td style="text-align:center; font-size: 10px; padding: 3px 4px; border: 1px solid #e5e7eb; color: #dc2626;">${p.matchesLost}</td>
            <td style="text-align:center; font-size: 10px; padding: 3px 4px; border: 1px solid #e5e7eb; font-weight: 700;">${p.winPercentage}%</td>
            <td style="text-align:center; font-size: 10px; padding: 3px 4px; border: 1px solid #e5e7eb;">${p.gamesWon}</td>
            <td style="text-align:center; font-size: 10px; padding: 3px 4px; border: 1px solid #e5e7eb;">${p.gamesLost}</td>
            <td style="text-align:center; font-size: 10px; padding: 3px 4px; border: 1px solid #e5e7eb; font-weight: 700; color: ${p.gamesDiff > 0 ? '#16a34a' : p.gamesDiff < 0 ? '#dc2626' : '#374151'};">${p.gamesDiff >= 0 ? `+${p.gamesDiff}` : p.gamesDiff}</td>
        </tr>
    `).join('');

    const title = provisional ? 'Classifica Singola Giocatori (Provvisoria)' : 'Classifica Singola Giocatori';

    return `
        <div class="section-block avoid-break" style="margin-top: 20px;">
            <h3 style="font-size: 13px; font-weight: bold; margin: 0 0 6px 0;">${title}</h3>
            <table style="width: 100%; border-collapse: collapse;">
                <thead>
                    ${header}
                </thead>
                <tbody>
                    ${rows}
                </tbody>
            </table>
        </div>
    `;
};

const getQualifiedTeamCount = (config: TeamTournamentConfig): number => {
    if (config.roundRobinFinalPhase === 'FINALI') return 2;
    if (config.roundRobinFinalPhase === 'SEMIFINALI E FINALI') return 4;
    if (config.roundRobinFinalPhase === 'QUARTI, SEMIFINALI E FINALI') return 8;
    return 0;
};

const teamTournamentFixturePhaseLabel = (phase: TeamTournamentFixture['phase'], slot: number) => {
    if (phase === 'round_of_32') return `${slot}° Trentaduesimo`;
    if (phase === 'round_of_16') return `${slot}° Ottavo di Finale`;
    if (phase === 'quarterfinal') return `${slot}° Quarto di Finale`;
    if (phase === 'semifinal') return `${slot}^ Semifinale`;
    if (phase === 'final_3_4') return 'Finale 3° e 4° Posto';
    if (phase === 'final_1_2') return 'Finale 1° e 2° Posto';
    return phase;
};

const TEAM_ELIMINATION_PHASES: TeamTournamentFixture['phase'][] = ['round_of_32', 'round_of_16', 'quarterfinal', 'semifinal', 'final_1_2'];

const isTeamTournamentEliminationDirect = (config: TeamTournamentConfig | null | undefined) =>
    String(config?.format || '') === 'ELIMINAZIONE DIRETTA';

const getTeamTournamentScoreValue = (summary: any, teamProp: 'team1Wins' | 'team2Wins', config?: TeamTournamentConfig | null | undefined) => {
    if (!summary) return null;
    if (config?.scoringType === 'Differenza Games') {
        const val = summary[teamProp.replace('Wins', 'Games')];
        return Number.isFinite(Number(val)) ? Number(val) : '';
    } else {
        const pts = summary[teamProp.replace('Wins', 'Points')];
        if (pts !== undefined && pts !== null) return Number(pts);
        const wins = summary[teamProp];
        return Number.isFinite(Number(wins)) ? Number(wins) : '';
    }
};

const buildTeamTournamentFixtureContext = (
    teams: TeamTournamentTeam[],
    fixtures: TeamTournamentFixture[],
    matchdays: TeamTournamentMatchday[],
    config?: TeamTournamentConfig | null
) => {
    const teamNameByNumber = (teamNumber: number | null | undefined) => {
        if (!teamNumber) return 'BYE';
        const team = teams.find(t => t.teamNumber === teamNumber);
        return escapeHtml(team?.name || `Squadra ${teamNumber}`);
    };

    const matchdayByTournamentDayId = new Map<string, TeamTournamentMatchday>();
    matchdays.forEach(md => {
        matchdayByTournamentDayId.set(md.tournamentDayId, md);
    });

    const fixtureByPhaseSlot = new Map<string, TeamTournamentFixture>();
    fixtures.forEach(fixture => {
        fixtureByPhaseSlot.set(`${fixture.phase}:${fixture.slot}`, fixture);
    });

    const getFixtureSummary = (fixture: TeamTournamentFixture) => {
        const matchday = fixture.tournamentDayId ? (matchdayByTournamentDayId.get(fixture.tournamentDayId) || null) : null;
        const summary = matchday?.summary || null;
        const swap = !!(matchday && fixture.team1Number && fixture.team2Number && matchday.team1Number !== fixture.team1Number);
        const team1Wins = summary ? getTeamTournamentScoreValue(summary, swap ? 'team2Wins' : 'team1Wins', config) : null;
        const team2Wins = summary ? getTeamTournamentScoreValue(summary, swap ? 'team1Wins' : 'team2Wins', config) : null;

        return {
            matchday,
            summary,
            leftName: fixture.team1Number ? teamNameByNumber(fixture.team1Number) : 'BYE',
            rightName: fixture.team2Number ? teamNameByNumber(fixture.team2Number) : 'BYE',
            score: (team1Wins !== null && team2Wins !== null) ? `${team1Wins}-${team2Wins}` : '',
        };
    };

    const resolveFixtureName = (fixture: TeamTournamentFixture, side: 'left' | 'right') => {
        const teamNumber = side === 'left' ? fixture.team1Number : fixture.team2Number;
        if (teamNumber) return teamNameByNumber(teamNumber);
        if (fixture.isBye) return 'BYE';
        const dep = fixture.dependsOn;
        if (!dep) return 'Da definire';
        if (dep.type === 'winners' && Array.isArray(dep.slots)) {
            const sourceSlot = side === 'left' ? dep.slots[0] : dep.slots[1];
            const sourceFixture = fixtureByPhaseSlot.get(`${dep.from}:${sourceSlot}`);
            if (sourceFixture?.winnerTeamNumber) return teamNameByNumber(sourceFixture.winnerTeamNumber);
            // If the upstream fixture is completed but has no winner (e.g. BYE vs BYE),
            // render it explicitly as BYE instead of a misleading placeholder.
            if (sourceFixture?.status === 'completed' && !sourceFixture.winnerTeamNumber) return 'BYE';
            return `Vincente ${teamTournamentFixturePhaseLabel(dep.from, sourceSlot)}`;
        }
        if (dep.type === 'losers' && Array.isArray(dep.slots)) {
            const sourceSlot = side === 'left' ? dep.slots[0] : dep.slots[1];
            const sourceFixture = fixtureByPhaseSlot.get(`${dep.from}:${sourceSlot}`);
            if (sourceFixture?.loserTeamNumber) return teamNameByNumber(sourceFixture.loserTeamNumber);
            if (sourceFixture?.status === 'completed' && !sourceFixture.loserTeamNumber) return 'BYE';
            return `Perdente ${teamTournamentFixturePhaseLabel(dep.from, sourceSlot)}`;
        }
        return 'Da definire';
    };

    return {
        teamNameByNumber,
        matchdayByTournamentDayId,
        fixtureByPhaseSlot,
        getFixtureSummary,
        resolveFixtureName,
    };
};

const renderTeamTournamentEliminationBracket = (
    teams: TeamTournamentTeam[],
    fixtures: TeamTournamentFixture[],
    matchdays: TeamTournamentMatchday[],
    config?: TeamTournamentConfig | null
) => {
    const { getFixtureSummary, resolveFixtureName } = buildTeamTournamentFixtureContext(teams, fixtures, matchdays, config);
    const grouped = TEAM_ELIMINATION_PHASES
        .map(phase => ({
            phase,
            label: phase === 'final_1_2' ? 'Finale' : teamTournamentFixturePhaseLabel(phase, 1).replace(/^\d+[°^]\s*/, ''),
            fixtures: fixtures.filter(f => f.phase === phase).sort((a, b) => a.slot - b.slot),
        }))
        .filter(group => group.fixtures.length > 0);

    if (grouped.length === 0) {
        return '<div style="font-size: 12px; color: #6b7280; text-align: center;">Tabellone non ancora disponibile.</div>';
    }

    const columns = grouped.map(group => {
        const cards = group.fixtures.map(fixture => {
            const summary = getFixtureSummary(fixture);
            const leftName = resolveFixtureName(fixture, 'left');
            const rightName = resolveFixtureName(fixture, 'right');
            const isCompleted = fixture.status === 'completed';
            const isFinal = fixture.phase === 'final_1_2';
            const badge = fixture.isBye
                ? '<span class="bracket-badge">BYE</span>'
                : summary.score
                    ? `<span class="bracket-badge bracket-badge-score">${summary.score}</span>`
                    : (isCompleted ? '<span class="bracket-badge bracket-badge-score">CHIUSA</span>' : '');
            const dateLine = summary.matchday?.date
                ? `<div class="bracket-date">${new Date(summary.matchday.date).toLocaleDateString('it-IT').replace(/\//g, '.')}</div>`
                : '<div class="bracket-date bracket-date-empty"> </div>';

            return `
                <div class="bracket-match ${isFinal ? 'bracket-match-final' : ''} ${isCompleted ? 'bracket-match-completed' : ''}">
                    <div class="bracket-match-head">
                        <span class="bracket-slot">${teamTournamentFixturePhaseLabel(fixture.phase, fixture.slot)}</span>
                        ${badge}
                    </div>
                    ${dateLine}
                    <div class="bracket-team-row">${leftName}</div>
                    <div class="bracket-team-row">${rightName}</div>
                </div>
            `;
        }).join('');

        return `
            <div class="bracket-column">
                <div class="bracket-column-title">${group.label}</div>
                <div class="bracket-column-body">${cards}</div>
            </div>
        `;
    }).join('');

    return `
        <div id="landscape-content">
            <div class="bracket-grid">
                ${columns}
            </div>
        </div>
    `;
};

const renderTeamTournamentEliminationCompletedFixtures = (
    teams: TeamTournamentTeam[],
    fixtures: TeamTournamentFixture[],
    matchdays: TeamTournamentMatchday[],
    currentMatchdayId?: string | null,
    config?: TeamTournamentConfig | null | undefined
) => {
    const { getFixtureSummary } = buildTeamTournamentFixtureContext(teams, fixtures, matchdays, config);
    const completed = fixtures
        .filter(fixture => fixture.status === 'completed' && !fixture.isBye)
        .sort((a, b) => {
            const phaseDelta = TEAM_ELIMINATION_PHASES.indexOf(a.phase) - TEAM_ELIMINATION_PHASES.indexOf(b.phase);
            if (phaseDelta !== 0) return phaseDelta;
            return a.slot - b.slot;
        });

    if (completed.length === 0) {
        return `
            <div style="border: 1px solid #e5e7eb; padding: 10px 12px; background: #ffffff; font-size: 11px; color: #6b7280;">
                Nessuna sfida completata finora.
            </div>
        `;
    }

    return completed.map(fixture => {
        const summary = getFixtureSummary(fixture);
        const isCurrent = !!(currentMatchdayId && summary.matchday?.id === currentMatchdayId);
        const score = summary.score || 'In attesa';
        const dateText = summary.matchday?.date ? new Date(summary.matchday.date).toLocaleDateString('it-IT').replace(/\//g, '.') : 'Data da definire';
        return `
            <div style="border: 1px solid ${isCurrent ? '#38bdf8' : '#e5e7eb'}; background: ${isCurrent ? '#eff6ff' : '#ffffff'}; padding: 9px 11px; margin-top: 8px;" class="avoid-break">
                <div style="display:flex; justify-content: space-between; gap: 10px; align-items: center;">
                    <div style="font-size: 11px; font-weight: 900; color: #0f172a;">${teamTournamentFixturePhaseLabel(fixture.phase, fixture.slot)}</div>
                    <div style="font-size: 10px; color: #6b7280;">${dateText}</div>
                </div>
                <div style="margin-top: 5px; font-size: 12px; color: #111; text-align: center;">
                    <strong>${summary.leftName}</strong> vs <strong>${summary.rightName}</strong>
                </div>
                <div style="margin-top: 6px; text-align: center;">
                    <span style="display:inline-block; padding: 4px 10px; background: #16a34a; color: #fff; font-size: 11px; font-weight: 900; border-radius: 3px;">${score}</span>
                </div>
            </div>
        `;
    }).join('');
};

export const printTeamTournamentMatchdayReport = (
    tournament: Pick<Tournament, 'name' | 'club' | 'type'>,
    config: TeamTournamentConfig,
    teams: TeamTournamentTeam[],
    allMatchdays: TeamTournamentMatchday[],
    matchday: TeamTournamentMatchday,
    fixtures: TeamTournamentFixture[] = [],
    existingWindow?: Window | null
): boolean => {
    if (tournament.type !== TournamentType.TorneoASquadre) {
        showHIGAlert('Formato torneo non supportato per la stampa a squadre.');
        return false;
    }

    const matchdayId = matchday.id;

    const teamNameByNumber = (teamNumber: number) => {
        const team = teams.find(t => t.teamNumber === teamNumber);
        return escapeHtml(team?.name || `Squadra ${teamNumber}`);
    };

    const team1Name = teamNameByNumber(matchday.team1Number);
    const team2Name = teamNameByNumber(matchday.team2Number);
    const rawTeamName = (teamNumber: number) => teams.find(t => t.teamNumber === teamNumber)?.name || `Squadra ${teamNumber}`;
    const printTitle = `${rawTeamName(matchday.team1Number)} VS ${rawTeamName(matchday.team2Number)} - ${new Date(matchday.date || new Date()).toLocaleDateString('it-IT').replace(/\//g, '.')}`;

    const visibleSubMatches = (matchday.subMatches || []).filter(sm => !sm.cancelled);

    const matchRows = visibleSubMatches.map((sm, idx) => {
        const t1Players = (sm.team1Players || []).map(p => `${escapeHtml(p.name)} ${escapeHtml(p.surname)}`.trim()).join(' & ');
        const t2Players = (sm.team2Players || []).map(p => `${escapeHtml(p.name)} ${escapeHtml(p.surname)}`.trim()).join(' & ');
        const sets = sm.sets;
        const scoreTextHtml = formatScoreBoxes(sets, false);

        const t1Won = sm.winner === 'team1';
        const t2Won = sm.winner === 'team2';
        const t1Weight = t1Won ? 'bold' : 'normal';
        const t2Weight = t2Won ? 'bold' : 'normal';

        return `
            <tr style="height: 20px;">
                <td style="text-align: center; width: 10%; font-size: 10px; padding: 3px 4px;">Partita ${idx + 1}</td>
                <td style="width: 32%; text-align: right; font-size: 11px; padding: 3px 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: ${t1Weight};">${t1Players}</td>
                <td style="text-align: center; width: 26%; font-size: 11px; padding: 3px 4px; white-space: nowrap;">
                    ${scoreTextHtml}
                </td>
                <td style="width: 32%; text-align: left; font-size: 11px; padding: 3px 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: ${t2Weight};">${t2Players}</td>
            </tr>
        `;
    }).join('');

    const s = matchday.summary || null;
	    const finalLine = s
	        ? (() => {
	            const t1w = Number.isFinite(Number(s.team1Wins)) ? Number(s.team1Wins) : '';
	            const t2w = Number.isFinite(Number(s.team2Wins)) ? Number(s.team2Wins) : '';
	            const t1p = getTeamTournamentScoreValue(s, 'team1Wins', config);
	            const t2p = getTeamTournamentScoreValue(s, 'team2Wins', config);
	            const t1g = Number.isFinite(Number(s.team1Games)) ? Number(s.team1Games) : '';
	            const t2g = Number.isFinite(Number(s.team2Games)) ? Number(s.team2Games) : '';

	            const twoRowTable = (leftLabel: string, leftValue: any, rightLabel: string, rightValue: any) => `
	                <table style="width: 100%; border-collapse: collapse;">
	                    <tr>
	                        <td style="padding: 7px 9px; font-size: 12px; font-weight: 700; color: #111;">${leftLabel}</td>
	                        <td style="padding: 7px 9px; font-size: 14px; font-weight: 800; color: #111; text-align: right; width: 52px;">${leftValue}</td>
	                    </tr>
	                    <tr>
	                        <td style="padding: 7px 9px; font-size: 12px; font-weight: 700; color: #111; border-top: 1px solid #e5e7eb;">${rightLabel}</td>
	                        <td style="padding: 7px 9px; font-size: 14px; font-weight: 800; color: #111; text-align: right; width: 52px; border-top: 1px solid #e5e7eb;">${rightValue}</td>
	                    </tr>
	                </table>
	            `;

	            const block = (title: string, accentBg: string, bodyHtml: string) => `
	                <div style="border: 1px solid #e5e7eb; overflow: hidden;">
	                    <div style="background: ${accentBg}; color: white; font-weight: 900; font-size: 10px; padding: 6px 10px; letter-spacing: 0.05em; text-transform: uppercase;">
	                        ${title}
	                    </div>
	                    <div style="background: white;">
	                        ${bodyHtml}
	                    </div>
	                </div>
	            `;

            const resultBlock = block(
                'Risultato finale',
                '#1e3a6e',
                twoRowTable(team1Name, t1w, team2Name, t2w)
            );

	            const scoringBlock = (config.scoringType === 'Punti' || config.scoringType === 'Punti + Resilienza')
	                ? block(
	                    'Punti',
	                    '#1e3a6e',
	                    twoRowTable(team1Name, t1p, team2Name, t2p)
	                )
	                : block(
	                    'Games',
	                    '#FF9500',
	                    twoRowTable(team1Name, t1g, team2Name, t2g)
	                );

	            return `
	                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 12px;">
	                    ${resultBlock}
	                    ${scoringBlock}
	                </div>
	            `;
	        })()
	        : '';

    if (isTeamTournamentEliminationDirect(config)) {
        const fixtureSlot = fixtures.find(f => f.matchdayId === matchday.id || f.tournamentDayId === matchday.tournamentDayId)?.slot ?? 1;
        const phaseLabel = matchday.phase && matchday.phase !== 'round_robin'
            ? teamTournamentFixturePhaseLabel(matchday.phase, fixtureSlot)
            : 'Sfida a eliminazione diretta';
        const reminderHtml = renderTeamTournamentEliminationCompletedFixtures(teams, fixtures, allMatchdays, matchday.id, config);
        const eliminationContent = `
            <style>
                @page { size: A4; margin: 12mm 10mm; }
                body {
                    font-family: 'Manrope', sans-serif;
                font-feature-settings: 'cv11', 'tnum', 'lnum';
                    font-size: 11px;
                    line-height: 1.3;
                    margin: 0;
                    padding: 0;
                    background: white;
                    -webkit-print-color-adjust: exact;
                    print-color-adjust: exact;
                }
                h1 { font-size: 22px; margin: 0 0 8px 0; color: #111827; font-weight: bold; text-align: center; }
                h2 { font-size: 14px; margin: 0 0 10px 0; color: #666; font-weight: normal; text-align: center; }
                .separator { border-bottom: 3px solid #1e3a6e; margin: 16px 0; }
                .meta { display: flex; justify-content: space-between; align-items: baseline; font-size: 11px; color: #374151; margin-bottom: 10px; }
                table { width: 100%; border-collapse: collapse; }
                th { background: #1e3a6e; color: white; font-size: 11px; padding: 5px 6px; text-align: center; border: 1px solid #e5e7eb; }
                td { border: 1px solid #e5e7eb; }
                .avoid-break { break-inside: avoid; page-break-inside: avoid; }
                @media print {
                    .avoid-break { break-inside: avoid; page-break-inside: avoid; }
                    tr { break-inside: avoid; page-break-inside: avoid; }
                }
                .footer { margin-top: 14px; padding-top: 8px; border-top: 1px solid #e5e7eb; font-size: 8px; color: #666; }
            </style>
            <div class="print-page">
                <h1>${escapeHtml(tournament.name)}</h1>
                <h2>${escapeHtml(tournament.club)}</h2>
                ${matchday.status !== 'completed' ? `
                <div style="display:flex; justify-content:center; margin: 0 0 8px 0;">
                    <div style="display:inline-flex; align-items:center; border:1px solid #fcd34d; background:#fffbeb; color:#92400e; border-radius:999px; padding:4px 10px; font-size:11px; font-weight:800;">
                        Dati parziali - Giornata da completare
                    </div>
                </div>
                ` : ''}
                <div class="separator"></div>
                <div class="meta">
                    <div>${new Date(matchday.date).toLocaleDateString('it-IT').replace(/\//g, '.')}</div>
                    <div>${phaseLabel}</div>
                </div>
                <div style="text-align:center; font-size: 16px; margin: 8px 0 12px 0; color: #111;">
                    <span style="font-weight: 700;">${team1Name}</span>
                    <span style="font-weight: 400; margin: 0 8px;">vs</span>
                    <span style="font-weight: 700;">${team2Name}</span>
                </div>
                <div class="avoid-break">
                    <table>
                        <tbody>
                            ${matchRows}
                        </tbody>
                    </table>
                </div>
                ${finalLine ? `<div class="avoid-break"><div class="separator" style="margin: 12px 0 12px 0;"></div>${finalLine}</div>` : ''}
                <div class="separator" style="margin: 12px 0 12px 0;"></div>
                <div class="avoid-break">
                    <h3 style="font-size: 13px; font-weight: 900; margin: 0 0 8px 0; padding: 7px 10px; background: #1e3a6e; color: #ffffff;">
                        Riepilogo tabellone
                    </h3>
                    ${reminderHtml}
                </div>
                <div class="footer">
                    <div style="text-align: left; margin-bottom: 4px;">Padel ELO Manager - Versione ${APP_VERSION} © Mattia Ianniello, ${APP_MONTH}</div>
                    <div style="text-align: right; font-size: 8px;">${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}, ${new Date().toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'})}</div>
                </div>
            </div>
        `;

        return openPrintWindow(printTitle, eliminationContent, '', existingWindow);
    }

    const standingsCtx = (() => {
        const idx = allMatchdays.findIndex(md => md.id === matchdayId);
        const slice = idx >= 0 ? allMatchdays.slice(0, idx + 1) : allMatchdays;
        const totalTournament = expectedTeamTournamentTotalMatchdays(config);
        const playedTournament = slice.filter(md => md.status === 'completed' && md.summary).length;
        const totalRoundRobin = expectedTeamTournamentRoundRobinMatchdays(config);
        const playedRoundRobin = slice
            .filter(md => (md.phase ?? 'round_robin') === 'round_robin')
            .filter(md => md.status === 'completed' && md.summary).length;
        return {
            slice,
            standings: calculateTeamTournamentStandings(teams, slice, config.scoringType),
            playedRoundRobin,
            totalRoundRobin,
            playedTournament,
            totalTournament,
        };
    })();

    const standingsHtml = renderTeamTournamentStandingsTable(
        standingsCtx.standings,
        config.scoringType,
        'Classifica',
        {
            played: standingsCtx.playedRoundRobin,
            total: standingsCtx.totalRoundRobin,
            provisional: standingsCtx.playedRoundRobin < standingsCtx.totalRoundRobin
        },
        standingsCtx.playedRoundRobin >= standingsCtx.totalRoundRobin
            ? standingsCtx.standings.slice(0, getQualifiedTeamCount(config)).map(r => r.teamNumber)
            : []
    );

    const playerStandingsHtml = renderTeamTournamentPlayerStandingsTable(
        teams,
        standingsCtx.slice,
        standingsCtx.playedRoundRobin < standingsCtx.totalRoundRobin
    );

		    const content = `
		        <style>
		            @page { size: A4; margin: 12mm 10mm; }
		            body {
		                font-family: 'Manrope', sans-serif;
                font-feature-settings: 'cv11', 'tnum', 'lnum';
		                font-size: 11px;
		                line-height: 1.3;
		                margin: 0;
		                padding: 0;
		                background: white;
		                -webkit-print-color-adjust: exact;
		                print-color-adjust: exact;
		            }
		            h1 { font-size: 22px; margin: 0 0 8px 0; color: #111827; font-weight: bold; text-align: center; }
		            h2 { font-size: 14px; margin: 0 0 10px 0; color: #666; font-weight: normal; text-align: center; }
		            .separator { border-bottom: 3px solid #1e3a6e; margin: 16px 0; }
		            .meta { display: flex; justify-content: space-between; align-items: baseline; font-size: 11px; color: #374151; margin-bottom: 10px; }
		            table { width: 100%; border-collapse: collapse; }
		            th { background: #1e3a6e; color: white; font-size: 11px; padding: 5px 6px; text-align: center; border: 1px solid #e5e7eb; }
		            td { border: 1px solid #e5e7eb; }
	            .avoid-break { break-inside: avoid; page-break-inside: avoid; }
	            @media print {
	                .avoid-break { break-inside: avoid; page-break-inside: avoid; }
	                tr { break-inside: avoid; page-break-inside: avoid; }
	            }
                .footer { margin-top: 14px; padding-top: 8px; border-top: 1px solid #e5e7eb; font-size: 8px; color: #666; }
	        </style>
	        <div class="print-page">
	        <h1>${escapeHtml(tournament.name)}</h1>
	        <h2>${escapeHtml(tournament.club)}</h2>
                ${matchday.status !== 'completed' ? `
                <div style="display:flex; justify-content:center; margin: 0 0 8px 0;">
                    <div style="display:inline-flex; align-items:center; border:1px solid #fcd34d; background:#fffbeb; color:#92400e; border-radius:999px; padding:4px 10px; font-size:11px; font-weight:800;">
                        Dati parziali - Giornata da completare
                    </div>
                </div>
                ` : ''}
	        <div class="separator"></div>
	        <div class="meta">
	            <div>${new Date(matchday.date).toLocaleDateString('it-IT').replace(/\//g, '.')}</div>
	            <div>${matchday.roundNumber ? `Giornata ${matchday.roundNumber}` : ''}</div>
	        </div>
	        <div style="text-align:center; font-size: 16px; margin: 8px 0 12px 0; color: #111;">
	            <span style="font-weight: 700;">${team1Name}</span>
	            <span style="font-weight: 400; margin: 0 8px;">vs</span>
	            <span style="font-weight: 700;">${team2Name}</span>
	        </div>
	        <div class="avoid-break">
	            <table>
	                <tbody>
	                    ${matchRows}
	                </tbody>
	            </table>
	        </div>
	        ${finalLine ? `<div class="avoid-break"><div class="separator" style="margin: 12px 0 12px 0;"></div>${finalLine}<div class="separator" style="margin: 12px 0 12px 0;"></div></div>` : ''}
	        <div class="avoid-break">
	            ${standingsHtml}
	            ${playerStandingsHtml}
	        </div>
            <div class="footer">
                <div style="text-align: left; margin-bottom: 4px;">Padel ELO Manager - Versione ${APP_VERSION} © Mattia Ianniello, ${APP_MONTH}</div>
                <div style="text-align: right; font-size: 8px;">${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}, ${new Date().toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'})}</div>
            </div>
            </div>
	    `;

    return openPrintWindow(printTitle, content, "", existingWindow);
};

export const printTeamTournamentReport = (
    tournament: Pick<Tournament, 'name' | 'club' | 'type'>,
    config: TeamTournamentConfig,
    teams: TeamTournamentTeam[],
    matchdays: TeamTournamentMatchday[],
    fixtures: TeamTournamentFixture[] = [],
    existingWindow?: Window | null
): boolean => {
    if (tournament.type !== TournamentType.TorneoASquadre) {
        showHIGAlert('Formato torneo non supportato per la stampa a squadre.');
        return false;
    }

    const printTitle = `${tournament.name.replace(' - ', ', ')}, Riepilogo Torneo, ${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}`;

    if (isTeamTournamentEliminationDirect(config)) {
        const bracketHtml = renderTeamTournamentEliminationBracket(teams, fixtures, matchdays, config);
        const playedFixtures = fixtures.filter(f => f.status === 'completed' && !f.isBye).length;
        const totalFixtures = fixtures.filter(f => !f.isBye).length;
        const pageStyles = `
            @page { size: A4 landscape; margin: 12mm 12mm; }
            body {
                font-family: 'Manrope', sans-serif;
                font-feature-settings: 'cv11', 'tnum', 'lnum';
                font-size: 11px;
                line-height: 1.3;
                margin: 0;
                padding: 0;
                background: white;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }
            .print-page {
                max-width: none;
            }
            h1 { font-size: 22px; margin: 0 0 8px 0; color: #111827; font-weight: bold; text-align: center; }
            h2 { font-size: 14px; margin: 0 0 10px 0; color: #666; font-weight: normal; text-align: center; }
            .separator { border-bottom: 3px solid #1e3a6e; margin: 16px 0; }
            .summary-strip {
                display: flex;
                justify-content: center;
                gap: 20px;
                margin: 0 0 10px 0;
                font-size: 10px;
                color: #334155;
            }
            .summary-pill {
                display: inline-block;
                padding: 4px 9px;
                border: 1px solid #cbd5e1;
                background: #f0f5ff;
                font-weight: 800;
            }
            .bracket-grid {
                display: grid;
                grid-template-columns: repeat(${Math.max(1, Math.min(TEAM_ELIMINATION_PHASES.filter(phase => fixtures.some(f => f.phase === phase)).length, 5))}, minmax(0, 1fr));
                gap: 6px;
                align-items: start;
            }
            .bracket-column-title {
                text-align: center;
                font-size: 10px;
                font-weight: 900;
                color: #111;
                background: #f8fafc;
                padding: 4px 5px;
                margin-bottom: 5px;
                text-transform: uppercase;
                letter-spacing: 0.04em;
                line-height: 1.1;
            }
            .bracket-column-body {
                display: flex;
                flex-direction: column;
                gap: 7px;
            }
            .bracket-match {
                border: 1px solid #cbd5e1;
                background: #ffffff;
                padding: 4px 5px;
                min-height: 46px;
            }
            .bracket-match-final {
                border-color: #f59e0b;
                background: #fef3c7;
            }
            .bracket-match-completed {
                box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.08);
            }
            .bracket-match-head {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 6px;
            }
            .bracket-slot {
                font-size: 9px;
                font-weight: 900;
                color: #0f172a;
                line-height: 1.05;
            }
            .bracket-badge {
                display: inline-block;
                padding: 2px 6px;
                background: #e2e8f0;
                color: #0f172a;
                font-size: 8px;
                font-weight: 900;
            }
            .bracket-badge-score {
                background: #f8fafc;
                color: #ffffff;
            }
            .bracket-date {
                margin-top: 2px;
                font-size: 8px;
                color: #64748b;
                text-align: center;
                min-height: 9px;
                line-height: 1;
            }
            .bracket-team-row {
                margin-top: 3px;
                padding: 2px 4px;
                border: 1px solid #e5e7eb;
                background: #ffffff;
                font-size: 9px;
                font-weight: 700;
                text-align: center;
                min-height: 16px;
                display: flex;
                align-items: center;
                justify-content: center;
                line-height: 1.05;
                word-break: break-word;
                overflow-wrap: anywhere;
            }
            .footer { margin-top: 10px; padding-top: 6px; border-top: 1px solid #e5e7eb; font-size: 7px; color: #666; }
        `;

        const content = `
            <div class="print-page">
                <h1>${escapeHtml(tournament.name)}</h1>
                <h2>${escapeHtml(tournament.club)}</h2>
                ${playedFixtures < totalFixtures ? `
                <div style="display:flex; justify-content:center; margin: 0 0 8px 0;">
                    <div style="display:inline-flex; align-items:center; border:1px solid #fcd34d; background:#fffbeb; color:#92400e; border-radius:999px; padding:4px 10px; font-size:11px; font-weight:800;">
                        Dati parziali - torneo in corso
                    </div>
                </div>
                ` : ''}
                <div class="separator"></div>
                <div class="summary-strip">
                    <span class="summary-pill">Eliminazione Diretta</span>
                    <span class="summary-pill">Sfide completate: ${playedFixtures}/${totalFixtures}</span>
                    <span class="summary-pill">Finale secca 1°-2°</span>
                </div>
                ${bracketHtml}
                <div class="footer">
                    <div style="text-align: left; margin-bottom: 4px;">Padel ELO Manager - Versione ${APP_VERSION} © Mattia Ianniello, ${APP_MONTH}</div>
                    <div style="text-align: right; font-size: 8px;">${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}, ${new Date().toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'})}</div>
                </div>
            </div>
        `;

        return openPrintWindow(printTitle, content, pageStyles, existingWindow);
    }

    const standings = calculateTeamTournamentStandings(teams, matchdays, config.scoringType);
    const totalRoundRobin = expectedTeamTournamentRoundRobinMatchdays(config);
    const playedRoundRobin = matchdays
        .filter(md => (md.phase ?? 'round_robin') === 'round_robin')
        .filter(md => md.status === 'completed' && md.summary).length;
    const standingsHtml = renderTeamTournamentStandingsTable(
        standings,
        config.scoringType,
        'Classifica',
        { played: playedRoundRobin, total: totalRoundRobin, provisional: playedRoundRobin < totalRoundRobin },
        playedRoundRobin >= totalRoundRobin
            ? standings.slice(0, getQualifiedTeamCount(config)).map(r => r.teamNumber)
            : []
    );

    const teamNameByNumber = (teamNumber: number) => {
        const team = teams.find(t => t.teamNumber === teamNumber);
        return escapeHtml(team?.name || `Squadra ${teamNumber}`);
    };

    const isFinalStageCompleted = (() => {
        if (String(config.format || 'ROUND ROBIN') !== 'ROUND ROBIN') return false;
        if (!config.roundRobinFinalPhase) return false;
        const hasCompleted = (phase: any, slot: number) => fixtures.some(f => f.phase === phase && f.slot === slot && f.status === 'completed');
        if (config.roundRobinFinalPhase === 'FINALI') {
            return hasCompleted('final_1_2', 1);
        }
        if (config.roundRobinFinalPhase === 'SEMIFINALI E FINALI') {
            return (
                hasCompleted('semifinal', 1) &&
                hasCompleted('semifinal', 2) &&
                hasCompleted('final_3_4', 1) &&
                hasCompleted('final_1_2', 1)
            );
        }
        if (config.roundRobinFinalPhase === 'QUARTI, SEMIFINALI E FINALI') {
            return (
                hasCompleted('quarterfinal', 1) &&
                hasCompleted('quarterfinal', 2) &&
                hasCompleted('quarterfinal', 3) &&
                hasCompleted('quarterfinal', 4) &&
                hasCompleted('semifinal', 1) &&
                hasCompleted('semifinal', 2) &&
                hasCompleted('final_3_4', 1) &&
                hasCompleted('final_1_2', 1)
            );
        }
        return false;
    })();

    const isReportCompleted = (playedRoundRobin >= totalRoundRobin) && isFinalStageCompleted;

    const playerStandingsHtml = renderTeamTournamentPlayerStandingsTable(
        teams,
        matchdays,
        !isReportCompleted
    );

    const matchdayByPair = new Map<string, TeamTournamentMatchday>();
    matchdays.forEach(md => {
        const a = Math.min(md.team1Number, md.team2Number);
        const b = Math.max(md.team1Number, md.team2Number);
        matchdayByPair.set(`${a}-${b}`, md);
    });

    const schedule = (config.schedule || null) as TeamTournamentSchedule | null;
    const days = schedule?.kind === 'round_robin' ? schedule.days : [];

    // Defensive dedupe: we should never show the same RR pairing twice in the report.
    const seenPairs = new Set<string>();
    const pairKey = (a: number, b: number) => `${Math.min(a, b)}-${Math.max(a, b)}`;

	    const renderCompletedSubMatches = (md: TeamTournamentMatchday | null, swap: boolean = false) => {
	        if (!md) return '';
	        const visible = (md.subMatches || [])
	            .filter(sm => !sm.cancelled)
	            .filter(sm => Array.isArray(sm.sets) && !teamTournamentScoreIsBlank(sm.sets));

	        if (visible.length === 0) return '';

	        const rows = visible.map((sm, idx) => {
	            const rawT1 = (sm.team1Players || []).map(p => `${escapeHtml(p.name)} ${escapeHtml(p.surname)}`.trim()).join(' & ');
	            const rawT2 = (sm.team2Players || []).map(p => `${escapeHtml(p.name)} ${escapeHtml(p.surname)}`.trim()).join(' & ');

                const t1Players = swap ? rawT2 : rawT1;
                const t2Players = swap ? rawT1 : rawT2;

	            const sets = sm.sets || null;
                const swappedSets = swap ? (sets || []).map(s => ({...s, team1: s.team2, team2: s.team1})) : sets;
	            const scoreTextHtml = formatScoreBoxes(swappedSets, false);

                const t1Won = sm.winner === 'team1';
                const t2Won = sm.winner === 'team2';
                const leftWon = swap ? t2Won : t1Won;
                const rightWon = swap ? t1Won : t2Won;
                const t1Weight = leftWon ? 'bold' : 'normal';
                const t2Weight = rightWon ? 'bold' : 'normal';

	            return `
	                <tr style="height: 18px;">
	                    <td style="text-align: center; width: 10%; font-size: 9px; padding: 2px 4px;">Partita ${idx + 1}</td>
	                    <td style="width: 32%; text-align: right; font-size: 10px; padding: 2px 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: ${t1Weight};">${t1Players}</td>
	                    <td style="text-align: center; width: 26%; font-size: 10px; padding: 2px 4px; white-space: nowrap;">
	                        ${scoreTextHtml}
	                    </td>
	                    <td style="width: 32%; text-align: left; font-size: 10px; padding: 2px 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: ${t2Weight};">${t2Players}</td>
	                </tr>
	            `;
	        }).join('');

	        return `
	            <div style="margin-top: 6px;" class="avoid-break">
	                <table style="width: 100%; border-collapse: collapse;">
	                    <tbody>
	                        ${rows}
	                    </tbody>
	                </table>
	            </div>
	        `;
	    };

    const daySections = days.map(day => {
        const byeLine = day.byeTeamNumber
            ? `<div style="margin: 6px 0 8px 0; font-size: 11px; color: #374151;">Riposa: <strong>${teamNameByNumber(day.byeTeamNumber)}</strong></div>`
            : '';

        const dayMatches = (day.matches || []).filter(m => {
            const key = pairKey(Number(m.team1Number), Number(m.team2Number));
            if (seenPairs.has(key)) return false;
            seenPairs.add(key);
            return true;
        });

        const blocks = dayMatches.map((m, idx) => {
            const a = Math.min(m.team1Number, m.team2Number);
            const b = Math.max(m.team1Number, m.team2Number);
            const md = matchdayByPair.get(`${a}-${b}`) || null;

            const leftName = teamNameByNumber(m.team1Number);
            const rightName = teamNameByNumber(m.team2Number);

	            const overall = (() => {
	                if (md?.summary) {
	                    const swap = (md.team1Number !== m.team1Number);
	                    const s = md.summary;
	                    const t1w = Number.isFinite(Number(s[swap ? 'team2Wins' : 'team1Wins'])) ? Number(s[swap ? 'team2Wins' : 'team1Wins']) : '';
	                    const t2w = Number.isFinite(Number(s[swap ? 'team1Wins' : 'team2Wins'])) ? Number(s[swap ? 'team1Wins' : 'team2Wins']) : '';
                        if (t1w !== '' || t2w !== '') {
                            return `<div style="display: inline-flex; align-items: center; justify-content: center;"><span style="background-color: #FF9500; color: white; padding: 4px 8px; font-weight: 900; font-size: 12px; display: inline-block; line-height: 1; border-radius: 3px; min-width: 20px; text-align: center;">${t1w}</span><span style="margin: 0 4px; font-weight: bold; color: #4b5563;">-</span><span style="background-color: #FF9500; color: white; padding: 4px 8px; font-weight: 900; font-size: 12px; display: inline-block; line-height: 1; border-radius: 3px; min-width: 20px; text-align: center;">${t2w}</span></div>`;
                        }
	                }
                    if (md?.subMatches && md.subMatches.length > 0) {
                        const played = md.subMatches.filter(sm => !sm.cancelled && Array.isArray(sm.sets) && !teamTournamentScoreIsBlank(sm.sets) && sm.winner);
                        if (played.length > 0) {
                            const swap = (md.team1Number !== m.team1Number);
                            const t1w = played.filter(sm => sm.winner === (swap ? 'team2' : 'team1')).length;
                            const t2w = played.filter(sm => sm.winner === (swap ? 'team1' : 'team2')).length;
                            return `<div style="display: inline-flex; align-items: center; justify-content: center;"><span style="background-color: #FF9500; color: white; padding: 4px 8px; font-weight: 900; font-size: 12px; display: inline-block; line-height: 1; border-radius: 3px; min-width: 20px; text-align: center;">${t1w}</span><span style="margin: 0 4px; font-weight: bold; color: #4b5563;">-</span><span style="background-color: #FF9500; color: white; padding: 4px 8px; font-weight: 900; font-size: 12px; display: inline-block; line-height: 1; border-radius: 3px; min-width: 20px; text-align: center;">${t2w}</span></div>`;
                        }
                    }
                    return '';
	            })();

            const isSwapped = md ? (md.team1Number !== m.team1Number) : false;
            const subTable = renderCompletedSubMatches(md, isSwapped);
            const dateChip = (md?.date)
                ? `<span style="margin-left: 8px; font-size: 10px; color:#6b7280; font-weight: 600;">${new Date(md.date).toLocaleDateString('it-IT').replace(/\//g, '.')}</span>`
                : '';

            return `
                <div style="margin-top: 10px; padding: 8px 10px; border: 1px solid #e5e7eb; background: #ffffff;" class="avoid-break">
                    <div style="display:flex; justify-content: space-between; align-items: center;">
                        <div style="font-size: 11px; font-weight: bold; color: #111;">
                            <span>Partita ${idx + 1} di ${dayMatches.length}</span>
                            ${dateChip}
                        </div>
                        <div>${overall}</div>
                    </div>
                    <div style="margin-top: 4px; text-align:center; font-size: 12px; color: #111;">
                        <span style="font-weight: 700;">${leftName}</span>
                        <span style="font-weight: 400; margin: 0 6px;">vs</span>
                        <span style="font-weight: 700;">${rightName}</span>
                    </div>
                    ${subTable}
                </div>
            `;
        });

        const divider = day.dayNumber === 1 ? '' : `<div style="border-bottom: 3px solid #1e3a6e; margin: 26px 0 26px 0;"></div>`;
        const firstBlock = blocks[0] || '';
        const remainingBlocks = blocks.slice(1).join('');

	        return `
	            <div>
	                <div class="section-block">
	                ${divider}
		                <h3 style="font-size: 13px; font-weight: 900; margin: 0 0 4px 0; padding: 7px 10px; background: #1e3a6e; color: #ffffff;">
		                    Giornata ${day.dayNumber} di ${days.length}
		                </h3>
	                ${byeLine}
	                ${firstBlock}
	                </div>
	                ${remainingBlocks}
	            </div>
	        `;
	    });
    const firstDaySection = daySections[0] || '';
    const remainingDaySections = daySections.slice(1).join('');
    const daysHtml = daySections.join('');

    const matchdayByTournamentDayId = new Map<string, TeamTournamentMatchday>();
    matchdays.forEach(md => {
        matchdayByTournamentDayId.set(md.tournamentDayId, md);
    });

    const renderFixtureSummary = (fixture: TeamTournamentFixture) => {
        const md = fixture.tournamentDayId ? (matchdayByTournamentDayId.get(fixture.tournamentDayId) || null) : null;
        const resolveWinnerLoser = (phase: TeamTournamentFixture['phase'], slot: number) => {
            const sourceFixture = fixtures.find(f => f.phase === phase && f.slot === slot);
            if (sourceFixture?.winnerTeamNumber) {
                return { winner: sourceFixture.winnerTeamNumber, loser: sourceFixture.loserTeamNumber ?? null };
            }
            if (!sourceFixture?.tournamentDayId) return null;
            const sourceMd = matchdayByTournamentDayId.get(sourceFixture.tournamentDayId);
            const s = sourceMd?.summary || null;
            if (!sourceMd || sourceMd.status !== 'completed' || !s?.winner) return null;
            if (s.winner === 'team1') {
                return { winner: sourceMd.team1Number, loser: sourceMd.team2Number };
            }
            if (s.winner === 'team2') {
                return { winner: sourceMd.team2Number, loser: sourceMd.team1Number };
            }
            return null;
        };
        const fixturePlaceholder = (side: 'left' | 'right') => {
            const dep = fixture.dependsOn;
            if (!dep) return 'Squadra da definire';
            if (dep.type === 'winners' && dep.from === 'semifinal') {
                const result = resolveWinnerLoser('semifinal', side === 'left' ? 1 : 2);
                if (result?.winner) return teamNameByNumber(result.winner);
            }
            if (dep.type === 'losers' && dep.from === 'semifinal') {
                const result = resolveWinnerLoser('semifinal', side === 'left' ? 1 : 2);
                if (result?.loser) return teamNameByNumber(result.loser);
            }
            if (dep.type === 'winners' && dep.from === 'quarterfinal' && Array.isArray(dep.slots)) {
                const slot = side === 'left' ? dep.slots[0] : dep.slots[1];
                const result = resolveWinnerLoser('quarterfinal', slot);
                if (result?.winner) return teamNameByNumber(result.winner);
            }
            if (dep.type === 'winners' && dep.from === 'semifinal') {
                return side === 'left' ? 'Vincente 1^ semifinale' : 'Vincente 2^ semifinale';
            }
            if (dep.type === 'losers' && dep.from === 'semifinal') {
                return side === 'left' ? 'Perdente 1^ semifinale' : 'Perdente 2^ semifinale';
            }
            if (dep.type === 'winners' && dep.from === 'quarterfinal' && Array.isArray(dep.slots)) {
                return side === 'left'
                    ? `Vincente ${dep.slots[0]}° quarto`
                    : `Vincente ${dep.slots[1]}° quarto`;
            }
            return 'Squadra da definire';
        };
        const leftName = fixture.team1Number ? teamNameByNumber(fixture.team1Number) : fixturePlaceholder('left');
        const rightName = fixture.team2Number ? teamNameByNumber(fixture.team2Number) : fixturePlaceholder('right');
        const dateLine = (md?.status === 'completed' && md?.date)
            ? `<div style="font-size: 10px; color: #6b7280; margin-top: 3px;">${new Date(md.date).toLocaleDateString('it-IT').replace(/\//g, '.')}</div>`
            : '';
        const overall = (md?.status === 'completed' && md?.summary)
            ? (() => {
                const swap = fixture.team1Number && fixture.team2Number && md.team1Number !== fixture.team1Number;
                const s = md.summary;
                const t1w = getTeamTournamentScoreValue(s, swap ? 'team2Wins' : 'team1Wins', config);
	                    const t2w = getTeamTournamentScoreValue(s, swap ? 'team1Wins' : 'team2Wins', config);
                return `<div style="display: inline-flex; align-items: center; justify-content: center;"><span style="background-color: #16a34a; color: white; padding: 4px 8px; font-weight: 900; font-size: 12px; display: inline-block; line-height: 1; border-radius: 3px; min-width: 20px; text-align: center;">${t1w}</span><span style="margin: 0 4px; font-weight: bold; color: #4b5563;">-</span><span style="background-color: #16a34a; color: white; padding: 4px 8px; font-weight: 900; font-size: 12px; display: inline-block; line-height: 1; border-radius: 3px; min-width: 20px; text-align: center;">${t2w}</span></div>`;
            })()
            : '';

        const subTable = md ? renderCompletedSubMatches(md) : '';
        const isGrandFinal = fixture.phase === 'final_1_2';
        const cardStyles = isGrandFinal
            ? 'border: 1px solid #f59e0b; background: #fef3c7;'
            : 'border: 1px solid #e5e7eb; background: #ffffff;';
        const titleColor = isGrandFinal ? '#92400e' : '#111';
        const textColor = isGrandFinal ? '#78350f' : '#111';

        return `
            <div style="margin-top: 10px; padding: 8px 10px; ${cardStyles}" class="avoid-break">
                <div style="display:flex; justify-content: space-between; align-items: center; gap: 8px;">
                    <div>
                        <div style="font-size: 11px; font-weight: 900; color: ${titleColor};">${teamTournamentFixturePhaseLabel(fixture.phase, fixture.slot)}</div>
                        ${dateLine}
                    </div>
                    <div>${overall}</div>
                </div>
                <div style="margin-top: 6px; text-align:center; font-size: 12px; color: ${textColor};">
                    <span style="font-weight: 700;">${leftName}</span>
                    <span style="font-weight: 400; margin: 0 6px;">vs</span>
                    <span style="font-weight: 700;">${rightName}</span>
                </div>
                ${subTable}
            </div>
        `;
    };

    const phaseFixturesHtml = fixtures.length > 0
        ? (() => {
            const fixtureBlocks = fixtures.map(renderFixtureSummary);
            const firstFixture = fixtureBlocks[0] || '';
            const remainingFixtures = fixtureBlocks.slice(1).join('');
            return `
            <div>
                <div class="section-block">
                    <div style="border-bottom: 3px solid #1e3a6e; margin: 26px 0 26px 0;"></div>
                    <h3 style="font-size: 13px; font-weight: 900; margin: 0 0 4px 0; padding: 7px 10px; background: #1e3a6e; color: #ffffff; text-align: center;" class="avoid-break">
                        Fase Finale
                    </h3>
                    ${firstFixture}
                </div>
                ${remainingFixtures}
            </div>
        `;
        })()
        : '';
    const finalStandingsHtml = (() => {
        if (!isReportCompleted) return '';

        const fixtureByPhaseSlot = new Map<string, any>();
        fixtures.forEach(f => fixtureByPhaseSlot.set(`${f.phase}:${f.slot}`, f));

        const getWinnerLoser = (md: TeamTournamentMatchday | null) => {
            const s = md?.summary;
            if (!md || md.status !== 'completed' || !s?.winner) return null;
            if (s.winner === 'team1') return { winner: md.team1Number, loser: md.team2Number };
            if (s.winner === 'team2') return { winner: md.team2Number, loser: md.team1Number };
            return null;
        };

        const rrOrder = standings.map(r => r.teamNumber);
        const used = new Set<number>();
        const out: Array<{ pos: number; teamNumber: number; name: string }> = [];
        const push = (teamNumber: number | null, pos: number) => {
            if (!teamNumber) return;
            if (used.has(teamNumber)) return;
            used.add(teamNumber);
            out.push({ pos, teamNumber, name: teamNameByNumber(teamNumber) });
        };

        const fxFinal12 = fixtureByPhaseSlot.get('final_1_2:1') || null;
        const fxFinal34 = fixtureByPhaseSlot.get('final_3_4:1') || null;
        const mdFinal12 = fxFinal12?.tournamentDayId ? (matchdayByTournamentDayId.get(fxFinal12.tournamentDayId) || null) : null;
        const mdFinal34 = fxFinal34?.tournamentDayId ? (matchdayByTournamentDayId.get(fxFinal34.tournamentDayId) || null) : null;

        const r12 = getWinnerLoser(mdFinal12);
        const r34 = getWinnerLoser(mdFinal34);

        if (r12?.winner) push(r12.winner, 1);
        if (r12?.loser) push(r12.loser, 2);
        if (r34?.winner) push(r34.winner, 3);
        if (r34?.loser) push(r34.loser, 4);

        let nextPos = out.length + 1;
        for (const tn of rrOrder) {
            if (used.has(tn)) continue;
            push(tn, nextPos);
            nextPos += 1;
        }

        const rows = out
            .slice()
            .sort((a, b) => a.pos - b.pos)
            .map(r => {
                const medalStyle =
                    r.pos === 1 ? 'background: #fef3c7;' :
                    r.pos === 2 ? 'background: #e5e7eb;' :
                    r.pos === 3 ? 'background: #fed7aa;' :
                    '';
                const nameStyle = (r.pos <= 3) ? 'font-weight: 900;' : 'font-weight: 700;';
                return `
                <tr style="height: 26px; ${medalStyle}">
                    <td style="text-align:center; font-size: 13px; padding: 7px 10px; border: 1px solid #e5e7eb; width: 52px; font-weight: 900;">${r.pos}.</td>
                    <td style="text-align:center; font-size: 13px; padding: 7px 10px; border: 1px solid #e5e7eb; ${nameStyle}">${escapeHtml(r.name)}</td>
                </tr>
                `;
            })
            .join('');

        const rosterLineForTeam = (teamNumber: number | null) => {
            if (!teamNumber) return '—';
            const team = teams.find(t => t.teamNumber === teamNumber) || null;
            const roster = (team?.players || [])
                .map(p => ({ name: String(p?.name || '').trim(), surname: String(p?.surname || '').trim() }))
                .filter(p => p.surname);
            if (roster.length === 0) return '—';
            return roster
                .map((p, idx) => idx === 0 ? `${escapeHtml(p.surname)} (C)` : escapeHtml(p.surname))
                .join(', ');
        };

        const top3LineBlocks = out
            .slice()
            .sort((a, b) => a.pos - b.pos)
            .filter(r => r.pos >= 1 && r.pos <= 3)
            .map(r => {
                const ord =
                    r.pos === 1 ? '1^' :
                    r.pos === 2 ? '2^' :
                    r.pos === 3 ? '3^' :
                    `${r.pos}^`;
                const roster = rosterLineForTeam(r.teamNumber);
                const bg =
                    r.pos === 1 ? 'background: #fef3c7; border-color: #f59e0b;' :
                    r.pos === 2 ? 'background: #e5e7eb; border-color: #9ca3af;' :
                    'background: #fed7aa; border-color: #fb923c;';
                return `
                    <div class="avoid-break" style="border: 1px solid #e5e7eb; padding: 10px 12px; ${bg} margin-top: 10px;">
                        <div style="font-size: 13px; font-weight: 900; color: #111; text-align: center;">
                            ${ord} Classificata: ${escapeHtml(r.name)}
                        </div>
                        <div style="margin-top: 6px; font-size: 11px; color: #374151; text-align: center;">
                            ${roster}
                        </div>
                    </div>
                `;
            });
        const firstTop3Line = top3LineBlocks[0] || '';
        const remainingTop3Lines = top3LineBlocks.slice(1).join('');

        const restRows = out
            .slice()
            .sort((a, b) => a.pos - b.pos)
            .filter(r => r.pos >= 4)
            .map(r => `
                <tr style="height: 24px;">
                    <td style="text-align:center; font-size: 13px; padding: 7px 10px; border: 1px solid #e5e7eb; width: 52px; font-weight: 900;">${r.pos}.</td>
                    <td style="text-align:center; font-size: 13px; padding: 7px 10px; border: 1px solid #e5e7eb; font-weight: 700;">${escapeHtml(r.name)}</td>
                </tr>
            `)
            .join('');

        return `
            <div>
                <div class="section-block">
                <div style="border-bottom: 3px solid #1e3a6e; margin: 26px 0 26px 0;"></div>
                <h3 style="font-size: 14px; font-weight: 900; margin: 0 0 6px 0; padding: 8px 10px; background: #1e3a6e; color: #ffffff; text-align: center;">
                    Classifica Finale
                </h3>
                ${firstTop3Line}
                </div>
                ${remainingTop3Lines}
                ${restRows ? `
                    <div class="avoid-break" style="margin-top: 12px;">
                        <table style="width: 100%; border-collapse: collapse;">
                            <tbody>
                                ${restRows}
                            </tbody>
                        </table>
                    </div>
                ` : ''}
            </div>
        `;
    })();

    const completedHeaderBlock = isReportCompleted
        ? `
            <h3 style="font-size: 13px; font-weight: 900; margin: 0 0 10px 0; padding: 7px 10px; background: #1e3a6e; color: #ffffff; text-align: center;">
                1^ Fase - Round Robin
            </h3>
        `
        : '';

    const appendedStatisticsHtml = isReportCompleted
        ? (() => {
            const blocks = buildTeamTournamentStatisticsBlocksHtml(config, teams, matchdays, false);
            return `
                <div class="section-block">
                <div style="border-bottom: 3px solid #1e3a6e; margin: 26px 0 26px 0;"></div>
                <div style="font-size: 26px; margin: 0 0 10px 0; color: #111827; font-weight: 900; text-align: center;">
                    Statistiche Torneo ${escapeHtml(tournament.name)}
                </div>
                ${blocks}
                </div>
            `;
        })()
        : '';

		const content = `
		        <style>
		            @page { size: A4; margin: 12mm 10mm; }
		            body {
		                font-family: 'Manrope', sans-serif;
                font-feature-settings: 'cv11', 'tnum', 'lnum';
		                font-size: 11px;
		                line-height: 1.3;
		                margin: 0;
		                padding: 0;
		                background: white;
		                -webkit-print-color-adjust: exact;
		                print-color-adjust: exact;
		            }
		            h1 { font-size: 22px; margin: 0 0 8px 0; color: #111827; font-weight: bold; text-align: center; }
		            h2 { font-size: 14px; margin: 0 0 10px 0; color: #666; font-weight: normal; text-align: center; }
		            .separator { border-bottom: 3px solid #1e3a6e; margin: 16px 0; }
		            table { width: 100%; border-collapse: collapse; }
		            td { border: 1px solid #e5e7eb; }
		            .avoid-break { break-inside: avoid; page-break-inside: avoid; }
	            @media print {
	                .avoid-break { break-inside: avoid; page-break-inside: avoid; }
	            }
                .footer { margin-top: 14px; padding-top: 8px; border-top: 1px solid #e5e7eb; font-size: 8px; color: #666; }
	        </style>
	        <div class="print-page">
	        <h1>${escapeHtml(tournament.name)}</h1>
	        <h2>${escapeHtml(tournament.club)}</h2>
                ${!isReportCompleted ? `
                <div style="display:flex; justify-content:center; margin: 0 0 8px 0;">
                    <div style="display:inline-flex; align-items:center; border:1px solid #fcd34d; background:#fffbeb; color:#92400e; border-radius:999px; padding:4px 10px; font-size:11px; font-weight:800;">
                        Dati parziali - torneo in corso
                    </div>
                </div>
                ` : ''}
	        <div class="separator"></div>
            ${isReportCompleted ? `
                <div class="section-block">
                    ${completedHeaderBlock}
                    ${standingsHtml}
                </div>
                ${(playedRoundRobin >= totalRoundRobin) ? phaseFixturesHtml : ''}
                ${finalStandingsHtml}
                <div class="section-block">
                    <div style="border-bottom: 3px solid #1e3a6e; margin: 30px 0 22px 0;"></div>
                    <h3 style="font-size: 13px; font-weight: 900; margin: 0 0 12px 0; padding: 7px 10px; background: #1e3a6e; color: #ffffff; text-align: center;">
                        Riepilogo Round Robin
                    </h3>
                    ${firstDaySection}
                </div>
                ${remainingDaySections}
                ${playerStandingsHtml}
            ` : `
                ${daysHtml}
                <div class="section-block" style="margin-top: 20px;">
                    <div style="border-bottom: 3px solid #1e3a6e; margin: 24px 0 16px 0;"></div>
                    ${standingsHtml}
                    ${playerStandingsHtml}
                </div>
            `}
            ${appendedStatisticsHtml}
            <div class="footer">
                <div style="text-align: left; margin-bottom: 4px;">Padel ELO Manager - Versione ${APP_VERSION} © Mattia Ianniello, ${APP_MONTH}</div>
                <div style="text-align: right; font-size: 8px;">${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}, ${new Date().toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'})}</div>
            </div>
            </div>
	    `;

    return openPrintWindow(printTitle, content, "", existingWindow);
};

const buildTeamTournamentStatisticsBlocksHtml = (
    config: TeamTournamentConfig,
    teams: TeamTournamentTeam[],
    matchdays: TeamTournamentMatchday[],
    isPartial: boolean,
    derivedStats?: any
): string => {
    const normalize = (s: string) => (s || '').trim().toLowerCase();
    const playerKey = (p: TeamTournamentPlayerEntry) => `${normalize(p.name)}|${normalize(p.surname)}`;
    const playerLabel = (p: TeamTournamentPlayerEntry) => `${escapeHtml(p.name)} ${escapeHtml(p.surname)}`.trim();

    const totalRoundRobin = expectedTeamTournamentRoundRobinMatchdays(config);
    const completedMatchdays = matchdays.filter(md => md.status === 'completed');
    const playedMatchdays = completedMatchdays.filter(md =>
        (md.subMatches || []).some(sm => !sm.cancelled && Array.isArray(sm.sets) && !teamTournamentScoreIsBlank(sm.sets))
    );
    const playedRoundRobin = playedMatchdays
        .filter(md => (md.phase ?? 'round_robin') === 'round_robin')
        .length;

    type PlayerAgg = {
        name: string;
        surname: string;
        matchesPlayed: number;
        matchesWon: number;
        matchesLost: number;
        gamesWon: number;
        gamesLost: number;
    };
    const playerAggByKey = new Map<string, PlayerAgg>();
    const upsertAgg = (p: TeamTournamentPlayerEntry) => {
        const key = playerKey(p);
        const existing = playerAggByKey.get(key);
        if (existing) return existing;
        const created: PlayerAgg = {
            name: p.name,
            surname: p.surname,
            matchesPlayed: 0,
            matchesWon: 0,
            matchesLost: 0,
            gamesWon: 0,
            gamesLost: 0,
        };
        playerAggByKey.set(key, created);
        return created;
    };

    const pairAgg = new Map<string, { label: string; played: number; wins: number; draws: number; losses: number }>();
    const bumpPair = (a: TeamTournamentPlayerEntry, b: TeamTournamentPlayerEntry) => {
        const ka = playerKey(a);
        const kb = playerKey(b);
        const [x, y] = [ka, kb].sort();
        const key = `${x}--${y}`;
        const prev = pairAgg.get(key);
        pairAgg.set(key, prev || { label: `${playerLabel(a)} & ${playerLabel(b)}`, played: 0, wins: 0, draws: 0, losses: 0 });
    };

    const streakByKey = new Map<string, { label: string; current: number; best: number }>();
    const touchStreak = (p: TeamTournamentPlayerEntry) => {
        const key = playerKey(p);
        const existing = streakByKey.get(key);
        if (existing) return existing;
        const created = { label: playerLabel(p), current: 0, best: 0 };
        streakByKey.set(key, created);
        return created;
    };

    const chronological = [...playedMatchdays].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const periodo = chronological.length > 0
        ? {
            inizio: new Date(chronological[0].date).toLocaleDateString('it-IT').replace(/\//g, '.'),
            fine: new Date(chronological[chronological.length - 1].date).toLocaleDateString('it-IT').replace(/\//g, '.'),
        }
        : { inizio: '—', fine: '—' };

    let gamesDisputati = 0;
    let partiteDisputate = 0; // sub-match realmente giocati (con set non blank)

    chronological.forEach(md => {
        (md.subMatches || [])
            .filter(sm => !sm.cancelled)
            .forEach(sm => {
                const t1 = sm.team1Players || [];
                const t2 = sm.team2Players || [];

                if (t1.length >= 2) bumpPair(t1[0], t1[1]);
                if (t2.length >= 2) bumpPair(t2[0], t2[1]);

                if (!Array.isArray(sm.sets) || teamTournamentScoreIsBlank(sm.sets)) return;

                const t1Games = (sm.sets || []).reduce((sum: number, s: any) => sum + Number(s.team1 || 0), 0);
                const t2Games = (sm.sets || []).reduce((sum: number, s: any) => sum + Number(s.team2 || 0), 0);
                gamesDisputati += (t1Games + t2Games);
                partiteDisputate += 1;
                const winner =
                    (sm.winner && sm.winner !== 'draw')
                        ? sm.winner
                        : (t1Games === t2Games ? null : (t1Games > t2Games ? 'team1' : 'team2'));

                if (t1.length >= 2) {
                    const key = [playerKey(t1[0]), playerKey(t1[1])].sort().join('--');
                    const p = pairAgg.get(key);
                    if (p) {
                        p.played += 1;
                        if (winner === 'team1') p.wins += 1;
                        else if (winner === 'team2') p.losses += 1;
                        else p.draws += 1;
                    }
                }
                if (t2.length >= 2) {
                    const key = [playerKey(t2[0]), playerKey(t2[1])].sort().join('--');
                    const p = pairAgg.get(key);
                    if (p) {
                        p.played += 1;
                        if (winner === 'team2') p.wins += 1;
                        else if (winner === 'team1') p.losses += 1;
                        else p.draws += 1;
                    }
                }

                t1.forEach(p => {
                    const agg = upsertAgg(p);
                    agg.matchesPlayed += 1;
                    agg.gamesWon += t1Games;
                    agg.gamesLost += t2Games;
                    if (winner === 'team1') agg.matchesWon += 1;
                    else if (winner === 'team2') agg.matchesLost += 1;

                    const st = touchStreak(p);
                    if (winner === 'team1') {
                        st.current += 1;
                        st.best = Math.max(st.best, st.current);
                    } else if (winner === 'team2') {
                        st.current = 0;
                    }
                });
                t2.forEach(p => {
                    const agg = upsertAgg(p);
                    agg.matchesPlayed += 1;
                    agg.gamesWon += t2Games;
                    agg.gamesLost += t1Games;
                    if (winner === 'team2') agg.matchesWon += 1;
                    else if (winner === 'team1') agg.matchesLost += 1;

                    const st = touchStreak(p);
                    if (winner === 'team2') {
                        st.current += 1;
                        st.best = Math.max(st.best, st.current);
                    } else if (winner === 'team1') {
                        st.current = 0;
                    }
                });
            });
    });

    const mediaGamesPerPartita = partiteDisputate > 0 ? (gamesDisputati / partiteDisputate) : 0;

    const top5Players = derivedStats ? derivedStats.top5 : Array.from(playerAggByKey.values())
        .map(p => {
            const diff = p.gamesWon - p.gamesLost;
            const pct = p.matchesPlayed > 0 ? Math.round((p.matchesWon / p.matchesPlayed) * 100) : 0;
            return { ...p, gamesDiff: diff, winPercentage: pct, eloVar: 0 };
        })
        .filter((p: any) => p.matchesPlayed > 0)
        .sort((a: any, b: any) => {
            if (b.eloVar !== a.eloVar) return b.eloVar - a.eloVar;
            return b.gamesDiff - a.gamesDiff;
        })
        .slice(0, 5);

    const playerStandings = derivedStats && derivedStats.playerRows
        ? [...derivedStats.playerRows].sort((a: any, b: any) => {
            if (b.eloVar !== a.eloVar) return b.eloVar - a.eloVar;
            return b.gamesDiff - a.gamesDiff;
        })
        : Array.from(playerAggByKey.values())
        .map(p => {
            const diff = p.gamesWon - p.gamesLost;
            const pct = p.matchesPlayed > 0 ? Math.round((p.matchesWon / p.matchesPlayed) * 100) : 0;
            return { ...p, gamesDiff: diff, winPercentage: pct, eloVar: 0 };
        })
        .filter((p: any) => p.matchesPlayed > 0)
        .sort((a: any, b: any) => {
            if (b.eloVar !== a.eloVar) return b.eloVar - a.eloVar;
            return b.gamesDiff - a.gamesDiff;
        });

    const mostGamesWon = derivedStats ? derivedStats.mostGamesWon : Array.from(playerAggByKey.values())
        .filter(p => p.gamesWon > 0)
        .sort((a, b) => b.gamesWon - a.gamesWon)
        .slice(0, 3);

    const mostGamesLost = derivedStats ? derivedStats.mostGamesLost : Array.from(playerAggByKey.values())
        .filter(p => p.gamesLost > 0)
        .sort((a, b) => b.gamesLost - a.gamesLost)
        .slice(0, 3);

    const bestPairsByWinRate = Array.from(pairAgg.values())
        .filter(p => p.played >= 2)
        .map(p => ({ ...p, winRate: p.played > 0 ? (p.wins / p.played) * 100 : 0 }))
        .sort((a, b) => {
            if (b.winRate !== a.winRate) return b.winRate - a.winRate;
            return b.played - a.played;
        })
        .slice(0, 3);

    const topStreak = Array.from(streakByKey.values())
        .filter(s => s.best > 0)
        .sort((a, b) => b.best - a.best)
        .slice(0, 5);

    const totalPlayers = (() => {
        const set = new Set<string>();
        teams.forEach(t => (t.players || []).forEach(p => set.add(playerKey(p))));
        return set.size;
    })();

    const smallListCard = (title: string, items: Array<{ label: string; value: string }>) => `
        <div class="avoid-break" style="border: 1px solid #e5e7eb; border-radius: 4px; overflow: hidden;">
            <div style="background: #1e3a6e; color: white; font-weight: 900; font-size: 10px; padding: 6px 10px; letter-spacing: 0.04em; text-transform: uppercase;">
                ${title}
            </div>
            <div style="background: #ffffff; padding: 8px 10px;">
                ${items.length === 0
                    ? `<div style="font-size: 10px; color: #6b7280;">Nessun dato disponibile.</div>`
                    : items.map((it, idx) => `
                        <div style="display:flex; justify-content: space-between; gap: 10px; padding: 4px 0; border-top: ${idx === 0 ? '0' : '1px solid #e5e7eb'};">
                            <div style="font-size: 10px; color: #111; font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${idx + 1}. ${it.label}</div>
                            <div style="font-size: 10px; color: #111; font-weight: 900;">${it.value}</div>
                        </div>
                    `).join('')
                }
            </div>
        </div>
    `;

    const advancedStatsHtml = derivedStats ? `
        <div class="avoid-break" style="margin: 0 0 22px 0;">
            <h3 style="font-size: 13px; font-weight: 900; margin: 0 0 10px 0; padding: 7px 10px; background: #9333ea; color: #ffffff; border-radius: 8px;">
                Statistiche Avanzate
            </h3>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                ${smallListCard('Miglior Guadagno ELO', derivedStats.maggiorGuadagnoElo.map((m: any) => ({ label: `${escapeHtml(m.player.name)} ${escapeHtml(m.player.surname)}`, value: `+${m.guadagno.toFixed(2)}` })))}
                ${smallListCard('Peggior Perdita ELO', derivedStats.peggiorPerditaElo.map((m: any) => ({ label: `${escapeHtml(m.player.name)} ${escapeHtml(m.player.surname)}`, value: `-${m.perdita.toFixed(2)}` })))}
                ${smallListCard('MVP Giocatori', derivedStats.mvp.slice(0, 3).map((m: any) => ({ label: `${escapeHtml(m.player.name)} ${escapeHtml(m.player.surname)}`, value: `${m.vittorieGiornate} vittorie` })))}
                ${smallListCard('Miglior Difesa', derivedStats.difesaFerrea.slice(0, 3).map((d: any) => ({ label: `${escapeHtml(d.player.name)} ${escapeHtml(d.player.surname)}`, value: `${d.ratio ? d.ratio.toFixed(2) : (d.avgGameDifference ? d.avgGameDifference.toFixed(2) : 0)} ratio` })))}
            </div>
            <div style="margin-top: 16px;">
                <h4 style="font-size: 11px; font-weight: 900; color: #4b5563; margin: 0 0 6px 0; text-transform: uppercase; letter-spacing: 0.05em;">Stato di Forma (Ultime 5)</h4>
                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;">
                    ${derivedStats.form.map((f: any) => `
                        <div style="display: flex; justify-content: space-between; align-items: center; border: 1px solid #e5e7eb; border-radius: 4px; padding: 4px 8px; background: #f9fafb;">
                            <div style="font-size: 9px; font-weight: 800; color: #111; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 60%;">${escapeHtml(f.player.name)} ${escapeHtml(f.player.surname)}</div>
                            <div style="display: flex; gap: 2px; font-size: 8px;">
                                ${f.form}
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
    ` : '';

    return `
        <div class="avoid-break" style="margin: 0 0 22px 0;">
            <h3 style="font-size: 13px; font-weight: 900; margin: 0 0 6px 0; padding: 7px 10px; background: #1e3a6e; color: #ffffff; border-radius: 8px;">
                Informazioni generali
            </h3>
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;">
                <div style="border: 1px solid #e5e7eb; border-radius: 4px; padding: 8px; background: #f0f5ff;">
                    <div style="font-size: 9px; color: #6b7280; font-weight: 800;">Periodo</div>
                    <div style="font-size: 12px; font-weight: 900; color: #111;">${periodo.inizio} - ${periodo.fine}</div>
                </div>
                <div style="border: 1px solid #e5e7eb; border-radius: 4px; padding: 8px; background: #f0f5ff;">
                    <div style="font-size: 9px; color: #6b7280; font-weight: 800;">Games Disputati</div>
                    <div style="font-size: 14px; font-weight: 900; color: #111;">${gamesDisputati}</div>
                </div>
                <div style="border: 1px solid #e5e7eb; border-radius: 4px; padding: 8px; background: #f0f5ff;">
                    <div style="font-size: 9px; color: #6b7280; font-weight: 800;">Media Games/Partita</div>
                    <div style="font-size: 14px; font-weight: 900; color: #111;">${mediaGamesPerPartita.toFixed(1)}</div>
                </div>
                <div style="border: 1px solid #e5e7eb; border-radius: 4px; padding: 8px; background: #f0f5ff;">
                    <div style="font-size: 9px; color: #6b7280; font-weight: 800;">Squadre</div>
                    <div style="font-size: 14px; font-weight: 900; color: #111;">${teams.length || config.initialTeamCount}</div>
                </div>
                <div style="border: 1px solid #e5e7eb; border-radius: 4px; padding: 8px; background: #f0f5ff;">
                    <div style="font-size: 9px; color: #6b7280; font-weight: 800;">Giocatori</div>
                    <div style="font-size: 14px; font-weight: 900; color: #111;">${totalPlayers || '—'}</div>
                </div>
                <div style="border: 1px solid #e5e7eb; border-radius: 4px; padding: 8px; background: #f0f5ff;">
                    <div style="font-size: 9px; color: #6b7280; font-weight: 800;">Partite/giornata</div>
                    <div style="font-size: 14px; font-weight: 900; color: #111;">${config.matchesPerDay}</div>
                </div>
            </div>
            <div style="margin-top: 8px; display:flex; flex-wrap: wrap; gap: 10px; align-items: center;">
                <div style="font-size: 10px; color: #374151; font-weight: 800;">
                    ${config.format === 'ELIMINAZIONE DIRETTA'
                        ? `Matchday giocati: ${playedMatchdays.length}`
                        : `Round robin: ${playedRoundRobin} / ${totalRoundRobin}`
                    }
                </div>
                ${isPartial ? `
                    <div style="display:inline-flex; align-items:center; border:1px solid #fcd34d; background:#fffbeb; color:#92400e; border-radius:999px; padding:3px 8px; font-size:10px; font-weight:800;">
                        Dati parziali
                    </div>
                ` : ''}
            </div>
        </div>

        <div class="avoid-break" style="margin: 0 0 22px 0;">
            ${top5Players.length === 0 ? `<div style="font-size: 11px; color: #6b7280;">Nessun dato disponibile.</div>` : `
                <table style="width: 100%; border-collapse: collapse;">
                    <thead>
                        <tr>
                            <th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:left; font-size: 10px; padding: 6px 6px;">Giocatori - TOP 5</th>
                            <th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:center; font-size: 10px; padding: 6px 6px;">G</th>
                            <th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:center; font-size: 10px; padding: 6px 6px;">V</th>
                            <th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:center; font-size: 10px; padding: 6px 6px;">P</th>
                            <th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:center; font-size: 10px; padding: 6px 6px;">GF</th>
                            <th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:center; font-size: 10px; padding: 6px 6px;">GS</th>
                            <th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:center; font-size: 10px; padding: 6px 6px;">Diff</th>
                            <th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:center; font-size: 10px; padding: 6px 6px;">%</th>
                            ${derivedStats ? `<th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:center; font-size: 10px; padding: 6px 6px;">Var. ELO</th>` : ''}
                        </tr>
                    </thead>
                    <tbody>
                        ${top5Players.map((p: any) => `
                            <tr style="height: 20px;">
                                <td style="font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb;">${escapeHtml(p.name)} ${escapeHtml(p.surname)}</td>
                                <td style="text-align:center; font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb;">${p.matchesPlayed}</td>
                                <td style="text-align:center; font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb;">${p.matchesWon}</td>
                                <td style="text-align:center; font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb;">${p.matchesLost}</td>
                                <td style="text-align:center; font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb;">${p.gamesWon}</td>
                                <td style="text-align:center; font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb;">${p.gamesLost}</td>
                                <td style="text-align:center; font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb;">${p.gamesDiff >= 0 ? `+${p.gamesDiff}` : p.gamesDiff}</td>
                                <td style="text-align:center; font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb;">${p.winPercentage}%</td>
                                ${derivedStats ? `<td style="text-align:center; font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb; color: ${p.eloVar > 0 ? '#10b981' : p.eloVar < 0 ? '#ef4444' : '#6b7280'}">${p.eloVar > 0 ? `+${p.eloVar.toFixed(2)}` : p.eloVar.toFixed(2)}</td>` : ''}
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            `}
        </div>

        <div class="avoid-break" style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 10px; margin-bottom: 22px;">
            ${smallListCard('Più games vinti', mostGamesWon.map(p => ({ label: `${escapeHtml(p.name)} ${escapeHtml(p.surname)}`, value: String(p.gamesWon) })))}
            ${smallListCard('Più games persi', mostGamesLost.map(p => ({ label: `${escapeHtml(p.name)} ${escapeHtml(p.surname)}`, value: String(p.gamesLost) })))}
            ${smallListCard('Miglior coppia (Win Rate)', bestPairsByWinRate.map(p => ({ label: p.label, value: `${p.winRate.toFixed(0)}% in ${p.played} partite` })))}
            ${smallListCard('Streak - Serie vittorie', topStreak.map(s => ({ label: s.label, value: String(s.best) })))}
        </div>

        ${advancedStatsHtml}

        <div class="avoid-break" style="margin: 0 0 0 0;">
            <h3 style="font-size: 12px; font-weight: 900; margin: 0 0 6px 0; padding: 6px 10px; background: #1e3a6e; color: #ffffff; border-radius: 8px;">
                Classifica giocatori
            </h3>
            ${playerStandings.length === 0 ? `<div style="font-size: 11px; color: #6b7280;">Nessun dato disponibile.</div>` : `
                <table style="width: 100%; border-collapse: collapse;">
                    <thead>
                        <tr>
                            <th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:center; font-size: 10px; padding: 6px 6px; width: 44px;">Pos</th>
                            <th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:left; font-size: 10px; padding: 6px 6px;">Giocatore</th>
                            <th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:center; font-size: 10px; padding: 6px 6px;">G</th>
                            <th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:center; font-size: 10px; padding: 6px 6px;">V</th>
                            <th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:center; font-size: 10px; padding: 6px 6px;">P</th>
                            <th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:center; font-size: 10px; padding: 6px 6px;">GF</th>
                            <th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:center; font-size: 10px; padding: 6px 6px;">GS</th>
                            <th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:center; font-size: 10px; padding: 6px 6px;">Diff</th>
                            <th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:center; font-size: 10px; padding: 6px 6px;">%</th>
                            ${derivedStats ? `<th style="background: #1e3a6e; color: #fff; border: 1px solid #e5e7eb; text-align:center; font-size: 10px; padding: 6px 6px;">Var. ELO</th>` : ''}
                        </tr>
                    </thead>
                    <tbody>
                        ${playerStandings.map((p: any, idx: number) => `
                            <tr style="height: 20px;">
                                <td style="text-align:center; font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb;">${idx + 1}</td>
                                <td style="font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb;">${escapeHtml(p.name)} ${escapeHtml(p.surname)}</td>
                                <td style="text-align:center; font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb;">${p.matchesPlayed}</td>
                                <td style="text-align:center; font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb;">${p.matchesWon}</td>
                                <td style="text-align:center; font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb;">${p.matchesLost}</td>
                                <td style="text-align:center; font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb;">${p.gamesWon}</td>
                                <td style="text-align:center; font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb;">${p.gamesLost}</td>
                                <td style="text-align:center; font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb;">${p.gamesDiff >= 0 ? `+${p.gamesDiff}` : p.gamesDiff}</td>
                                <td style="text-align:center; font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb;">${p.winPercentage}%</td>
                                ${derivedStats ? `<td style="text-align:center; font-size: 10px; padding: 3px 6px; border: 1px solid #e5e7eb; color: ${p.eloVar > 0 ? '#10b981' : p.eloVar < 0 ? '#ef4444' : '#6b7280'}">${p.eloVar > 0 ? `+${p.eloVar.toFixed(2)}` : p.eloVar.toFixed(2)}</td>` : ''}
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            `}
        </div>
    `;
};

export const printTeamTournamentStatistics = (
    tournament: Pick<Tournament, 'name' | 'club' | 'type' | 'status'>,
    config: TeamTournamentConfig,
    teams: TeamTournamentTeam[],
    matchdays: TeamTournamentMatchday[],
    derivedStats?: any
): boolean => {
    if (tournament.type !== TournamentType.TorneoASquadre) {
        showHIGAlert('Formato torneo non supportato per la stampa a squadre.');
        return false;
    }

    const blocks = buildTeamTournamentStatisticsBlocksHtml(config, teams, matchdays, tournament.status !== 'completed', derivedStats);

    const content = `
        <style>
            @page { size: A4; margin: 12mm 10mm; }
            body {
                font-family: 'Manrope', sans-serif;
                font-feature-settings: 'cv11', 'tnum', 'lnum';
                font-size: 12px;
                line-height: 1.35;
                margin: 0;
                padding: 18px;
                background: white;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }
            h1 { font-size: 22px; margin: 0 0 6px 0; color: #111827; font-weight: 900; text-align: center; }
            h2 { font-size: 14px; margin: 0 0 10px 0; color: #666; font-weight: 400; text-align: center; }
            .separator { border-bottom: 3px solid #1e3a6e; margin: 26px 0 26px 0; }
            .avoid-break { break-inside: avoid; page-break-inside: avoid; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #e5e7eb; }
        </style>
        <div class="print-page">
        <h1>${escapeHtml(tournament.name)}</h1>
        <h2>${escapeHtml(tournament.club)}</h2>
        ${tournament.status !== 'completed' ? `
            <div style="display:flex; justify-content:center; margin: 0 0 8px 0;">
                <div style="display:inline-flex; align-items:center; border:1px solid #fcd34d; background:#fffbeb; color:#92400e; border-radius:999px; padding:4px 10px; font-size:11px; font-weight:800;">
                    Dati parziali - torneo in corso
                </div>
            </div>
        ` : ''}
        <div class="separator"></div>
        ${blocks}
        </div>
    `;

    return openPrintWindow('Torneo a Squadre - Statistiche', content);
};

export const printBlankScoreSheet = (
    tournamentDetails: Pick<Tournament, 'name' | 'club' | 'date' | 'type'>,
    pairs: [Player, Player][],
    matches: Omit<Match, 'id' | 'date' | 'winner' | 'sets'>[],
    getPlayerById: (id: string) => Player | undefined,
    americanoFields?: number
) => {
    const isAmericano = tournamentDetails.type === TournamentType.Americano;
    const isTorneOtto = tournamentDetails.type === TournamentType.TorneOtto;
    const isRoundRobin = tournamentDetails.type === TournamentType.RoundRobinFinali;
    const numPairs = pairs.length;
    // For 6 pairs, create 2 rows of 3. For 4 or less, create one row. For more, cap at 4 per row.
    const gridCols = numPairs <= 4 ? numPairs : (numPairs === 6 ? 3 : 4);

    let teamsContent = '';
    if (!isAmericano) {
        teamsContent = pairs.map((pair, index) => `
            <div class="team-box">
                <div class="team-number">Squadra ${index + 1}</div>
                <div style="color: #000;">${escapeHtml(pair[0].name)} ${escapeHtml(pair[0].surname)}</div>
                <div style="color: #000; margin: 2px 0;">&</div>
                <div style="color: #000;">${escapeHtml(pair[1].name)} ${escapeHtml(pair[1].surname)}</div>
            </div>
    `).join('');
    }

    let matchesContent = '';

    if (isAmericano) {
        const allPlayersIds = new Set(matches.flatMap(m => [...m.team1, ...m.team2]));
        const numPlayers = allPlayersIds.size;
        const matchesPerRound = Math.min(americanoFields || 2, Math.floor(numPlayers / 4));

        let currentRound = 0;

        matchesContent = matches.map((match, index) => {
            const t1p1 = getPlayerById(match.team1[0]);
            const t1p2 = getPlayerById(match.team1[1]);
            const t2p1 = getPlayerById(match.team2[0]);
            const t2p2 = getPlayerById(match.team2[1]);
            if (!t1p1 || !t1p2 || !t2p1 || !t2p2) return '';

            const team1Name = escapeHtml(`${t1p1.name} ${t1p1.surname} & ${t1p2.name} ${t1p2.surname}`);
            const team2Name = escapeHtml(`${t2p1.name} ${t2p1.surname} & ${t2p2.name} ${t2p2.surname}`);

            const maxCourts = americanoFields || 2;
            const court = `Campo ${(index % maxCourts) + 1}`;

            const r = match.roundNumber || (matchesPerRound > 0 ? Math.floor(index / matchesPerRound) + 1 : 1);
            let rowHtml = '';

            if (r !== currentRound) {
                currentRound = r;

                const playersInRound = new Set(
                    matches
                        .filter((m, i) => (m.roundNumber || (matchesPerRound > 0 ? Math.floor(i / matchesPerRound) + 1 : 1)) === currentRound)
                        .flatMap(m => [...m.team1, ...m.team2])
                );
                const restingPlayers = pairs.flat().filter(p => !playersInRound.has(p.id));
                let restingText = '';
                if (restingPlayers.length > 0) {
                    restingText = `<div style="font-size: 11px; color: #b45309; background: #fffbeb; padding: 4px; margin-bottom: 4px; border-radius: 4px; font-weight: normal;"><b>Riposo:</b>${restingPlayers.map(p => `<div style="margin-top: 1px;">${escapeHtml(p.name)} ${escapeHtml(p.surname)}</div>`).join('')}</div>`;
                }

                rowHtml += `
                    <tr>
                        <td colspan="4" style="background: #f3f4f6; font-weight: bold; padding: 6px; font-size: 13px;">
                            Turno ${currentRound}
                            ${restingText}
                        </td>
                    </tr>
                `;
            }

            rowHtml += `
                <tr style="height: 22px;">
                    <td style="text-align: center; width: 25%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">${court}</td>
                    <td style="width: 32.5%; font-size: 12px; padding: 4px 5px; height: 22px; line-height: 1.2;">${team1Name}</td>
                    <td style="text-align: center; width: 20%; font-size: 12px; padding: 4px 5px; height: 22px; line-height: 1.2;">
                        <span style="border: 1px solid #ccc; border-radius: 4px; padding: 4px 10px; display: inline-block; font-size: 13px;">&nbsp;</span> - <span style="border: 1px solid #ccc; border-radius: 4px; padding: 4px 10px; display: inline-block; font-size: 13px;">&nbsp;</span>
                    </td>
                    <td style="width: 32.5%; font-size: 12px; padding: 4px 5px; height: 22px; line-height: 1.2;">${team2Name}</td>
                </tr>
            `;

            return rowHtml;
        }).join('');
    } else if (isTorneOtto || isRoundRobin) {
        let currentRound = 0;
        matchesContent = matches.map((match, index) => {
            const t1p1 = getPlayerById(match.team1[0]);
            const t1p2 = getPlayerById(match.team1[1]);
            const t2p1 = getPlayerById(match.team2[0]);
            const t2p2 = getPlayerById(match.team2[1]);
            if (!t1p1 || !t1p2 || !t2p1 || !t2p2) return '';

            const team1Name = escapeHtml(`${t1p1.name} ${t1p1.surname} & ${t1p2.name} ${t1p2.surname}`);
            const team2Name = escapeHtml(`${t2p1.name} ${t2p1.surname} & ${t2p2.name} ${t2p2.surname}`);
            const round = match.roundNumber || Math.floor(index / 2) + 1;
            const indexInRound = matches
                .slice(0, index)
                .filter((m, previousIndex) => (m.roundNumber || Math.floor(previousIndex / 2) + 1) === round)
                .length;
            const court = `Campo ${indexInRound + 1}`;
            let rowHtml = '';

            if (round !== currentRound) {
                currentRound = round;
                rowHtml += `
                    <tr>
                        <td colspan="4" style="background: #f3f4f6; font-weight: bold; padding: 6px; font-size: 13px;">
                            ${isRoundRobin ? `Giornata ${round}` : `Turno ${round}`}
                        </td>
                    </tr>
                `;
            }

            rowHtml += `
                <tr style="height: 22px;">
                    <td style="text-align: center; width: 25%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">${court}</td>
                    <td style="width: 32.5%; font-size: 12px; padding: 4px 5px; height: 22px; line-height: 1.2;">${team1Name}</td>
                    <td style="text-align: center; width: 20%; font-size: 12px; padding: 4px 5px; height: 22px; line-height: 1.2;">
                        <span style="border: 1px solid #ccc; border-radius: 4px; padding: 4px 10px; display: inline-block; font-size: 13px;">&nbsp;</span> - <span style="border: 1px solid #ccc; border-radius: 4px; padding: 4px 10px; display: inline-block; font-size: 13px;">&nbsp;</span>
                    </td>
                    <td style="width: 32.5%; font-size: 12px; padding: 4px 5px; height: 22px; line-height: 1.2;">${team2Name}</td>
                </tr>
            `;
            return rowHtml;
        }).join('');
    } else {
        matchesContent = matches.map((match, index) => {
            const t1p1 = getPlayerById(match.team1[0]);
            const t1p2 = getPlayerById(match.team1[1]);
            const t2p1 = getPlayerById(match.team2[0]);
            const t2p2 = getPlayerById(match.team2[1]);
            if (!t1p1 || !t1p2 || !t2p1 || !t2p2) return '';

            const team1Name = escapeHtml(`${t1p1.name} ${t1p1.surname} & ${t1p2.name} ${t1p2.surname}`);
            const team2Name = escapeHtml(`${t2p1.name} ${t2p1.surname} & ${t2p2.name} ${t2p2.surname}`);
            let court = '-';
            if (tournamentDetails.type === TournamentType.TorneOtto) {
                court = `Campo ${(index % 2) + 1}`;
            }

            return `
                    <tr style="height: 22px;">
                        <td style="text-align: center; width: 25%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">${court}</td>
                        <td style="width: 32.5%; font-size: 12px; padding: 4px 5px; height: 22px; line-height: 1.2;">${team1Name}</td>
                        <td style="text-align: center; width: 20%; font-size: 12px; padding: 4px 5px; height: 22px; line-height: 1.2;">
                            <span style="border: 1px solid #ccc; border-radius: 4px; padding: 4px 10px; display: inline-block; font-size: 13px;">&nbsp;</span> - <span style="border: 1px solid #ccc; border-radius: 4px; padding: 4px 10px; display: inline-block; font-size: 13px;">&nbsp;</span>
                        </td>
                        <td style="width: 32.5%; font-size: 12px; padding: 4px 5px; height: 22px; line-height: 1.2;">${team2Name}</td>
                    </tr>
            `;
        }).join('');
    }

    const content = `
        <style>
            @page {
                size: A4;
                margin: 12mm 10mm;
            }
            body {
                font-family: 'Manrope', sans-serif;
                font-feature-settings: 'cv11', 'tnum', 'lnum';
                font-size: 13px;
                line-height: 1.4;
                margin: 0;
                padding: 18px;
                background: white;
            }
            h1 {
                font-size: 22px;
                margin: 0 0 10px 0;
                color: #111827;
                font-weight: bold;
            }
            h2 {
                font-size: 14px;
                margin: 0 0 6px 0;
                color: #666;
                font-weight: normal;
            }
            h3 {
                font-size: 13px;
                margin: 18px 0 8px 0;
                color: #000;
                font-weight: bold;
            }
            .separator {
                border-bottom: 3px solid #1e3a6e;
                margin: 16px 0;
            }
            .date-info {
                color: #111827;
                font-size: 15px;
                font-weight: bold;
                margin: 6px 0 0 0;
            }
            .team-box {
                text-align: center;
                font-weight: bold;
                padding: 6px;
                background-color: #f0f5ff;
                border: 2px solid #1e3a6e; /* Blu chiaro */
                border-radius: 8px;
                font-size: 12px;
                height: 66px;
                display: flex;
                flex-direction: column;
                justify-content: center;
                line-height: 1.2;
            }
            .team-number {
                color: #111827; /* Blu più chiaro */
                font-weight: bold;
                margin-bottom: 3px;
            }
            .score-box-blank {
                background-color: white;
                border: 1px solid #c7d9f0; /* Blu più chiaro */
                border-radius: 4px;
                padding: 8px 11px;
                margin: 0 2px;
                width: 34px;
                height: 34px;
                display: inline;
                font-size: 16px;
                font-weight: bold;
                color: #3b82f6;
            }
            table {
                width: 100%;
                border-collapse: collapse;
                margin: 8px 0 16px 0;
                font-size: 13px;
            }
            th {
                background-color: #1e3a6e; /* Blu più chiaro */
                color: white;
                padding: 6px 7px;
                text-align: left;
                font-weight: bold;
                font-size: 12px;
                height: 26px;
            }
            td {
                padding: 6px 7px;
                border-bottom: 1px solid #e5e7eb;
                vertical-align: middle;
                font-size: 12px;
                line-height: 1.3;
                height: 26px;
            }
            .court-cell {
                font-size: 11px;
                white-space: nowrap;
            }
            .team-name {
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            tr:nth-child(even) {
                background-color: #f0f5ff;
            }
            /* Force UNIFORM row height 26px for ALL tables */
            table tbody tr {
                height: 26px !important;
            }
            table tbody td {
                height: 26px !important;
                padding: 6px 7px !important;
                font-size: 12px !important;
                line-height: 1.3 !important;
            }
            table thead tr {
                height: 26px !important;
            }
            table thead th {
                height: 26px !important;
                padding: 6px 7px !important;
                font-size: 12px !important;
            }
            .avoid-break { break-inside: avoid; page-break-inside: avoid; }
            .footer {
                margin-top: 20px;
                padding-top: 14px;
                border-top: 1px solid #e5e7eb;
                font-size: 10px;
                color: #666;
            }
        </style>

        <div style="text-align: center; margin-bottom: 20px;">
            <h1>${escapeHtml(tournamentDetails.name)} - Scheda Punteggi</h1>
            <h2>${escapeHtml(tournamentDetails.club)} - ${getTournamentTypeDisplayName(tournamentDetails.type)}</h2>
            <div class="date-info">Giornata del ${new Date(tournamentDetails.date).toLocaleDateString('it-IT').replace(/\//g, '.')}</div>
        </div>

        <div class="separator"></div>

        ${!isAmericano ? `
        <div class="avoid-break">
        <h3 style="margin-top: 16px;">SQUADRE</h3>
        <div style="display: grid; grid-template-columns: repeat(${gridCols}, 1fr); gap: 12px; margin-bottom: 18px;">
            ${teamsContent}
        </div>
        </div>
        ` : ''}

        <div class="avoid-break">
        <h3 style="margin-top: 18px;">Partite e Risultati</h3>
        <table>
            <thead>
                <tr>
                    <th style="text-align: center;">Campo</th>
                    <th>Squadra A</th>
                    <th style="text-align: center;">Risultato</th>
                    <th>Squadra B</th>
                </tr>
            </thead>
            <tbody>
                ${matchesContent}
            </tbody>
        </table>
        </div>

        <div class="footer">
            <div style="text-align: left; margin-bottom: 4px;">
                Padel ELO Manager - Versione ${APP_VERSION} © Mattia Ianniello, ${APP_MONTH}
            </div>
            <div style="text-align: right; font-size: 8px;">
                ${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}, ${new Date().toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'})}
            </div>
        </div>
    `;

    return openPrintWindow(`Scheda Punteggi - ${tournamentDetails.name}`, content);
};

export const printGironiTournament = (
    tournament: Tournament,
    matches: Match[],
    getPlayerById: (id: string) => Player | undefined,
    displayNameOverride?: string
) => {
    const displayName = displayNameOverride || tournament.name;
    const safeDisplayName = escapeHtml(displayName);
    const safeClubName = escapeHtml(tournament.club);
    const isScheduled = tournament.status === 'scheduled';

    // 1. SPLIT MATCHES
    let gironiMatchesFlat: Match[];
    let quarterfinalsMatches: Match[] = [];
    let semifinalsMatches: Match[] = [];
    let finalsMatches: Match[] = [];

    // 1. SPLIT MATCHES: Only extract semifinals/finals if tournament is completed and has played extra phase matches
    const explicitPhases = partitionMatchesByPhase(matches);
    const hasFinalsMatches = tournament.status === 'completed' && matches.length >= 8 && matches.slice(matches.length - 4).some(m => !!m.winner || (m.sets && m.sets.some(s => s.team1 > 0 || s.team2 > 0)));
    if (explicitPhases.hasExplicitPhases) {
        gironiMatchesFlat = explicitPhases.regular;
        quarterfinalsMatches = explicitPhases.quarterfinals;
        semifinalsMatches = explicitPhases.semifinals;
        finalsMatches = explicitPhases.finals;
    } else if (hasFinalsMatches) {
        const finalsCount = 4;
        gironiMatchesFlat = matches.slice(0, matches.length - finalsCount);
        semifinalsMatches = matches.slice(matches.length - finalsCount, matches.length - 2);
        finalsMatches = matches.slice(matches.length - 2);
    } else {
        gironiMatchesFlat = matches;
        semifinalsMatches = [];
        finalsMatches = [];
    }

    const hasEnteredScore = (match: Match) => Array.isArray(match.sets)
        && match.sets.some(set => Number(set.team1 || 0) !== 0 || Number(set.team2 || 0) !== 0);
    const hasDecisiveResult = (match: Match) => hasEnteredScore(match)
        && (match.winner === 'team1' || match.winner === 'team2');
    const groupStageIsComplete = gironiMatchesFlat.length > 0
        && gironiMatchesFlat.every(match => hasEnteredScore(match) && !!match.winner);
    const teamKey = (team: [string, string]) => [...team].sort().join('-');
    const explicitNumGironi = Number(tournament.numGironi || 0);
    // 2. PRIMA separa i gironi; turni e partite vengono elaborati solo dopo.
    const gironiGroups: Match[][] = separateTournamentGroups(gironiMatchesFlat, explicitNumGironi);

    const getTeamsFromGironeMatches = (gironeMatches: Match[]) => {
        const teams: { key: string; pair: [Player, Player] }[] = [];
        const seen = new Set<string>();

        gironeMatches.forEach(match => {
            [match.team1, match.team2].forEach(team => {
                const key = teamKey(team);
                if (seen.has(key)) return;
                const p1 = getPlayerById(team[0]);
                const p2 = getPlayerById(team[1]);
                if (!p1 || !p2) return;
                seen.add(key);
                teams.push({ key, pair: [p1, p2] });
            });
        });

        return teams;
    };

    const sortGironeStandings = <T extends { punti: number; gamesWon: number; gamesLost: number }>(entries: T[]) =>
        entries.sort((a, b) => {
            if (b.punti !== a.punti) return b.punti - a.punti;
            return (b.gamesWon - b.gamesLost) - (a.gamesWon - a.gamesLost);
        });

    const calculateGironeStandings = (gironeMatches: Match[]) => {
        const pairStats = new Map<string, { key: string; pair: [Player, Player]; punti: number; gamesWon: number; gamesLost: number; matchesPlayed: number }>();

        getTeamsFromGironeMatches(gironeMatches).forEach(team => {
            pairStats.set(team.key, {
                key: team.key,
                pair: team.pair,
                punti: 0,
                gamesWon: 0,
                gamesLost: 0,
                matchesPlayed: 0,
            });
        });

        gironeMatches.forEach(match => {
            const team1Key = teamKey(match.team1);
            const team2Key = teamKey(match.team2);
            const team1Games = (match.sets || []).reduce((sum, set) => sum + set.team1, 0);
            const team2Games = (match.sets || []).reduce((sum, set) => sum + set.team2, 0);

            const team1Stat = pairStats.get(team1Key);
            const team2Stat = pairStats.get(team2Key);

            if (team1Stat) {
                team1Stat.matchesPlayed += 1;
                team1Stat.gamesWon += team1Games;
                team1Stat.gamesLost += team2Games;
                if (team1Games > team2Games) team1Stat.punti += 3;
            }

            if (team2Stat) {
                team2Stat.matchesPlayed += 1;
                team2Stat.gamesWon += team2Games;
                team2Stat.gamesLost += team1Games;
                if (team2Games > team1Games) team2Stat.punti += 3;
            }
        });

        return sortGironeStandings(Array.from(pairStats.values()));
    };

    const gironiStandings = gironiGroups.map(calculateGironeStandings);

    // Se la fase precedente è completa, le qualificate sono dati reali anche se
    // le nuove partite non sono state ancora salvate: il PDF mostra gli
    // accoppiamenti calcolati, lasciando vuoti soltanto i risultati.
    if (groupStageIsComplete && tournament.gironiPlayoffType === 'quarterfinals' && quarterfinalsMatches.length === 0) {
        const qualifiers = selectGironiQualifiers(gironiStandings, 'quarterfinals');
        quarterfinalsMatches = buildQuarterfinalPairings(qualifiers).map(([first, second], index) => ({
            id: `pdf-derived-quarterfinal-${index + 1}`,
            date: tournament.date,
            team1: [first.entry.pair[0].id, first.entry.pair[1].id],
            team2: [second.entry.pair[0].id, second.entry.pair[1].id],
            sets: [{ team1: 0, team2: 0 }],
            winner: null,
            phase: 'quarterfinal',
            roundNumber: 1,
        }));
    }

    const quarterfinalsAreReal = tournament.gironiPlayoffType === 'quarterfinals'
        && quarterfinalsMatches.length === 4
        && groupStageIsComplete;
    const quarterfinalsAreComplete = quarterfinalsAreReal && quarterfinalsMatches.every(hasDecisiveResult);

    const canCalculateSemifinals = tournament.gironiPlayoffType === 'quarterfinals'
        ? quarterfinalsAreComplete
        : groupStageIsComplete;
    if (canCalculateSemifinals && semifinalsMatches.length === 0) {
        const semifinalTeams = tournament.gironiPlayoffType === 'quarterfinals'
            ? quarterfinalsMatches.map(match => match.winner === 'team1' ? match.team1 : match.team2)
            : selectGironiQualifiers(gironiStandings, 'semifinals').map(item => [item.entry.pair[0].id, item.entry.pair[1].id] as [string, string]);
        if (semifinalTeams.length === 4) {
            const pairIndexes = tournament.gironiPlayoffType === 'quarterfinals' ? [[0, 1], [2, 3]] : [[0, 3], [1, 2]];
            semifinalsMatches = pairIndexes.map(([left, right], index) => ({
                id: `pdf-derived-semifinal-${index + 1}`,
                date: tournament.date,
                team1: semifinalTeams[left],
                team2: semifinalTeams[right],
                sets: [{ team1: 0, team2: 0 }],
                winner: null,
                phase: 'semifinal',
                roundNumber: 2,
            }));
        }
    }

    const semifinalsAreReal = semifinalsMatches.length === 2 && canCalculateSemifinals;
    const semifinalsAreComplete = semifinalsAreReal && semifinalsMatches.every(hasDecisiveResult);
    if (semifinalsAreComplete && finalsMatches.length === 0) {
        const winners = semifinalsMatches.map(match => match.winner === 'team1' ? match.team1 : match.team2);
        const losers = semifinalsMatches.map(match => match.winner === 'team1' ? match.team2 : match.team1);
        finalsMatches = [
            { id: 'pdf-derived-final-3-4', date: tournament.date, team1: losers[0], team2: losers[1], sets: [{ team1: 0, team2: 0 }], winner: null, phase: 'final_3_4', roundNumber: 3 },
            { id: 'pdf-derived-final-1-2', date: tournament.date, team1: winners[0], team2: winners[1], sets: [{ team1: 0, team2: 0 }], winner: null, phase: 'final_1_2', roundNumber: 3 },
        ];
    }
    const finalsAreReal = finalsMatches.length === 2 && semifinalsAreComplete;

    const firstQualified = gironiStandings.map(standing => standing[0]).filter(Boolean);
    const secondQualifiedCount = Math.max(0, 4 - firstQualified.length);
    const secondQualified = sortGironeStandings(gironiStandings.map(standing => standing[1]).filter(Boolean))
        .slice(0, secondQualifiedCount);
    const qualifiedKeys = new Set([...firstQualified, ...secondQualified].map(entry => entry.key));

    // 4. GENERA HTML PER OGNI GIRONE
    const gironiSections = gironiGroups.map((gironeMatches, gironeIdx) => {
        const gironeName = String.fromCharCode(65 + gironeIdx); // A, B, C
        const gironeIsComplete = gironeMatches.length > 0
            && gironeMatches.every(match => hasEnteredScore(match) && !!match.winner);

        // 4a. ESTRAI SQUADRE DEL GIRONE
        const gironeTeams = getTeamsFromGironeMatches(gironeMatches);

        // 4b. HTML SQUADRE
        const teamsHtml = gironeTeams.map(({ pair }, idx) => `
            <div class="team-box">
                <div class="team-number">Squadra ${idx + 1}</div>
                <div style="color: #000;">${escapeHtml(pair[0].name)} ${escapeHtml(pair[0].surname)}</div>
                <div style="color: #000; margin: 2px 0;">&</div>
                <div style="color: #000;">${escapeHtml(pair[1].name)} ${escapeHtml(pair[1].surname)}</div>
            </div>
        `).join('');

        // 4c. Solo dopo aver separato il girone, suddividi le sue partite per turno.
        const gironeRounds = normalizeTournamentRounds(
            gironeMatches,
            TournamentType.GironiFaseFinale,
            { fields: Math.max(1, Math.floor(gironeTeams.length / 2)) },
        );
        const matchesHtml = gironeRounds.map(round => `
            <tr class="round-heading avoid-break">
                <td colspan="4" style="padding: 4px 6px; background: #eef6ff; color: #0369a1; font-size: 10px; font-weight: 700; border-left: 3px solid #0284c7;">
                    TURNO ${round.roundNumber}
                </td>
            </tr>
            ${round.matches.map(({ match, courtNumber }) => {
                const t1p1 = getPlayerById(match.team1[0]);
                const t1p2 = getPlayerById(match.team1[1]);
                const t2p1 = getPlayerById(match.team2[0]);
                const t2p2 = getPlayerById(match.team2[1]);
                if (!t1p1 || !t1p2 || !t2p1 || !t2p2) return '';

                const team1Name = printableTeamName([t1p1, t1p2]);
                const team2Name = printableTeamName([t2p1, t2p2]);
                // Un torneo in corso può contenere risultati già salvati e partite vuote.
                const scoreHtml = formatScoreBoxes(match.sets, false);

                return `
                    <tr>
                        <td style="text-align: center; width: 15%; font-size: 10px; padding: 3px 4px; white-space: nowrap;">Campo ${courtNumber}</td>
                        <td style="width: 30%; text-align: right; ${match.winner === 'team1' ? 'font-weight: bold;' : ''} font-size: 11px; padding: 3px 4px; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${team1Name}</td>
                        <td style="text-align: center; width: 15%; font-size: 11px; padding: 3px 4px; white-space: nowrap;">
                            ${hasEnteredScore(match)
                                ? scoreHtml
                                : '<span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 3px 10px; display: inline-block; font-size: 11px; background: #fff;">&nbsp;&nbsp;&nbsp;</span>'}
                        </td>
                        <td style="width: 30%; text-align: left; ${match.winner === 'team2' ? 'font-weight: bold;' : ''} font-size: 11px; padding: 3px 4px; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${team2Name}</td>
                    </tr>
                `;
            }).join('')}
        `).join('');

        // 4d. La classifica dipende dal completamento del singolo girone, non
        // dallo stato dell'intero torneo, che resta in corso fino alle finali.
        let standingsHtml = '';
        if (gironeIsComplete) {
            const standings = gironiStandings[gironeIdx] || [];

            standingsHtml = standings.map((entry, idx) => {
                const isQualified = qualifiedKeys.has(entry.key);
        return `
                    <tr style="height: 20px; ${isQualified ? 'background: #d4edda;' : ''}">
                        <td style="text-align: center; font-size: 11px; padding: 3px 4px;">${idx + 1}</td>
                        <td style="font-size: 11px; padding: 3px 4px;">${escapeHtml(entry.pair[0].name)} ${escapeHtml(entry.pair[0].surname)} & ${escapeHtml(entry.pair[1].name)} ${escapeHtml(entry.pair[1].surname)}</td>
                        <td style="text-align: center; font-size: 11px; padding: 3px 4px;">${entry.punti}</td>
                        <td style="text-align: center; font-size: 11px; padding: 3px 4px;">${entry.gamesWon}</td>
                        <td style="text-align: center; font-size: 11px; padding: 3px 4px;">${entry.gamesLost}</td>
                        <td style="text-align: center; font-size: 11px; padding: 3px 4px;">${entry.gamesWon - entry.gamesLost >= 0 ? '+' : ''}${entry.gamesWon - entry.gamesLost}</td>
                    </tr>
                `;
            }).join('');
        }

        // 4e. RETURN SEZIONE GIRONE COMPLETA
        return `
            <div class="section-block avoid-break" style="margin-bottom: 24px;">
                <h3 style="font-size: 12px; font-weight: bold; margin: 20px 0 6px 0; padding: 4px 6px; background: #eff6ff; border-left: 4px solid #0055D4; color: #1e3a8a;">
                    ${PDF_ICONS.box} GIRONE ${gironeName}
                </h3>

                <h4 style="font-size: 11px; font-weight: bold; margin: 8px 0 4px 0; color: #475569;">Squadre Partecipanti</h4>
                <div class="team-grid" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 10px;">
                    ${teamsHtml}
                </div>

                <h4 style="font-size: 11px; font-weight: bold; margin: 8px 0 4px 0; color: #475569;">Partite Girone ${gironeName}</h4>
                <table style="margin-bottom: 8px;">
                    <thead>
                        <tr style="height: 20px;">
                            <th style="width: 15%; text-align: center; height: 24px;">Partita</th>
                            <th style="width: 35%;">Squadra A</th>
                            <th style="width: 15%; text-align: center;">Risultato</th>
                            <th style="width: 35%;">Squadra B</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${matchesHtml}
                    </tbody>
                </table>

                ${gironeIsComplete ? `
                    <h4 style="font-size: 11px; font-weight: bold; margin: 12px 0 4px 0; background: #f0f9ff; padding: 3px 5px; color: #0369a1;">CLASSIFICA GIRONE ${gironeName}</h4>
                    <table style="margin-bottom: 6px;">
                        <thead>
                            <tr style="height: 20px;">
                                <th style="width: 10%; text-align: center; height: 24px;">Pos</th>
                                <th style="width: 45%;">Squadra</th>
                                <th style="width: 11%; text-align: center;">Punti</th>
                                <th style="width: 11%; text-align: center;">GW</th>
                                <th style="width: 11%; text-align: center;">GL</th>
                                <th style="width: 12%; text-align: center;">Diff</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${standingsHtml}
                        </tbody>
                    </table>
                ` : ''}
            </div>
        `;
    }).join('');

    // 5. GENERA QUARTI/SEMIFINALI/FINALI
    let quarterfinalsSection = '';
    if (tournament.gironiPlayoffType === 'quarterfinals') {
        if (!quarterfinalsAreReal) {
            quarterfinalsSection = renderBlankFinalPhaseBlock(
                'FASE FINALE - QUARTI',
                '◆',
                [1, 2, 3, 4].map(index => ({ left: `Qualificata ${index}`, right: `Qualificata ${9 - index}` })),
                { background: '#f0f9ff', border: '#0ea5e9', color: '#0369a1' },
            );
        } else {
            const rows = quarterfinalsMatches.map((match, index) => {
                const team1Name = printableTeamName(match.team1.map(getPlayerById));
                const team2Name = printableTeamName(match.team2.map(getPlayerById));
                return `<tr>
                    <td style="text-align:center;width:15%;">Q${index + 1}</td>
                    <td style="text-align:right;width:30%;${match.winner === 'team1' ? 'font-weight:700;' : ''}">${team1Name}</td>
                    <td style="text-align:center;width:15%;">${hasEnteredScore(match) ? formatScoreBoxes(match.sets, false) : '&nbsp;'}</td>
                    <td style="text-align:left;width:30%;${match.winner === 'team2' ? 'font-weight:700;' : ''}">${team2Name}</td>
                </tr>`;
            }).join('');
            quarterfinalsSection = `<div class="section-block"><h2 style="font-size:14px;margin-top:20px;">QUARTI DI FINALE</h2><table><thead><tr><th>Partita</th><th>Squadra A</th><th>Risultato</th><th>Squadra B</th></tr></thead><tbody>${rows}</tbody></table></div>`;
        }
    }
    let semifinalsSection = '';
    let finalsSection = '';

    if (!semifinalsAreReal) {
        semifinalsSection = `
            <div class="section-block" style="margin: 16px 0;">
                <h3 style="font-size: 13px; font-weight: bold; margin: 10px 0 6px 0; padding: 4px 6px; background: #eff6ff; border-left: 4px solid #0055D4; color: #1e3a8a;">
                    ${PDF_ICONS.zap} FASE FINALE - SEMIFINALI
                </h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 11px;">
                    <tbody>
                        <tr style="height: 22px;">
                            <td style="width: 37%; text-align: right; font-size: 11px; padding: 4px 6px;">
                                <div style="font-size: 9px; color: #666; margin-bottom: 2px;">1° Girone A</div>
                                <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 10px; display: inline-block; font-size: 11px; width: 85%; min-width: 120px; background: #fff;">&nbsp;</span>
                            </td>
                            <td style="text-align: center; width: 26%; font-size: 11px; padding: 4px 6px;">
                                <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 8px; display: inline-block; font-size: 11px; background: #fff;">&nbsp;&nbsp;&nbsp;</span> - <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 8px; display: inline-block; font-size: 11px; background: #fff;">&nbsp;&nbsp;&nbsp;</span>
                            </td>
                            <td style="width: 37%; text-align: left; font-size: 11px; padding: 4px 6px;">
                                <div style="font-size: 9px; color: #666; margin-bottom: 2px;">2° Girone B</div>
                                <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 10px; display: inline-block; font-size: 11px; width: 85%; min-width: 120px; background: #fff;">&nbsp;</span>
                            </td>
                        </tr>
                        <tr style="height: 22px;">
                            <td style="width: 37%; text-align: right; font-size: 11px; padding: 4px 6px;">
                                <div style="font-size: 9px; color: #666; margin-bottom: 2px;">1° Girone B</div>
                                <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 10px; display: inline-block; font-size: 11px; width: 85%; min-width: 120px; background: #fff;">&nbsp;</span>
                            </td>
                            <td style="text-align: center; width: 26%; font-size: 11px; padding: 4px 6px;">
                                <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 8px; display: inline-block; font-size: 11px; background: #fff;">&nbsp;&nbsp;&nbsp;</span> - <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 8px; display: inline-block; font-size: 11px; background: #fff;">&nbsp;&nbsp;&nbsp;</span>
                            </td>
                            <td style="width: 37%; text-align: left; font-size: 11px; padding: 4px 6px;">
                                <div style="font-size: 9px; color: #666; margin-bottom: 2px;">2° Girone A</div>
                                <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 10px; display: inline-block; font-size: 11px; width: 85%; min-width: 120px; background: #fff;">&nbsp;</span>
                            </td>
                        </tr>
                    </tbody>
                </table>

                <h3 style="font-size: 13px; font-weight: bold; margin: 12px 0 6px 0; padding: 4px 6px; background: #fff3e0; border-left: 4px solid #f59e0b; color: #d97706;">
                    ${PDF_ICONS.trophy} FASE FINALE - 1°/2° POSTO
                </h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 11px;">
                    <tbody>
                        <tr style="height: 22px;">
                            <td style="width: 37%; text-align: right; font-size: 11px; padding: 4px 6px;">
                                <div style="font-size: 9px; color: #666; margin-bottom: 2px;">Vincitore SF A</div>
                                <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 10px; display: inline-block; font-size: 11px; width: 85%; min-width: 120px; background: #fff;">&nbsp;</span>
                            </td>
                            <td style="text-align: center; width: 26%; font-size: 11px; padding: 4px 6px;">
                                <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 8px; display: inline-block; font-size: 11px; background: #fff;">&nbsp;&nbsp;&nbsp;</span> - <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 8px; display: inline-block; font-size: 11px; background: #fff;">&nbsp;&nbsp;&nbsp;</span>
                            </td>
                            <td style="width: 37%; text-align: left; font-size: 11px; padding: 4px 6px;">
                                <div style="font-size: 9px; color: #666; margin-bottom: 2px;">Vincitore SF B</div>
                                <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 10px; display: inline-block; font-size: 11px; width: 85%; min-width: 120px; background: #fff;">&nbsp;</span>
                            </td>
                        </tr>
                    </tbody>
                </table>

                <h3 style="font-size: 13px; font-weight: bold; margin: 12px 0 6px 0; padding: 4px 6px; background: #ecfdf5; border-left: 4px solid #059669; color: #065f46;">
                    ${PDF_ICONS.medal} FASE FINALE - 3°/4° POSTO
                </h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 11px;">
                    <tbody>
                        <tr style="height: 22px;">
                            <td style="width: 37%; text-align: right; font-size: 11px; padding: 4px 6px;">
                                <div style="font-size: 9px; color: #666; margin-bottom: 2px;">Perdente SF A</div>
                                <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 10px; display: inline-block; font-size: 11px; width: 85%; min-width: 120px; background: #fff;">&nbsp;</span>
                            </td>
                            <td style="text-align: center; width: 26%; font-size: 11px; padding: 4px 6px;">
                                <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 8px; display: inline-block; font-size: 11px; background: #fff;">&nbsp;&nbsp;&nbsp;</span> - <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 8px; display: inline-block; font-size: 11px; background: #fff;">&nbsp;&nbsp;&nbsp;</span>
                            </td>
                            <td style="width: 37%; text-align: left; font-size: 11px; padding: 4px 6px;">
                                <div style="font-size: 9px; color: #666; margin-bottom: 2px;">Perdente SF B</div>
                                <span style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 10px; display: inline-block; font-size: 11px; width: 85%; min-width: 120px; background: #fff;">&nbsp;</span>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        `;
        // Usa esattamente il modello condiviso delle fasi vuote stile Beat the Box.
        semifinalsSection = renderBlankFinalPhase(true);
        finalsSection = '';
    } else {
        // PDF COMPLETO: Mostra semifinali/finali con risultati
        const generateMatchRow = (match: Match, label: string) => {
            const t1p1 = getPlayerById(match.team1[0]);
            const t1p2 = getPlayerById(match.team1[1]);
            const t2p1 = getPlayerById(match.team2[0]);
            const t2p2 = getPlayerById(match.team2[1]);
            const team1Name = printableTeamName([t1p1, t1p2]);
            const team2Name = printableTeamName([t2p1, t2p2]);
            const scoreHtml = hasEnteredScore(match)
                ? formatScoreBoxes(match.sets, false)
                : formatScoreBoxes([], true);

            return `
                <tr>
                    <td style="text-align: center; width: 25%; font-size: 10px; padding: 3px 4px; white-space: nowrap;">${escapeHtml(label)}</td>
                    <td style="width: 30%; text-align: right; ${match.winner === 'team1' ? 'font-weight: bold;' : ''} font-size: 11px; padding: 3px 4px; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${team1Name}</td>
                    <td style="text-align: center; width: 25%; font-size: 11px; padding: 3px 4px; white-space: nowrap;">
                        ${scoreHtml}
                    </td>
                    <td style="width: 30%; text-align: left; ${match.winner === 'team2' ? 'font-weight: bold;' : ''} font-size: 11px; padding: 3px 4px; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${team2Name}</td>
                </tr>
            `;
        };

        const semifinalA = semifinalsMatches.length > 0 ? `
            <div class="section-block" style="margin: 8px 0;">
                <h3 style="font-size: 11px; font-weight: bold; margin: 4px 0; padding: 3px; background: #eff6ff;">SEMIFINALE A</h3>
                <table>
                    <thead>
                        <tr>
                            <th style="width: 15%; text-align: center;">Partita</th>
                            <th style="width: 30%;">Squadra A</th>
                            <th style="width: 15%; text-align: center;">Risultato</th>
                            <th style="width: 30%;">Squadra B</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${generateMatchRow(semifinalsMatches[0], 'SF A')}
                    </tbody>
                </table>
            </div>
        ` : '';

        const semifinalB = semifinalsMatches.length > 1 ? `
            <div class="section-block" style="margin: 8px 0;">
                <h3 style="font-size: 11px; font-weight: bold; margin: 4px 0; padding: 3px; background: #eff6ff;">SEMIFINALE B</h3>
                <table>
                    <thead>
                        <tr>
                            <th style="width: 15%; text-align: center;">Partita</th>
                            <th style="width: 30%;">Squadra A</th>
                            <th style="width: 15%; text-align: center;">Risultato</th>
                            <th style="width: 30%;">Squadra B</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${generateMatchRow(semifinalsMatches[1], 'SF B')}
                    </tbody>
                </table>
            </div>
        ` : '';

        semifinalsSection = `
            <div class="section-block">
                <h2 style="font-size: 14px; margin-top: 20px;">SEMIFINALI</h2>
                ${semifinalA}
            </div>
            ${semifinalB}
        `;

        const finale34 = finalsMatches.length > 0 ? `
            <div class="section-block" style="margin: 8px 0;">
                <h3 style="font-size: 11px; font-weight: bold; margin: 4px 0; padding: 3px; background: #ffe0b2;">FINALE 3° E 4° POSTO</h3>
                <table>
                    <thead>
                        <tr>
                            <th style="width: 15%; text-align: center;">Partita</th>
                            <th style="width: 30%;">Squadra A</th>
                            <th style="width: 15%; text-align: center;">Risultato</th>
                            <th style="width: 30%;">Squadra B</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${generateMatchRow(finalsMatches[0], 'F 3-4')}
                    </tbody>
                </table>
            </div>
        ` : '';

        const finalissima = finalsMatches.length > 1 ? `
            <div class="section-block" style="margin: 8px 0;">
                <h3 style="font-size: 11px; font-weight: bold; margin: 4px 0; padding: 3px; background: #ffd700;">FINALISSIMA</h3>
                <table>
                    <thead>
                        <tr>
                            <th style="width: 15%; text-align: center;">Partita</th>
                            <th style="width: 30%;">Squadra A</th>
                            <th style="width: 15%; text-align: center;">Risultato</th>
                            <th style="width: 30%;">Squadra B</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${generateMatchRow(finalsMatches[1], 'F 1-2')}
                    </tbody>
                </table>
            </div>
        ` : '';

        finalsSection = `
            <div class="section-block">
                <h2 style="font-size: 14px; margin-top: 20px;">FINALI</h2>
                ${finale34}
            </div>
            ${finalissima}
        `;
        if (!finalsAreReal) {
            finalsSection = `
                <div class="section-block blank-final-phases" style="margin: 20px 0;">
                    ${renderBlankFinalPhaseBlock(
                        'FASE FINALE - 1°/2° POSTO',
                        PDF_ICONS.trophy,
                        [{ left: 'Vincitore SF A', right: 'Vincitore SF B' }],
                        { background: '#fff3e0', border: '#ff9800', color: '#d97706' },
                    )}
                    ${renderBlankFinalPhaseBlock(
                        'FASE FINALE - 3°/4° POSTO',
                        PDF_ICONS.medal,
                        [{ left: 'Perdente SF A', right: 'Perdente SF B' }],
                        { background: '#e8f5e8', border: '#4caf50', color: '#2e7d32' },
                    )}
                </div>`;
        }
    }

    // 6. CLASSIFICA FINALE (solo se completed)
    let finalStandingsHtml = '';
    if (tournament.status !== 'scheduled') {
        // Raccoglie tutti i match per calcolo classifica finale
        const allMatches = [...gironiGroups.flat(), ...semifinalsMatches, ...finalsMatches];
        const pairStats = new Map<string, { pair: [Player, Player]; punti: number; gamesWon: number; gamesLost: number }>();

        allMatches.forEach(match => {
            const p1 = getPlayerById(match.team1[0]);
            const p2 = getPlayerById(match.team1[1]);
            const p3 = getPlayerById(match.team2[0]);
            const p4 = getPlayerById(match.team2[1]);
            if (!p1 || !p2 || !p3 || !p4) return;

            const k1 = teamKey(match.team1);
            const k2 = teamKey(match.team2);
            if (!pairStats.has(k1)) pairStats.set(k1, { pair: [p1, p2], punti: 0, gamesWon: 0, gamesLost: 0 });
            if (!pairStats.has(k2)) pairStats.set(k2, { pair: [p3, p4], punti: 0, gamesWon: 0, gamesLost: 0 });

            const team1Games = (match.sets || []).reduce((sum, set) => sum + set.team1, 0);
            const team2Games = (match.sets || []).reduce((sum, set) => sum + set.team2, 0);

            const team1Stat = pairStats.get(k1);
            const team2Stat = pairStats.get(k2);

            if (team1Stat) {
                team1Stat.gamesWon += team1Games;
                team1Stat.gamesLost += team2Games;
                if (team1Games > team2Games) team1Stat.punti += 3;
            }

            if (team2Stat) {
                team2Stat.gamesWon += team2Games;
                team2Stat.gamesLost += team1Games;
                if (team2Games > team1Games) team2Stat.punti += 3;
            }
        });

        const standings = Array.from(pairStats.values()).sort((a, b) => {
            if (b.punti !== a.punti) return b.punti - a.punti;
            return (b.gamesWon - b.gamesLost) - (a.gamesWon - a.gamesLost);
        });

        finalStandingsHtml = standings.map((entry, index) => {
            return `
                <tr style="height: 20px;">
                    <td style="text-align: center; font-size: 11px; padding: 5px 6px; height: 24px;">${index + 1}°</td>
                    <td style="font-size: 11px; padding: 5px 6px; height: 24px;">${escapeHtml(entry.pair[0].name)} ${escapeHtml(entry.pair[0].surname)} & ${escapeHtml(entry.pair[1].name)} ${escapeHtml(entry.pair[1].surname)}</td>
                    <td style="text-align: center; font-size: 11px; padding: 5px 6px; height: 24px;">${entry.punti}</td>
                    <td style="text-align: center; font-size: 11px; padding: 5px 6px; height: 24px;">${entry.gamesWon}</td>
                    <td style="text-align: center; font-size: 11px; padding: 5px 6px; height: 24px;">${entry.gamesLost}</td>
                    <td style="text-align: center; font-size: 11px; padding: 5px 6px; height: 24px;">${entry.gamesWon - entry.gamesLost >= 0 ? '+' : ''}${entry.gamesWon - entry.gamesLost}</td>
                </tr>
            `;
        }).join('');
    }

    // 7. HTML FINALE - ALLINEATO AL FORMATO PULITO E MODERNO BEAT THE BOX
    const content = `
        <style>
            @page {
                size: A4;
                margin: 12mm 10mm;
            }
            body {
                font-family: 'Manrope', sans-serif;
                font-size: 11px;
                line-height: 1.3;
                margin: 0;
                padding: 0;
                background: white;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }
            h1 {
                font-size: 22px;
                margin: 0 0 4px 0;
                color: #2196f3;
                font-weight: bold;
            }
            h2 {
                font-size: 14px;
                margin: 0 0 3px 0;
                color: #666;
            }
            h3 {
                font-size: 12px;
                font-weight: bold;
                margin: 20px 0 6px 0;
                padding: 4px 6px;
            }
            h4 {
                font-size: 11px;
                font-weight: bold;
                margin: 8px 0 4px 0;
            }
            .team-box {
                text-align: center;
                font-weight: bold;
                padding: 4px 5px;
                background-color: #f0f5ff;
                border: 1px solid #c7d9f0;
                border-radius: 4px;
                font-size: 11px;
                line-height: 1.2;
            }
            .team-number {
                color: #2196f3;
                font-weight: bold;
                margin-bottom: 2px;
                font-size: 10px;
                text-transform: uppercase;
            }
            table {
                width: 100%;
                border-collapse: collapse;
                margin: 4px 0 10px 0;
                font-size: 11px;
            }
            th {
                background-color: #1e3a6e;
                color: white;
                padding: 5px 6px;
                text-align: left;
                font-weight: bold;
                font-size: 11px;
                height: 24px;
            }
            td {
                padding: 5px 6px;
                border-bottom: 1px solid #e5e7eb;
                vertical-align: middle;
                font-size: 11px;
                line-height: 1.3;
                height: 24px;
            }
            tr {
                height: 24px;
            }
            tr:nth-child(even) {
                background-color: #f0f5ff;
            }
            .avoid-break {
                break-inside: avoid;
                page-break-inside: avoid;
            }
            tr {
                break-inside: avoid;
                page-break-inside: avoid;
            }
            .footer {
                margin-top: 20px;
                padding-top: 10px;
                border-top: 1px solid #e5e7eb;
                font-size: 8px;
                color: #666;
            }
        </style>

        <div style="text-align: center; margin-bottom: 12px;">
            <h1>${PDF_ICONS.box} ${safeDisplayName}</h1>
            <h2>${safeClubName} • Gironi + Fase Finale • ${isScheduled ? 'Tabellone Vuoto' : 'Riepilogo'}</h2>
            <div style="color: #0055D4; font-size: 11px; font-weight: bold; margin: 3px 0 0 0;">
                Giornata del ${new Date(tournament.date).toLocaleDateString('it-IT').replace(/\//g, '.')}
            </div>
        </div>

        <div style="border-bottom: 2px solid #0055D4; margin: 10px 0 20px 0;"></div>

        ${gironiSections}

        ${quarterfinalsSection}

        ${semifinalsSection}

        ${finalsSection}

        ${!isScheduled && finalStandingsHtml ? `
            <div class="section-block avoid-break">
            <h3 style="font-size: 12px; font-weight: bold; margin: 24px 0 6px 0; padding: 4px 6px; background: #fff3e0; border-left: 4px solid #f59e0b; color: #92400e;">${PDF_ICONS.trophy} CLASSIFICA FINALE</h3>
            <table>
                <thead>
                    <tr style="height: 20px;">
                        <th style="width: 10%; text-align: center; height: 24px;">Pos</th>
                        <th style="width: 45%;">Squadra</th>
                        <th style="width: 11%; text-align: center;">Punti</th>
                        <th style="width: 11%; text-align: center;">GW</th>
                        <th style="width: 11%; text-align: center;">GL</th>
                        <th style="width: 12%; text-align: center;">Diff</th>
                    </tr>
                </thead>
                <tbody>
                    ${finalStandingsHtml}
                </tbody>
            </table>
            </div>
        ` : ''}

        <div class="footer" style="text-align: center;">
            Padel ELO Manager - ${escapeHtml(tournament.type)} - Versione ${APP_VERSION} © Mattia Ianniello, ${APP_MONTH}
        </div>
    `;

    return openPrintWindow(`${displayName.replace(' - ', ', ')}, ${tournament.type}, ${new Date(tournament.date).toLocaleDateString('it-IT').replace(/\//g, '.')}`, content);
};

// Funzione per stampare il report del torneo TPRA (Eliminazione Diretta Singolo) con Tabellone ad Albero ed Albo d'Oro
export const printTpraTournamentReport = (
    tournament: Tournament,
    matches: Match[],
    getPlayerById: (id: string) => Player | undefined,
    displayNameOverride?: string
) => {
    const displayName = displayNameOverride || tournament.name;

    const formatTeamName = (team?: [Player, Player]) => {
        if (!team || !team[0] || !team[1]) return 'TBD';
        return escapeHtml(`${team[0].surname || team[0].name} & ${team[1].surname || team[1].name}`);
    };

    const findMatchWinner = (team1: [Player, Player], team2: [Player, Player]) => {
        const match = matches.find(m => {
            const mTeam1Ids = [m.team1[0], m.team1[1]].sort().join(',');
            const mTeam2Ids = [m.team2[0], m.team2[1]].sort().join(',');
            const t1Ids = [team1[0].id, team1[1].id].sort().join(',');
            const t2Ids = [team2[0].id, team2[1].id].sort().join(',');
            return (mTeam1Ids === t1Ids && mTeam2Ids === t2Ids) || (mTeam1Ids === t2Ids && mTeam2Ids === t1Ids);
        });
        if (!match || !match.winner || match.winner === 'draw') return { winner: undefined, match: undefined };
        const matchTeam1Ids = [match.team1[0], match.team1[1]].sort().join(',');
        const nodeTeam1Ids = [team1[0].id, team1[1].id].sort().join(',');
        const winner = matchTeam1Ids === nodeTeam1Ids ? match.winner : (match.winner === 'team1' ? 'team2' : 'team1');
        return { winner, match };
    };

    let initialRound: BracketNode[] = [];
    if (tournament.finalStandings && (tournament.finalStandings as any).bracket) {
        initialRound = (tournament.finalStandings as any).bracket as BracketNode[];
    } else {
        const pairMap = new Map<string, [Player, Player]>();
        matches.forEach(m => {
            const p1 = getPlayerById(m.team1[0]);
            const p2 = getPlayerById(m.team1[1]);
            const p3 = getPlayerById(m.team2[0]);
            const p4 = getPlayerById(m.team2[1]);
            if (p1 && p2) pairMap.set([p1.id, p2.id].sort().join('-'), [p1, p2]);
            if (p3 && p4) pairMap.set([p3.id, p4.id].sort().join('-'), [p3, p4]);
        });
        initialRound = generateTpraBracket(Array.from(pairMap.values()));
    }

    const computedRounds: BracketNode[][] = [];
    let currentRound: BracketNode[] = initialRound.map(node => {
        if (node.isBye) {
            const autoWinner = node.team1 ? 'team1' : 'team2';
            return { ...node, winner: autoWinner };
        }
        let winner = node.winner;
        let match = node.match;
        if (node.team1 && node.team2) {
            const res = findMatchWinner(node.team1, node.team2);
            if (res.winner) winner = res.winner;
            if (res.match) match = res.match;
        }
        return { ...node, winner, match };
    });

    computedRounds.push(currentRound);
    let rIdx = 0;
    while (currentRound.length > 1) {
        const nextRound: BracketNode[] = [];
        for (let i = 0; i < currentRound.length; i += 2) {
            const n1 = currentRound[i];
            const n2 = currentRound[i + 1];
            const w1 = n1.winner === 'team1' ? n1.team1 : (n1.winner === 'team2' ? n1.team2 : undefined);
            const w2 = n2.winner === 'team1' ? n2.team1 : (n2.winner === 'team2' ? n2.team2 : undefined);
            let nextWinner: 'team1' | 'team2' | undefined = undefined;
            let nextMatch: Match | undefined = undefined;
            if (w1 && w2) {
                const res = findMatchWinner(w1, w2);
                nextWinner = res.winner;
                nextMatch = res.match;
            }
            nextRound.push({
                id: `r${rIdx + 1}_p${i / 2}`,
                round: rIdx + 1,
                position: i / 2,
                team1: w1,
                team2: w2,
                isBye: false,
                winner: nextWinner,
                match: nextMatch
            });
        }
        computedRounds.push(nextRound);
        currentRound = nextRound;
        rIdx++;
    }

    const totalRounds = computedRounds.length;
    const getRoundTitle = (idx: number) => {
        const distFromFinal = totalRounds - 1 - idx;
        if (distFromFinal === 0) return 'FINALE';
        if (distFromFinal === 1) return 'Semifinali';
        if (distFromFinal === 2) return 'Quarti di Finale';
        if (distFromFinal === 3) return 'Ottavi di Finale';
        return `Turno ${idx + 1}`;
    };

    const columnsHtml = computedRounds.map((roundNodes, idx) => {
        const isFinalCol = idx === totalRounds - 1;
        const roundTitle = getRoundTitle(idx);

        const cards = roundNodes.map((node, nIdx) => {
            const isFinalNode = isFinalCol;
            const isBye = node.isBye;

            let badge = '';
            let scoreText = '';
            if (isBye) {
                badge = `<span style="font-size: 8px; font-weight: 900; background: #e2e8f0; color: #475569; padding: 2px 5px; border-radius: 3px;">BYE</span>`;
            } else if (node.match && node.match.sets && node.match.sets.length > 0) {
                scoreText = node.match.sets.map(s => `${s.team1}-${s.team2}`).join(' ');
                badge = `<span style="font-size: 8px; font-weight: 900; background: #dbeafe; color: #1e40af; padding: 2px 5px; border-radius: 3px;">${scoreText}</span>`;
            } else if (node.winner) {
                badge = `<span style="font-size: 8px; font-weight: 900; background: #dcfce7; color: #166534; padding: 2px 5px; border-radius: 3px;">CONCLUSA</span>`;
            }

            const t1Name = node.team1 ? formatTeamName(node.team1) : 'TBD';
            const t2Name = node.team2 ? formatTeamName(node.team2) : 'TBD';

            const t1Win = node.winner === 'team1';
            const t2Win = node.winner === 'team2';

            return `
                <div style="border: 1px solid ${isFinalNode ? '#f59e0b' : '#cbd5e1'}; background: ${isFinalNode ? '#fffbeb' : '#ffffff'}; padding: 6px 8px; border-radius: 6px; margin-bottom: 8px; box-shadow: 0 1px 2px rgba(0,0,0,0.03);">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                        <span style="font-size: 8px; font-weight: 800; color: #64748b; text-transform: uppercase;">Match ${nIdx + 1}</span>
                        ${badge}
                    </div>
                    <div style="font-size: 10px; padding: 2px 0; font-weight: ${t1Win ? '900' : '500'}; color: ${t1Win ? '#0f172a' : '#64748b'};">
                        ${t1Win ? PDF_ICONS.trophy : ''}${t1Name}
                    </div>
                    <div style="border-top: 1px dashed #e2e8f0; margin: 2px 0;"></div>
                    <div style="font-size: 10px; padding: 2px 0; font-weight: ${t2Win ? '900' : '500'}; color: ${t2Win ? '#0f172a' : '#64748b'};">
                        ${t2Win ? PDF_ICONS.trophy : ''}${t2Name}
                    </div>
                </div>
            `;
        }).join('');

        return `
            <div style="flex: 1; min-width: 140px; margin: 0 4px;">
                <div style="text-align: center; font-size: 10px; font-weight: 900; color: #0f172a; background: #f1f5f9; padding: 5px; margin-bottom: 8px; border-radius: 4px; text-transform: uppercase; letter-spacing: 0.05em;">
                    ${roundTitle}
                </div>
                ${cards}
            </div>
        `;
    }).join('');

    const finalNode = computedRounds[computedRounds.length - 1]?.[0];
    let winnersText = 'Da disputare';
    let runnersUpText = 'Da disputare';
    let semiFinalistsText = 'Da disputare';

    if (finalNode && finalNode.winner) {
        const winnerTeam = finalNode.winner === 'team1' ? finalNode.team1 : finalNode.team2;
        const runnerTeam = finalNode.winner === 'team1' ? finalNode.team2 : finalNode.team1;
        if (winnerTeam) winnersText = escapeHtml(`${winnerTeam[0].name} ${winnerTeam[0].surname} & ${winnerTeam[1].name} ${winnerTeam[1].surname}`);
        if (runnerTeam) runnersUpText = escapeHtml(`${runnerTeam[0].name} ${runnerTeam[0].surname} & ${runnerTeam[1].name} ${runnerTeam[1].surname}`);
    }

    if (computedRounds.length >= 2) {
        const semis = computedRounds[computedRounds.length - 2];
        const semiTeams: string[] = [];
        semis.forEach(sf => {
            if (sf.winner && sf.team1 && sf.team2) {
                const loserTeam = sf.winner === 'team1' ? sf.team2 : sf.team1;
                semiTeams.push(escapeHtml(`${loserTeam[0].name} ${loserTeam[0].surname} & ${loserTeam[1].name} ${loserTeam[1].surname}`));
            }
        });
        if (semiTeams.length > 0) semiFinalistsText = semiTeams.join(' | ');
    }

    const totalMatchesCount = matches.length;
    const completedMatchesCount = matches.filter(m => m.winner && m.sets.length > 0).length;
    const totalGamesPlayed = matches.reduce((sum, m) => sum + (m.sets || []).reduce((sSum, s) => sSum + s.team1 + s.team2, 0), 0);

    const honorRollHtml = `
        <div style="margin-top: 15px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;">
            <div style="border: 2px solid #f59e0b; background: #fffbeb; padding: 10px; border-radius: 8px; text-align: center;">
                <div style="font-size: 10px; font-weight: 900; color: #b45309; text-transform: uppercase;">${PDF_ICONS.trophy} VINCITORI (1° POSTO)</div>
                <div style="font-size: 12px; font-weight: 900; color: #78350f; margin-top: 4px;">${winnersText}</div>
            </div>
            <div style="border: 1px solid #94a3b8; background: #f8fafc; padding: 10px; border-radius: 8px; text-align: center;">
                <div style="font-size: 10px; font-weight: 900; color: #475569; text-transform: uppercase;">${PDF_ICONS.medal} FINALISTI (2° POSTO)</div>
                <div style="font-size: 12px; font-weight: 800; color: #1e293b; margin-top: 4px;">${runnersUpText}</div>
            </div>
            <div style="border: 1px solid #cbd5e1; background: #ffffff; padding: 10px; border-radius: 8px; text-align: center;">
                <div style="font-size: 10px; font-weight: 900; color: #64748b; text-transform: uppercase;">${PDF_ICONS.medal} SEMIFINALISTI</div>
                <div style="font-size: 11px; font-weight: 700; color: #334155; margin-top: 4px;">${semiFinalistsText}</div>
            </div>
        </div>

        <div style="margin-top: 12px; border: 1px solid #e2e8f0; background: #f8fafc; padding: 8px 12px; border-radius: 6px; display: flex; justify-content: space-around; font-size: 11px; color: #475569;">
            <div><strong>Partite Completate:</strong> ${completedMatchesCount} di ${totalMatchesCount}</div>
            <div><strong>Games Disputati:</strong> ${totalGamesPlayed}</div>
            <div><strong>Formato:</strong> TPRA Eliminazione Diretta</div>
        </div>
    `;

    const content = `
        <style>
            @page {
                size: A4 landscape;
                margin: 10mm;
            }
            body {
                font-family: 'Manrope', sans-serif;
                font-size: 11px;
                margin: 0;
                padding: 0;
                background: white;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }
            h1 { font-size: 20px; margin: 0 0 2px 0; color: #0f172a; font-weight: 900; }
            h2 { font-size: 12px; margin: 0; color: #64748b; font-weight: 600; }
        </style>

        <div style="text-align: center; margin-bottom: 12px;">
            <h1>${displayName}</h1>
            <h2>${escapeHtml(tournament.club)} — Torneo TPRA ad Eliminazione Diretta (${new Date(tournament.date).toLocaleDateString('it-IT').replace(/\//g, '.')})</h2>
        </div>

        <div style="border-bottom: 2px solid #0f172a; margin-bottom: 12px;"></div>

        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
            ${columnsHtml}
        </div>

        ${honorRollHtml}
    `;

    return openPrintWindow(`${displayName}, Torneo TPRA Tabellone, ${new Date(tournament.date).toLocaleDateString('it-IT').replace(/\//g, '.')}`, content);
};

// Funzione per stampare le statistiche del torneo
export const printTournamentStatistics = (stats: any) => {
    // Generate top 5 rows
    const top5Rows = stats.top5.map((entry: any, idx: number) => {
        const varColor = entry.variazioneElo >= 0 ? '#059669' : '#dc2626';
        const varSign = entry.variazioneElo >= 0 ? '+' : '';
        let rankBadge = `<span style="color: #64748b; font-weight: 700;">${idx + 1}°</span>`;
        if (idx === 0) {
            rankBadge = `<span style="background: #fef3c7; color: #92400e; padding: 2px 7px; border-radius: 9999px; font-weight: 800; border: 1px solid #fde68a;">1°</span>`;
        } else if (idx === 1) {
            rankBadge = `<span style="background: #f1f5f9; color: #475569; padding: 2px 7px; border-radius: 9999px; font-weight: 800; border: 1px solid #cbd5e1;">2°</span>`;
        } else if (idx === 2) {
            rankBadge = `<span style="background: #ffedd5; color: #9a3412; padding: 2px 7px; border-radius: 9999px; font-weight: 800; border: 1px solid #fed7aa;">3°</span>`;
        }
        return `
            <tr style="height: 24px;">
                <td style="text-align: center; width: 10%; padding: 5px 6px; border: 1px solid #e2e8f0; white-space: nowrap;">${rankBadge}</td>
                <td style="width: 40%; padding: 5px 6px; font-weight: 600; border: 1px solid #e2e8f0;">${escapeHtml(entry.player.name)} ${escapeHtml(entry.player.surname)}</td>
                <td style="text-align: center; width: 16%; font-weight: bold; color: #0055D4; padding: 5px 6px; border: 1px solid #e2e8f0;">${entry.eloTorneo.toFixed(2)}</td>
                <td style="text-align: center; width: 17%; font-weight: bold; color: ${varColor}; padding: 5px 6px; border: 1px solid #e2e8f0;">
                    ${varSign}${entry.variazioneElo.toFixed(2)}
                </td>
                <td style="text-align: center; width: 17%; padding: 5px 6px; border: 1px solid #e2e8f0;">${entry.gamesWon} / ${entry.gamesLost}</td>
            </tr>
        `;
    }).join('');

    // Generate stat cards
    const gamesVintiEntries = stats.giocatoreConPiuGamesVinti.slice(0, 3).map((e: any, i: number) =>
        e.games > 0
            ? `<div class="stat-card-entry">${i+1}. ${escapeHtml(e.player.name)} ${escapeHtml(e.player.surname)} (${e.games})</div>`
            : '<div class="stat-card-entry" style="color: #94a3b8;">(in attesa di dati ulteriori)</div>'
    ).join('');

    const gamesPersiEntries = stats.giocatoreConPiuGamesPersi.slice(0, 3).map((e: any, i: number) =>
        e.games > 0
            ? `<div class="stat-card-entry">${i+1}. ${escapeHtml(e.player.name)} ${escapeHtml(e.player.surname)} (${e.games})</div>`
            : '<div class="stat-card-entry" style="color: #94a3b8;">(in attesa di dati ulteriori)</div>'
    ).join('');

    const coppiaEntries = stats.coppiaFrequente.length > 0
        ? stats.coppiaFrequente.slice(0, 3).map((c: any, i: number) =>
            `<div class="stat-card-entry">${i+1}. ${escapeHtml(formatPlayerShortName(c.players[0]))} & ${escapeHtml(formatPlayerShortName(c.players[1]))} (${c.partite})</div>`
        ).join('')
        : '<div class="stat-card-entry" style="color: #94a3b8;">(in attesa di dati ulteriori)</div>';

    const vittorieEntries = stats.serieVittorie.slice(0, 3).map((s: any, i: number) =>
        s.vittorie > 0
            ? `<div class="stat-card-entry">${i+1}. ${escapeHtml(s.player.name)} ${escapeHtml(s.player.surname)} (${s.vittorie})</div>`
            : '<div class="stat-card-entry" style="color: #94a3b8;">(in attesa di dati ulteriori)</div>'
    ).join('');

    const upsetEntries = stats.upset[0].count > 0
        ? stats.upset[0].details.slice(0, 3).map((d: string, i: number) =>
            `<div class="stat-card-entry">${i+1}. ${escapeHtml(d)}</div>`
          ).join('')
        : '<div class="stat-card-entry" style="color: #94a3b8;">Nessun upset</div>';

    const guadagnoEntries = stats.maggiorGuadagnoElo.slice(0, 3).map((e: any, i: number) =>
        e.guadagno > 0
            ? `<div class="stat-card-entry">${i+1}. ${escapeHtml(e.player.name)} ${escapeHtml(e.player.surname)} (+${e.guadagno.toFixed(1)})</div>`
            : '<div class="stat-card-entry" style="color: #94a3b8;">(in attesa di dati ulteriori)</div>'
    ).join('');

    const perditaEntries = stats.peggiorPerditaElo.slice(0, 3).map((e: any, i: number) =>
        e.perdita > 0
            ? `<div class="stat-card-entry">${i+1}. ${escapeHtml(e.player.name)} ${escapeHtml(e.player.surname)} (-${e.perdita.toFixed(1)})</div>`
            : '<div class="stat-card-entry" style="color: #94a3b8;">(in attesa di dati ulteriori)</div>'
    ).join('');

    const mvpEntries = stats.mvp.slice(0, 3).map((m: any) =>
        m.vittorieGiornate > 0
            ? `<div class="award-entry">${escapeHtml(m.player.name)} ${escapeHtml(m.player.surname)}<br/><span style="color: #059669;">${m.vittorieGiornate} giornat${m.vittorieGiornate === 1 ? 'a' : 'e'}</span></div>`
            : '<div class="award-entry" style="font-size: 8px; color: #94a3b8;">(in attesa di dati ulteriori)</div>'
    ).join('');

    // Nuove statistiche per PDF
    const gameWinRateEntries = stats.gameWinRate.slice(0, 3).map((e: any, i: number) =>
        e.percentage > 0
            ? `<div class="stat-card-entry">${i+1}. ${escapeHtml(e.player.name)} ${escapeHtml(e.player.surname)} (${e.percentage.toFixed(1)}%)</div>`
            : '<div class="stat-card-entry" style="color: #94a3b8;">(in attesa di dati ulteriori)</div>'
    ).join('');

    const gameRatioEntries = stats.gameRatio.slice(0, 3).map((e: any, i: number) =>
        e.ratio > 0
            ? `<div class="stat-card-entry">${i+1}. ${escapeHtml(e.player.name)} ${escapeHtml(e.player.surname)} (${e.ratio.toFixed(2)})</div>`
            : '<div class="stat-card-entry" style="color: #94a3b8;">(in attesa di dati ulteriori)</div>'
    ).join('');

    const partiteVinteEntries = stats.partiteVinte.slice(0, 3).map((e: any, i: number) =>
        e.wins > 0
            ? `<div class="stat-card-entry">${i+1}. ${escapeHtml(e.player.name)} ${escapeHtml(e.player.surname)} (${e.wins} vittorie)</div>`
            : '<div class="stat-card-entry" style="color: #94a3b8;">(in attesa di dati ulteriori)</div>'
    ).join('');

    const eloPerPartitaEntries = stats.eloPerPartita.slice(0, 3).map((e: any, i: number) =>
        e.eloPerMatch !== 0
            ? `<div class="stat-card-entry">${i+1}. ${escapeHtml(e.player.name)} ${escapeHtml(e.player.surname)} (${e.eloPerMatch >= 0 ? '+' : ''}${e.eloPerMatch.toFixed(1)})</div>`
            : '<div class="stat-card-entry" style="color: #94a3b8;">(in attesa di dati ulteriori)</div>'
    ).join('');

    const upsetPercentageEntries = stats.upsetPercentage.slice(0, 3).map((e: any, i: number) =>
        e.percentage > 0
            ? `<div class="stat-card-entry">${i+1}. ${escapeHtml(e.player.name)} ${escapeHtml(e.player.surname)} (${e.percentage.toFixed(1)}%)</div>`
            : '<div class="stat-card-entry" style="color: #94a3b8;">(in attesa di dati ulteriori)</div>'
    ).join('');

    const migliorCoppiaEntries = stats.migliorCoppiaWinRate.slice(0, 3).map((e: any, i: number) =>
        e.winRate > 0
            ? `<div class="stat-card-entry">${i+1}. ${escapeHtml(formatPlayerShortName(e.players[0]))} & ${escapeHtml(formatPlayerShortName(e.players[1]))} (${e.winRate.toFixed(1)}% - ${e.partite} partite)</div>`
            : '<div class="stat-card-entry" style="color: #94a3b8;">(in attesa di dati ulteriori)</div>'
    ).join('');

    const serieSconfitteEntries = stats.serieSconfitte.slice(0, 3).map((e: any, i: number) =>
        e.sconfitte > 0
            ? `<div class="stat-card-entry">${i+1}. ${escapeHtml(e.player.name)} ${escapeHtml(e.player.surname)} (${e.sconfitte} sconfitte)</div>`
            : '<div class="stat-card-entry" style="color: #94a3b8;">(in attesa di dati ulteriori)</div>'
    ).join('');

    const resilienzaEntries = stats.resilienza.slice(0, 3).map((e: any, i: number) =>
        e.perditaMedia > 0
            ? `<div class="stat-card-entry">${i+1}. ${escapeHtml(e.player.name)} ${escapeHtml(e.player.surname)} (-${e.perditaMedia.toFixed(1)} ELO/match)</div>`
            : '<div class="stat-card-entry" style="color: #94a3b8;">(in attesa di dati ulteriori)</div>'
    ).join('');

    // Nuove statistiche
    const formEntries = stats.form.slice(0, 5).map((e: any, i: number) => {
        if (e.form !== 'N/A') {
            const results = (e.form || '').split('').filter((c: string) => c === 'V' || c === 'P');
            const dotsHtml = results.map((r: string) => `
                <span style="display: inline-block; width: 9px; height: 9px; border-radius: 50%; background-color: ${r === 'V' ? '#16a34a' : '#dc2626'}; margin-left: 3px;"></span>
            `).join('');
            return `
                <div class="stat-card-entry" style="display: flex; justify-content: space-between; align-items: center; padding: 2px 0;">
                    <span style="font-size: 11px; font-weight: 600; color: #1e293b;">${i+1}. ${escapeHtml(e.player.name)} ${escapeHtml(e.player.surname)}</span>
                    <span style="white-space: nowrap; display: inline-flex; align-items: center;">${dotsHtml}</span>
                </div>
            `;
        }
        return '<div class="stat-card-entry" style="color: #94a3b8;">(in attesa di dati ulteriori)</div>';
    }).join('');

    const clutchEntries = stats.clutchPerformance.slice(0, 3).map((e: any, i: number) =>
        e.clutchMatches > 0
            ? `<div class="stat-card-entry">${i+1}. ${escapeHtml(e.player.name)} ${escapeHtml(e.player.surname)} (${e.clutchWinRate.toFixed(1)}% in ${e.clutchMatches} match)</div>`
            : '<div class="stat-card-entry" style="color: #94a3b8;">(in attesa di dati ulteriori)</div>'
    ).join('');

    const difesaEntries = stats.difesaFerrea.slice(0, 3).map((e: any, i: number) =>
        e.wins > 0
            ? `<div class="stat-card-entry">${i+1}. ${escapeHtml(e.player.name)} ${escapeHtml(e.player.surname)} (+${e.avgGameDifference.toFixed(1)} games/match in ${e.wins} vittorie)</div>`
            : '<div class="stat-card-entry" style="color: #94a3b8;">(in attesa di dati ulteriori)</div>'
    ).join('');

    // Premi Speciali
    const cecchinoEntries = stats.gameWinRate.length > 0
        ? stats.gameWinRate.slice(0, 3).map((m: any) =>
            `<div class="award-entry">${escapeHtml(m.player.name)} ${escapeHtml(m.player.surname)}<br/><span style="color: #0055D4;">${m.percentage.toFixed(1)}%</span></div>`
          ).join('')
        : '<div class="award-entry" style="font-size: 8px; color: #94a3b8;">(in attesa di dati ulteriori)</div>';

    const giantKillerEntries = stats.upsetPercentage.length > 0
        ? stats.upsetPercentage.slice(0, 3).map((m: any) =>
            `<div class="award-entry">${escapeHtml(m.player.name)} ${escapeHtml(m.player.surname)}<br/><span style="color: #ea580c;">${m.percentage.toFixed(1)}%</span></div>`
          ).join('')
        : '<div class="award-entry" style="font-size: 8px; color: #94a3b8;">(in attesa di dati ulteriori)</div>';

    const incassatoreEntries = stats.resilienza.length > 0
        ? stats.resilienza.slice(0, 3).map((m: any) =>
            `<div class="award-entry">${escapeHtml(m.player.name)} ${escapeHtml(m.player.surname)}<br/><span style="color: #7c3aed;">-${m.perditaMedia.toFixed(1)} ELO/match</span></div>`
          ).join('')
        : '<div class="award-entry" style="font-size: 8px; color: #94a3b8;">(in attesa di dati ulteriori)</div>';

    const mutedAwardCard = (title: string, subtitle: string, entries: string, icon: string, accent: 'blue' | 'green' | 'orange' | 'purple') => {
        const palette = {
            blue: { bg: '#eff6ff', border: '#bfdbfe', header: '#1e40af', sub: '#2563eb' },
            green: { bg: '#f0fdf4', border: '#bbf7d0', header: '#166534', sub: '#15803d' },
            orange: { bg: '#fff7ed', border: '#fed7aa', header: '#9a3412', sub: '#c2410c' },
            purple: { bg: '#faf5ff', border: '#e9d5ff', header: '#6b21a8', sub: '#7e22ce' },
        }[accent];
        return `
            <td style="width: 25%; background: ${palette.bg}; border: 1px solid ${palette.border}; border-radius: 6px; padding: 10px; text-align: center; vertical-align: top;">
                <div class="award-title" style="color: ${palette.header} !important; font-size: 11px; font-weight: 800; text-transform: uppercase; margin-bottom: 2px;">
                    ${icon} ${title}
                </div>
                <div class="award-subtitle" style="color: ${palette.sub} !important; font-size: 9px; font-weight: 600; margin-bottom: 6px;">${subtitle}</div>
                ${entries}
            </td>
        `;
    };

    const infoBoxCell = (label: string, value: string | number, smallValue = false) => `
        <td style="width: 33.33%; background: #f8fafc !important; border: 1px solid #e2e8f0 !important; border-radius: 6px; padding: 8px; text-align: center; vertical-align: middle;">
            <div style="font-size: 9px; font-weight: 700; color: #64748b !important; text-transform: uppercase; letter-spacing: 0.03em; margin-bottom: 3px;">${label}</div>
            <div style="font-size: ${smallValue ? '11px' : '14px'}; font-weight: 800; color: #0055D4 !important;">${value}</div>
        </td>
    `;

    const statCardCell = (title: string, body: string) => `
        <td style="width: 50%; background: #ffffff !important; border: 1px solid #e2e8f0 !important; border-radius: 6px; padding: 0; vertical-align: top; overflow: hidden;">
            <div style="background: #f8fafc !important; border-bottom: 1px solid #e2e8f0; color: #0f172a !important; padding: 6px 10px; font-weight: 700; font-size: 11px; text-transform: uppercase; letter-spacing: 0.02em; text-align: left;">${title}</div>
            <div style="padding: 8px 10px; color: #334155 !important; text-align: left;">${body}</div>
        </td>
    `;

    const statCards = [
        ['Più Games Vinti', gamesVintiEntries],
        ['Più Games Persi', gamesPersiEntries],
        ['Coppia Più Frequente', coppiaEntries],
        ['Serie Vittorie', vittorieEntries],
        ['Upset', upsetEntries],
        ['Maggior Guadagno ELO', guadagnoEntries],
        ['Peggior Perdita ELO', perditaEntries],
        ['Game Win Rate %', gameWinRateEntries],
        ['Game Ratio', gameRatioEntries],
        ['Partite Vinte', partiteVinteEntries],
        ['ELO per Partita', eloPerPartitaEntries],
        ['% Upset Riusciti', upsetPercentageEntries],
        ['Miglior Coppia', migliorCoppiaEntries],
        ['Serie Sconfitte', serieSconfitteEntries],
        ['Resilienza', resilienzaEntries],
        ['Form (Ultimi Match)', formEntries],
        ['Clutch Performance', clutchEntries],
        ['Difesa Ferrea', difesaEntries],
    ];
    const statRowsHtml = Array.from({ length: Math.ceil(statCards.length / 2) }, (_, r) => {
        const left = statCards[r * 2];
        const right = statCards[r * 2 + 1];
        return `
            <tr style="background: transparent !important;">
                ${statCardCell(left[0], left[1])}
                ${right ? statCardCell(right[0], right[1]) : '<td style="width: 50%; border: none !important; background: transparent !important;"></td>'}
            </tr>
        `;
    }).join('');

    const content = `
        <style>
            @page {
                size: A4;
                margin: 10mm;
            }
            body {
                font-family: 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                font-feature-settings: 'cv11', 'tnum', 'lnum';
                font-size: 11px;
                line-height: 1.3;
                margin: 0;
                padding: 0;
                background: white;
                color: #1e293b;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }
            h1 {
                font-size: 22px;
                margin: 0 0 4px 0;
                color: #0f172a;
                font-weight: 800;
                text-align: center;
            }
            h2 {
                font-size: 14px;
                margin: 0 0 6px 0;
                color: #64748b;
                font-weight: 500;
                text-align: center;
            }
            table {
                width: 100%;
                border-collapse: collapse;
                margin: 6px 0 14px 0;
                font-size: 11px;
                border: 1px solid #e2e8f0;
                border-radius: 4px;
                overflow: hidden;
            }
            th {
                background-color: #f1f5f9;
                color: #1e293b;
                padding: 6px 8px;
                text-align: left;
                font-weight: 700;
                font-size: 11px;
                border: 1px solid #e2e8f0;
            }
            td {
                padding: 5px 6px;
                border: 1px solid #e2e8f0;
                vertical-align: middle;
                font-size: 11px;
                line-height: 1.3;
            }
            tr:nth-child(even) {
                background-color: #f8fafc;
            }
            .stat-card-entry {
                font-size: 11px;
                color: #334155 !important;
                margin-bottom: 4px;
                line-height: 1.35;
            }
            .layout-grid-table {
                width: 100% !important;
                border-collapse: separate !important;
                border-spacing: 6px !important;
                border: none !important;
                margin: 4px 0 12px 0 !important;
                background: transparent !important;
            }
            .layout-grid-table tr {
                background: transparent !important;
            }
            .award-title {
                font-size: 11px;
                font-weight: 800;
                margin-bottom: 2px;
            }
            .award-subtitle {
                font-size: 9px;
                font-weight: 600;
                margin-bottom: 6px;
            }
            .award-entry {
                font-size: 10px;
                font-weight: 700;
                color: #1e293b !important;
                margin: 3px 0;
                line-height: 1.3;
            }
            .footer {
                margin-top: 20px;
                padding-top: 8px;
                border-top: 1px solid #e2e8f0;
                font-size: 8.5px;
                color: #64748b;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
        </style>

        <div style="text-align: center; margin-bottom: 14px;">
            <h1>${PDF_ICONS.chart} Statistiche Torneo</h1>
            <h2>${escapeHtml(getTournamentSeriesKey(stats.tournament))} • ${escapeHtml(stats.tournament.club)}</h2>
            ${renderPrintDateBadge(`${stats.periodo.inizio} — ${stats.periodo.fine}`, '')}
            ${stats.isPartial ? `
                <div style="display: flex; justify-content: center; margin: 8px 0 0 0;">
                    <div style="display: inline-flex; align-items: center; border: 1px solid #fcd34d; background: #fffbeb; color: #92400e; border-radius: 9999px; padding: 4px 12px; font-size: 11px; font-weight: 800;">
                        Dati parziali — Torneo in corso
                    </div>
                </div>
            ` : ''}
        </div>

        <div style="border-bottom: 2px solid #0055D4; margin: 10px 0 20px 0;"></div>

        <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #eff6ff; border-left: 4px solid #0055D4; color: #1e3a8a; border-radius: 4px; display: flex; align-items: center;">
            ${PDF_ICONS.target} INFORMAZIONI GENERALI
        </div>
        <table class="layout-grid-table avoid-break">
            <tbody>
                <tr style="background: transparent !important;">
                    ${infoBoxCell('Periodo', `${stats.periodo.inizio} — ${stats.periodo.fine}`, true)}
                    ${infoBoxCell('Giornate', stats.numeroGiornate)}
                    ${infoBoxCell('Partite', stats.totalePartite)}
                </tr>
                <tr style="background: transparent !important;">
                    ${infoBoxCell('Games', stats.totaleGamesDisputati)}
                    ${infoBoxCell('Media G/P', stats.mediaGamesPerPartita.toFixed(1))}
                    ${infoBoxCell('Giocatori', stats.giocatoriPartecipanti)}
                </tr>
            </tbody>
        </table>

        <div style="font-size: 13px; font-weight: 700; margin: 16px 0 8px 0; padding: 6px 10px; background: #ecfdf5; border-left: 4px solid #059669; color: #065f46; border-radius: 4px; display: flex; align-items: center;">
            ${PDF_ICONS.trophy} GIOCATORI • TOP 5
        </div>
        <table class="avoid-break" style="margin-top: 0;">
            <thead>
                <tr>
                    <th style="text-align: center; width: 10%;">Pos</th>
                    <th style="width: 40%;">Giocatore</th>
                    <th style="text-align: center; width: 16%;">ELO</th>
                    <th style="text-align: center; width: 17%;">Var. ELO</th>
                    <th style="text-align: center; width: 17%;">Games V/P</th>
                </tr>
            </thead>
            <tbody>
                ${top5Rows}
            </tbody>
        </table>

        <div style="font-size: 13px; font-weight: 700; margin: 16px 0 8px 0; padding: 6px 10px; background: #eff6ff; border-left: 4px solid #0055D4; color: #1e3a8a; border-radius: 4px; display: flex; align-items: center;">
            ${PDF_ICONS.chart} STATISTICHE DETTAGLIATE
        </div>
        <table class="layout-grid-table">
            <tbody>
                ${statRowsHtml}
            </tbody>
        </table>

        <div style="font-size: 13px; font-weight: 700; margin: 16px 0 8px 0; padding: 6px 10px; background: #fffbeb; border-left: 4px solid #d97706; color: #92400e; border-radius: 4px; display: flex; align-items: center;">
            ${PDF_ICONS.medal} PREMI SIMBOLICI
        </div>
        <table class="layout-grid-table avoid-break">
            <tbody>
                <tr style="background: transparent !important;">
                    ${mutedAwardCard('MVP', 'Più giornate vinte', mvpEntries, PDF_ICONS.trophy, 'green')}
                    ${mutedAwardCard('Cecchino', 'Miglior Game Win Rate', cecchinoEntries, PDF_ICONS.target, 'blue')}
                    ${mutedAwardCard('Giant Killer', 'Vittorie contro ELO superiori', giantKillerEntries, PDF_ICONS.zap, 'orange')}
                    ${mutedAwardCard('Incassatore', 'Resilienza', incassatoreEntries, PDF_ICONS.medal, 'purple')}
                </tr>
            </tbody>
        </table>

        <div class="footer">
            <div style="text-align: left;">
                Padel ELO Manager • Statistiche • Versione ${APP_VERSION} © Mattia Ianniello, ${APP_MONTH}
            </div>
            <div style="text-align: right; font-size: 8px;">
                Generato: ${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}, ${new Date().toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'})}
            </div>
        </div>
    `;

    return openPrintWindow(`Statistiche - ${getTournamentSeriesKey(stats.tournament)}`, content);
};

/**
 * Stampa il tabellone vuoto per Beat the Box (senza risultati)
 */
export const printBeatTheBoxBlank = (
    tournamentDetails: Pick<Tournament, 'name' | 'club' | 'date' | 'type'> & { playoffType?: string },
    boxes: { boxNumber: number; players: Player[]; matches: Omit<Match, 'id' | 'tournamentId'>[] }[],
    getPlayerById: (id: string) => Player | undefined,
    playoffTypeStr?: string
) => {
    const numBoxes = boxes.length;
    const storedPlayoffType = playoffTypeStr || tournamentDetails.playoffType;
    // Tipo assente: con 2 box (8 persone) il flusso storico aveva solo le finali; con 3+ box le semifinali.
    const wantSemifinals = storedPlayoffType ? storedPlayoffType === 'semifinals' : numBoxes !== 2;

    // Genera il contenuto delle finali basato sul numero di box
    const generateFinalsContent = () => {
        const teamSlotBox = (prefix?: string) =>
            `<span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">${prefix ? `<span style="font-size: 9px; color: #64748b; font-weight: 600;">(${prefix})</span>` : '&nbsp;'}</span>`;
        const blankScorePair = `<span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>`;

        if (numBoxes === 2 && !wantSemifinals) {
            // 2 box (8 giocatori) - solo finali
            return `
                <div class="section-block" style="margin: 22px 0; page-break-inside: avoid; break-inside: avoid;">
                    <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #fffbeb; border-left: 4px solid #d97706; color: #92400e; border-radius: 4px; display: flex; align-items: center;">
                        ${PDF_ICONS.trophy} FASE FINALE - 1°/2° POSTO
                    </div>
                    <table style="margin-bottom: 16px; font-size: 11px; width: 100%;">
                        <tbody>
                            <tr style="height: 24px;">
                                <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #92400e; margin-bottom: 2px; font-weight: 700;">FINALE 1°/2° POSTO • A1 + B2</div>
                                    ${teamSlotBox('A1+B2')}
                                </td>
                                <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                    ${blankScorePair}
                                </td>
                                <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #92400e; margin-bottom: 2px; font-weight: 700;">FINALE 1°/2° POSTO • A2 + B1</div>
                                    ${teamSlotBox('A2+B1')}
                                </td>
                            </tr>
                        </tbody>
                    </table>

                    <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #fefce8; border-left: 4px solid #ca8a04; color: #854d0e; border-radius: 4px; display: flex; align-items: center;">
                        ${PDF_ICONS.medal} FASE FINALE - 3°/4° POSTO
                    </div>
                    <table style="margin-bottom: 16px; font-size: 11px; width: 100%;">
                        <tbody>
                            <tr style="height: 24px;">
                                <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #854d0e; margin-bottom: 2px; font-weight: 700;">FINALINA 3°/4° POSTO • A3 + B4</div>
                                    ${teamSlotBox('A3+B4')}
                                </td>
                                <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                    ${blankScorePair}
                                </td>
                                <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #854d0e; margin-bottom: 2px; font-weight: 700;">FINALINA 3°/4° POSTO • A4 + B3</div>
                                    ${teamSlotBox('A4+B3')}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            `;
        } else if (numBoxes === 2 && wantSemifinals) {
            // 2 box (8 giocatori) - con semifinali
            return `
                <div class="section-block" style="margin: 22px 0; page-break-inside: avoid; break-inside: avoid;">
                    <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #eff6ff; border-left: 4px solid #0055D4; color: #1e3a8a; border-radius: 4px; display: flex; align-items: center;">
                        ${PDF_ICONS.trophy} SEMIFINALI
                    </div>
                    <table style="margin-bottom: 16px; font-size: 11px; width: 100%;">
                        <tbody>
                            <tr style="height: 24px;">
                                <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #64748b; margin-bottom: 2px; font-weight: 600;">1ª Semifinale (Semi A) • A1 + B2</div>
                                    ${teamSlotBox('A1+B2')}
                                </td>
                                <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                    <div style="font-size: 9px; color: #64748b; margin-bottom: 2px;">Semi A</div>
                                    ${blankScorePair}
                                </td>
                                <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #64748b; margin-bottom: 2px; font-weight: 600;">1ª Semifinale (Semi A) • A4 + B3</div>
                                    ${teamSlotBox('A4+B3')}
                                </td>
                            </tr>
                            <tr style="height: 24px;">
                                <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #64748b; margin-bottom: 2px; font-weight: 600;">2ª Semifinale (Semi B) • A2 + B1</div>
                                    ${teamSlotBox('A2+B1')}
                                </td>
                                <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                    <div style="font-size: 9px; color: #64748b; margin-bottom: 2px;">Semi B</div>
                                    ${blankScorePair}
                                </td>
                                <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #64748b; margin-bottom: 2px; font-weight: 600;">2ª Semifinale (Semi B) • A3 + B4</div>
                                    ${teamSlotBox('A3+B4')}
                                </td>
                            </tr>
                        </tbody>
                    </table>

                    <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #fffbeb; border-left: 4px solid #d97706; color: #92400e; border-radius: 4px; display: flex; align-items: center;">
                        ${PDF_ICONS.trophy} FASE FINALE - 1°/2° POSTO
                    </div>
                    <table style="margin-bottom: 16px; font-size: 11px; width: 100%;">
                        <tbody>
                            <tr style="height: 24px;">
                                <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #92400e; margin-bottom: 2px; font-weight: 700;">FINALE 1°/2° POSTO (Vincente Semi A)</div>
                                    ${teamSlotBox()}
                                </td>
                                <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                    ${blankScorePair}
                                </td>
                                <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #92400e; margin-bottom: 2px; font-weight: 700;">FINALE 1°/2° POSTO (Vincente Semi B)</div>
                                    ${teamSlotBox()}
                                </td>
                            </tr>
                        </tbody>
                    </table>

                    <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #fefce8; border-left: 4px solid #ca8a04; color: #854d0e; border-radius: 4px; display: flex; align-items: center;">
                        ${PDF_ICONS.medal} FASE FINALE - 3°/4° POSTO
                    </div>
                    <table style="margin-bottom: 16px; font-size: 11px; width: 100%;">
                        <tbody>
                            <tr style="height: 24px;">
                                <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #854d0e; margin-bottom: 2px; font-weight: 700;">FINALINA 3°/4° POSTO (Perdente Semi A)</div>
                                    ${teamSlotBox()}
                                </td>
                                <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                    ${blankScorePair}
                                </td>
                                <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #854d0e; margin-bottom: 2px; font-weight: 700;">FINALINA 3°/4° POSTO (Perdente Semi B)</div>
                                    ${teamSlotBox()}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            `;
        } else if (numBoxes === 3 && !wantSemifinals) {
            // 6 coppie (3 box) - solo finali
            return `
                <div class="section-block" style="margin: 22px 0; page-break-inside: avoid; break-inside: avoid;">
                    <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #fffbeb; border-left: 4px solid #d97706; color: #92400e; border-radius: 4px; display: flex; align-items: center;">
                        ${PDF_ICONS.trophy} FASE FINALE - 1°/2° POSTO
                    </div>
                    <table style="margin-bottom: 16px; font-size: 11px; width: 100%;">
                        <tbody>
                            <tr style="height: 24px;">
                                <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #92400e; margin-bottom: 2px; font-weight: 700;">1° Box A + Miglior Secondo</div>
                                    <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                </td>
                                <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                    <span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>
                                </td>
                                <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #92400e; margin-bottom: 2px; font-weight: 700;">1° Box B + 1° Box C</div>
                                    <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>

                    <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #fefce8; border-left: 4px solid #ca8a04; color: #854d0e; border-radius: 4px; display: flex; align-items: center;">
                        ${PDF_ICONS.medal} FASE FINALE - 3°/4° POSTO
                    </div>
                    <table style="margin-bottom: 16px; font-size: 11px; width: 100%;">
                        <tbody>
                            <tr style="height: 24px;">
                                <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #854d0e; margin-bottom: 2px; font-weight: 700;">Secondo 2° + Peggior Terzo</div>
                                    <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                </td>
                                <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                    <span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>
                                </td>
                                <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #854d0e; margin-bottom: 2px; font-weight: 700;">Terzo 2° + Secondo Terzo</div>
                                    <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            `;
        } else if (numBoxes === 3 && wantSemifinals) {
            // 6 coppie (3 box) - con semifinali
            return `
                <div class="section-block" style="margin: 22px 0; page-break-inside: avoid; break-inside: avoid;">
                    <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #eff6ff; border-left: 4px solid #0055D4; color: #1e3a8a; border-radius: 4px; display: flex; align-items: center;">
                        ${PDF_ICONS.trophy} SEMIFINALI
                    </div>
                    <table style="margin-bottom: 16px; font-size: 11px; width: 100%;">
                        <tbody>
                            <tr style="height: 24px;">
                                <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #64748b; margin-bottom: 2px; font-weight: 600;">1° Box A + 2° Box B</div>
                                    <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                </td>
                                <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                    <div style="font-size: 9px; color: #64748b; margin-bottom: 2px;">Semi A</div>
                                    <span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>
                                </td>
                                <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #64748b; margin-bottom: 2px; font-weight: 600;">1° Box B + 2° Box C</div>
                                    <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                </td>
                            </tr>
                            <tr style="height: 24px;">
                                <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #64748b; margin-bottom: 2px; font-weight: 600;">1° Box C + 2° Box A</div>
                                    <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                </td>
                                <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                    <div style="font-size: 9px; color: #64748b; margin-bottom: 2px;">Semi B</div>
                                    <span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>
                                </td>
                                <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #64748b; margin-bottom: 2px; font-weight: 600;">Miglior Terzo + Secondo Terzo</div>
                                    <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>

                    <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #fffbeb; border-left: 4px solid #d97706; color: #92400e; border-radius: 4px; display: flex; align-items: center;">
                        ${PDF_ICONS.trophy} FASE FINALE - 1°/2° POSTO
                    </div>
                    <table style="margin-bottom: 16px; font-size: 11px; width: 100%;">
                        <tbody>
                            <tr style="height: 24px;">
                                <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #92400e; margin-bottom: 2px; font-weight: 700;">Vincente Semi A</div>
                                    <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                </td>
                                <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                    <span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>
                                </td>
                                <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #92400e; margin-bottom: 2px; font-weight: 700;">Vincente Semi B</div>
                                    <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>

                    <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #fefce8; border-left: 4px solid #ca8a04; color: #854d0e; border-radius: 4px; display: flex; align-items: center;">
                        ${PDF_ICONS.medal} FASE FINALE - 3°/4° POSTO
                    </div>
                    <table style="margin-bottom: 16px; font-size: 11px; width: 100%;">
                        <tbody>
                            <tr style="height: 24px;">
                                <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #854d0e; margin-bottom: 2px; font-weight: 700;">Perdente Semi A</div>
                                    <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                </td>
                                <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                    <span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>
                                </td>
                                <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #854d0e; margin-bottom: 2px; font-weight: 700;">Perdente Semi B</div>
                                    <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>

                    <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #faf5ff; border-left: 4px solid #7c3aed; color: #581c87; border-radius: 4px; display: flex; align-items: center;">
                        ${PDF_ICONS.target} PARTITA CONSOLAZIONE
                    </div>
                    <table style="margin-bottom: 16px; font-size: 11px; width: 100%;">
                        <tbody>
                            <tr style="height: 24px;">
                                <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #581c87; margin-bottom: 2px; font-weight: 700;">Peggior Terzo</div>
                                    <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                </td>
                                <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                    <span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>
                                </td>
                                <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #581c87; margin-bottom: 2px; font-weight: 700;">Peggior Terzo</div>
                                    <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            `;
        } else {
            // 8+ coppie (4+ box) - Semifinali + Finali
            const semifinalsHtml = Array.from({ length: Math.floor(numBoxes / 2) }, (_, i) => {
                const box1 = i * 2 + 1;
                const box2 = i * 2 + 2;
                return `
                    <div class="section-block" style="margin-bottom: 18px; page-break-inside: avoid; break-inside: avoid;">
                        <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #eff6ff; border-left: 4px solid #0055D4; color: #1e3a8a; border-radius: 4px; display: flex; align-items: center;">
                            ${PDF_ICONS.trophy} SEMIFINALE ${i + 1}
                        </div>
                        <table style="margin-bottom: 16px; font-size: 11px; width: 100%;">
                            <tbody>
                                <tr style="height: 24px;">
                                    <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                        <div style="font-size: 9px; color: #64748b; margin-bottom: 2px; font-weight: 600;">1° Box ${box1} + 2° Box ${box1}</div>
                                        <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                    </td>
                                    <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                        <span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>
                                    </td>
                                    <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                        <div style="font-size: 9px; color: #64748b; margin-bottom: 2px; font-weight: 600;">1° Box ${box2} + 2° Box ${box2}</div>
                                        <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                `;
            }).join('');

            return `
                <div style="margin: 22px 0;">
                    ${semifinalsHtml}

                    <div class="section-block" style="margin-bottom: 18px; page-break-inside: avoid; break-inside: avoid;">
                        <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #fffbeb; border-left: 4px solid #d97706; color: #92400e; border-radius: 4px; display: flex; align-items: center;">
                            ${PDF_ICONS.trophy} FINALE 1°/2° POSTO
                        </div>
                        <table style="margin-bottom: 16px; font-size: 11px; width: 100%;">
                            <tbody>
                                <tr style="height: 24px;">
                                    <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                        <div style="font-size: 9px; color: #92400e; margin-bottom: 2px; font-weight: 700;">Vincitore SF1</div>
                                        <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                    </td>
                                    <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                        <span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>
                                    </td>
                                    <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                        <div style="font-size: 9px; color: #92400e; margin-bottom: 2px; font-weight: 700;">Vincitore SF2</div>
                                        <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    <div class="section-block" style="margin-bottom: 18px; page-break-inside: avoid; break-inside: avoid;">
                        <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #fefce8; border-left: 4px solid #ca8a04; color: #854d0e; border-radius: 4px; display: flex; align-items: center;">
                            ${PDF_ICONS.medal} FINALINA 3°/4° POSTO
                        </div>
                        <table style="margin-bottom: 16px; font-size: 11px; width: 100%;">
                            <tbody>
                                <tr style="height: 24px;">
                                    <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                        <div style="font-size: 9px; color: #854d0e; margin-bottom: 2px; font-weight: 700;">Perdente SF1</div>
                                        <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                    </td>
                                    <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                        <span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>
                                    </td>
                                    <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                        <div style="font-size: 9px; color: #854d0e; margin-bottom: 2px; font-weight: 700;">Perdente SF2</div>
                                        <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
        }
    };
    const boxesContent = boxes.map((box) => {
        const matchesHtml = box.matches.map((match) => {
            const t1p1 = getPlayerById(match.team1[0]);
            const t1p2 = getPlayerById(match.team1[1]);
            const t2p1 = getPlayerById(match.team2[0]);
            const t2p2 = getPlayerById(match.team2[1]);

            if (!t1p1 || !t1p2 || !t2p1 || !t2p2) return '';

            const team1Name = escapeHtml(`${t1p1.name} ${t1p1.surname} & ${t1p2.name} ${t1p2.surname}`);
            const team2Name = escapeHtml(`${t2p1.name} ${t2p1.surname} & ${t2p2.name} ${t2p2.surname}`);

            return `
                <tr style="height: 24px;">
                    <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; overflow-wrap: anywhere;">${team1Name}</td>
                    <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                        <span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>
                    </td>
                    <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; overflow-wrap: anywhere;">${team2Name}</td>
                </tr>
            `;
        }).join('');

        const playersHtml = box.players.map((player, idx) => `
            <div style="font-size: 10px; color: #475569; margin: 2px 0;">
                <span style="font-weight: 600; color: #0f172a;">${idx + 1}.</span> ${escapeHtml(player.name)} ${escapeHtml(player.surname)} <span style="color: #94a3b8;">(ELO: ${player.currentElo ? player.currentElo.toFixed(2) : '1500.00'})</span>
            </div>
        `).join('');

        const boxLetter = box.boxNumber === 1 ? 'A' : 'B';
        const standingsBlankRows = [1, 2, 3, 4].map(pos => {
            const nextBadge = numBoxes === 2
                ? (pos <= 2
                    ? `<span style="display: inline-block; font-size: 9.5px; font-weight: 800; color: #0284c7; background: #e0f2fe; padding: 2px 6px; border-radius: 4px; border: 1px solid #bae6fd;">${boxLetter}${pos}</span>`
                    : `<span style="display: inline-block; font-size: 9.5px; font-weight: 800; color: #d97706; background: #fef3c7; padding: 2px 6px; border-radius: 4px; border: 1px solid #fde68a;">${boxLetter}${pos}</span>`)
                : (pos <= 2 ? `<span style="color: #059669; font-weight: 700; font-size: 9.5px;">Qualif. ${wantSemifinals ? 'Semi' : 'Finali'}</span>` : '<span style="color: #94a3b8; font-size: 9.5px;">-</span>');
            return `
                <tr style="height: 22px;">
                    <td style="text-align: center; font-weight: 700; font-size: 10px; padding: 4px 6px; width: 8%;">${pos}°</td>
                    <td style="padding: 4px 6px; font-size: 10px; border-bottom: 1px solid #f1f5f9; width: 44%;">&nbsp;</td>
                    <td style="text-align: center; padding: 4px 6px; border-bottom: 1px solid #f1f5f9; width: 14%;">&nbsp;</td>
                    <td style="text-align: center; padding: 4px 6px; border-bottom: 1px solid #f1f5f9; width: 14%;">&nbsp;</td>
                    <td style="text-align: center; padding: 4px 6px; border-bottom: 1px solid #f1f5f9; width: 20%;">${nextBadge}</td>
                </tr>
            `;
        }).join('');

        return `
            <div class="section-block box-card" style="margin-bottom: 22px; page-break-inside: avoid; break-inside: avoid;">
                <div style="font-size: 13px; font-weight: 700; margin: 12px 0 6px 0; padding: 6px 10px; background: #eff6ff; border-left: 4px solid #0055D4; color: #1e3a8a; border-radius: 4px; display: flex; align-items: center;">
                    ${PDF_ICONS.box} BOX ${box.boxNumber} • CAMPO ${box.boxNumber}
                </div>
                <div style="background: #f8fafc; padding: 7px 10px; border-radius: 6px; margin-bottom: 8px; border: 1px solid #e2e8f0;">
                    ${playersHtml}
                </div>
                <table style="margin-bottom: 8px; font-size: 11px; width: 100%;">
                    <tbody>
                        ${matchesHtml}
                    </tbody>
                </table>
                <div style="margin-top: 8px; padding-top: 6px; border-top: 1px dashed #cbd5e1;">
                    <div style="font-size: 10.5px; font-weight: 700; color: #059669; margin-bottom: 4px; display: flex; align-items: center;">
                        ${PDF_ICONS.standings} CLASSIFICA BOX ${box.boxNumber} (COMPILARE A BORDO CAMPO)
                    </div>
                    <table style="width: 100%; border: 1px solid #e2e8f0; border-radius: 4px; overflow: hidden; margin-bottom: 4px;">
                        <thead>
                            <tr style="background: #ecfdf5; color: #065f46; font-size: 10px;">
                                <th style="background: #ecfdf5; color: #065f46; text-align: center; padding: 4px 6px; width: 8%;">Pos</th>
                                <th style="background: #ecfdf5; color: #065f46; text-align: left; padding: 4px 6px; width: 44%;">Giocatore</th>
                                <th style="background: #ecfdf5; color: #065f46; text-align: center; padding: 4px 6px; width: 14%;">Punti</th>
                                <th style="background: #ecfdf5; color: #065f46; text-align: center; padding: 4px 6px; width: 14%;">Diff. Games</th>
                                <th style="background: #ecfdf5; color: #065f46; text-align: center; padding: 4px 6px; width: 20%;">Fase Succ.</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${standingsBlankRows}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }).join('');

    const content = `
        <style>
            @page {
                size: A4;
                margin: 10mm 10mm;
            }
            body {
                font-family: 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                font-feature-settings: 'cv11', 'tnum', 'lnum';
                font-size: 11px;
                line-height: 1.4;
                color: #0f172a;
                margin: 0;
                padding: 12px;
                background: white;
            }
            h1 {
                font-size: 20px;
                margin: 0 0 4px 0;
                color: #0055D4;
                font-weight: 800;
                letter-spacing: -0.02em;
            }
            h2 {
                font-size: 13px;
                margin: 0 0 6px 0;
                color: #475569;
                font-weight: 600;
            }
            .section-block {
                page-break-inside: avoid !important;
                break-inside: avoid !important;
                margin-bottom: 18px;
            }
            table {
                width: 100%;
                border-collapse: collapse;
                margin: 6px 0;
                font-size: 11px;
                page-break-inside: avoid !important;
                break-inside: avoid !important;
            }
            th {
                background-color: #0055D4;
                color: white;
                padding: 5px 8px;
                font-weight: 700;
                font-size: 10px;
                text-transform: uppercase;
                letter-spacing: 0.03em;
            }
            td {
                padding: 5px 7px;
                border-bottom: 1px solid #e2e8f0;
                vertical-align: middle;
                font-size: 11px;
                line-height: 1.3;
            }
            tr:nth-child(even) {
                background-color: #f8fafc;
            }
            .score-box {
                border: 1.5px solid #cbd5e1 !important;
                border-radius: 4px !important;
                padding: 3px 10px !important;
                display: inline-block !important;
                font-size: 12px !important;
                background: #ffffff !important;
                background-color: #ffffff !important;
                color: #0f172a !important;
                min-width: 20px !important;
                text-align: center !important;
                font-weight: 600 !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
            }
            .score-box-blank {
                display: inline-block !important;
                width: 28px !important;
                height: 22px !important;
                line-height: 22px !important;
                border: 1.5px solid #cbd5e1 !important;
                border-radius: 4px !important;
                background: #ffffff !important;
                background-color: #ffffff !important;
                color: transparent !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
            }
            .footer {
                margin-top: 24px;
                padding-top: 10px;
                border-top: 1px solid #e2e8f0;
                font-size: 8.5px;
                color: #64748b;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
        </style>

        <div style="text-align: center; margin-bottom: 14px;">
            <h1>${PDF_ICONS.box} ${escapeHtml(tournamentDetails.name)} - Scheda Punteggi</h1>
            <h2>${escapeHtml(tournamentDetails.club)} • Beat the Box</h2>
            ${renderPrintDateBadge(new Date(tournamentDetails.date).toLocaleDateString('it-IT').replace(/\//g, '.'))}
        </div>

        <div style="border-bottom: 2px solid #0055D4; margin: 10px 0 16px 0;"></div>

        ${boxesContent}

        ${generateFinalsContent()}

        <div class="footer">
            <div style="text-align: left;">
                Padel ELO Manager • Beat the Box • Versione ${APP_VERSION} © Mattia Ianniello, ${APP_MONTH}
            </div>
            <div style="text-align: right; font-size: 8px;">
                Generato: ${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}, ${new Date().toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'})}
            </div>
        </div>
    `;

    return openPrintWindow(`${tournamentDetails.name.replace(' - ', ', ')}, Beat the Box, ${new Date(tournamentDetails.date).toLocaleDateString('it-IT').replace(/\//g, '.')}`, content);
};

/**
 * Stampa il report completo per Beat the Box (con risultati)
 * UNIFORMITÀ: font-size 10px, height 20px per TUTTE le righe, margin 20px tra sezioni
 */
export const printBeatTheBoxComplete = (
    tournament: Tournament,
    boxes: { boxNumber: number; players: Player[]; matches: Match[] }[],
    boxStandings: { boxNumber: number; standings: any[] }[],
    semifinalMatches: Match[],
    finalMatches: Match[],
    individualStandings: { player: Player; eloChange: number; rank: number; gamesWon: number; gamesLost: number; winPercentage: number }[],
    getPlayerById: (id: string) => Player | undefined,
    displayNameOverride?: string
) => {
    const displayName = displayNameOverride || tournament.name;
    // 🔍 LOGGING DETTAGLIATO - Verifica dati in ingresso
    console.log('📄 === PRINT BEAT THE BOX DEBUG ===');
    console.log('Boxes ricevuti:', boxes.length);

    // 🛡️ DEDUPLICAZIONE SICURA - Pulisci i box da eventuali duplicati
    const cleanedBoxes = boxes.map(box => ({
        ...box,
        players: Array.from(new Map(box.players.map(p => [p.id, p])).values())
    }));

    const generateMatchRow = (match: Match) => {
        const t1p1 = getPlayerById(match.team1[0]);
        const t1p2 = getPlayerById(match.team1[1]);
        const t2p1 = getPlayerById(match.team2[0]);
        const t2p2 = getPlayerById(match.team2[1]);

        if (!t1p1 || !t1p2 || !t2p1 || !t2p2) return '';

        const team1Name = escapeHtml(`${t1p1.name} ${t1p1.surname} & ${t1p2.name} ${t1p2.surname}`);
        const team2Name = escapeHtml(`${t2p1.name} ${t2p1.surname} & ${t2p2.name} ${t2p2.surname}`);
        const scoreHtml = formatScoreBoxes(match.sets, false);

        return `
            <tr style="height: 24px;">
                <td style="width: 38%; text-align: right; ${match.winner === 'team1' ? 'font-weight: 700; color: #0055D4;' : ''} font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; overflow-wrap: anywhere;">${team1Name}</td>
                <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                    ${scoreHtml}
                </td>
                <td style="width: 38%; text-align: left; ${match.winner === 'team2' ? 'font-weight: 700; color: #0055D4;' : ''} font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; overflow-wrap: anywhere;">${team2Name}</td>
            </tr>
        `;
    };

    const boxesContent = cleanedBoxes.map((box) => {
        const matchesHtml = box.matches.map(match => generateMatchRow(match)).join('');

        const boxStanding = boxStandings.find(bs => bs.boxNumber === box.boxNumber);
        const standingsHtml = boxStanding ? boxStanding.standings.map((entry: any, idx: number) => `
            <tr style="height: 22px;">
                <td style="text-align: center; width: 10%; font-size: 11px; font-weight: 700; padding: 5px 6px; height: 22px;">${idx + 1}°</td>
                <td style="width: 50%; font-size: 11px; padding: 5px 6px; height: 22px;">${escapeHtml(entry.player.name)} ${escapeHtml(entry.player.surname)}</td>
                <td style="text-align: center; width: 20%; font-size: 11px; padding: 5px 6px; height: 22px; white-space: nowrap;">${entry.points}</td>
                <td style="text-align: center; width: 20%; font-size: 11px; padding: 5px 6px; height: 22px;">${entry.gameDifference >= 0 ? '+' : ''}${entry.gameDifference}</td>
            </tr>
        `).join('') : '';

        return `
            <div class="section-block box-card" style="margin-bottom: 22px; page-break-inside: avoid; break-inside: avoid;">
                <div style="font-size: 13px; font-weight: 700; margin: 12px 0 6px 0; padding: 6px 10px; background: #eff6ff; border-left: 4px solid #0055D4; color: #1e3a8a; border-radius: 4px; display: flex; align-items: center;">
                    ${PDF_ICONS.box} BOX ${box.boxNumber} • CAMPO ${box.boxNumber}
                </div>
                <table style="margin-bottom: 8px; font-size: 11px; width: 100%;">
                    <tbody>
                        ${matchesHtml}
                    </tbody>
                </table>
                <div style="margin-top: 8px; padding-top: 6px; border-top: 1px dashed #cbd5e1;">
                    <div style="font-size: 10.5px; font-weight: 700; color: #059669; margin-bottom: 4px; display: flex; align-items: center;">
                        ${PDF_ICONS.standings} CLASSIFICA BOX ${box.boxNumber}
                    </div>
                    <table style="width: 100%; border: 1px solid #e2e8f0; border-radius: 4px; overflow: hidden; margin-bottom: 4px;">
                        <thead>
                            <tr style="background: #ecfdf5; color: #065f46; font-size: 10px;">
                                <th style="background: #ecfdf5; color: #065f46; text-align: center; padding: 4px 6px; width: 10%;">Pos</th>
                                <th style="background: #ecfdf5; color: #065f46; text-align: left; padding: 4px 6px; width: 50%;">Giocatore</th>
                                <th style="background: #ecfdf5; color: #065f46; text-align: center; padding: 4px 6px; width: 20%;">Punti</th>
                                <th style="background: #ecfdf5; color: #065f46; text-align: center; padding: 4px 6px; width: 20%;">Diff</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${standingsHtml}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }).join('');

    let semifinalsContent = '';
    if (semifinalMatches.length > 0) {
        semifinalsContent = `
            <div class="section-block" style="margin-bottom: 22px; page-break-inside: avoid; break-inside: avoid;">
                <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #eff6ff; border-left: 4px solid #0055D4; color: #1e3a8a; border-radius: 4px; display: flex; align-items: center;">
                    ${PDF_ICONS.trophy} SEMIFINALI
                </div>
                <table style="margin-bottom: 8px; width: 100%;">
                    <tbody>
                        ${semifinalMatches.map((match, idx) => `
                            <tr style="height: 20px;">
                                <td colspan="3" style="background: #f8fafc; padding: 5px 8px; font-size: 10px; font-weight: 700; color: #475569; border-bottom: 1px solid #e2e8f0;">Semifinale ${idx + 1}</td>
                            </tr>
                            ${generateMatchRow(match)}
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    let displayFinalMatches = [...finalMatches];
    if (semifinalMatches.length > 0 && finalMatches.length === 1) {
        displayFinalMatches = [
            { team1: [], team2: [], sets: [], winner: null } as any as Match,
            { team1: [], team2: [], sets: [], winner: null } as any as Match,
            finalMatches[0]
        ];
    } else if (semifinalMatches.length > 0 && finalMatches.length === 0) {
        displayFinalMatches = [
            { team1: [], team2: [], sets: [], winner: null } as any as Match,
            { team1: [], team2: [], sets: [], winner: null } as any as Match,
            { team1: [], team2: [], sets: [], winner: null } as any as Match
        ];
    } else if (semifinalMatches.length === 0 && finalMatches.length === 0) {
        if (tournament.type !== TournamentType.TorneoLibero) {
           displayFinalMatches = [
               { team1: ['', ''], team2: ['', ''], sets: [], winner: null } as any as Match,
               { team1: ['', ''], team2: ['', ''], sets: [], winner: null } as any as Match
           ];
        }
    }

    const finalsContent = displayFinalMatches.map((match, idx) => {
        let matchTitle = '';
        let bgColor = '#fffbeb';
        let textColor = '#92400e';
        let borderBottomColor = '#fde68a';

        if (idx === 0) {
            matchTitle = 'FINALE 1° - 2° POSTO';
            bgColor = '#fef3c7';
            textColor = '#92400e';
            borderBottomColor = '#fde68a';
        } else if (idx === 1) {
            matchTitle = 'FINALINA 3° - 4° POSTO';
            bgColor = '#ffedd5';
            textColor = '#9a3412';
            borderBottomColor = '#fed7aa';
        } else if (idx === 2) {
            matchTitle = 'PARTITA CONSOLAZIONE';
            bgColor = '#faf5ff';
            textColor = '#581c87';
            borderBottomColor = '#e9d5ff';
        }

        const matchRowHtml = (!match.team1 || !match.team1[0]) ? `
            <tr style="height: 24px;">
                <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3;">
                    <span style="display: inline-block; width: 85%; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                </td>
                <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3;">
                    <span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>
                </td>
                <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3;">
                    <span style="display: inline-block; width: 85%; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                </td>
            </tr>
        ` : generateMatchRow(match);

        return {
            order: idx === 0 ? 3 : (idx === 1 ? 2 : 1),
            html: `
            <tr style="height: 20px;">
                <td colspan="3" style="background: ${bgColor}; color: ${textColor}; padding: 5px 8px; font-size: 11px; font-weight: 700; text-align: center; height: 24px; border-bottom: 1px solid ${borderBottomColor};">${matchTitle}</td>
            </tr>
            ${matchRowHtml}
        `
        };
    }).sort((a, b) => a.order - b.order).map(x => x.html).join('');

    const finalsHtml = finalMatches.length > 0 ? `
        <div class="section-block" style="margin-bottom: 22px; page-break-inside: avoid; break-inside: avoid;">
            <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #fffbeb; border-left: 4px solid #d97706; color: #92400e; border-radius: 4px; display: flex; align-items: center;">
                ${PDF_ICONS.trophy} FINALI
            </div>
            <table style="margin-bottom: 8px; width: 100%;">
                <tbody>
                    ${finalsContent}
                </tbody>
            </table>
        </div>
    ` : '';

    // Calcola classifica di squadra finale basata sui risultati delle finali
    let teamStandingsHtml = '';
    if (finalMatches.length > 0 && tournament.status === 'completed') {
        const teamStandings: Array<{ position: number; team: string; badgeHtml: string; bgColor: string }> = [];

        // Finale 1°-2° (primo match)
        const finale1_2 = finalMatches[0];
        if (finale1_2 && finale1_2.winner) {
            const winner1_2Team = finale1_2.winner === 'team1' ? finale1_2.team1 : finale1_2.team2;
            const loser1_2Team = finale1_2.winner === 'team1' ? finale1_2.team2 : finale1_2.team1;

            const w1p1 = getPlayerById(winner1_2Team[0]);
            const w1p2 = getPlayerById(winner1_2Team[1]);
            const l1p1 = getPlayerById(loser1_2Team[0]);
            const l1p2 = getPlayerById(loser1_2Team[1]);

            if (w1p1 && w1p2) {
                teamStandings.push({
                    position: 1,
                    team: escapeHtml(`${w1p1.name} ${w1p1.surname} & ${w1p2.name} ${w1p2.surname}`),
                    badgeHtml: `<span style="display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 9999px; background: #fef3c7; color: #b45309; font-weight: 800; font-size: 11px; border: 1.5px solid #fde68a;">1°</span>`,
                    bgColor: '#fffbeb'
                });
            }
            if (l1p1 && l1p2) {
                teamStandings.push({
                    position: 2,
                    team: escapeHtml(`${l1p1.name} ${l1p1.surname} & ${l1p2.name} ${l1p2.surname}`),
                    badgeHtml: `<span style="display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 9999px; background: #f1f5f9; color: #475569; font-weight: 800; font-size: 11px; border: 1.5px solid #cbd5e1;">2°</span>`,
                    bgColor: '#f8fafc'
                });
            }
        }

        // Finalina 3°-4° (secondo match se presente)
        if (finalMatches.length > 1) {
            const finalina3_4 = finalMatches[1];
            if (finalina3_4 && finalina3_4.winner) {
                const winner3_4Team = finalina3_4.winner === 'team1' ? finalina3_4.team1 : finalina3_4.team2;
                const loser3_4Team = finalina3_4.winner === 'team1' ? finalina3_4.team2 : finalina3_4.team1;

                const w3p1 = getPlayerById(winner3_4Team[0]);
                const w3p2 = getPlayerById(winner3_4Team[1]);
                const l3p1 = getPlayerById(loser3_4Team[0]);
                const l3p2 = getPlayerById(loser3_4Team[1]);

                if (w3p1 && w3p2) {
                    teamStandings.push({
                        position: 3,
                        team: escapeHtml(`${w3p1.name} ${w3p1.surname} & ${w3p2.name} ${w3p2.surname}`),
                        badgeHtml: `<span style="display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 9999px; background: #ffedd5; color: #c2410c; font-weight: 800; font-size: 11px; border: 1.5px solid #fed7aa;">3°</span>`,
                        bgColor: '#fff7ed'
                    });
                }
                if (l3p1 && l3p2) {
                    teamStandings.push({
                        position: 4,
                        team: escapeHtml(`${l3p1.name} ${l3p1.surname} & ${l3p2.name} ${l3p2.surname}`),
                        badgeHtml: `<span style="display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 9999px; background: #f8fafc; color: #94a3b8; font-weight: 700; font-size: 11px; border: 1px solid #e2e8f0;">4°</span>`,
                        bgColor: '#ffffff'
                    });
                }
            }
        }

        if (teamStandings.length > 0) {
            teamStandingsHtml = `
                <div class="section-block" style="margin-bottom: 22px; page-break-inside: avoid; break-inside: avoid;">
                    <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #fffbeb; border-left: 4px solid #d97706; color: #92400e; border-radius: 4px; display: flex; align-items: center;">
                        ${PDF_ICONS.trophy} CLASSIFICA SQUADRE FINALE
                    </div>
                    <table style="margin-bottom: 8px; width: 100%; border: 1px solid #e2e8f0; border-radius: 4px; overflow: hidden;">
                        <thead>
                            <tr style="height: 22px; background: #f8fafc;">
                                <th style="text-align: center; font-size: 10px; padding: 5px 6px; width: 15%; background: #f8fafc; color: #475569; border-bottom: 1px solid #e2e8f0;">Posizione</th>
                                <th style="font-size: 10px; padding: 5px 6px; background: #f8fafc; color: #475569; border-bottom: 1px solid #e2e8f0;">Coppia</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${teamStandings.map(entry => `
                                <tr style="background-color: ${entry.bgColor}; height: 24px;">
                                    <td style="text-align: center; font-size: 11px; font-weight: bold; padding: 5px 6px; height: 24px;">
                                        ${entry.badgeHtml}
                                    </td>
                                    <td style="font-size: 11px; font-weight: 600; padding: 5px 6px; height: 24px;">
                                        ${entry.team}
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        }
    }

    // 🛡️ DEDUPLICAZIONE INDIVIDUAL STANDINGS - Rimuovi eventuali duplicati per ID
    const cleanedIndividualStandings = Array.from(
        new Map(individualStandings.map(entry => [entry.player.id, entry])).values()
    ).sort((a, b) => b.eloChange - a.eloChange)
     .map((e, idx) => ({ ...e, rank: idx + 1 }));

    const individualStandingsHtml = cleanedIndividualStandings.map(entry => {
        const diffG = entry.gamesWon - entry.gamesLost;
        const diffColor = diffG >= 0 ? '#059669' : '#dc2626';
        return `
            <tr style="height: 22px;">
                <td style="text-align: center; width: 10%; font-size: 11px; font-weight: 700; padding: 5px 6px; height: 22px; white-space: nowrap;">${entry.rank}°</td>
                <td style="width: 45%; font-size: 11px; padding: 5px 6px; height: 22px;">${escapeHtml(entry.player.name)} ${escapeHtml(entry.player.surname)}</td>
                <td style="text-align: center; width: 15%; font-size: 11px; padding: 5px 6px; height: 22px; white-space: nowrap;">${entry.gamesWon}</td>
                <td style="text-align: center; width: 15%; font-size: 11px; padding: 5px 6px; height: 22px; white-space: nowrap;">${entry.gamesLost}</td>
                <td style="text-align: center; width: 15%; font-size: 11px; padding: 5px 6px; height: 22px; font-weight: 700; color: ${diffColor}; white-space: nowrap;">${diffG > 0 ? '+' : ''}${diffG}</td>
            </tr>
        `;
    }).join('');

    const content = `
        <style>
            @page { size: A4; margin: 10mm 10mm; }
            body {
                font-family: 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                font-feature-settings: 'cv11', 'tnum', 'lnum';
                font-size: 11px;
                line-height: 1.4;
                color: #0f172a;
                margin: 0;
                padding: 12px;
                background: white;
            }
            h1 { font-size: 20px; margin: 0 0 4px 0; color: #0055D4; font-weight: 800; letter-spacing: -0.02em; }
            h2 { font-size: 13px; margin: 0 0 6px 0; color: #475569; font-weight: 600; }
            .section-block {
                page-break-inside: avoid !important;
                break-inside: avoid !important;
                margin-bottom: 18px;
            }
            table {
                width: 100%;
                border-collapse: collapse;
                margin: 6px 0;
                font-size: 11px;
                page-break-inside: avoid !important;
                break-inside: avoid !important;
            }
            th {
                background-color: #0055D4;
                color: white;
                padding: 5px 8px;
                font-weight: 700;
                font-size: 10px;
                text-transform: uppercase;
                letter-spacing: 0.03em;
            }
            td {
                padding: 5px 7px;
                border-bottom: 1px solid #e2e8f0;
                vertical-align: middle;
                font-size: 11px;
                line-height: 1.3;
            }
            tr:nth-child(even) { background-color: #f8fafc; }
            .score-box-blank {
                display: inline-block !important;
                width: 28px !important;
                height: 22px !important;
                line-height: 22px !important;
                border: 1.5px solid #cbd5e1 !important;
                border-radius: 4px !important;
                background: #ffffff !important;
                background-color: #ffffff !important;
                color: transparent !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
            }
            .footer {
                margin-top: 24px;
                padding-top: 10px;
                border-top: 1px solid #e2e8f0;
                font-size: 8.5px;
                color: #64748b;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
        </style>

        <div style="text-align: center; margin-bottom: 14px;">
            <h1>${PDF_ICONS.box} ${displayName}</h1>
            <h2>${escapeHtml(tournament.club)} • Beat the Box</h2>
            ${renderPrintDateBadge(new Date(tournament.date).toLocaleDateString('it-IT').replace(/\//g, '.'))}
        </div>

        <div style="border-bottom: 2px solid #0055D4; margin: 10px 0 20px 0;"></div>

        ${boxesContent}

        ${semifinalsContent}

        ${finalsHtml}

        ${teamStandingsHtml}

        <div class="section-block" style="margin-bottom: 22px; page-break-inside: avoid; break-inside: avoid;">
            <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #ecfdf5; border-left: 4px solid #059669; color: #065f46; border-radius: 4px; display: flex; align-items: center;">
                ${PDF_ICONS.standings} CLASSIFICA INDIVIDUALE GENERALE
            </div>
            <table style="width: 100%; border: 1px solid #e2e8f0; border-radius: 4px; overflow: hidden; margin-bottom: 8px;">
                <thead>
                    <tr style="height: 22px; background: #ecfdf5;">
                        <th style="background: #ecfdf5; color: #065f46; text-align: center; font-size: 10px; padding: 5px 6px; width: 10%;">Pos</th>
                        <th style="background: #ecfdf5; color: #065f46; text-align: left; font-size: 10px; padding: 5px 6px; width: 45%;">Giocatore</th>
                        <th style="background: #ecfdf5; color: #065f46; text-align: center; font-size: 10px; padding: 5px 6px; width: 15%;">Games V</th>
                        <th style="background: #ecfdf5; color: #065f46; text-align: center; font-size: 10px; padding: 5px 6px; width: 15%;">Games P</th>
                        <th style="background: #ecfdf5; color: #065f46; text-align: center; font-size: 10px; padding: 5px 6px; width: 15%;">Diff Games</th>
                    </tr>
                </thead>
                <tbody>
                    ${individualStandingsHtml}
                </tbody>
            </table>
        </div>

        <div class="footer">
            <div style="text-align: left;">
                Padel ELO Manager • Beat the Box • Versione ${APP_VERSION} © Mattia Ianniello, ${APP_MONTH}
            </div>
            <div style="text-align: right; font-size: 8px;">
                Generato: ${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}, ${new Date().toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'})}
            </div>
        </div>
    `;

    return openPrintWindow(`${displayName.replace(' - ', ', ')}, Riepilogo Beat the Box, ${new Date(tournament.date).toLocaleDateString('it-IT').replace(/\//g, '.')}`, content);
};

// Il DB conserva il box. In assenza del campo esplicito, usa la rotazione della ripresa.
function customBoxTitle(box: { boxNumber: number; matches: { courtNumber?: number }[] }, fields?: number) {
    const court = box.matches[0]?.courtNumber || (fields && fields > 0
        ? (box.boxNumber - 1) % fields + 1
        : box.boxNumber);
    return `BOX ${box.boxNumber} • CAMPO ${court}`;
}

/**
 * Stampa il tabellone vuoto per Torneo Personale / Singoli Beat the Box (senza punteggi)
 * Rispecchia esattamente le fasi scelte (es. BOX / AMERICANO, SEMIFINALI, FINALI)
 * con interruzioni di pagina controllate (break-inside: avoid / page-break-inside: avoid)
 * e include la tabella Classifica Box in bianco per consentire la compilazione manuale a bordo campo.
 */
export const printCustomTournamentBlank = (
    tournamentDetails: { name: string; club: string; date: string },
    config: CustomTournamentFlowConfig,
    boxes: { boxNumber: number; players: Player[]; matches: Omit<Match, 'id' | 'tournamentId'>[] }[],
    getPlayerById: (id: string) => Player | undefined,
    displayNameOverride?: string
) => {
    const displayName = displayNameOverride || tournamentDetails.name;
    const isSingles = config?.playerMode === 'singles';
    const phases = (config?.phases || []).map(p => p.toLowerCase());
    const isBeatTheBox = displayName.toLowerCase().includes('beat the box');
    const firstPhase = phases[0] || (isSingles ? (isBeatTheBox ? 'box' : 'americano') : 'box');
    const hasQuarters = phases.some(p => p.includes('quart'));
    const hasSemifinals = phases.some(p => p.includes('semi')) || isBeatTheBox;
    const hasFinals = phases.some(p => p.includes('final')) || isBeatTheBox;

    // Label dinamica formato
    const formatLabels = phases.map(p => {
        const blk = ALL_PHASE_BLOCKS.find(b => b.id.toLowerCase() === p);
        return blk ? blk.label : p.toUpperCase();
    }).join(' + ') || (isBeatTheBox ? 'BOX + SEMIFINALI + FINALI' : 'TABELLONE');

    const sizes = boxes.map(b => isSingles ? b.players.length : Math.floor(b.players.length / 2));
    const quarterPlaces = isSingles ? 16 : 8;

    // 1. Contenuto prima fase (Box, Americano, Girone, Torneotto)
    const boxesContent = boxes.map((box, boxIndex) => {
        let boxHeaderTitle = '';
        if (firstPhase === 'americano') {
            boxHeaderTitle = `FASE AMERICANO • ${box.players.length} GIOCATORI (${config?.numCampi || 1} CAMPI)`;
        } else if (firstPhase === 'torneotto') {
            boxHeaderTitle = `TORNEOTTO${phases.includes('ritorno') ? ' ANDATA E RITORNO' : ''} • ${Math.floor(box.players.length / 2)} COPPIE (${config?.numCampi || 1} ${(config?.numCampi || 1) === 1 ? 'CAMPO' : 'CAMPI'})`;
        } else if (firstPhase === 'girone') {
            boxHeaderTitle = `GIRONE ALL'ITALIANA${phases.includes('ritorno') ? ' ANDATA E RITORNO' : ''} • ${Math.floor(box.players.length / 2)} COPPIE (${config?.numCampi || 1} ${(config?.numCampi || 1) === 1 ? 'CAMPO' : 'CAMPI'})`;
        } else {
            boxHeaderTitle = customBoxTitle(box, config?.numCampi);
        }

        const matchesHtml = box.matches.map((match) => {
            const t1p1 = getPlayerById(match.team1[0]);
            const t1p2 = getPlayerById(match.team1[1]);
            const t2p1 = getPlayerById(match.team2[0]);
            const t2p2 = getPlayerById(match.team2[1]);

            if (!t1p1 || !t1p2 || !t2p1 || !t2p2) return '';

            const rawTeam1 = t1p1.id === t1p2.id ? `${t1p1.name} ${t1p1.surname}` : `${t1p1.name} ${t1p1.surname} & ${t1p2.name} ${t1p2.surname}`;
            const rawTeam2 = t2p1.id === t2p2.id ? `${t2p1.name} ${t2p1.surname}` : `${t2p1.name} ${t2p1.surname} & ${t2p2.name} ${t2p2.surname}`;
            const team1Name = escapeHtml(rawTeam1);
            const team2Name = escapeHtml(rawTeam2);
            const roundBadge = match.roundNumber ? `<span style="display: inline-block; font-size: 9px; color: #0055D4; font-weight: 700; background: #eff6ff; padding: 1px 5px; border-radius: 4px; margin-right: 6px; border: 1px solid #bfdbfe;">T${match.roundNumber}</span>` : '';

            return `
                <tr style="height: 24px;">
                    <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; overflow-wrap: anywhere;">
                        ${roundBadge}${team1Name}
                    </td>
                    <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                        <span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>
                    </td>
                    <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; overflow-wrap: anywhere;">
                        ${team2Name}
                    </td>
                </tr>
            `;
        }).join('');

        const playersHtml = box.players.map((player, idx) => `
            <div style="font-size: 10px; color: #475569; margin: 2px 0;">
                <span style="font-weight: 600; color: #0f172a;">${idx + 1}.</span> ${escapeHtml(player.name)} ${escapeHtml(player.surname)} <span style="color: #94a3b8;">(ELO: ${player.currentElo ? player.currentElo.toFixed(2) : '1500.00'})</span>
            </div>
        `).join('');

        // Tabella Classifica Box in bianco per compilazione a bordo campo
        const isTwoBoxSingles = isSingles && boxes.length === 2;
        const boxLetter = box.boxNumber === 1 ? 'A' : 'B';
        // Girone Italiano / TorneOtto: una riga per coppia e qualificate secondo la fase successiva
        const isGroupPhase = !isSingles && (firstPhase === 'girone' || firstPhase === 'torneotto');
        const groupTeams = sizes[boxIndex];
        const groupQualifiers = hasSemifinals || hasFinals ? 4 : 0;
        const groupNextLabel = hasSemifinals ? 'Semi' : 'Finali';
        const standingsBlankRows = Array.from({ length: groupTeams }, (_, i) => i + 1).map(pos => {
            let nextPhaseBadge = '<span style="color: #94a3b8; font-size: 9.5px;">-</span>';
            if (hasQuarters) {
                // seedQualifiers considera prima tutti i primi, poi tutti i secondi, ecc.
                // Se solo parte di una fascia passa, servono i risultati per decidere chi.
                const through = sizes.reduce((n, size) => n + Math.min(size, pos), 0);
                const before = through - sizes.filter(size => size >= pos).length;
                if (before < quarterPlaces) {
                    const label = through <= quarterPlaces ? 'Qualif. Quarti' : 'In base ai risultati';
                    nextPhaseBadge = `<span style="color: #059669; font-weight: 700; font-size: 9.5px;">${label}</span>`;
                }
            } else if (isGroupPhase) {
                if (pos <= groupQualifiers) {
                    nextPhaseBadge = `<span style="color: #059669; font-weight: 700; font-size: 9.5px;">Qualif. ${groupNextLabel}</span>`;
                }
            } else if (isTwoBoxSingles && pos <= 4) {
                if (pos <= 2) {
                    nextPhaseBadge = `<span style="display: inline-block; font-size: 9.5px; font-weight: 800; color: #0284c7; background: #e0f2fe; padding: 2px 6px; border-radius: 4px; border: 1px solid #bae6fd;">${boxLetter}${pos}</span>`;
                } else {
                    nextPhaseBadge = `<span style="display: inline-block; font-size: 9.5px; font-weight: 800; color: #d97706; background: #fef3c7; padding: 2px 6px; border-radius: 4px; border: 1px solid #fde68a;">${boxLetter}${pos}</span>`;
                }
            } else if (isSingles && hasSemifinals && !isTwoBoxSingles) {
                if (pos <= 8) {
                    const label = boxes.length === 1 ? 'Qualif. Semi' : 'Top 8 generale';
                    nextPhaseBadge = `<span style="color: #059669; font-weight: 700; font-size: 9.5px;">${label}</span>`;
                }
            } else if (!isSingles && boxes.length === 3 && hasSemifinals) {
                if (pos <= 2) {
                    const label = pos === 1 ? 'Qualif. Semi' : 'Solo la migliore 2ª';
                    nextPhaseBadge = `<span style="color: #059669; font-weight: 700; font-size: 9.5px;">${label}</span>`;
                }
            } else if (pos <= 2 && (hasSemifinals || hasFinals)) {
                nextPhaseBadge = `<span style="color: #059669; font-weight: 700; font-size: 9.5px;">Qualif. ${hasSemifinals ? 'Semi' : 'Finali'}</span>`;
            }
            return `
                <tr style="height: 22px;">
                    <td style="text-align: center; font-weight: 700; font-size: 10px; padding: 4px 6px; width: 8%;">${pos}°</td>
                    <td style="padding: 4px 6px; font-size: 10px; border-bottom: 1px solid #f1f5f9; width: 44%;">&nbsp;</td>
                    <td style="text-align: center; padding: 4px 6px; border-bottom: 1px solid #f1f5f9; width: 14%;">&nbsp;</td>
                    <td style="text-align: center; padding: 4px 6px; border-bottom: 1px solid #f1f5f9; width: 14%;">&nbsp;</td>
                    <td style="text-align: center; padding: 4px 6px; border-bottom: 1px solid #f1f5f9; width: 20%;">${nextPhaseBadge}</td>
                </tr>
            `;
        }).join('');

        return `
            <div class="section-block" style="margin-bottom: 22px; page-break-inside: avoid; break-inside: avoid;">
                <div style="font-size: 13px; font-weight: 700; margin: 12px 0 6px 0; padding: 6px 10px; background: #eff6ff; border-left: 4px solid #0055D4; color: #1e3a8a; border-radius: 4px; display: flex; align-items: center;">
                    ${PDF_ICONS.box} ${boxHeaderTitle}
                </div>
                <div style="background: #f8fafc; padding: 7px 10px; border-radius: 6px; margin-bottom: 8px; border: 1px solid #e2e8f0;">
                    ${playersHtml}
                </div>
                <table style="margin-bottom: 8px; font-size: 11px; width: 100%;">
                    <tbody>
                        ${matchesHtml}
                    </tbody>
                </table>
                <div class="avoid-break keep-together" style="margin-top: 8px; padding-top: 6px; border-top: 1px dashed #cbd5e1;">
                    <div style="font-size: 10.5px; font-weight: 700; color: #059669; margin-bottom: 4px; display: flex; align-items: center;">
                        ${PDF_ICONS.standings} ${isGroupPhase ? `CLASSIFICA ${firstPhase === 'torneotto' ? 'TORNEOTTO' : 'GIRONE'}` : `CLASSIFICA BOX ${box.boxNumber}`} (COMPILARE A BORDO CAMPO)
                    </div>
                    <table style="width: 100%; border: 1px solid #e2e8f0; border-radius: 4px; overflow: hidden; margin-bottom: 4px;">
                        <thead>
                            <tr style="background: #ecfdf5; color: #065f46; font-size: 10px;">
                                <th style="background: #ecfdf5; color: #065f46; text-align: center; padding: 4px 6px; width: 8%;">Pos</th>
                                <th style="background: #ecfdf5; color: #065f46; text-align: left; padding: 4px 6px; width: 44%;">Giocatore / Coppia</th>
                                <th style="background: #ecfdf5; color: #065f46; text-align: center; padding: 4px 6px; width: 14%;">Punti</th>
                                <th style="background: #ecfdf5; color: #065f46; text-align: center; padding: 4px 6px; width: 14%;">Diff. Games</th>
                                <th style="background: #ecfdf5; color: #065f46; text-align: center; padding: 4px 6px; width: 20%;">Fase Succ.</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${standingsBlankRows}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }).join('');

    // 2. Sezione Quarti di finale (se configurati)
    let quartersHtml = '';
    if (hasQuarters) {
        quartersHtml = `
            <div class="section-block" style="margin: 22px 0; page-break-inside: avoid; break-inside: avoid;">
                <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #faf5ff; border-left: 4px solid #7c3aed; color: #581c87; border-radius: 4px; display: flex; align-items: center;">
                    ${PDF_ICONS.zap} QUARTI DI FINALE
                </div>
                <table style="margin-bottom: 16px; font-size: 11px; width: 100%;">
                    <tbody>
                        ${[1, 2, 3, 4].map(qNum => `
                            <tr style="height: 24px;">
                                <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #64748b; margin-bottom: 2px;">QF${qNum} - Squadra A</div>
                                    <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                </td>
                                <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                    <span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>
                                </td>
                                <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <div style="font-size: 9px; color: #64748b; margin-bottom: 2px;">QF${qNum} - Squadra B</div>
                                    <span style="display: inline-block; width: 85%; min-width: 120px; height: 24px; line-height: 24px; padding: 0 8px; border: 1.5px solid #cbd5e1; border-radius: 4px; background: #ffffff; text-align: left; box-sizing: border-box; vertical-align: middle;">&nbsp;</span>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    // 3. Sezione Semifinali (se configurate)
    let semifinalsHtml = '';
    if (hasSemifinals) {
        const isTwoBoxSingles = !hasQuarters && isSingles && boxes.length === 2;
        const sources = hasQuarters
            ? ['Vincente QF1', 'Vincente QF2', 'Vincente QF3', 'Vincente QF4']
            : isTwoBoxSingles
                ? ['A1 + B2', 'A2 + B1', 'A3 + B4', 'A4 + B3']
                : isSingles
                    ? ['1° + 8°', '4° + 5°', '2° + 7°', '3° + 6°']
                    : boxes.length === 2
                        ? ['1° Box 1', '2° Box 2', '1° Box 2', '2° Box 1']
                        : boxes.length === 3
                            ? ['Migliore 1ª', 'Migliore 2ª', 'Seconda tra le prime', 'Terza tra le prime']
                            : ['1ª classificata', '4ª classificata', '2ª classificata', '3ª classificata'];
        const [sf1Team1Label, sf1Team2Label, sf2Team1Label, sf2Team2Label] = sources.map((source, i) =>
            `${i < 2 ? '1ª Semifinale (Semi A)' : '2ª Semifinale (Semi B)'} • ${source}`);
        const [sf1Team1Box, sf1Team2Box, sf2Team1Box, sf2Team2Box] = sources.map(source =>
            isTwoBoxSingles ? `&nbsp;${source}` : '&nbsp;');

        semifinalsHtml = `
            <div class="section-block" style="margin: 22px 0; page-break-inside: avoid; break-inside: avoid;">
                <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #fff7ed; border-left: 4px solid #ea580c; color: #9a3412; border-radius: 4px; display: flex; align-items: center;">
                    ${PDF_ICONS.trophy} SEMIFINALI
                </div>
                <table style="margin-bottom: 16px; font-size: 11px; width: 100%;">
                    <tbody>
                        <tr style="height: 24px;">
                            <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                <div style="font-size: 9px; color: #64748b; margin-bottom: 2px; font-weight: 600;">${sf1Team1Label}</div>
                                <span class="score-box" style="width: 85%; min-width: 120px; text-align: left;">${sf1Team1Box}</span>
                            </td>
                            <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                <span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>
                            </td>
                            <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                <div style="font-size: 9px; color: #64748b; margin-bottom: 2px; font-weight: 600;">${sf1Team2Label}</div>
                                <span class="score-box" style="width: 85%; min-width: 120px; text-align: left;">${sf1Team2Box}</span>
                            </td>
                        </tr>
                        <tr style="height: 24px;">
                            <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                <div style="font-size: 9px; color: #64748b; margin-bottom: 2px; font-weight: 600;">${sf2Team1Label}</div>
                                <span class="score-box" style="width: 85%; min-width: 120px; text-align: left;">${sf2Team1Box}</span>
                            </td>
                            <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                <span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>
                            </td>
                            <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                <div style="font-size: 9px; color: #64748b; margin-bottom: 2px; font-weight: 600;">${sf2Team2Label}</div>
                                <span class="score-box" style="width: 85%; min-width: 120px; text-align: left;">${sf2Team2Box}</span>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        `;
    }

    // 4. Sezione Finali (se configurate)
    let finalsHtml = '';
    if (hasFinals) {
        const isTwoBoxSingles = isSingles && boxes.length === 2;
        let fin1Team1Label = 'FINALE 1°/2° POSTO (Vincitore Semi A)';
        let fin1Team2Label = 'FINALE 1°/2° POSTO (Vincitore Semi B)';
        let fin1Team1Box = '&nbsp;';
        let fin1Team2Box = '&nbsp;';

        let fin2Team1Label = 'FINALINA 3°/4° POSTO (Perdente Semi A)';
        let fin2Team2Label = 'FINALINA 3°/4° POSTO (Perdente Semi B)';
        let fin2Team1Box = '&nbsp;';
        let fin2Team2Box = '&nbsp;';

        if (!hasSemifinals) {
            if (isTwoBoxSingles) {
                fin1Team1Label = 'FINALE 1°/2° POSTO • A1 + B2';
                fin1Team1Box = '&nbsp;A1 + B2';
                fin1Team2Label = 'FINALE 1°/2° POSTO • A2 + B1';
                fin1Team2Box = '&nbsp;A2 + B1';

                fin2Team1Label = 'FINALINA 3°/4° POSTO • A3 + B4';
                fin2Team1Box = '&nbsp;A3 + B4';
                fin2Team2Label = 'FINALINA 3°/4° POSTO • A4 + B3';
                fin2Team2Box = '&nbsp;A4 + B3';
            } else if (!isSingles && boxes.length === 1) {
                fin1Team1Label = 'FINALE 1°/2° POSTO (1ª classificata)';
                fin1Team2Label = 'FINALE 1°/2° POSTO (2ª classificata)';
                fin2Team1Label = 'FINALINA 3°/4° POSTO (3ª classificata)';
                fin2Team2Label = 'FINALINA 3°/4° POSTO (4ª classificata)';
            } else {
                fin1Team1Label = 'FINALE 1°/2° POSTO (1° Box 1)';
                fin1Team2Label = 'FINALE 1°/2° POSTO (1° Box 2)';
                fin2Team1Label = 'FINALINA 3°/4° POSTO (2° Box 1)';
                fin2Team2Label = 'FINALINA 3°/4° POSTO (2° Box 2)';
            }
        }

        finalsHtml = `
            <div class="section-block" style="margin: 22px 0; page-break-inside: avoid; break-inside: avoid;">
                <div style="font-size: 13px; font-weight: 700; margin: 14px 0 8px 0; padding: 6px 10px; background: #fffbeb; border-left: 4px solid #d97706; color: #92400e; border-radius: 4px; display: flex; align-items: center;">
                    ${PDF_ICONS.trophy} FINALI
                </div>
                <table style="margin-bottom: 16px; font-size: 11px; width: 100%;">
                    <tbody>
                        <tr style="height: 24px;">
                            <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                <div style="font-size: 9px; color: #b45309; margin-bottom: 2px; font-weight: 700;">${fin1Team1Label}</div>
                                <span class="score-box" style="width: 85%; min-width: 120px; text-align: left;">${fin1Team1Box}</span>
                            </td>
                            <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                <span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>
                            </td>
                            <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                <div style="font-size: 9px; color: #b45309; margin-bottom: 2px; font-weight: 700;">${fin1Team2Label}</div>
                                <span class="score-box" style="width: 85%; min-width: 120px; text-align: left;">${fin1Team2Box}</span>
                            </td>
                        </tr>
                        <tr style="height: 24px;">
                            <td style="width: 38%; text-align: right; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                <div style="font-size: 9px; color: #78350f; margin-bottom: 2px; font-weight: 700;">${fin2Team1Label}</div>
                                <span class="score-box" style="width: 85%; min-width: 120px; text-align: left;">${fin2Team1Box}</span>
                            </td>
                            <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                                <span class="score-box-blank">&nbsp;</span> <span style="color: #94a3b8; font-weight: bold;">-</span> <span class="score-box-blank">&nbsp;</span>
                            </td>
                            <td style="width: 38%; text-align: left; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                <div style="font-size: 9px; color: #78350f; margin-bottom: 2px; font-weight: 700;">${fin2Team2Label}</div>
                                <span class="score-box" style="width: 85%; min-width: 120px; text-align: left;">${fin2Team2Box}</span>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        `;
    }

    const content = `
        <style>
            @page {
                size: A4;
                margin: 10mm 10mm;
            }
            body {
                font-family: 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                font-feature-settings: 'cv11', 'tnum', 'lnum';
                font-size: 11px;
                line-height: 1.4;
                color: #0f172a;
                margin: 0;
                padding: 12px;
                background: white;
            }
            h1 {
                font-size: 20px;
                margin: 0 0 4px 0;
                color: #0055D4;
                font-weight: 800;
                letter-spacing: -0.02em;
            }
            h2 {
                font-size: 13px;
                margin: 0 0 6px 0;
                color: #475569;
                font-weight: 600;
            }
            .section-block {
                page-break-inside: avoid !important;
                break-inside: avoid !important;
                margin-bottom: 18px;
            }
            table {
                width: 100%;
                border-collapse: collapse;
                margin: 6px 0;
                font-size: 11px;
                page-break-inside: avoid !important;
                break-inside: avoid !important;
            }
            th {
                background-color: #0055D4;
                color: white;
                padding: 5px 8px;
                font-weight: 700;
                font-size: 10px;
                text-transform: uppercase;
                letter-spacing: 0.03em;
            }
            td {
                padding: 5px 7px;
                border-bottom: 1px solid #e2e8f0;
                vertical-align: middle;
                font-size: 11px;
                line-height: 1.3;
            }
            tr:nth-child(even) {
                background-color: #f8fafc;
            }
            .score-box {
                border: 1.5px solid #cbd5e1 !important;
                border-radius: 4px !important;
                padding: 3px 10px !important;
                display: inline-block !important;
                font-size: 12px !important;
                background: #ffffff !important;
                background-color: #ffffff !important;
                color: #0f172a !important;
                min-width: 20px !important;
                text-align: center !important;
                font-weight: 600 !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
            }
            .score-box-blank {
                display: inline-block !important;
                width: 28px !important;
                height: 22px !important;
                line-height: 22px !important;
                border: 1.5px solid #cbd5e1 !important;
                border-radius: 4px !important;
                background: #ffffff !important;
                background-color: #ffffff !important;
                color: transparent !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
            }
            .footer {
                margin-top: 24px;
                padding-top: 10px;
                border-top: 1px solid #e2e8f0;
                font-size: 8.5px;
                color: #64748b;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
        </style>

        <div style="text-align: center; margin-bottom: 14px;">
            <h1>${PDF_ICONS.trophy} ${displayName} - Scheda Punteggi</h1>
            <h2>${escapeHtml(tournamentDetails.club)} • ${formatLabels}</h2>
            ${renderPrintDateBadge(new Date(tournamentDetails.date).toLocaleDateString('it-IT').replace(/\//g, '.'))}
        </div>

        <div style="border-bottom: 2px solid #0055D4; margin: 10px 0 16px 0;"></div>

        ${boxesContent}

        ${quartersHtml}

        ${semifinalsHtml}

        ${finalsHtml}

        <div class="footer">
            <div style="text-align: left;">
                Padel ELO Manager • ${displayName} (${formatLabels}) • Versione ${APP_VERSION} © Mattia Ianniello, ${APP_MONTH}
            </div>
            <div style="text-align: right; font-size: 8px;">
                Generato: ${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}, ${new Date().toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'})}
            </div>
        </div>
    `;

    return openPrintWindow(`${displayName.replace(' - ', ', ')}, ${displayName}, ${new Date(tournamentDetails.date).toLocaleDateString('it-IT').replace(/\//g, '.')}`, content);
};

/**
 * Stampa il report completo con risultati per Torneo Personale / Singoli Beat the Box
 */
export const printCustomTournamentComplete = (
    tournament: Tournament,
    config: CustomTournamentFlowConfig,
    boxes: { boxNumber: number; players: Player[]; matches: Match[] }[],
    boxStandings: { boxNumber: number; standings: any[] }[],
    semifinalMatches: Match[],
    finalMatches: Match[],
    individualStandings: { player: Player; eloChange: number; rank: number; gamesWon: number; gamesLost: number; winPercentage: number }[],
    getPlayerById: (id: string) => Player | undefined,
    displayNameOverride?: string,
    quarterfinalMatches: Match[] = []
) => {
    const displayName = displayNameOverride || tournament.name;
    const isSingles = config?.playerMode === 'singles';
    const phases = (config?.phases || []).map(p => p.toLowerCase());
    const isBeatTheBox = displayName.toLowerCase().includes('beat the box');
    const firstPhase = phases[0] || (isSingles ? (isBeatTheBox ? 'box' : 'americano') : 'box');
    const formatLabels = phases.map(p => {
        const blk = ALL_PHASE_BLOCKS.find(b => b.id.toLowerCase() === p);
        return blk ? blk.label : p.toUpperCase();
    }).join(' + ') || (isBeatTheBox ? 'BOX + SEMIFINALI + FINALI' : 'TABELLONE');

    const cleanedBoxes = boxes.map(box => ({
        ...box,
        players: Array.from(new Map(box.players.map(p => [p.id, p])).values())
    }));

    const generateMatchRow = (match: Match) => {
        const t1p1 = getPlayerById(match.team1[0]);
        const t1p2 = getPlayerById(match.team1[1]);
        const t2p1 = getPlayerById(match.team2[0]);
        const t2p2 = getPlayerById(match.team2[1]);

        if (!t1p1 || !t1p2 || !t2p1 || !t2p2) return '';

        const rawTeam1 = t1p1.id === t1p2.id ? `${t1p1.name} ${t1p1.surname}` : `${t1p1.name} ${t1p1.surname} & ${t1p2.name} ${t1p2.surname}`;
        const rawTeam2 = t2p1.id === t2p2.id ? `${t2p1.name} ${t2p1.surname}` : `${t2p1.name} ${t2p1.surname} & ${t2p2.name} ${t2p2.surname}`;
        const team1Name = escapeHtml(rawTeam1);
        const team2Name = escapeHtml(rawTeam2);
        const scoreHtml = formatScoreBoxes(match.sets, false);

        return `
            <tr style="height: 24px;">
                <td style="width: 38%; text-align: right; ${match.winner === 'team1' ? 'font-weight: 700; color: #0055D4;' : 'color: #334155;'} font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; overflow-wrap: anywhere;">${team1Name}</td>
                <td style="text-align: center; width: 24%; font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; white-space: nowrap;">
                    ${scoreHtml}
                </td>
                <td style="width: 38%; text-align: left; ${match.winner === 'team2' ? 'font-weight: 700; color: #0055D4;' : 'color: #334155;'} font-size: 11px; padding: 5px 6px; height: 24px; line-height: 1.3; overflow-wrap: anywhere;">${team2Name}</td>
            </tr>
        `;
    };

    const boxesContent = cleanedBoxes.map((box) => {
        const matchesHtml = box.matches.map(match => generateMatchRow(match)).join('');

        const boxStanding = boxStandings.find(bs => bs.boxNumber === box.boxNumber);
        const standingsHtml = boxStanding ? boxStanding.standings.map((entry: any, idx: number) => `
            <tr style="height: 24px;">
                <td style="text-align: center; width: 10%; font-size: 11px; font-weight: 700; padding: 5px 6px; height: 24px;">${idx + 1}°</td>
                <td style="width: 55%; font-size: 11px; padding: 5px 6px; height: 24px; font-weight: ${idx < 2 ? '600' : 'normal'};">${escapeHtml(entry.player.name)} ${escapeHtml(entry.player.surname)}</td>
                <td style="text-align: center; width: 20%; font-size: 11px; font-weight: 700; padding: 5px 6px; height: 24px; white-space: nowrap;">${entry.points}</td>
                <td style="text-align: center; width: 15%; font-size: 11px; padding: 5px 6px; height: 24px; color: ${entry.gameDifference >= 0 ? '#059669' : '#dc2626'}; font-weight: 600;">${entry.gameDifference >= 0 ? '+' : ''}${entry.gameDifference}</td>
            </tr>
        `).join('') : '';

        let boxHeaderTitle = customBoxTitle(box, config?.numCampi);
        if (firstPhase === 'americano') {
            boxHeaderTitle = `FASE AMERICANO • ${box.players.length} GIOCATORI`;
        } else if (firstPhase === 'torneotto') {
            boxHeaderTitle = `TORNEOTTO${phases.includes('ritorno') ? ' ANDATA E RITORNO' : ''} • ${Math.floor(box.players.length / 2)} COPPIE (${config?.numCampi || 1} ${(config?.numCampi || 1) === 1 ? 'CAMPO' : 'CAMPI'})`;
        } else if (firstPhase === 'girone') {
            boxHeaderTitle = `GIRONE ALL'ITALIANA${phases.includes('ritorno') ? ' ANDATA E RITORNO' : ''} • ${Math.floor(box.players.length / 2)} COPPIE (${config?.numCampi || 1} ${(config?.numCampi || 1) === 1 ? 'CAMPO' : 'CAMPI'})`;
        }

        return `
            <div class="section-block" style="margin-bottom: 24px; page-break-inside: avoid; break-inside: avoid;">
                <div style="font-size: 12.5px; font-weight: 700; margin: 16px 0 6px 0; padding: 6px 10px; background: #eff6ff; border-left: 4px solid #0055D4; color: #1e3a8a; border-radius: 4px; display: flex; align-items: center;">
                    ${PDF_ICONS.box} ${boxHeaderTitle}
                </div>
                <table style="margin-bottom: 8px; font-size: 11px;">
                    <tbody>
                        ${matchesHtml}
                    </tbody>
                </table>
                ${standingsHtml ? `
                    <div style="font-size: 11px; font-weight: 700; margin: 12px 0 4px 0; background: #ecfdf5; border-left: 4px solid #059669; color: #065f46; padding: 4px 8px; border-radius: 4px; display: flex; align-items: center;">
                        ${PDF_ICONS.standings} CLASSIFICA ${boxHeaderTitle}
                    </div>
                    <table style="margin-bottom: 6px; font-size: 10.5px;">
                        <thead>
                            <tr style="height: 22px;">
                                <th style="background: #059669; color: white; text-align: center; font-size: 10px; padding: 4px 6px; width: 10%;">Pos</th>
                                <th style="background: #059669; color: white; font-size: 10px; padding: 4px 6px; width: 55%; text-align: left;">Giocatore</th>
                                <th style="background: #059669; color: white; text-align: center; font-size: 10px; padding: 4px 6px; width: 20%;">Pt</th>
                                <th style="background: #059669; color: white; text-align: center; font-size: 10px; padding: 4px 6px; width: 15%;">Diff</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${standingsHtml}
                        </tbody>
                    </table>
                ` : ''}
            </div>
        `;
    }).join('');

    let quarterfinalsContent = '';
    if (quarterfinalMatches.length > 0) {
        quarterfinalsContent = `
            <div class="section-block" style="margin: 22px 0; page-break-inside: avoid; break-inside: avoid;">
                <div style="font-size: 12.5px; font-weight: 700; margin: 20px 0 6px 0; padding: 6px 10px; background: #faf5ff; border-left: 4px solid #7c3aed; color: #581c87; border-radius: 4px; display: flex; align-items: center;">
                    ${PDF_ICONS.zap} QUARTI DI FINALE
                </div>
                <table style="margin-bottom: 6px;">
                    <tbody>
                        ${quarterfinalMatches.map((match, idx) => `
                            <tr style="height: 20px;">
                                <td colspan="3" style="background: #faf5ff; padding: 5px 8px; font-size: 11px; font-weight: 700; color: #581c87; height: 24px; border-bottom: 1px solid #e9d5ff;">Quarto di Finale ${idx + 1}</td>
                            </tr>
                            ${generateMatchRow(match)}
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    let semifinalsContent = '';
    if (semifinalMatches.length > 0) {
        semifinalsContent = `
            <div class="section-block" style="margin: 22px 0; page-break-inside: avoid; break-inside: avoid;">
                <div style="font-size: 12.5px; font-weight: 700; margin: 20px 0 6px 0; padding: 6px 10px; background: #fff7ed; border-left: 4px solid #ea580c; color: #9a3412; border-radius: 4px; display: flex; align-items: center;">
                    ${PDF_ICONS.trophy} SEMIFINALI
                </div>
                <table style="margin-bottom: 6px;">
                    <tbody>
                        ${semifinalMatches.map((match, idx) => `
                            <tr style="height: 20px;">
                                <td colspan="3" style="background: #fffaf0; padding: 5px 8px; font-size: 11px; font-weight: 700; color: #9a3412; height: 24px; border-bottom: 1px solid #fed7aa;">Semifinale ${idx + 1}</td>
                            </tr>
                            ${generateMatchRow(match)}
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    let finalsContent = '';
    if (finalMatches.length > 0) {
        finalsContent = `
            <div class="section-block" style="margin: 22px 0; page-break-inside: avoid; break-inside: avoid;">
                <div style="font-size: 12.5px; font-weight: 700; margin: 20px 0 6px 0; padding: 6px 10px; background: #fefce8; border-left: 4px solid #d97706; color: #92400e; border-radius: 4px; display: flex; align-items: center;">
                    ${PDF_ICONS.trophy} FINALI
                </div>
                <table style="margin-bottom: 6px;">
                    <tbody>
                        ${finalMatches.map((match) => {
                            const isGold = match.phase === 'final_1_2';
                            const title = isGold ? `${PDF_ICONS.trophy} FINALE 1°/2° POSTO` : `${PDF_ICONS.medal} FINALINA 3°/4° POSTO`;
                            const bg = isGold ? '#fef3c7' : '#ffedd5';
                            const textColor = isGold ? '#92400e' : '#9a3412';
                            return `
                                <tr style="height: 22px;">
                                    <td colspan="3" style="background: ${bg}; color: ${textColor}; padding: 5px 8px; font-size: 11px; font-weight: 700; text-align: center; height: 24px; border-bottom: 1px solid #fde68a;">${title}</td>
                                </tr>
                                ${generateMatchRow(match)}
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    const cleanedIndividualStandings = Array.from(
        new Map(individualStandings.map(entry => [entry.player.id, entry])).values()
    ).sort((a, b) => (b.gamesWon - b.gamesLost) - (a.gamesWon - a.gamesLost))
     .map((e, idx) => ({ ...e, rank: idx + 1 }));

    const individualStandingsHtml = cleanedIndividualStandings.map(entry => {
        const diffG = entry.gamesWon - entry.gamesLost;
        const diffColor = diffG >= 0 ? '#059669' : '#dc2626';
        return `
        <tr style="height: 20px;">
            <td style="text-align: center; width: 10%; font-size: 11px; font-weight: 700; padding: 5px 6px; height: 24px; white-space: nowrap;">${entry.rank}°</td>
            <td style="width: 50%; font-size: 11px; padding: 5px 6px; height: 24px; font-weight: ${entry.rank <= 3 ? '700' : 'normal'};">${escapeHtml(entry.player.name)} ${escapeHtml(entry.player.surname)}</td>
            <td style="text-align: center; width: 15%; font-size: 11px; padding: 5px 6px; height: 24px; white-space: nowrap; font-weight: 600;">${entry.gamesWon}</td>
            <td style="text-align: center; width: 15%; font-size: 11px; padding: 5px 6px; height: 24px; white-space: nowrap; color: #64748b;">${entry.gamesLost}</td>
            <td style="text-align: center; width: 10%; font-size: 11px; padding: 5px 6px; height: 24px; font-weight: 700; color: ${diffColor}; white-space: nowrap;">${diffG > 0 ? '+' : ''}${diffG}</td>
        </tr>
    `; }).join('');

    const content = `
        <style>
            @page { size: A4; margin: 10mm 10mm; }
            body { font-family: 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 11px; color: #0f172a; margin: 0; padding: 12px; }
            h1 { font-size: 20px; margin: 0 0 4px 0; color: #0055D4; font-weight: 800; letter-spacing: -0.02em; }
            h2 { font-size: 13px; margin: 0 0 4px 0; color: #475569; font-weight: 600; }
            .section-block { page-break-inside: avoid !important; break-inside: avoid !important; margin-bottom: 18px; }
            table { width: 100%; border-collapse: collapse; margin: 6px 0 12px 0; font-size: 11px; page-break-inside: avoid !important; break-inside: avoid !important; }
            th { background-color: #0055D4; color: white; padding: 5px 6px; font-weight: 700; font-size: 10px; height: 24px; text-transform: uppercase; letter-spacing: 0.03em; }
            td { padding: 5px 6px; border-bottom: 1px solid #e2e8f0; font-size: 11px; height: 24px; vertical-align: middle; }
            tr:nth-child(even) { background-color: #f8fafc; }
            .footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #e2e8f0; font-size: 8.5px; color: #64748b; display: flex; justify-content: space-between; align-items: center; }
        </style>

        <div style="text-align: center; margin-bottom: 14px;">
            <h1>${PDF_ICONS.trophy} ${displayName}</h1>
            <h2>${escapeHtml(tournament.club)} • ${formatLabels}</h2>
            ${renderPrintDateBadge(new Date(tournament.date).toLocaleDateString('it-IT').replace(/\//g, '.'))}
        </div>

        <div style="border-bottom: 2px solid #0055D4; margin: 10px 0 18px 0;"></div>

        ${boxesContent}

        ${quarterfinalsContent}
        ${semifinalsContent}

        ${finalsContent}

        <div class="section-block" style="page-break-inside: avoid; break-inside: avoid;">
            <div style="font-size: 12.5px; font-weight: 700; margin: 20px 0 6px 0; padding: 6px 10px; background: #ecfdf5; border-left: 4px solid #059669; color: #065f46; border-radius: 4px; display: flex; align-items: center;">
                ${PDF_ICONS.standings} CLASSIFICA INDIVIDUALE GENERALE
            </div>
            <table style="margin-bottom: 6px;">
                <thead>
                    <tr style="height: 22px;">
                        <th style="background: #059669; color: white; text-align: center; font-size: 10px; padding: 5px 6px; height: 24px; width: 10%;">Pos</th>
                        <th style="background: #059669; color: white; font-size: 10px; padding: 5px 6px; height: 24px; width: 50%; text-align: left;">Giocatore</th>
                        <th style="background: #059669; color: white; text-align: center; font-size: 10px; padding: 5px 6px; height: 24px; width: 15%;">Games V</th>
                        <th style="background: #059669; color: white; text-align: center; font-size: 10px; padding: 5px 6px; height: 24px; width: 15%;">Games P</th>
                        <th style="background: #059669; color: white; text-align: center; font-size: 10px; padding: 5px 6px; height: 24px; width: 10%;">Diff Games</th>
                    </tr>
                </thead>
                <tbody>
                    ${individualStandingsHtml}
                </tbody>
            </table>
        </div>

        <div class="footer">
            <div style="text-align: left;">
                Padel ELO Manager • ${displayName} (${formatLabels}) • Versione ${APP_VERSION} © Mattia Ianniello, ${APP_MONTH}
            </div>
            <div style="text-align: right; font-size: 8px;">
                Generato: ${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}, ${new Date().toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'})}
            </div>
        </div>
    `;

    return openPrintWindow(`${displayName.replace(' - ', ', ')}, ${displayName}, ${new Date(tournament.date).toLocaleDateString('it-IT').replace(/\//g, '.')}`, content);
};

/**
 * Stampa il tabellone vuoto per Torneo Libero (SOLO CAMPI VUOTI)
 * Come le finali di Beat the Box: nessun nome precompilato
 */
export const printTorneoLiberoBlank = (
    tournamentDetails: { name: string; club: string; date: string },
    numeroPartite: number
) => {
    // Genera urls partite vuote
    let partiteContent = '';

    for (let i = 1; i <= numeroPartite; i++) {
        partiteContent += `
            <div style="page-break-inside: avoid; margin: 20px 0; border: 1px solid #e0e0e0; padding: 12px; border-radius: 4px;">
                <h3 style="font-size: 14px; font-weight: bold; margin: 0 0 12px 0; padding: 4px 6px; background: #eff6ff; border-left: 4px solid #2196f3;">
                    Partita ${i}
                </h3>
                <table style="width: 100%; font-size: 11px;">
                    <tbody>
                        <tr style="height: 28px;">
                            <td style="width: 37%; text-align: right; padding: 4px 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                <div style="font-size: 10px; color: #666; margin-bottom: 4px;">Squadra A</div>
                                <div style="display: flex; gap: 4px; justify-content: flex-end;">
                                    <span style="border: 1px solid #ccc; padding: 6px 12px; display: inline-block; min-width: 100px; background: #fafafa;">&nbsp;</span>
                                    <span style="border: 1px solid #ccc; padding: 6px 12px; display: inline-block; min-width: 100px; background: #fafafa;">&nbsp;</span>
                                </div>
                            </td>
                            <td style="text-align: center; width: 26%; padding: 4px 8px; white-space: nowrap;">
                                <span style="border: 1px solid #ccc; padding: 6px 12px; display: inline-block; min-width: 30px;">&nbsp;</span>
                                <span style="margin: 0 4px;">-</span>
                                <span style="border: 1px solid #ccc; padding: 6px 12px; display: inline-block; min-width: 30px;">&nbsp;</span>
                            </td>
                            <td style="width: 37%; text-align: left; padding: 4px 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                <div style="font-size: 10px; color: #666; margin-bottom: 4px;">Squadra B</div>
                                <div style="display: flex; gap: 4px; justify-content: flex-start;">
                                    <span style="border: 1px solid #ccc; padding: 6px 12px; display: inline-block; min-width: 100px; background: #fafafa;">&nbsp;</span>
                                    <span style="border: 1px solid #ccc; padding: 6px 12px; display: inline-block; min-width: 100px; background: #fafafa;">&nbsp;</span>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        `;
    }

    const content = `
        <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body {
                font-family: 'Manrope', sans-serif;
                font-feature-settings: 'cv11', 'tnum', 'lnum';
                padding: 20px;
                font-size: 10px;
            }
            .footer {
                margin-top: 14px;
                font-size: 8px;
                color: #666;
                border-top: 1px solid #ddd;
                padding-top: 8px;
            }
        </style>

        <div style="text-align: center; margin-bottom: 16px;">
            <h1 style="font-size: 22px; margin: 8px 0;">${PDF_ICONS.box} ${escapeHtml(tournamentDetails.name)}</h1>
            <h2 style="font-size: 14px; color: #666; font-weight: normal;">${escapeHtml(tournamentDetails.club)} - Torneo Libero</h2>
            <div style="color: #0055D4; font-size: 12px; font-weight: bold; margin: 4px 0 0 0;">
                ${new Date(tournamentDetails.date).toLocaleDateString('it-IT').replace(/\//g, '.')}
            </div>
        </div>

        <div style="border-bottom: 2px solid #0055D4; margin: 12px 0;"></div>

        ${partiteContent}

        <div class="footer">
            <div style="text-align: left; margin-bottom: 4px;">
                Padel ELO Manager - Torneo Libero - Versione ${APP_VERSION} © Mattia Ianniello, ${APP_MONTH}
            </div>
            <div style="text-align: right; font-size: 8px;">
                ${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}, ${new Date().toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'})}
            </div>
        </div>
    `;

    return openPrintWindow(`${tournamentDetails.name.replace(' - ', ', ')}, Torneo Libero, ${new Date(tournamentDetails.date).toLocaleDateString('it-IT').replace(/\//g, '.')}`, content);
};

/**
 * Stampa il report completo per Torneo Libero (con risultati)
 * Mostra coppie sorteggiate solo se modalità "fixed"
 */
export const printTorneoLiberoComplete = (
    tournament: Tournament,
    matches: Match[],
    pairs: [Player, Player][],
    mode: 'fixed' | 'rotating',
    getPlayerById: (id: string) => Player | undefined,
    displayNameOverride?: string
) => {
    const displayName = displayNameOverride || tournament.name;
    // Sezione coppie sorteggiate (solo per modalità fixed)
    let coppieSection = '';
    if (mode === 'fixed') {
        const teamsContent = pairs.map((pair, index) => `
            <div class="team-box">
                <div class="team-number">Coppia ${index + 1}</div>
                <div style="color: #000;">${escapeHtml(pair[0].name)} ${escapeHtml(pair[0].surname)}</div>
                <div style="color: #000; margin: 2px 0;">&</div>
                <div style="color: #000;">${escapeHtml(pair[1].name)} ${escapeHtml(pair[1].surname)}</div>
            </div>
        `).join('');

        coppieSection = `
            <div class="section-block">
            <h3 style="margin-top: 12px;">COPPIE SORTEGGIATE</h3>
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 4px; margin-bottom: 12px;">
                ${teamsContent}
            </div>
            </div>
        `;
    }

    // Sezione partite giocate - Tabella strutturata
    let partiteContent = '';
    matches.forEach((match, idx) => {
        const p1a = getPlayerById(match.team1[0]);
        const p1b = getPlayerById(match.team1[1]);
        const p2a = getPlayerById(match.team2[0]);
        const p2b = getPlayerById(match.team2[1]);

        if (!p1a || !p1b || !p2a || !p2b) return;

        const team1Name = mode === 'fixed'
            ? `Coppia ${pairs.findIndex(p => p[0].id === p1a.id && p[1].id === p1b.id) + 1}`
            : escapeHtml(`${p1a.name} ${p1a.surname} & ${p1b.name} ${p1b.surname}`);
        const team2Name = mode === 'fixed'
            ? `Coppia ${pairs.findIndex(p => p[0].id === p2a.id && p[1].id === p2b.id) + 1}`
            : escapeHtml(`${p2a.name} ${p2a.surname} & ${p2b.name} ${p2b.surname}`);

        const scoreHtml = formatScoreBoxes(match.sets, false);

        partiteContent += `
            <tr style="height: 20px;">
                <td style="text-align: center; width: 10%; font-size: 10px; padding: 3px 4px; height: 20px; line-height: 1.2;">${idx + 1}</td>
                <td style="width: 32%; text-align: right; ${match.winner === 'team1' ? 'font-weight: bold;' : ''} font-size: 11px; padding: 3px 4px; height: 20px; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${team1Name}</td>
                <td style="text-align: center; width: 26%; font-size: 11px; padding: 3px 4px; height: 20px; line-height: 1.2; white-space: nowrap;">
                    ${scoreHtml}
                </td>
                <td style="width: 32%; text-align: left; ${match.winner === 'team2' ? 'font-weight: bold;' : ''} font-size: 11px; padding: 3px 4px; height: 20px; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${team2Name}</td>
            </tr>
        `;
    });

    // Calcola classifica condizionale (coppie vs individuale)
    let classificaContent: string = '';

    if (mode === 'fixed') {
        // CLASSIFICA COPPIE per coppie fisse

        // Mappa pair key → stats
        const pairStats = new Map<string, {
            pair: [Player, Player];
            wins: number;
            losses: number;
            gamesWon: number;
            gamesLost: number;
        }>();

        // Inizializza per ogni coppia
        pairs.forEach(pair => {
            const key = [pair[0].id, pair[1].id].sort().join('-');
            pairStats.set(key, {
                pair,
                wins: 0,
                losses: 0,
                gamesWon: 0,
                gamesLost: 0
            });
        });

        // Conta da matches
        matches.forEach(match => {
            if (!match.winner || match.winner === 'draw') return;

            const team1Key = [match.team1[0], match.team1[1]].sort().join('-');
            const team2Key = [match.team2[0], match.team2[1]].sort().join('-');

            const team1Games = (match.sets || []).reduce((sum, set) => sum + set.team1, 0);
            const team2Games = (match.sets || []).reduce((sum, set) => sum + set.team2, 0);

            const stats1 = pairStats.get(team1Key);
            const stats2 = pairStats.get(team2Key);

            if (stats1) {
                stats1.gamesWon += team1Games;
                stats1.gamesLost += team2Games;
                if (match.winner === 'team1') stats1.wins++;
                else stats1.losses++;
            }

            if (stats2) {
                stats2.gamesWon += team2Games;
                stats2.gamesLost += team1Games;
                if (match.winner === 'team2') stats2.wins++;
                else stats2.losses++;
            }
        });

        // Ordina
        const sortedPairs = Array.from(pairStats.values())
            .sort((a, b) => {
                if (b.wins !== a.wins) return b.wins - a.wins;
                const aPercent = (a.gamesWon + a.gamesLost) > 0 ? a.gamesWon / (a.gamesWon + a.gamesLost) : 0;
                const bPercent = (b.gamesWon + b.gamesLost) > 0 ? b.gamesWon / (b.gamesWon + b.gamesLost) : 0;
                return bPercent - aPercent;
            });

        // HTML classifica coppie
        classificaContent = `
            <div class="section-block">
            <h3 style="font-size: 13px; font-weight: bold; margin: 14px 0 3px 0;">Classifica Coppie</h3>
            <table style="margin-bottom: 2px;">
                    <thead>
                    <tr>
                        <th style="text-align: center;">Pos</th>
                        <th>Coppia</th>
                        <th style="text-align: center;">Vinte</th>
                        <th style="text-align: center;">Perse</th>
                        <th style="text-align: center;">Games</th>
                        <th style="text-align: center;">% Vitt.</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        sortedPairs.forEach((stats, idx) => {
            const [p1, p2] = stats.pair;
            const totalMatches = stats.wins + stats.losses;
            const winPercent = totalMatches > 0 ? ((stats.wins / totalMatches) * 100).toFixed(1) : '0.0';
            const gameDiff = stats.gamesWon - stats.gamesLost;
            const diffColor = gameDiff > 0 ? '#2e7d32' : gameDiff < 0 ? '#d32f2f' : '#666';

            classificaContent += `
                <tr style="height: 20px;">
                    <td style="text-align: center; font-size: 11px; padding: 3px 4px; height: 20px; line-height: 1.2;">${idx + 1}</td>
                    <td style="font-size: 11px; padding: 3px 4px; height: 20px; line-height: 1.2;">${escapeHtml(p1.name)} ${escapeHtml(p1.surname)} &amp; ${escapeHtml(p2.name)} ${escapeHtml(p2.surname)}</td>
                    <td style="text-align: center; font-size: 11px; padding: 3px 4px; height: 20px; line-height: 1.2; color: #111827; font-weight: bold;">${stats.wins}</td>
                    <td style="text-align: center; font-size: 11px; padding: 3px 4px; height: 20px; line-height: 1.2; color: #d32f2f;">${stats.losses}</td>
                    <td style="text-align: center; font-size: 11px; padding: 3px 4px; height: 20px; line-height: 1.2; color: ${diffColor};">${stats.gamesWon}-${stats.gamesLost} (${gameDiff > 0 ? '+' : ''}${gameDiff})</td>
                    <td style="text-align: center; font-size: 11px; padding: 3px 4px; height: 20px; line-height: 1.2; font-weight: bold;">${winPercent}%</td>
                </tr>
            `;
        });

        classificaContent += `
                    </tbody>
                </table>
            </div>
        `;

    } else {
        // CLASSIFICA INDIVIDUALE per coppie a girare

        const playerStats = new Map<string, { player: Player; wins: number; losses: number; gamesWon: number; gamesLost: number }>();

        // Estrai tutti i giocatori unici
        const allPlayerIds = new Set<string>();
        matches.forEach(m => {
            m.team1.forEach(id => allPlayerIds.add(id));
            m.team2.forEach(id => allPlayerIds.add(id));
        });

        // Inizializza statistiche
        allPlayerIds.forEach(id => {
            const player = getPlayerById(id);
            if (player) {
                playerStats.set(id, { player, wins: 0, losses: 0, gamesWon: 0, gamesLost: 0 });
            }
        });

        // Calcola statistiche da ogni match
        matches.forEach(match => {
            if (!match.winner || match.winner === 'draw') return;

            const team1Games = (match.sets || []).reduce((sum, set) => sum + set.team1, 0);
            const team2Games = (match.sets || []).reduce((sum, set) => sum + set.team2, 0);

            match.team1.forEach(pid => {
                const stats = playerStats.get(pid);
                if (stats) {
                    stats.gamesWon += team1Games;
                    stats.gamesLost += team2Games;
                    if (match.winner === 'team1') stats.wins++;
                    else stats.losses++;
                }
            });

            match.team2.forEach(pid => {
                const stats = playerStats.get(pid);
                if (stats) {
                    stats.gamesWon += team2Games;
                    stats.gamesLost += team1Games;
                    if (match.winner === 'team2') stats.wins++;
                    else stats.losses++;
                }
            });
        });

        // Ordina per vittorie, poi per % vittorie giochi
        const sortedPlayers = Array.from(playerStats.values())
            .sort((a, b) => {
                if (b.wins !== a.wins) return b.wins - a.wins;
                const aPercent = (a.gamesWon + a.gamesLost) > 0 ? a.gamesWon / (a.gamesWon + a.gamesLost) : 0;
                const bPercent = (b.gamesWon + b.gamesLost) > 0 ? b.gamesWon / (b.gamesWon + b.gamesLost) : 0;
                return bPercent - aPercent;
            });

        // HTML classifica individuale
        classificaContent = `
            <div class="section-block">
            <h3 style="font-size: 13px; font-weight: bold; margin: 14px 0 3px 0;">Classifica Singola Giocatori</h3>
            <table style="margin-bottom: 2px;">
                    <thead>
                    <tr>
                        <th style="text-align: center;">Pos</th>
                        <th>Giocatore</th>
                        <th style="text-align: center;">Vinte</th>
                        <th style="text-align: center;">Perse</th>
                        <th style="text-align: center;">Games</th>
                        <th style="text-align: center;">% Vitt.</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        sortedPlayers.forEach((stats, idx) => {
            const totalMatches = stats.wins + stats.losses;
            const winPercent = totalMatches > 0 ? ((stats.wins / totalMatches) * 100).toFixed(1) : '0.0';
            const gameDiff = stats.gamesWon - stats.gamesLost;
            const diffColor = gameDiff > 0 ? '#2e7d32' : gameDiff < 0 ? '#d32f2f' : '#666';

            classificaContent += `
                <tr style="height: 20px;">
                    <td style="text-align: center; font-size: 11px; padding: 3px 4px; height: 20px; line-height: 1.2;">${idx + 1}</td>
                    <td style="font-size: 11px; padding: 3px 4px; height: 20px; line-height: 1.2;">${escapeHtml(stats.player.name)} ${escapeHtml(stats.player.surname)}</td>
                    <td style="text-align: center; font-size: 11px; padding: 3px 4px; height: 20px; line-height: 1.2; color: #111827; font-weight: bold;">${stats.wins}</td>
                    <td style="text-align: center; font-size: 11px; padding: 3px 4px; height: 20px; line-height: 1.2; color: #d32f2f;">${stats.losses}</td>
                    <td style="text-align: center; font-size: 11px; padding: 3px 4px; height: 20px; line-height: 1.2; color: ${diffColor};">${stats.gamesWon}-${stats.gamesLost} (${gameDiff > 0 ? '+' : ''}${gameDiff})</td>
                    <td style="text-align: center; font-size: 11px; padding: 3px 4px; height: 20px; line-height: 1.2; font-weight: bold;">${winPercent}%</td>
                </tr>
            `;
        });

        classificaContent += `
                    </tbody>
                </table>
            </div>
        `;
    }

    const content = `
        <style>
            @page {
                size: A4;
                margin: 12mm 10mm;
            }
            body {
                font-family: 'Manrope', sans-serif;
                font-feature-settings: 'cv11', 'tnum', 'lnum';
                font-size: 11px;
                line-height: 1.3;
                margin: 0;
                padding: 0;
                background: white;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }
            h1 {
                font-size: 22px;
                margin: 0 0 3px 0;
                color: #111827;
                font-weight: bold;
            }
            h2 {
                font-size: 14px;
                margin: 0 0 2px 0;
                color: #666;
                font-weight: normal;
            }
            h3 {
                font-size: 13px;
                margin: 10px 0 3px 0;
                color: #000;
                font-weight: bold;
            }
            .separator {
                border-bottom: 1px solid #1e3a6e;
                margin: 5px 0;
            }
            .date-info {
                color: #111827;
                font-size: 13px;
                font-weight: bold;
                margin: 2px 0 0 0;
            }
            .team-box {
                text-align: center;
                font-weight: bold;
                padding: 2px 3px;
                background-color: #f0f5ff;
                border: 1px solid #c7d9f0;
                border-radius: 3px;
                font-size: 11px;
                line-height: 1.1;
                height: 60px;
                display: flex;
                flex-direction: column;
                justify-content: center;
            }
            .team-number {
                color: #111827;
                font-weight: bold;
                margin-bottom: 1px;
                font-size: 11px;
            }
            .score-box {
                background-color: #1e3a6e;
                color: white;
                padding: 5px 10px;
                border-radius: 3px;
                border: none;
                font-weight: bold;
                font-size: 12px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                min-height: 24px;
            }
            table {
                width: 100%;
                border-collapse: collapse;
                margin: 3px 0 6px 0;
                font-size: 11px;
            }
            th {
                background-color: #1e3a6e;
                color: white;
                padding: 5px 6px;
                text-align: left;
                font-weight: bold;
                font-size: 11px;
                height: 24px;
            }
            td {
                padding: 5px 6px;
                border-bottom: 1px solid #e5e7eb;
                vertical-align: middle;
                font-size: 11px;
                line-height: 1.3;
                height: 24px;
            }
            tr:nth-child(even) {
                background-color: #f0f5ff;
            }
            /* Force UNIFORM row height 24px for ALL tables and ALL sections */
            table tbody tr {
                height: 24px !important;
            }
            table tbody td {
                height: 24px !important;
                padding: 5px 6px !important;
                font-size: 11px !important;
                line-height: 1.3 !important;
            }
            table thead tr {
                height: 24px !important;
            }
            table thead th {
                height: 24px !important;
                padding: 5px 6px !important;
                font-size: 11px !important;
            }
            .footer {
                margin-top: 10px;
                padding-top: 5px;
                border-top: 1px solid #e5e7eb;
                font-size: 8px;
                color: #666;
            }
        </style>

        <div style="text-align: center; margin-bottom: 3px;">
            <h1>${displayName}</h1>
            <h2>${escapeHtml(tournament.club)} - Torneo Libero</h2>
            <div class="date-info">Giornata del ${new Date(tournament.date).toLocaleDateString('it-IT').replace(/\//g, '.')}</div>
        </div>

        <div class="separator"></div>

        ${coppieSection}

        <div class="section-block">
            <h3 style="margin-top: 12px;">Partite e Risultati</h3>
            <table>
                <thead>
                    <tr>
                        <th style="text-align: center;">Partita</th>
                        <th>Squadra A</th>
                        <th style="text-align: center;">Risultato</th>
                        <th>Squadra B</th>
                    </tr>
                </thead>
                <tbody>
                ${partiteContent}
                </tbody>
            </table>
        </div>

        ${classificaContent}

        <div class="footer">
            <div style="text-align: left; margin-bottom: 4px;">
                Padel ELO Manager - Torneo Libero - Versione ${APP_VERSION} © Mattia Ianniello, ${APP_MONTH}
            </div>
            <div style="text-align: right; font-size: 8px;">
                ${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')}, ${new Date().toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'})}
            </div>
        </div>
    `;

    return openPrintWindow(`${displayName.replace(' - ', ', ')}, Torneo Libero, ${new Date(tournament.date).toLocaleDateString('it-IT').replace(/\//g, '.')}`, content);
};

export interface PrintPlayerProfilesOptions {
    tournamentFilter?: {
        tournamentId: string;
        tournamentName: string;
        tournamentIds?: string[];
        tournamentDate?: string;
    };
}

// Stampa profili giocatori - 1 giocatore per pagina A4
export const printPlayerProfiles = (
    playerIds: string[],
    allPlayers: Player[],
    allMatches: Match[],
    allEloHistory: EloHistoryEntry[],
    allTournaments: Tournament[],
    options?: PrintPlayerProfilesOptions
): boolean => {
    const getPlayer = (id: string) => allPlayers.find(p => p.id === id);
    const filterIds = options?.tournamentFilter
        ? new Set(options.tournamentFilter.tournamentIds || [options.tournamentFilter.tournamentId])
        : null;

    // Con filtro per torneo l'ELO mostrato è l'ELO DI TORNEO, calcolato esattamente come in Classifiche
    // (pages/RankingPage.tsx): tutte le giornate della serie formano UN'unica catena che parte da 1500
    // (ogni partita viene rimappata su un solo `tournamentId` di serie). Il valore è 1500 + delta totale.
    const LOCAL_ELO_START = 1500;
    const orderedFilterTournamentIds: string[] = [];
    let seriesLocalElo: ReturnType<typeof calculateTournamentLocalElo> | null = null;
    if (filterIds) {
        allTournaments
            .filter(t => filterIds.has(t.id))
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
            .forEach(t => orderedFilterTournamentIds.push(t.id));
        const seriesKey = `series:${options?.tournamentFilter?.tournamentId || ''}`;
        seriesLocalElo = calculateTournamentLocalElo(
            allMatches
                .filter(m => m.tournamentId && filterIds.has(m.tournamentId))
                .map(m => ({ ...m, tournamentId: seriesKey }))
        );
    }
    // Delta di torneo del giocatore in ogni giornata (somma dei delta delle sue partite in quella giornata)
    const localDeltaCache = new Map<string, Array<{ tid: string; delta: number }>>();
    const localDeltasForPlayer = (id: string): Array<{ tid: string; delta: number }> => {
        if (!seriesLocalElo) return [];
        const cached = localDeltaCache.get(id);
        if (cached) return cached;
        const result: Array<{ tid: string; delta: number }> = [];
        orderedFilterTournamentIds.forEach(tid => {
            let delta = 0;
            let played = false;
            allMatches.forEach(m => {
                if (m.tournamentId !== tid) return;
                const snap = seriesLocalElo!.matchSnapshots.get(m.id);
                if (!snap) return;
                if (m.team1.includes(id)) { delta += snap.team1Delta; played = true; }
                else if (m.team2.includes(id)) { delta += snap.team2Delta; played = true; }
            });
            if (played) result.push({ tid, delta });
        });
        localDeltaCache.set(id, result);
        return result;
    };
    const localEloOfPlayer = (id: string): number =>
        LOCAL_ELO_START + (seriesLocalElo?.totalDeltas.get(id) || 0);
    const localDeltaForTournament = (id: string, tid: string): number =>
        localDeltasForPlayer(id).find(e => e.tid === tid)?.delta ?? 0;

    // Helper: generate SVG line chart
    const generateEloSvg = (chartPoints: { elo: number; label: string }[], width: number, height: number): string => {
        if (chartPoints.length < 2) return '';
        const pad = { top: 15, right: 15, bottom: 25, left: 40 };
        const w = width - pad.left - pad.right;
        const h = height - pad.top - pad.bottom;
        const elos = chartPoints.map(p => p.elo);
        const minElo = Math.floor(Math.min(...elos) - 10);
        const maxElo = Math.ceil(Math.max(...elos) + 10);
        const range = maxElo - minElo || 1;

        const xScale = (i: number) => pad.left + (i / (chartPoints.length - 1)) * w;
        const yScale = (v: number) => pad.top + h - ((v - minElo) / range) * h;

        // Smooth curve (Catmull-Rom → cubic bezier)
        const pts = chartPoints.map((p, i) => ({ x: xScale(i), y: yScale(p.elo) }));
        let pathD = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
        if (pts.length === 2) {
            pathD += ` L${pts[1].x.toFixed(1)},${pts[1].y.toFixed(1)}`;
        } else {
            for (let i = 0; i < pts.length - 1; i++) {
                const p0 = pts[Math.max(0, i - 1)];
                const p1 = pts[i];
                const p2 = pts[i + 1];
                const p3 = pts[Math.min(pts.length - 1, i + 2)];
                const cp1x = p1.x + (p2.x - p0.x) / 6;
                const cp1y = p1.y + (p2.y - p0.y) / 6;
                const cp2x = p2.x - (p3.x - p1.x) / 6;
                const cp2y = p2.y - (p3.y - p1.y) / 6;
                pathD += ` C${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
            }
        }
        const dots = chartPoints.map((p, i) =>
            `<circle cx="${xScale(i).toFixed(1)}" cy="${yScale(p.elo).toFixed(1)}" r="3" fill="#1e3a6e" />`
        ).join('');

        // Grid lines (5 horizontal)
        const gridLines: string[] = [];
        const gridLabels: string[] = [];
        const steps = 5;
        for (let i = 0; i <= steps; i++) {
            const val = minElo + (range * i / steps);
            const y = yScale(val);
            gridLines.push(`<line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${width - pad.right}" y2="${y.toFixed(1)}" stroke="#e5e7eb" stroke-width="0.5" />`);
            gridLabels.push(`<text x="${pad.left - 4}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="7" fill="#666">${Number(val).toFixed(2)}</text>`);
        }

        // X-axis labels (show max ~10 evenly spaced)
        const xLabels: string[] = [];
        const maxLabels = Math.min(chartPoints.length, 10);
        const step = Math.max(1, Math.floor((chartPoints.length - 1) / (maxLabels - 1)));
        for (let i = 0; i < chartPoints.length; i += step) {
            xLabels.push(`<text x="${xScale(i).toFixed(1)}" y="${height - 4}" text-anchor="middle" font-size="6" fill="#666">${chartPoints[i].label}</text>`);
        }
        if ((chartPoints.length - 1) % step !== 0) {
            const last = chartPoints.length - 1;
            xLabels.push(`<text x="${xScale(last).toFixed(1)}" y="${height - 4}" text-anchor="middle" font-size="6" fill="#666">${chartPoints[last].label}</text>`);
        }

        return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" style="display:block;background:white;border:1px solid #e2e8f0;border-radius:4px;box-sizing:border-box;">
            ${gridLines.join('')}
            ${gridLabels.join('')}
            <path d="${pathD}" fill="none" stroke="#1e3a6e" stroke-width="2" />
            ${dots}
            ${xLabels.join('')}
        </svg>`;
    };

    // Compute stats for each player
    const playerPages = playerIds.map(playerId => {
        const player = getPlayer(playerId);
        if (!player) return null;

        const playerMatches = allMatches
            .filter(m => m.team1.includes(playerId) || m.team2.includes(playerId))
            // Se c'è un filtro torneo, isola solo le partite di quel torneo con risultati
            .filter(m => {
                if (filterIds) {
                    if (!m.tournamentId || !filterIds.has(m.tournamentId)) return false;
                    return m.winner || (m.sets && m.sets.some(s => Number(s.team1 || 0) > 0 || Number(s.team2 || 0) > 0));
                }
                if (!m.tournamentId) return true;
                const t = allTournaments.find(t2 => t2.id === m.tournamentId);
                return t?.status === 'completed';
            })
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        const total = playerMatches.length;
        const wins = playerMatches.filter(m => {
            const isTeam1 = m.team1.includes(playerId);
            return (isTeam1 && m.winner === 'team1') || (!isTeam1 && m.winner === 'team2');
        }).length;
        const losses = playerMatches.filter(m => {
            const isTeam1 = m.team1.includes(playerId);
            return (isTeam1 && m.winner === 'team2') || (!isTeam1 && m.winner === 'team1');
        }).length;

        let gamesWon = 0, gamesLost = 0;
        playerMatches.forEach(m => {
            const isTeam1 = m.team1.includes(playerId);
            (m.sets || []).forEach(s => {
                gamesWon += isTeam1 ? s.team1 : s.team2;
                gamesLost += isTeam1 ? s.team2 : s.team1;
            });
        });

        // Best streak
        let bestStreak = 0, currentStreak = 0;
        playerMatches.forEach(m => {
            const isTeam1 = m.team1.includes(playerId);
            const won = (isTeam1 && m.winner === 'team1') || (!isTeam1 && m.winner === 'team2');
            if (won) { currentStreak++; bestStreak = Math.max(bestStreak, currentStreak); }
            else { currentStreak = 0; }
        });

        // Form last 5
        const last5 = playerMatches.slice(-5);
        const form = last5.map(m => {
            const isTeam1 = m.team1.includes(playerId);
            return (isTeam1 && m.winner === 'team1') || (!isTeam1 && m.winner === 'team2');
        });

        const gameWinRate = (gamesWon + gamesLost) > 0 ? (gamesWon / (gamesWon + gamesLost) * 100) : 0;

        // ELO history + per-tournament data using central service
        const timeline = buildPlayerEloTimeline(
            playerId,
            allEloHistory,
            allMatches,
            allTournaments,
            [],
            filterIds ? {
                parentTournamentName: options?.tournamentFilter?.tournamentName,
                tournamentIds: Array.from(filterIds)
            } : {}
        );
        const chronologicalTimeline = [...timeline].reverse();

        let lastDelta = timeline.length > 0 ? timeline[0].delta : 0;
        let chartPoints: { elo: number; label: string }[] = [];
        let peakElo = player.initialElo || 1500;

        if (filterIds) {
            // ELO di torneo: parte da 1500 e somma i delta locali giornata per giornata
            const localDeltas = localDeltasForPlayer(playerId);
            let runningElo = LOCAL_ELO_START;
            peakElo = LOCAL_ELO_START;
            chartPoints.push({ elo: runningElo, label: 'Start' });
            localDeltas.forEach((entry, idx) => {
                runningElo += entry.delta;
                peakElo = Math.max(peakElo, runningElo);
                chartPoints.push({ elo: runningElo, label: `E${idx + 1}` });
            });
            lastDelta = localDeltas.reduce((sum, e) => sum + e.delta, 0);
        } else {
            let currentElo = player.initialElo || 1500;
            peakElo = currentElo;
            chartPoints.push({ elo: currentElo, label: 'Start' });

            chronologicalTimeline.forEach(event => {
                currentElo += event.delta;
                peakElo = Math.max(peakElo, currentElo);
                chartPoints.push({
                    elo: currentElo,
                    label: new Date(event.date).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' })
                });
            });
        }

        // Per-tournament breakdown
        const completedTournaments = allTournaments
            .filter(t => filterIds ? filterIds.has(t.id) : t.status === 'completed')
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        const tournamentBreakdown = completedTournaments.map(t => {
            const tMatches = playerMatches.filter(m => m.tournamentId === t.id);
            if (tMatches.length === 0) return null;
            const tWins = tMatches.filter(m => {
                const isTeam1 = m.team1.includes(playerId);
                return (isTeam1 && m.winner === 'team1') || (!isTeam1 && m.winner === 'team2');
            }).length;
            const tLosses = tMatches.filter(m => {
                const isTeam1 = m.team1.includes(playerId);
                return (isTeam1 && m.winner === 'team2') || (!isTeam1 && m.winner === 'team1');
            }).length;
            const pct = tMatches.length > 0 ? ((tWins / tMatches.length) * 100).toFixed(0) : '0';
            // Lo storico può riferirsi al torneo oppure alle singole partite,
            // a seconda del percorso con cui l'ELO è stato calcolato.
            const linkedDelta = sumPlayerEventEloDelta(
                playerId,
                t.id,
                allEloHistory,
                tMatches.map(match => match.id)
            );
            const tournamentDay = new Date(t.date).toISOString().split('T')[0];
            const acceptedParentNames = new Set([t.parentTournamentName, t.giornataName, t.name].filter(Boolean));
            const contextualDelta = chronologicalTimeline
                .filter(event => new Date(event.date).toISOString().split('T')[0] === tournamentDay)
                .filter(event => (event.parentTournamentName && acceptedParentNames.has(event.parentTournamentName))
                    || event.dayLabel === t.type
                    || (!!t.giornataName && event.dayLabel === t.giornataName))
                .reduce((sum, event) => sum + event.delta, 0);
            const delta = filterIds
                ? localDeltaForTournament(playerId, t.id)
                : (linkedDelta !== 0 ? linkedDelta : contextualDelta);
            const tDraws = tMatches.length - tWins - tLosses;
            return {
                date: new Date(t.date).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: '2-digit' }),
                type: t.type === TournamentType.TorneoLibero && t.name ? t.name : getTournamentTypeDisplayName(t.type),
                matches: tMatches.length,
                wins: tWins,
                draws: tDraws,
                losses: tLosses,
                pct,
                delta,
            };
        }).filter(Boolean);

        // Partners
        const partnerMap = new Map<string, { total: number; wins: number }>();
        playerMatches.forEach(m => {
            const isTeam1 = m.team1.includes(playerId);
            const team = isTeam1 ? m.team1 : m.team2;
            const partnerId = team.find(id => id !== playerId);
            if (!partnerId) return;
            if (!partnerMap.has(partnerId)) partnerMap.set(partnerId, { total: 0, wins: 0 });
            const s = partnerMap.get(partnerId)!;
            s.total++;
            const won = (isTeam1 && m.winner === 'team1') || (!isTeam1 && m.winner === 'team2');
            if (won) s.wins++;
        });
        const topPartners = [...partnerMap.entries()]
            .map(([id, s]) => ({ player: getPlayer(id), ...s }))
            .filter(e => e.player)
            .sort((a, b) => b.total - a.total)
            .slice(0, 5);

        // Opponents
        const opponentMap = new Map<string, { total: number; wins: number }>();
        playerMatches.forEach(m => {
            const isTeam1 = m.team1.includes(playerId);
            const oppTeam = isTeam1 ? m.team2 : m.team1;
            const won = (isTeam1 && m.winner === 'team1') || (!isTeam1 && m.winner === 'team2');
            oppTeam.forEach(oppId => {
                if (!opponentMap.has(oppId)) opponentMap.set(oppId, { total: 0, wins: 0 });
                const s = opponentMap.get(oppId)!;
                s.total++;
                if (won) s.wins++;
            });
        });
        const topOpponents = [...opponentMap.entries()]
            .map(([id, s]) => ({ player: getPlayer(id), ...s }))
            .filter(e => e.player)
            .sort((a, b) => b.total - a.total)
            .slice(0, 5);

        // Ranking position
        const sortedByElo = filterIds
            ? allPlayers.filter(pl => localDeltasForPlayer(pl.id).length > 0).sort((a, b) => localEloOfPlayer(b.id) - localEloOfPlayer(a.id))
            : [...allPlayers].sort((a, b) => b.currentElo - a.currentElo);
        const rank = sortedByElo.findIndex(p => p.id === playerId) + 1;
        const displayElo = filterIds ? localEloOfPlayer(playerId) : player.currentElo;
        const tournamentsPlayed = new Set(playerMatches.filter(m => m.tournamentId).map(m => m.tournamentId!)).size;

        return {
            player, total, wins, losses, gamesWon, gamesLost, bestStreak,
            form, gameWinRate, tournamentsPlayed, lastDelta, peakElo, displayElo,
            topPartners, topOpponents, tournamentBreakdown, chartPoints, rank
        };
    }).filter(Boolean);

    if (playerPages.length === 0) return false;

    const formDots = (form: boolean[]) =>
        form.map(w =>
            `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${w ? '#22c55e' : '#ef4444'};margin-right:3px;"></span>`
        ).join('');

    const pagesHtml = playerPages.map((data: any, index: number) => {
        const p = data.player;
        const deltaColor = data.lastDelta >= 0 ? '#059669' : '#dc2626';
        const deltaSign = data.lastDelta >= 0 ? '+' : '';
        const winRate = data.total > 0 ? ((data.wins / data.total) * 100).toFixed(0) : '0';

        const partnersRows = data.topPartners.map((tp: any) =>
            `<tr>
                <td>${escapeHtml(tp.player.name)} ${escapeHtml(tp.player.surname)}</td>
                <td style="text-align:center;">${tp.total}</td>
                <td style="text-align:center;">${tp.total > 0 ? ((tp.wins / tp.total) * 100).toFixed(0) : 0}%</td>
            </tr>`
        ).join('');

        const opponentsRows = data.topOpponents.map((to: any) =>
            `<tr>
                <td>${escapeHtml(to.player.name)} ${escapeHtml(to.player.surname)}</td>
                <td style="text-align:center;">${to.total}</td>
                <td style="text-align:center;">${to.total > 0 ? ((to.wins / to.total) * 100).toFixed(0) : 0}%</td>
            </tr>`
        ).join('');

        const tournamentRows = data.tournamentBreakdown.map((t: any) => {
            const deltaColor2 = t.delta >= 0 ? '#059669' : '#dc2626';
            const deltaSign2 = t.delta >= 0 ? '+' : '';
            return `<tr>
                <td style="font-family:'Manrope',sans-serif;font-variant-numeric:tabular-nums;font-size:8px;">${t.date}</td>
                <td>${escapeHtml(t.type)}</td>
                <td style="text-align:center;">${t.matches}</td>
                <td style="text-align:center;"><span style="color:#16a34a;">${t.wins}V</span>${t.draws > 0 ? ` / <span style="color:#f59e0b;">${t.draws}P</span>` : ''} / <span style="color:#dc2626;">${t.losses}S</span></td>
                <td style="text-align:center;">${t.pct}%</td>
                <td style="text-align:center;font-weight:bold;color:${deltaColor2};">${deltaSign2}${t.delta.toFixed(1)}</td>
            </tr>`;
        }).join('');

        const eloSvg = generateEloSvg(data.chartPoints, 700, 140);

        return `
            <div class="player-page">
                <!-- Header -->
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                    <div>
                        <div style="font-size:22px;font-weight:bold;color:#1e3a5f;">${escapeHtml(p.name)} ${escapeHtml(p.surname)}</div>
                        <div style="font-size:10px;color:#666;">${options?.tournamentFilter ? `<span style="color:#0055D4;font-weight:700;">TORNEO: ${escapeHtml(options.tournamentFilter.tournamentName)}</span> &middot; ` : ''}Posizione: ${p.position} &middot; Ranking: ${data.rank > 0 ? '#' + data.rank : '–'} &middot; Giornate giocate: ${data.tournamentsPlayed}</div>
                    </div>
                    <div style="text-align:right;">
                        <div style="font-size:28px;font-weight:bold;color:#1e3a6e;">${data.displayElo.toFixed(2)}</div>${options?.tournamentFilter ? '<div style="font-size:9px;color:#64748b;font-weight:600;text-transform:uppercase;letter-spacing:0.4px;">ELO del torneo</div>' : ''}
                        <div style="font-size:11px;font-weight:bold;color:${deltaColor};">${deltaSign}${data.lastDelta.toFixed(1)} ${options?.tournamentFilter ? 'nel torneo' : 'ultimo evento'}</div>
                    </div>
                </div>
                <div style="border-bottom:2px solid #1e3a6e;margin-bottom:10px;"></div>

                <!-- Stats Grid -->
                <div class="stats-grid">
                    <div class="stat-box">
                        <div class="stat-value">${data.total}</div>
                        <div class="stat-label">Partite</div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-value" style="color:#16a34a;">${data.wins} <span style="font-size:10px;font-weight:normal;">(${winRate}%)</span></div>
                        <div class="stat-label">Vinte</div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-value" style="color:#dc2626;">${data.losses}</div>
                        <div class="stat-label">Perse</div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-value">${data.gamesWon} <span style="font-size:10px;color:#999;">/ ${data.gamesLost}</span></div>
                        <div class="stat-label">Games V/P</div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-value">${data.gameWinRate.toFixed(1)}%</div>
                        <div class="stat-label">% Games Vinti</div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-value" style="color:#ea580c;">${data.bestStreak}</div>
                        <div class="stat-label">Miglior Serie</div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-value" style="color:#1e3a6e;">${data.peakElo.toFixed(2)}</div>
                        <div class="stat-label">ELO Massimo</div>
                    </div>
                    <div class="stat-box">
                        <div>${formDots(data.form)}</div>
                        <div class="stat-label" style="margin-top:2px;">Forma (ultime 5)</div>
                    </div>
                </div>

                <!-- ELO Chart -->
                ${eloSvg ? `
                <div style="margin-top:8px;">
                    <div class="section-title">Andamento ELO</div>
                    <div style="width:100%;margin-top:4px;">
                        ${eloSvg}
                    </div>
                </div>` : ''}

                <!-- Two columns: Partners & Opponents -->
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px;">
                    <div>
                        <div class="section-title">Compagni Frequenti</div>
                        <table class="mini-table">
                            <thead><tr><th>Giocatore</th><th style="text-align:center;">Partite</th><th style="text-align:center;">% Vitt.</th></tr></thead>
                            <tbody>${partnersRows || '<tr><td colspan="3" style="text-align:center;color:#999;">Nessun dato</td></tr>'}</tbody>
                        </table>
                    </div>
                    <div>
                        <div class="section-title">Avversari Frequenti</div>
                        <table class="mini-table">
                            <thead><tr><th>Giocatore</th><th style="text-align:center;">Partite</th><th style="text-align:center;">% Vitt.</th></tr></thead>
                            <tbody>${opponentsRows || '<tr><td colspan="3" style="text-align:center;color:#999;">Nessun dato</td></tr>'}</tbody>
                        </table>
                    </div>
                </div>

                <!-- Tournament Breakdown -->
                <div style="margin-top:8px;">
                    <div class="section-title">Storico Giornate</div>
                    <table class="mini-table">
                        <thead><tr><th>Data</th><th>Tipo</th><th style="text-align:center;">Partite</th><th style="text-align:center;">V/S</th><th style="text-align:center;">%</th><th style="text-align:center;">Var. ELO</th></tr></thead>
                        <tbody>${tournamentRows || '<tr><td colspan="6" style="text-align:center;color:#999;">Nessuna giornata</td></tr>'}</tbody>
                    </table>
                </div>

                <!-- Footer -->
                <div class="page-footer">
                    Padel ELO Manager v${APP_VERSION} &middot; ${new Date().toLocaleDateString('it-IT').replace(/\//g, '.')} &middot; Profilo ${escapeHtml(p.name)} ${escapeHtml(p.surname)}${options?.tournamentFilter ? ` &middot; ${escapeHtml(options.tournamentFilter.tournamentName)}` : ''}
                </div>
            </div>
        `;
    }).join('');

    const pageStyles = `
        @page {
            size: A4;
            margin: 10mm 10mm;
        }
        body {
            font-family: 'Manrope', sans-serif;
            font-feature-settings: 'cv11', 'tnum', 'lnum';
            font-size: 10px;
            color: #111;
            margin: 0;
            padding: 0;
        }
        .player-page {
            display: block !important;
            position: relative !important;
            box-sizing: border-box !important;
            width: 100% !important;
            clear: both !important;
            padding: 0 !important;
            margin: 0 !important;
        }
        /* Niente "break-inside: avoid" sulle schede: una scheda più alta di una pagina in iOS blocca
           la generazione dell'anteprima di stampa (AirPrint non si apre). Si spezza dove serve.
           Unico meccanismo di interruzione: una nuova pagina PRIMA di ogni scheda
           successiva alla prima (niente divisori, niente break-after). */
        .player-page + .player-page {
            page-break-before: always !important;
            break-before: page !important;
        }
        @media screen {
            .player-page {
                background: #ffffff;
                max-width: 820px;
                margin: 20px auto 30px auto !important;
                padding: 24px !important;
                border-radius: 8px;
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
                border: 1px solid #e2e8f0;
            }
        }
        @media print {
            html, body {
                width: 100% !important;
                height: auto !important;
                margin: 0 !important;
                padding: 0 !important;
                background: #ffffff !important;
                color: #000000 !important;
            }
            .player-page {
                background: transparent !important;
                box-shadow: none !important;
                border: none !important;
                max-width: none !important;
                margin: 0 !important;
                padding: 0 !important;
            }
        }
        .stats-grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 6px;
            margin: 8px 0;
        }
        .stat-box {
            background: #f0f5ff;
            border: 1px solid #e2e8f0;
            border-radius: 4px;
            padding: 6px;
            text-align: center;
        }
        .stat-value {
            font-size: 16px;
            font-weight: bold;
            color: #1e293b;
        }
        .stat-label {
            font-size: 8px;
            color: #64748b;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        .section-title {
            font-size: 11px;
            font-weight: bold;
            color: #1e3a5f;
            background: #f0f9ff;
            padding: 3px 6px;
            border-radius: 3px;
            margin-bottom: 4px;
            border-left: 3px solid #1e3a6e;
        }
        .mini-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 9px;
        }
        .mini-table th {
            background: #f1f5f9;
            color: #475569;
            padding: 4px 6px;
            line-height: 14px;
            text-align: left;
            font-size: 8px;
            font-weight: bold;
            border-bottom: 1px solid #cbd5e1;
            vertical-align: middle;
            box-sizing: border-box;
        }
        .mini-table td {
            padding: 4px 6px;
            line-height: 14px;
            border-bottom: 1px solid #f1f5f9;
            vertical-align: middle;
            box-sizing: border-box;
        }
        .page-footer {
            margin-top: 8px;
            padding-top: 4px;
            border-top: 1px solid #e2e8f0;
            font-size: 8px;
            color: #94a3b8;
            text-align: center;
        }
    `;

    const docTitle = options?.tournamentFilter
        ? `${options.tournamentFilter.tournamentName} - Profili Giocatori - Padel ELO Manager`
        : 'Profili Giocatori - Padel ELO Manager';
    return openPrintWindow(docTitle, pagesHtml, pageStyles);
};

