import { Match, Tournament, Player, TournamentType } from '../../types';
import { TournamentEngine, PlayoffGenerationResult, ResumeStateResult } from '../types';
import { calculateAllBoxStandings, createFinalsMatches as createBeatBoxFinalsMatches, groupMatchesByPlayerSets, resolveBeatBoxPlayoffType } from '../../services/beatTheBoxService';

export const calculateBeatBoxStandings = (
    matches: Match[],
    tournament: Tournament,
    getPlayerById: (id: string) => Player | undefined
) => {
    const { boxes, phaseMatches } = groupMatchesByPlayerSets(matches);
    const boxMatchesAll = Array.from(boxes.values()).flat();

    const boxesData: { boxNumber: number; players: Player[]; matches: Match[] }[] = [];
    boxes.forEach((boxMatches, boxNum) => {
        const allPlayers = new Set<string>();
        boxMatches.forEach(m => {
            m.team1.forEach(id => allPlayers.add(id));
            m.team2.forEach(id => allPlayers.add(id));
        });
        boxesData.push({
            boxNumber: boxNum,
            players: Array.from(allPlayers).map(id => getPlayerById(id)!).filter(Boolean),
            matches: boxMatches
        });
    });

    return calculateAllBoxStandings(boxMatchesAll, boxesData);
};

export const BeatTheBoxEngine: TournamentEngine = {
    type: TournamentType.BeatTheBox,
    calculateStandings: calculateBeatBoxStandings,
    generatePlayoffs: (standings: any[], tournament: Tournament, currentPhase?: string, sfResults?: any): PlayoffGenerationResult => {
        const numBoxes = standings.length;
        const playoffType = resolveBeatBoxPlayoffType(tournament.playoffType, numBoxes);
        const { semifinals, finals } = createBeatBoxFinalsMatches(numBoxes, standings, tournament.date, sfResults, playoffType);
        const semiMatches: Match[] = (semifinals || []).map((m, i) => ({ ...m, id: `temp-sf-${i}`, tournamentId: tournament.id } as Match));
        const finalMatchesList: Match[] = (finals || []).map((m, i) => ({ ...m, id: `temp-final-${i}`, tournamentId: tournament.id } as Match));
        return {
            semifinals: semiMatches,
            finals: finalMatchesList,
            matchesToSave: [...semiMatches, ...finalMatchesList]
        };
    },
    resumeState: (matches: Match[], tournament: Tournament, getPlayerById: (id: string) => Player | undefined): ResumeStateResult => {
        const standings = calculateBeatBoxStandings(matches, tournament, getPlayerById);
        const semifinalMatches = matches.filter(m => m.phase === 'semifinal');
        const BTB_FINAL_PHASES = ['final_1_2', 'final_3_4', 'consolation', 'consolation_final'];
        const finalMatches = matches.filter(m => m.phase && BTB_FINAL_PHASES.includes(m.phase));

        const isMatchDone = (m: Match) => !!m.winner && m.sets && m.sets.length > 0 && !(m.sets.length === 1 && Number(m.sets[0].team1 || 0) === 0 && Number(m.sets[0].team2 || 0) === 0);

        if (semifinalMatches.length > 0) {
            const allSemisDone = semifinalMatches.every(isMatchDone);
            if (allSemisDone) {
                return { activePhase: 'finals', quarterfinalMatches: [], semifinalMatches, finalMatches, standings };
            }
            return { activePhase: 'semifinals', quarterfinalMatches: [], semifinalMatches, finalMatches, standings };
        }

        if (finalMatches.length > 0) {
            const allFinalsDone = finalMatches.every(isMatchDone);
            if (allFinalsDone && tournament.status === 'completed') {
                return { activePhase: 'completed', quarterfinalMatches: [], semifinalMatches, finalMatches, standings };
            }
            return { activePhase: 'finals', quarterfinalMatches: [], semifinalMatches, finalMatches, standings };
        }

        return { activePhase: 'round_robin', quarterfinalMatches: [], semifinalMatches: [], finalMatches: [], standings };
    },
    validateMatch: (match: Match) => {
        if (!match.sets || match.sets.length === 0) return { isValid: false, error: 'Punteggio mancante' };
        return { isValid: true };
    }
};
