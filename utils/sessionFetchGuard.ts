/**
 * Guardia delle chiamate API in una sessione breve.
 * Molte schermate usano `fetch` direttamente (non `apiRequest`), quindi un 401 non farebbe uscire
 * l'utente. Installata SOLO dalla schermata di sessione: 401 → uscita; 403/409 di sessione → avviso.
 */

export type SessionResponseKind = 'expired' | 'read_only' | 'forbidden' | null;

const PUBLIC_AUTH_PATHS = ['/api/auth/login', '/api/auth/session-link'];

const pathOf = (url: string): string => {
    try {
        return new URL(url, 'http://localhost').pathname;
    } catch {
        return url;
    }
};

/**
 * `hadAuth`: la richiesta portava le credenziali. Solo un rifiuto di una richiesta autenticata indica
 * una sessione scaduta o revocata (es. index.html inoltra i log della console senza credenziali: il suo 401 non conta).
 */
export function classifySessionResponse(url: string, status: number, code?: string | null, hadAuth = true): SessionResponseKind {
    const path = pathOf(url);
    if (!hadAuth || !path.startsWith('/api/') || PUBLIC_AUTH_PATHS.includes(path)) return null;
    if (status === 401) return 'expired';
    if (status === 409 && code === 'SESSION_READ_ONLY') return 'read_only';
    if (status === 403 && code === 'SESSION_FORBIDDEN') return 'forbidden';
    return null;
}

export const SESSION_DENIED_EVENT = 'session:denied';

/** La richiesta porta l'intestazione Authorization? (oggetto, Headers, array o Request) */
export function requestHasAuthorization(input: RequestInfo | URL, init?: RequestInit): boolean {
    const headers: any = init?.headers ?? (typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined);
    if (!headers) return false;
    if (typeof Headers !== 'undefined' && headers instanceof Headers) return headers.has('Authorization');
    if (Array.isArray(headers)) return headers.some(([k]) => String(k).toLowerCase() === 'authorization');
    return Object.keys(headers).some(k => k.toLowerCase() === 'authorization' && !!headers[k]);
}

/** Avvolge window.fetch; restituisce la funzione che lo ripristina. */
export function installSessionFetchGuard(): () => void {
    const originalFetch = window.fetch;
    const guarded: typeof window.fetch = async (input, init) => {
        const response = await originalFetch(input, init);
        const url = typeof input === 'string' ? input : (input instanceof URL ? input.href : input.url);
        const hadAuth = requestHasAuthorization(input, init);
        let code: string | null = null;
        let message: string | null = null;
        if (response.status === 403 || response.status === 409) {
            try {
                const body = await response.clone().json();
                code = body?.code || null;
                message = body?.message || null;
            } catch { /* risposta non JSON */ }
        }
        const kind = classifySessionResponse(url, response.status, code, hadAuth);
        if (kind === 'expired') {
            window.dispatchEvent(new Event('auth:expired'));
        } else if (kind) {
            window.dispatchEvent(new CustomEvent(SESSION_DENIED_EVENT, { detail: { kind, message } }));
        }
        return response;
    };
    window.fetch = guarded;
    return () => {
        if (window.fetch === guarded) window.fetch = originalFetch;
    };
}
