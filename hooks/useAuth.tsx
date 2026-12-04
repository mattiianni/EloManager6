
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
    SESSION_LINK_PENDING_KEY, SESSION_META_KEY, SESSION_TOKEN_KEY, SessionMeta,
    clearSessionStorage, parseSessionHash, readSessionMeta, selectActiveToken,
} from '../utils/sessionToken.ts';

interface AuthState {
    isAuthenticated: boolean;
    isLoading: boolean;
    workspace: { id: string; name: string } | null;
    isAdmin: boolean;
    token: string | null;
    /** 'session' = sessione breve su una sola giornata; 'workspace' = accesso normale */
    scope: 'workspace' | 'session' | null;
    session: SessionMeta | null;
    /** Messaggio da mostrare nella schermata del codice (es. sessione scaduta o revocata) */
    notice: string | null;
    login: (code: string) => Promise<{ success: boolean; error?: string }>;
    logout: (notice?: string) => void;
    /** Ricontrolla sul server il token attivo (es. al ritorno in primo piano). */
    refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

const TOKEN_KEY = 'padel_elo_token';
const WORKSPACE_KEY = 'padel_elo_workspace';

const ssSet = (key: string, value: string) => { try { sessionStorage.setItem(key, value); } catch { /* storage non disponibile */ } };
const ssGet = (key: string) => { try { return sessionStorage.getItem(key); } catch { return null; } };
const ssRemove = (key: string) => { try { sessionStorage.removeItem(key); } catch { /* storage non disponibile */ } };
const sessionStore = (): Storage | null => { try { return sessionStorage; } catch { return null; } };

export const SESSION_ENDED_NOTICE = 'La sessione breve è scaduta o è stata revocata.';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [workspace, setWorkspace] = useState<{ id: string; name: string } | null>(null);
    const [isAdmin, setIsAdmin] = useState(false);
    const [token, setToken] = useState<string | null>(null);
    const [scope, setScope] = useState<'workspace' | 'session' | null>(null);
    const [session, setSession] = useState<SessionMeta | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const bootstrapped = useRef(false);

    const resetState = () => {
        setToken(null);
        setWorkspace(null);
        setIsAdmin(false);
        setScope(null);
        setSession(null);
        setIsAuthenticated(false);
    };

    const applySession = (data: any, sessionToken: string) => {
        const meta: SessionMeta = {
            id: data.session.id,
            tournamentId: data.session.tournamentId,
            expiresAt: data.session.expiresAt,
            readOnly: !!data.session.readOnly,
        };
        ssSet(SESSION_TOKEN_KEY, sessionToken);
        ssSet(SESSION_META_KEY, JSON.stringify(meta));
        setToken(sessionToken);
        setWorkspace(data.workspace);
        setIsAdmin(false);
        setScope('session');
        setSession(meta);
        setNotice(null);
        setIsAuthenticated(true);
    };

    /** Verifica un token sul server; restituisce true se valido. */
    const verifyToken = async (tokenToVerify: string, kind: 'workspace' | 'session'): Promise<boolean> =>
        (await checkToken(tokenToVerify, kind)) === 'ok';

