/**
 * Token della "sessione breve" lato client.
 * Il token di sessione vive in sessionStorage (una scheda), quello normale in localStorage:
 * aprire un link di sessione non cancella mai il login normale dell'utente.
 */

export const WORKSPACE_TOKEN_KEY = 'padel_elo_token';
export const SESSION_TOKEN_KEY = 'padel_elo_session_token';
export const SESSION_META_KEY = 'padel_elo_session_meta';
export const SESSION_LINK_PENDING_KEY = 'padel_elo_session_link_pending';
export const SESSION_HASH_PARAM = 'sessione';

export interface SessionMeta {
    id: string;
    tournamentId: string;
    expiresAt: string;
    readOnly?: boolean;
}

type StoreLike = Pick<Storage, 'getItem' | 'removeItem'>;

const safeGet = (store: StoreLike | null | undefined, key: string): string | null => {
    try { return store ? store.getItem(key) : null; } catch { return null; }
};
const safeRemove = (store: StoreLike | null | undefined, key: string) => {
    try { store?.removeItem(key); } catch { /* storage non disponibile */ }
};

export function readSessionMeta(store: StoreLike | null | undefined): SessionMeta | null {
    const raw = safeGet(store, SESSION_META_KEY);
    if (!raw) return null;
    try {
        const meta = JSON.parse(raw);
        return meta && typeof meta.expiresAt === 'string' && typeof meta.tournamentId === 'string' ? meta : null;
    } catch {
        return null;
    }
}

/**
 * Token da usare per le chiamate API: quello di sessione se presente e non scaduto,
 * altrimenti quello normale. Un token di sessione scaduto viene rimosso.
 */
export function selectActiveToken(
    sessionStore: StoreLike | null | undefined,
    localStore: StoreLike | null | undefined,
    now: number = Date.now()
): { token: string | null; scope: 'session' | 'workspace' | null } {
    const sessionToken = safeGet(sessionStore, SESSION_TOKEN_KEY);
    if (sessionToken) {
        const meta = readSessionMeta(sessionStore);
        if (meta && new Date(meta.expiresAt).getTime() > now) {
            return { token: sessionToken, scope: 'session' };
        }
        clearSessionStorage(sessionStore);
    }
    const workspaceToken = safeGet(localStore, WORKSPACE_TOKEN_KEY);
    return workspaceToken ? { token: workspaceToken, scope: 'workspace' } : { token: null, scope: null };
}

export function clearSessionStorage(store: StoreLike | null | undefined) {
    safeRemove(store, SESSION_TOKEN_KEY);
    safeRemove(store, SESSION_META_KEY);
}

/** Estrae il token dal frammento del link (`#sessione=<token>`). Il frammento non arriva mai al server. */
export function parseSessionHash(hash: string | null | undefined): string | null {
    if (!hash) return null;
    const params = new URLSearchParams(hash.replace(/^#/, ''));
    const token = params.get(SESSION_HASH_PARAM);
    return token && token.length >= 20 && token.length <= 200 ? token : null;
}

export function buildSessionLink(origin: string, token: string): string {
    return `${origin.replace(/\/+$/, '')}/#${SESSION_HASH_PARAM}=${encodeURIComponent(token)}`;
}
