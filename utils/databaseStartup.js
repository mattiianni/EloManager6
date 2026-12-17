// Un solo controllo per processo, condiviso anche dalle prime richieste concorrenti.
// Aggiornare questa verifica quando si introduce una nuova migrazione.
export async function schemaIsCurrent(sql) {
    try {
        const [row] = await sql`
            SELECT EXISTS (SELECT 1 FROM workspaces) AND NOT EXISTS (
                SELECT 1 FROM (VALUES
                    ('players', ARRAY['id', 'is_deleted', 'workspace_id']),
                    ('tournaments', ARRAY['id', 'status', 'americano_fields', 'americano_scoring_type', 'final_standings', 'playoffs_customized', 'lifecycle_state', 'giornata_name', 'num_gironi', 'playoff_type', 'team_tournament_root_id', 'round_robin_playoff_type', 'round_robin_fields', 'round_robin_home_away', 'gironi_playoff_type', 'idempotency_key', 'custom_flow_config', 'player_mode', 'num_campi', 'workspace_id', 'parent_tournament_name', 'day_label']),
                    ('matches', ARRAY['id', 'created_at', 'round_number', 'group_number', 'phase', 'workspace_id']),
                    ('elo_history', ARRAY['id', 'source_label', 'workspace_id']),
                    ('workspaces', ARRAY['id']),
                    ('access_codes', ARRAY['id', 'code_plain']),
                    ('audit_logs', ARRAY['id']),
                    ('team_tournament_configs', ARRAY['id', 'format', 'round_robin_final_phase', 'matches_per_day', 'scoring_type', 'config_completed', 'schedule_json']),
                    ('team_tournament_teams', ARRAY['id', 'players', 'is_seeded']),
                    ('team_tournament_matchdays', ARRAY['id', 'phase']),
                    ('team_tournament_matchday_matches', ARRAY['id', 'cancelled']),
                    ('team_tournament_fixtures', ARRAY['id', 'winner_team_number', 'loser_team_number', 'is_bye']),
                    ('short_sessions', ARRAY['id'])
                ) AS required(tbl, cols)
                CROSS JOIN LATERAL unnest(required.cols) AS expected(col)
                WHERE NOT EXISTS (
                    SELECT 1 FROM pg_attribute
                    WHERE attrelid = to_regclass(required.tbl)
                      AND attname = expected.col AND NOT attisdropped
                )
            ) AS ready
        `;
        return row.ready;
    } catch (error) {
        // La tabella workspaces non esiste ancora su un database nuovo.
        if (error.code === '42P01') return false;
        throw error;
    }
}

export function createDatabaseStartup(sql, migrate) {
    let pending;
    async function initialize() {
        if (await schemaIsCurrent(sql)) return;
        await migrate();
        if (!await schemaIsCurrent(sql)) throw new Error('Database schema incomplete after migration');
    }
    return () => {
        if (!pending) {
            pending = initialize().catch(error => {
                pending = undefined;
                throw error;
            });
        }
        return pending;
    };
}
