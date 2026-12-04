/** Tempo residuo di una sessione breve: avviso a 15 minuti dalla scadenza, poi uscita. */

export const SESSION_WARNING_MS = 15 * 60 * 1000;

export function getSessionClock(expiresAt: string, now: number = Date.now()) {
    const remainingMs = Math.max(0, new Date(expiresAt).getTime() - now);
    return {
        remainingMs,
        expired: remainingMs <= 0,
        warning: remainingMs > 0 && remainingMs <= SESSION_WARNING_MS,
    };
}

/** "1 h 52 min", "12 min", "meno di 1 min", "scaduta" */
export function formatRemaining(ms: number): string {
    if (ms <= 0) return 'scaduta';
    const totalMinutes = Math.floor(ms / 60000);
    if (totalMinutes < 1) return 'meno di 1 min';
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours === 0) return `${minutes} min`;
    return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

/** Orario di scadenza in formato HH:MM (ora locale). */
export function formatExpiryTime(expiresAt: string | Date): string {
    const d = new Date(expiresAt);
    return d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
}
