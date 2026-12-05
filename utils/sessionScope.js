/**
 * Permessi di una "sessione breve": un codice/link temporaneo che può lavorare su UNA sola giornata.
 * Modulo puro (nessun accesso a DB o rete), usato dal middleware del server e dai test.
 * Regola: tutto ciò che non è esplicitamente consentito è negato.
 */

export const SESSION_CODES = Object.freeze({
    INVALID: 'SESSION_INVALID',
    FORBIDDEN: 'SESSION_FORBIDDEN',
    READ_ONLY: 'SESSION_READ_ONLY',
});

const UUID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
const TEAM_TYPE = 'Torneo a Squadre';

const allow = () => ({ allowed: true });
const forbid = (message = 'Operazione non consentita in questa sessione') => ({
    allowed: false, status: 403, code: SESSION_CODES.FORBIDDEN, message,
});
const readOnly = () => ({
    allowed: false, status: 409, code: SESSION_CODES.READ_ONLY,
    message: 'Giornata completata: la sessione è in sola lettura',
});

const sameId = (a, b) => typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase();

const teamPlayersAllowed = (team, playerIds) =>
    Array.isArray(team) && team.length > 0 && team.every(id => typeof id === 'string' && playerIds.has(id));

/**
 * Giocatori ammessi nella giornata: quelli delle sue partite e, per l'Eliminazione Diretta,
 * quelli del tabellone (il primo turno può non avere ancora partite in DB).
 * @param {{ matches?: Array<{team1?: string[], team2?: string[]}>, finalStandings?: any }} input
 * @returns {Set<string>}
 */
export function collectTournamentPlayerIds({ matches = [], finalStandings = null } = {}) {
    const ids = new Set();
    for (const m of matches) {
        [...(m.team1 || []), ...(m.team2 || [])].forEach(id => { if (id) ids.add(String(id)); });
    }
    const visit = (node) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) { node.forEach(visit); return; }
        for (const [key, value] of Object.entries(node)) {
            if (/(^|_)(team1|team2|players|playerIds|team)$/i.test(key) && Array.isArray(value)) {
                // Il tabellone salva coppie di oggetti giocatore ({ id, name, ... }) oppure id
                value.forEach(v => {
                    if (typeof v === 'string' && new RegExp(`^${UUID}$`).test(v)) ids.add(v);
                    else if (v && typeof v === 'object' && typeof v.id === 'string') ids.add(v.id);
                    else visit(v);
                });
            } else if (typeof value === 'object') {
                visit(value);
            }
        }
    };
    visit(finalStandings?.bracket);
    return ids;
}

/**
 * Valuta una richiesta API fatta con un token di sessione breve.
 * @param {{ method: string, path: string, body?: any }} req
 * @param {{
 *   tournamentId: string, tournamentType?: string, isCompleted?: boolean,
 *   teamMatchdayId?: string|null, teamRootId?: string|null,
 *   matchIds?: Set<string>, playerIds?: Set<string>
 * }} ctx
 * @returns {{ allowed: true } | { allowed: false, status: number, code: string, message: string }}
 */
export function evaluateSessionRequest(req, ctx) {
    const method = String(req?.method || '').toUpperCase();
    const path = String(req?.path || '');
    const body = req?.body && typeof req.body === 'object' ? req.body : {};
    const tid = ctx?.tournamentId;
    const completed = !!ctx?.isCompleted;
    const matchIds = ctx?.matchIds || new Set();
    const playerIds = ctx?.playerIds || new Set();
    const isTeamDay = ctx?.tournamentType === TEAM_TYPE;
    let m;

    // Letture sempre consentite
    if (method === 'POST' && path === '/api/auth/verify') return allow();
    if (method === 'GET' && path === '/api/session/data') return allow();

    // Partite della giornata: creazione (fasi successive), mai amichevoli né altre giornate
    if (method === 'POST' && path === '/api/matches') {
        if (isTeamDay || !sameId(body.tournamentId, tid)) return forbid();
        if (!teamPlayersAllowed(body.team1, playerIds) || !teamPlayersAllowed(body.team2, playerIds)) return forbid();
        return completed ? readOnly() : allow();
    }

    // Aggiornamento a gruppi (risultati e Bypass): solo partite e giocatori della giornata
    if (method === 'PUT' && path === '/api/matches') {
        const updates = Array.isArray(body.matchUpdates) ? body.matchUpdates : null;
        if (isTeamDay || !updates || updates.length === 0) return forbid();
        for (const u of updates) {
            if (!u || typeof u.matchId !== 'string' || !matchIds.has(u.matchId)) return forbid();
            if (u.team1 !== undefined && !teamPlayersAllowed(u.team1, playerIds)) return forbid();
            if (u.team2 !== undefined && !teamPlayersAllowed(u.team2, playerIds)) return forbid();
        }
        return completed ? readOnly() : allow();
    }

    if (method === 'PUT' && path === '/api/tournaments/mexican-progress') {
        if (!sameId(body.tournamentId, tid)) return forbid();
        const updates = Array.isArray(body.updates) ? body.updates : [];
        const newMatches = Array.isArray(body.newMatches) ? body.newMatches : [];
        if (updates.some(u => !u || !matchIds.has(u.matchId))) return forbid();
        if (newMatches.some(nm => !teamPlayersAllowed(nm?.team1, playerIds) || !teamPlayersAllowed(nm?.team2, playerIds))) return forbid();
        return completed ? readOnly() : allow();
    }

    // Torneo Personale in corso: le partite esistenti devono essere della giornata, i giocatori pure
    if (method === 'PUT' && path === '/api/tournaments/custom-progress') {
        if (isTeamDay || !sameId(body.tournamentId, tid)) return forbid();
        const list = Array.isArray(body.matches) ? body.matches : null;
        if (!list || list.length === 0) return forbid();
        for (const cm of list) {
            if (!cm || !teamPlayersAllowed(cm.team1, playerIds) || !teamPlayersAllowed(cm.team2, playerIds)) return forbid();
        }
        return completed ? readOnly() : allow();
    }

    if (method === 'PUT' && path === '/api/tournaments/complete') {
        if (isTeamDay || !sameId(body.tournamentId, tid)) return forbid();
        return completed ? readOnly() : allow();
    }

    // Serve quando si modificano i box dopo aver generato le fasi (giornata non ancora completata)
    if (method === 'POST' && path === '/api/tournaments/cascade-reset') {
        if (isTeamDay || !sameId(body.tournamentId, tid)) return forbid();
        const phaseIds = Array.isArray(body.phaseMatchIds) ? body.phaseMatchIds : [];
        if (phaseIds.some(id => !matchIds.has(id))) return forbid();
        return completed ? readOnly() : allow();
    }

    // Torneo a Squadre: solo la giornata concessa e le letture del suo torneo
    if (method === 'GET' && (m = path.match(new RegExp(`^/api/team-tournament-matchdays/by-tournament/(${UUID})$`)))) {
        return isTeamDay && sameId(m[1], tid) ? allow() : forbid();
    }
    if (method === 'GET' && (m = path.match(new RegExp(`^/api/team-tournaments/(${UUID})/(config|teams|fixtures|matchdays)$`)))) {
        return isTeamDay && ctx?.teamRootId && sameId(m[1], ctx.teamRootId) ? allow() : forbid();
    }
    if (method === 'PUT' && (m = path.match(new RegExp(`^/api/team-tournament-matchdays/(${UUID})/results$`)))) {
        if (!isTeamDay || !ctx?.teamMatchdayId || !sameId(m[1], ctx.teamMatchdayId)) return forbid();
        return completed ? readOnly() : allow();
    }

    return forbid();
}