    /**
     * 'ok' = valido; 'invalid' = rifiutato dal server (token cancellato); 'network' = rete assente o errore
     * temporaneo del server: per la sessione breve il token resta (in campo la copertura può mancare).
     */
    const checkToken = async (tokenToVerify: string, kind: 'workspace' | 'session'): Promise<'ok' | 'invalid' | 'network'> => {
        try {
            const response = await fetch('/api/auth/verify', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${tokenToVerify}`
                }
            });

            if (response.ok) {
                const data = await response.json();
                if (kind === 'session' && data.scope === 'session' && data.session) {
                    applySession(data, tokenToVerify);
                    return 'ok';
                }
                if (kind === 'workspace' && data.scope !== 'session') {
                    setToken(tokenToVerify);
                    setWorkspace(data.workspace);
                    setIsAdmin(data.isAdmin);
                    setScope('workspace');
                    setSession(null);
                    setIsAuthenticated(true);
                    return 'ok';
                }
            } else if (kind === 'session' && response.status >= 500) {
                return 'network';
            }
            // Token scaduto, revocato o non valido
            if (kind === 'session') {
                clearSessionStorage(sessionStore());
            } else {
                localStorage.removeItem(TOKEN_KEY);
                localStorage.removeItem(WORKSPACE_KEY);
            }
            return 'invalid';
        } catch (error) {
            console.error('Token verification failed:', error);
            if (kind === 'session') return 'network';
            localStorage.removeItem(TOKEN_KEY);
            localStorage.removeItem(WORKSPACE_KEY);
            return 'invalid';
        }
    };

    /** Login normale (se c'è) dopo l'uscita da una sessione breve, altrimenti schermata del codice. */
    const fallbackToWorkspace = async () => {
        const savedToken = localStorage.getItem(TOKEN_KEY);
        if (savedToken && await verifyToken(savedToken, 'workspace')) return;
        resetState();
    };

    const enterWithLink = async (linkToken: string): Promise<boolean> => {
        try {
            const response = await fetch('/api/auth/session-link', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token: linkToken }),
            });
            const data = await response.json().catch(() => ({}));
            if (response.ok && data.scope === 'session' && data.token) {
                applySession(data, data.token);
                return true;
            }
            setNotice(data.message || 'Link della sessione non valido o scaduto.');
            return false;
        } catch {
            setNotice('Errore di connessione al server.');
            return false;
        }
    };

    // Avvio: link di sessione nel frammento → sessione salvata nella scheda → login normale
    useEffect(() => {
        if (bootstrapped.current) return; // StrictMode: una sola esecuzione
        bootstrapped.current = true;
        (async () => {
            try {
                const fromHash = parseSessionHash(window.location.hash);
                if (fromHash) {
                    // Il token resta "in attesa" finché non c'è un esito (la pagina può ricaricarsi per un aggiornamento)
                    ssSet(SESSION_LINK_PENDING_KEY, fromHash);
                    window.history.replaceState(null, '', window.location.pathname + window.location.search);
                }
                const pendingLink = fromHash || ssGet(SESSION_LINK_PENDING_KEY);
                if (pendingLink) {
                    const ok = await enterWithLink(pendingLink);
                    ssRemove(SESSION_LINK_PENDING_KEY);
                    if (ok) return;
                }

                const active = selectActiveToken(sessionStore(), localStorage);
                if (active.scope === 'session' && active.token) {
                    const result = await checkToken(active.token, 'session');
                    if (result === 'ok') return;
                    setNotice(result === 'network' ? 'Connessione assente: riprova appena torna la rete.' : SESSION_ENDED_NOTICE);
                    if (result === 'network') return;
                }
                const savedToken = localStorage.getItem(TOKEN_KEY);
                if (savedToken) await verifyToken(savedToken, 'workspace');
            } finally {
                setIsLoading(false);
            }
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const login = useCallback(async (code: string): Promise<{ success: boolean; error?: string }> => {
        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code })
            });

            const data = await response.json();

            if (response.ok) {
                if (data.scope === 'session' && data.session) {
                    // Codice di una sessione breve: token solo in questa scheda
                    applySession(data, data.token);
                    return { success: true };
                }
                localStorage.setItem(TOKEN_KEY, data.token);
                localStorage.setItem(WORKSPACE_KEY, JSON.stringify(data.workspace));
                setToken(data.token);
                setWorkspace(data.workspace);
                setIsAdmin(data.isAdmin);
                setScope('workspace');
                setSession(null);
                setNotice(null);
                setIsAuthenticated(true);
                return { success: true };
            } else {
                return { success: false, error: data.message || 'Codice non valido' };
            }
        } catch (error) {
            return { success: false, error: 'Errore di connessione al server' };
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const logout = useCallback((message?: string) => {
        if (scope === 'session') {
            // Uscita dalla sessione breve: si toglie solo il token di questa scheda
            clearSessionStorage(sessionStore());
            setNotice(message || null);
            setIsLoading(true);
            fallbackToWorkspace().finally(() => setIsLoading(false));
            return;
        }
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(WORKSPACE_KEY);
        setNotice(message || null);
        resetState();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [scope]);

    const refreshSession = useCallback(async () => {
        if (scope !== 'session' || !token) return;
        // Solo un rifiuto del server chiude la sessione; la rete assente no (i punteggi aperti restano)
        const result = await checkToken(token, 'session');
        if (result === 'invalid') {
            setNotice(SESSION_ENDED_NOTICE);
            setIsLoading(true);
            await fallbackToWorkspace();
            setIsLoading(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [scope, token]);

    // Listen for auth expiration events from API calls
    useEffect(() => {
        const handleExpired = () => logout(scope === 'session' ? SESSION_ENDED_NOTICE : undefined);
        window.addEventListener('auth:expired', handleExpired);
        return () => window.removeEventListener('auth:expired', handleExpired);
    }, [logout, scope]);

    // Listen for cross-tab storage changes (logout or login in another tab)
    useEffect(() => {
        const handleStorageChange = (e: StorageEvent) => {
            // In una sessione breve questa scheda non segue il login normale delle altre schede
            if (scope === 'session') return;
            if (e.key === TOKEN_KEY) {
                if (!e.newValue) {
                    logout();
                } else if (e.newValue !== token) {
                    verifyToken(e.newValue, 'workspace');
                }
            }
        };
        window.addEventListener('storage', handleStorageChange);
        return () => window.removeEventListener('storage', handleStorageChange);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [logout, token, scope]);

    return (
        <AuthContext.Provider value={{
            isAuthenticated,
            isLoading,
            workspace,
            isAdmin,
            token,
            scope,
            session,
            notice,
            login,
            logout,
            refreshSession,
        }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = (): AuthState => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

// Helper to get current token for API calls (la sessione breve valida ha la precedenza)
export function getAuthToken(): string | null {
    return selectActiveToken(sessionStore(), localStorage).token;
}

export { readSessionMeta };
