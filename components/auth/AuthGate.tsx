
import React, { Suspense, lazy } from 'react';
import { useAuth } from '../../hooks/useAuth.tsx';
import SplashScreen from './SplashScreen.tsx';
import App from '../../App.tsx';

// Caricata solo per chi entra con una sessione breve
const ShortSessionApp = lazy(() => import('../session/ShortSessionApp.tsx').catch((error) => {
    // Dopo un nuovo rilascio la pagina in cache può chiedere un file che non esiste più: si ricarica una volta
    const key = 'padel_elo_session_chunk_reload';
    let reloaded = false;
    try { reloaded = sessionStorage.getItem(key) === '1'; sessionStorage.setItem(key, '1'); } catch { /* storage non disponibile */ }
    if (!reloaded) window.location.reload();
    throw error;
}));

const AuthGate: React.FC = () => {
    const { isAuthenticated, isLoading, scope } = useAuth();

    // Show loading screen while verifying token
    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900">
                <div className="flex flex-col items-center space-y-4">
                    <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center">
                        <svg className="animate-spin h-8 w-8 text-white" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                    </div>
                    <p className="text-white/70 text-sm">Verifica accesso...</p>
                </div>
            </div>
        );
    }

    // Show splash screen if not authenticated
    if (!isAuthenticated) {
        return <SplashScreen />;
    }

    // Sessione breve: solo la giornata concessa, nessun'altra parte dell'app
    if (scope === 'session') {
        return (
            <Suspense fallback={<div className="min-h-screen bg-app" />}>
                <ShortSessionApp />
            </Suspense>
        );
    }

    // Show main app if authenticated
    return <App />;
};

export default AuthGate;
