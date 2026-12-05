# Piano — Tornei Archiviati e Tornei Chiusi

**Stato: implementato il 05/12/2026** (Archiviati e Chiusi insieme). Varianti decise dall'utente durante la
verifica: riga "Gestione torneo" per ogni torneo; intestazioni delle tre sezioni nello stile di "Tornei Attivi";
Archivia e Chiudi affiancati come pulsanti pieni. Endpoint reale: `PUT /api/tournaments/lifecycle { tournamentIds, state }`.

Richiesta di Mattia Ianniello del 05/12/2026. Da fare dopo il lavoro sul Torneo Personale. Nessun codice scritto.

## Obiettivo
In `Tornei` oggi c'è solo **Tornei Attivi**. Si aggiungono:
1. **Tornei Archiviati** (prima fase): tornei senza partite da oltre 2 mesi, o archiviati a mano. Sezione chiusa di
   default, si apre con la solita freccetta. Un torneo archiviato si apre e funziona come gli altri; quando gli si
   aggiunge una nuova giornata torna da solo in **Tornei Attivi**.
2. **Tornei Chiusi** (seconda fase, da ricordare all'utente): tornei vecchi che non si riapriranno più.
3. Pulsante **Archivia/Chiudi Torneo** → popup "Vuoi archiviare il torneo, per riprenderlo successivamente, oppure vuoi
   chiudere il torneo definitivamente?" con tre pulsanti uno sotto l'altro: **ARCHIVIA**, **CHIUDI**, **ANNULLA**.

## Come funziona oggi (codice)
- `pages/TournamentsPage.tsx`: i tornei sono raggruppati per serie (`giornataName || name`; Torneo a Squadre per
  `teamTournamentRootId`), ordinati per data dell'ultima giornata; titolo "Tornei Attivi" (riga ~616); ogni gruppo ha
  la freccetta (`expandedNames`) e "+ Inserisci Giornata".
- Nessun campo "archiviato/chiuso" in DB (`tournaments`).

## Approccio
### A. Archiviazione automatica (nessuna modifica al DB)
- Funzione pura `utils/tournamentArchive.ts` → `classifyTournamentGroups(groups, matches, today)`:
  data di riferimento del gruppo = partita più recente (fallback: data dell'ultima giornata). Più di 60 giorni fa →
  **Archiviati**, altrimenti **Attivi**. Nuova giornata con data recente → torna Attivo da sola.
- `TournamentsPage`: due elenchi con lo stesso rendering di oggi (nessun cambio grafico ai gruppi); sotto "Tornei
  Attivi" una intestazione **Tornei Archiviati (N)** con freccetta, chiusa di default (stato locale, non ricordato).
- La scheda "Nuova Giornata" del lanciatore continua a elencare anche i tornei archiviati (vedi domande).

### B. Archiviazione manuale e Chiusura (richiede il pulsante e una colonna in DB)
- Migrazione: `tournaments.lifecycle_state TEXT NULL` (`'archived' | 'closed'`), scritta su tutte le giornate della
  serie; endpoint `PUT /api/tournaments/series-state { groupKey, state }` (+ regola in `utils/sessionScope.js`: negato
  alla sessione breve).
- Archiviato a mano: resta archiviato anche se recente; una nuova giornata (`bulk-matches` sulla stessa serie) azzera lo
  stato → torna Attivo.
- **Chiuso**: sezione **Tornei Chiusi (N)** chiusa di default, sotto gli Archiviati; il torneo si consulta e si stampa
  ma non si modifica (niente "+ Inserisci Giornata", matita, "In Corso").
- Popup con `HIGAlert`/`HIGSheet` esistenti, testi esatti richiesti, pulsanti impilati ARCHIVIA / CHIUDI / ANNULLA.

## Test e verifica
- vitest: classificazione 59/60/61 giorni, gruppo senza partite, nuova giornata → Attivo, Torneo a Squadre, stato
  manuale che vince sulla data, chiuso mai attivo.
- Dal vivo in workspace usa-e-getta (date di partite vecchie create via API), poi cancellazione del workspace.
- CHANGELOG, QA_CHECKLIST, docs/ISTRUZIONI_USO.md.

## Decisioni dell'utente (05/12/2026)
- **Pulsante**: nella riga sotto "Gestione torneo" (oggi Modifica, Stampa, Cancella) si aggiunge **prima** di Modifica
  una pill arancione **CHIUDI TORNEO** che apre il popup ARCHIVIA / CHIUDI / ANNULLA:
  `[CHIUDI TORNEO] [MODIFICA] [STAMPA] [CANCELLA]`.
- Un torneo **in corso** vecchio di 2 mesi va negli Archiviati (conta solo la data dell'ultima partita).
- I **Tornei a Squadre** seguono la stessa regola dei 2 mesi.
- Un torneo **Chiuso** non si riapre mai (solo consultazione e stampa).

## Da confermare all'avvio
- La card "Gestione torneo" con Modifica/Stampa/Cancella esiste oggi solo nel **Torneo a Squadre**
  (`TournamentsPage.tsx` ~690-730). Per gli altri tornei (Multi Giornata, Torneo Singolo, Torneo Personale) la riga
  Modifica/Stampa/Cancella è per singola giornata: chiedere dove mettere lì la pill CHIUDI TORNEO (proposta: nella riga
  del titolo del torneo, accanto a "+ Inserisci Giornata", visibile a gruppo aperto).
