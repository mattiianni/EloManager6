export const SESSION_CODES: {
    readonly INVALID: 'SESSION_INVALID';
    readonly FORBIDDEN: 'SESSION_FORBIDDEN';
    readonly READ_ONLY: 'SESSION_READ_ONLY';
};

export interface SessionScopeContext {
    tournamentId: string;
    tournamentType?: string;
    isCompleted?: boolean;
    teamMatchdayId?: string | null;
    teamRootId?: string | null;
    matchIds?: Set<string>;
    playerIds?: Set<string>;
}

export type SessionDecision =
    | { allowed: true }
    | { allowed: false; status: number; code: string; message: string };

export function collectTournamentPlayerIds(input?: {
    matches?: Array<{ team1?: string[]; team2?: string[] }>;
    finalStandings?: any;
}): Set<string>;

export function evaluateSessionRequest(
    req: { method: string; path: string; body?: any },
    ctx: SessionScopeContext
): SessionDecision;
