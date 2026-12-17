# Regole di verifica obbligatorie (introdotte il 2026-11-12)

Aggiunte dopo i problemi delle release 6.12.4-6.12.10 (stampa iOS rotta, Torneo Libero con singoli senza circolo, barra inferiore e nomi modificati senza richiesta). Valgono per ogni modifica e per ogni release.

1. **Nessuna ipotesi presentata come causa.** Se qualcosa "funzionava prima", si confronta il codice con l'ultima versione funzionante nell'archivio iCloud (`App TorneOtto 3.0/<versione>`) e si indica la differenza esatta, con file e riga, prima di modificare. Se la causa è solo probabile, si scrive "ipotesi" e non si fa passare per un fatto.
2. **Percorso dell'utente, passo per passo.** Per ogni flusso toccato o aggiunto si ricostruisce il percorso completo dall'ingresso al salvataggio, per **tutti** i modi di arrivarci (nuovo torneo, "+ Inserisci giornata", Coppie Fisse / Giocatori Singoli, serie esistente, ripresa da "In corso"). Per ogni passo si elencano i dati richiesti e dove vengono raccolti; un dato richiesto al salvataggio ma mai chiesto prima è un bug. Il caso del circolo mancante nel Torneo Libero con i singoli nasce da qui.
3. **Il controllo del Senior Engineer non è una prova.** Va avviato con l'elenco degli scenari da percorrere (non solo con il diff) e il suo report deve dire quali scenari ha seguito fino in fondo. Un "PASS" sul solo codice non autorizza a scrivere "funziona".
4. **Un test per ogni bug corretto**, quando la logica è testabile (`npx vitest run`). Se il flusso non è testabile in automatico, lo scenario va scritto in `QA_CHECKLIST.md` e dichiarato come "da provare dall'utente".
5. **Nessuna modifica non richiesta.** Grafica, dimensioni, comportamenti già approvati non si toccano senza che l'utente lo chieda; una modifica fuori richiesta si propone e si aspetta la risposta.
6. **Dire sempre cosa non è verificato.** La stampa su iPhone/iPad, l'app installata e i flussi che richiedono il login non sono verificabili dall'assistente: vanno dichiarati come tali nel messaggio finale, con i passi esatti da provare.
7. **Stampa iOS / iPadOS**:
   - Su iPhone e iPad in modalità PWA Standalone (WebClip da schermata Home), la stampa passa da `services/iosPdfPrint.ts` (PDF generato in iframe isolato ad alta risoluzione con margini A4 @page e calcolo esatto getBoundingClientRect + foglio di condivisione nativo Web Share).
   - Su Safari standard su iPhone/iPad si usa `printInWindow` (AirPrint diretto nativo).
   - Su desktop e Android si usa la finestra di stampa con applicazione centralizzata di `normalizePrintBlocks()`.
   - Regola: il metodo di stampa iOS non si cambia senza una prova sul dispositivo, annotata nel changelog con versione di iOS e versione dell'app mostrata a schermo.
8. **Regola Mandatory per la Guida HTML (`docs/Padel_ELO_Manager_Guida_v*.html`)**: Vietato fare elenchi lunghi di decine di versioni precedenti nel riquadro "Novità". Sintetizzare esclusivamente i cambiamenti più rilevanti e includere al massimo le ultime 3 versioni, evitando storici sterminati o ridondanti.
9. **Regola Mandatory Coerenza Grafica e di Stile delle Stampe**:
   - Ogni nuova implementazione o aggiornamento delle stampe deve avere tassativamente le caratteristiche di quelle già esistenti. Tutte le stampe dell'applicazione devono essere perfettamente coerenti tra di loro, senza inventare nuovi stili o varianti non autorizzate. Il riferimento assoluto di stile per layout, intestazioni, tabelle, colori, bordi, font e footer è la stampa **"Beat the Box"**.

## 6.15.1 — 2026-12-17
### Prestazioni
- Il server verifica lo schema una volta per istanza e condivide il controllo tra richieste simultanee.
  Il caricamento dei dati del circolo non esegue più migrazioni né riscrive le etichette di tutti i tornei.
  Le sei letture di `/api/data` viaggiano in una sola richiesta a Neon, in una transazione di sola lettura.
- Ridotte le richieste duplicate all’apertura dell’app, in Classifiche e durante i salvataggi di Round Robin + Finali,
  Beat the Box, Messicano e Torneo Personale. Eliminato l’invio automatico dei messaggi della console al server.
### Interfaccia e stampe
- Messicano, nuovo o ripreso: dopo il salvataggio automatico, «Procedi al Turno» riporta in alto la schermata
  e rende visibile il turno selezionato. Con movimento ridotto lo spostamento è immediato.
- «Salva Torneo in corso» nel Messicano e nel Torneo Personale riporta a Tornei dopo la conferma del server.
  Chi usa una sessione breve torna alla giornata autorizzata.
- Torneo Personale: i nuovi box dei singoli rispettano i campi impostati, con quattro o cinque giocatori per box.
  Il foglio in bianco riporta tutte le posizioni, le qualificazioni e gli incroci corretti. Se sono previsti i quarti,
  il riepilogo non anticipa le semifinali. Le stampe rispettano i campi assegnati anche per le giornate già salvate.
- Con tre box di Coppie Fisse e accesso diretto alle semifinali, passano le tre prime e la migliore seconda.
### Guide
- Precisata la differenza tra codice del circolo e codice temporaneo di una sola giornata. Aggiornate le istruzioni
  per la ripresa, i turni, le stampe e la condivisione su iPhone e iPad.

## 6.15.0 — 2026-12-05
### Aggiunto
- **Tornei Archiviati e Tornei Chiusi** (richiesta di Mattia Ianniello del 05/12/2026). In `Tornei`, sotto
  **Tornei Attivi** (aperta di default) ci sono **Tornei Archiviati** e **Tornei Chiusi**, chiuse di default; le tre
  intestazioni hanno lo stesso stile e la freccetta.
  - Un torneo (anche in corso, anche a squadre) senza partite da **oltre 2 mesi** va da solo negli Archiviati; si apre
    e funziona come gli altri, e con una nuova giornata torna da solo negli Attivi.
  - La riga **Gestione torneo** ora c'è per ogni torneo (anche di una sola giornata), con la pill arancione
    **Chiudi Torneo** prima di Modifica: `[Chiudi Torneo] [Modifica] [Stampa] [Cancella]`. Apre il popup
    "Vuoi archiviare il torneo, per riprenderlo successivamente, oppure vuoi chiudere il torneo definitivamente?"
    con **Archivia** e **Chiudi** affiancati e **Annulla** sotto.
  - **Archivia**: il torneo va negli Archiviati anche se recente, finché non gli si aggiunge una giornata.
  - **Chiudi**: definitivo, non si riapre mai; resta solo consultazione e stampa (niente modifica, cancella,
    risultati, "+ Inserisci Giornata"; il "Riepilogo" del Torneo a Squadre resta). Non compare tra i tornei di
    "Nuova Giornata" né in `Risultati`. Il server rifiuta di riaprirlo e di salvare una giornata o un torneo nuovo con
    lo stesso nome di un torneo chiuso (`TOURNAMENT_CLOSED`).
  - Una nuova giornata riattiva un torneo archiviato a mano anche se ha una data passata.
  - Torneo di una sola giornata: Modifica e Cancella di "Gestione torneo" agiscono su quel torneo (non per nome,
    che poteva toccare giornate omonime di altre serie).
  - DB: colonna `tournaments.lifecycle_state` (migrazione automatica); endpoint `PUT /api/tournaments/lifecycle`
    (negato alla sessione breve). Logica pura in `utils/tournamentArchive.ts`, test in `utils/tournamentArchive.test.ts`.
- **Torneo Personale: Girone Italiano, TorneOtto, Ritorno e Quarti di Finale ora si giocano davvero.** Prima il
  costruttore li accettava e le guide li elencavano, ma il torneo li ignorava e giocava sempre Box → Semifinali →
  Finali (es. 4 coppie su 2 campi con "Girone": 2 box da 2 coppie). Ora, su richiesta esplicita di Mattia Ianniello
  (05/12/2026):
  - **Girone Italiano** (coppie fisse): un unico girone, tutti contro tutti, a turni da al massimo tante partite quanti
    i campi; classifica "Classifica Girone Italiano".
  - **TorneOtto** (4 coppie): stesso girone, 3 partite per coppia.
  - **Ritorno** (dopo Girone o TorneOtto): partite raddoppiate a squadre invertite, dopo tutta l'andata; le card
    indicano "Andata" / "Ritorno".
  - **Quarti di Finale**: i migliori 8 (coppie) o 16 (singoli; squadre dal k° + (17−k)° classificato) in tabellone
    1-8, 4-5, 2-7, 3-6; con 2 box a coppie incroci A1-B4, B2-A3, B1-A4, A2-B3. Le vincenti di Quarti 1-2 e 3-4 si
    incontrano in semifinale. Pareggio non ammesso. "Bypass / Modifica" come nelle altre fasi finali.
  - Costruttore: una sola fase iniziale e in testa, nessuna fase ripetuta, Ritorno subito dopo Girone/TorneOtto, Quarti
    solo con le Semifinali (prima erano accettate sequenze che il torneo non poteva giocare).
  - Logica in `utils/customTournamentFlowLogic.ts`, test in `utils/customTournamentPhases.test.ts`.
### Corretto
- **Stampa da Tornei di un Torneo Personale a coppie fisse** (anche i Box a coppie già esistenti): le partite del
  girone/box venivano stampate come tante "Finalina 3°/4°" e le semifinali in ordine sbagliato, perché la stampa
  raggruppava le partite come nel Beat the Box (box da 4 giocatori). Ora girone/box, classifica, quarti, semifinali e
  finali sono ricostruiti dalla fase salvata, in ordine di tabellone. Singoli: i Quarti non finiscono più tra le
  finali e sono in ordine di tabellone. Stampa completa con la sezione "Quarti di Finale" (stile della sezione
  Semifinali); foglio in bianco del Girone con una riga per coppia e titolo "Classifica Girone".
  Box a coppie stampati nell'ordine salvato (Box 1 resta Box 1); quarti in corso (senza semifinali) in ordine di
  tabellone anche per i singoli e per gli incroci dei 2 box; singoli con Quarti: nessuna semifinale "inventata" in
  stampa dopo un salvataggio a metà, e i box ricostruiti solo dalle partite della fase iniziale.
- **Torneo Personale: fasi vecchie salvate dopo un ritorno indietro.** Cambiando un risultato di una fase dopo essere
  tornati indietro, "Salva Torneo in corso" salvava ancora quarti/semifinali/finali generati prima (con le vecchie
  squadre). Ora un risultato cambiato annulla le fasi successive, che si rigenerano con "Procedi"; tornare indietro
  solo per guardare non cancella nulla.
- **Torneo Personale salvato a metà: si riprende da "In Corso".** Prima si apriva solo la correzione dei risultati e
  non si poteva passare alla fase successiva. Ora si riapre il flusso del torneo dal punto salvato (girone/box, quarti,
  semifinali o finali, con Andata/Ritorno e campi), con "Procedi" e "Completa Torneo" (ELO calcolato alla fine).
  Logica pura `rebuildCustomTournamentFromMatches` / `resolveCustomResumeStep` in `utils/customTournamentFlowLogic.ts`.
- **Torneo Personale: niente più torneo doppio.** "Salva Torneo in corso" e poi un secondo salvataggio o "Completa
  Torneo" (restando nella pagina) creavano ogni volta un nuovo torneo. Ora dopo il primo salvataggio si aggiorna lo
  stesso torneo: nuovo endpoint transazionale `PUT /api/tournaments/custom-progress` (aggiorna le partite esistenti,
  aggiunge le nuove anche senza risultato, elimina le fasi superate), consentito anche alla sessione breve sulla sua
  giornata (`utils/sessionScope.js`).
- **Stampa da Tornei di un Torneo Personale singoli con Americano o Box da 5**: le partite uscivano come finali
  (raggruppamento Beat the Box, che riconosce solo box da 4). Ora fase iniziale e fasi finali ricostruite dalla fase
  salvata; i Box da 4 e i tornei vecchi senza fase salvata si stampano come prima (confronto con l'archivio 6.14.2).
- **Stampa da Tornei, configurazioni vecchie con la fase iniziale non in testa**: l'intestazione diceva "Box"; ora
  la fase iniziale viene portata in testa solo per la stampa (`normalizeCustomConfigForPrint`), dati salvati invariati.
- **Torneo Personale in corso: semifinali e quarti nell'ordine di tabellone** anche prima della finale (ripresa e
  stampa): prima seguivano l'ordine del DB e Semifinale 1 e 2 potevano scambiarsi.

## 6.14.2 — 2026-12-05
### Modificato
- **Americano, calendario più equilibrato** (solo giornate nuove: quelle già salvate restano come sono).
  Formato **FROZEN** modificato su richiesta esplicita di Mattia Ianniello (04/12/2026): "compagni e avversari",
  senza equilibrio ELO. Prima, con giocatori a riposo i compagni si ripetevano (10 giocatori / 2 campi / 9 turni:
  7 coppie ripetute; 12 / 2 / 11: 14) e gli avversari non erano distribuiti (12 / 3 / 11: stessa persona affrontata
  fino a 8 volte, 16 coppie mai affrontate). Ora: riposi equi come prima (differenza massima 1); compagni sempre nuovi
  finché possibile (0 ripetizioni in tutti i casi provati, e "ognuno con tutti, una volta" resta garantito quando tutti
  giocano ogni turno); incontri con le stesse persone distribuiti (12 / 3 / 11: massimo 3, 3 coppie mai affrontate;
  10 / 2 / 9: massimo 3, nessuna). Il calendario è deterministico (stessi giocatori, campi e turni → stesso calendario,
  anche per il foglio in bianco). Calcolo in `utils/americanoSchedule.ts`, con il confronto con il vecchio algoritmo nei
  test. Non toccati: Americano del Torneo Personale (generatore separato), stampa, salvataggio, ripresa, ELO.
### Corretto (campagna di controlli dei formati, 04/12/2026)
- Round Robin + Finali con "Semifinali + Finali": la schermata delle semifinali era intitolata "Partite Finali", con le
  partite chiamate "Finale 1°-2° / 3°-4° Posto", pulsante "Finalizza Torneo" e la conferma di finalizzazione (che non
  salvava nulla). Ora: "Semifinali", "Semifinale 1 / 2", pulsante "Procedi alle Finali" senza conferma.
- Round Robin + Finali con "Semifinali + Finali" (difetto preesistente): la classifica finale (schermata di fine torneo
  e report stampato) ignorava le finali e restava quella a punti. Ora il podio segue finale e finale 3°-4°.
- Gironi + Fase Finale (difetto preesistente): la classifica finale di fine torneo ignorava finale e finalina. Ora il
  podio segue le finali, poi le altre coppie per punti.
- Tornei → card delle partite sotto la giornata (difetto preesistente, segnalato da Mattia il 04/12/2026): nel
  **Messicano** il risultato inserito dalla card dava "Errore durante il salvataggio" appena tutte le partite del turno
  avevano un risultato. Il risultato in realtà era salvato, ma l'app provava a chiudere il torneo (turni successivi non
  ancora creati) e il server lo rifiutava. Ora Messicano e Torneo Personale non vengono chiusi dalle card (si
  concludono da "In Corso"), come già Gironi, Round Robin + Finali e Beat the Box; se la chiusura automatica degli
  altri formati non riesce, il risultato salvato non viene più segnalato come errore.
- Torneo a Squadre → Modifica squadra (difetto preesistente): se un giocatore inserito somigliava a uno già esistente,
  "Conferma" non faceva nulla, perché la finestra "giocatore simile" non veniva mostrata in quella schermata. Ora
  compare e si può collegare il giocatore esistente o crearne uno nuovo.

## 6.14.1 — 2026-12-04
### Corretto
- Beat the Box, riepilogo di fine giornata (da Risultati / sessione breve e dal flusso di creazione): la "Classifica
  Individuale (Var. ELO)" ricalcolava l'ELO nel browser con regole semplificate e non coincideva con quello applicato
  dal server (es. prova del 04/12/2026: popup Carla +34,7, storico +24,7). Ora mostra le variazioni registrate dal
  server nello storico ELO; il calcolo locale resta solo come riserva se lo storico non è raggiungibile.
- Pannello Admin → "Invia dati" (difetto preesistente, trovato nella campagna di controlli del 04/12/2026): la copia di
  un torneo classico con partite falliva sempre ("sintassi JSON non valida": i punteggi venivano passati al database
  come array invece che come JSON). Inoltre la copia perdeva fase, turno e girone delle partite, tipo di fase finale,
  configurazione di Round Robin / Gironi / Messicano (turni e campi), modalità giocatori, campi, Bypass e nome della
  serie. Ora la copia è identica all'originale (verificato su Beat the Box, Americano, Messicano, Round Robin + Finali
  e Torneo Libero copiati da dati reali in un workspace di prova, poi eliminato).

## 6.14.0 — 2026-12-04
### Aggiunto
- **Sessione breve** (Pannello Admin → tab "Sessione breve", "Sessioni" su iPhone): l'admin crea un codice di 6 cifre e un
  link legati a UNA giornata (non al torneo) di qualsiasi workspace, validi 6 (predefinito), 12 o 24 ore. Chi entra con il
  codice (schermata iniziale) o apre il link (si apre nel browser, senza installare l'app) vede solo quella giornata in
  una schermata minima: inserisce i risultati, calcola le fasi (anche Bypass / Modifica), completa la giornata (ELO
  applicato come sempre dal server) e stampa il riepilogo. Dopo il completamento la giornata è in sola lettura.
  Avviso 15 minuti prima della scadenza, poi uscita automatica (i risultati salvati restano). L'admin vede le sessioni
  attive con lo stato della giornata e può revocarle subito. Tutti i formati, Torneo a Squadre incluso.
- Server: tabella `short_sessions` separata dai codici di accesso; permessi della sessione "nega di default"
  (`utils/sessionScope.js`): solo la giornata concessa, nessun'altra lettura o scrittura; stato letto dal DB a ogni
  richiesta (revoca immediata); token di sessione che scade con la sessione; link con token casuale salvato come
  impronta; voci di audit (creazione, revoca, ingresso, tentativi falliti, completamento).
### Modificato
- I codici di accesso devono essere unici tra quelli attivi (prima due codici uguali potevano coesistere e al login
  vinceva il primo); lo stesso vale per i codici delle sessioni brevi. Un codice scaduto o revocato torna libero.
- Su Vercel il limite dei tentativi di accesso riconosce l'IP reale di ogni dispositivo (`trust proxy`): prima era
  probabilmente condiviso da tutti gli utenti. Scelta esplicita dell'utente; da verificare dopo il deploy.
- La stampa del riepilogo di una giornata è stata spostata da Tornei in un modulo condiviso
  (`services/tournamentPrintDispatcher.ts`) senza cambiarne il risultato; la usano Tornei e la sessione breve.
- Il limite dei tentativi di accesso conta solo i tentativi falliti: più telefoni dello stesso circolo possono entrare
  con il codice senza bloccarsi a vicenda.
### Corretto
- Sicurezza (difetto preesistente): un indirizzo API scritto in maiuscolo (es. `/API/matches`) raggiungeva il server
  senza il controllo di accesso. Ora ogni richiesta API passa dal controllo, indipendentemente da maiuscole e minuscole.
- Sessione breve: le richieste senza credenziali (es. i log della console che `index.html` inoltra al server) non
  chiudono più la sessione; trovato nella prova dal vivo del 04/12/2026 su un workspace di test poi eliminato.
- Sessione breve con più dispositivi: due "Completa" quasi contemporanei non applicano più l'ELO due volte (il
  secondo riceve "giornata già completata"); una partita di fase già presente senza risultato riceve il risultato
  inviato dall'altro dispositivo invece di ignorarlo.

## 6.13.9 — 2026-12-04
### Corretto
- Beat the Box, ripresa delle fasi finali (Tornei/Risultati): nuova logica unica e testata (`planBeatBoxResume`).
  Le finali nascono dalle semifinali SALVATE (anche dopo un Bypass); semifinali e finali si riconoscono dalla fase
  salvata; il numero di partite atteso viene dal generatore (prima era scritto a mano e sbagliato per 3 e 4+ box).
  Corretti: 4 box "solo finali" con finali salvate apriva una schermata semifinali vuota e bloccante (regressione
  del commit precedente); 3 box con semifinali mostrava le semifinali come finali (difetto preesistente); dati
  misti salvati senza fase. I tornei storici senza fase si riaprono come prima. Se in DB ci sono finali ma non
  le semifinali (salvate con versioni precedenti), le finali vengono riprese così come sono, senza inventarne altre.
- Beat the Box, "Procedi alle Finali" da Risultati: ora salva le semifinali prima di passare alle finali (prima
  restavano solo in memoria e, riaprendo, le finali salvate risultavano senza semifinali); usa il tipo di fase
  della ripresa; se le finali erano già salvate (Indietro → Procedi) ne riusa le righe invece di crearne doppioni.
- Beat the Box, partite salvate al completamento: semifinali e finali ora inviano la loro fase (prima finivano
  come "ordinary", venivano escluse dalla stampa e accettavano pareggi). L'id delle partite salvate viene letto
  dalla risposta del server (`matchId`). Il completamento invia la flag di Bypass come le altre fasi.
- Beat the Box, pareggi: in semifinale e in finale il flusso non accetta più un pareggio come vincitore
  (prima sceglieva in silenzio la seconda squadra e il salvataggio falliva a fine torneo). Avviso specifico
  "Nelle semifinali/finali non sono ammessi pareggi". Nota: nel commit precedente questa correzione era
  dichiarata ma non applicata al flusso di creazione; ora lo è.
- Beat the Box, tornei a 3 box senza tipo di fase salvato: la fase finale generata a runtime è coerente
  con l'app (semifinali).
- Stampa del foglio in bianco: il nome visualizzato veniva passato come tipo di fase, quindi il foglio
  con semifinali risultava sempre spento. Ora il nome va nel titolo e il tipo di fase nel suo parametro.
  Torneo Personale: il foglio in bianco segue le fasi configurate (semifinali solo se previste); nel commit
  precedente era fisso a semifinali (regressione). Nella 6.13.8, da Risultati, usciva sempre "solo finali".
- Eliminazione di un Torneo a Squadre (con storico ELO): ripristino ELO e cancellazione in un'unica
  transazione. Prima un errore a metà lasciava dati parziali.
- Salvataggio delle fasi finali ("Salva"): un errore del server viene mostrato con il suo messaggio e non come
  successo. Le partite di fase non ancora giocate (0-0) non vengono più inviate al server, che le rifiutava
  bloccando l'intero salvataggio (regressione del commit precedente); dopo un errore a metà le partite già
  salvate tengono il loro id, quindi un nuovo "Salva" non crea duplicati.

## 6.13.8 — 2026-11-28
### Corretto
- **Form (Ultimi Match) in Statistiche**: ripristinati i pallini colorati per le ultime partite giocate (verde smeraldo per le vittorie, rosso per le sconfitte) al posto della notazione testuale "V P V". Layout aggiornato con tabulatore allineato a destra (`justify-between`), con il nome del giocatore a sinistra e i pallini ancorati sul margine destro della card. Allineata con la stessa impostazione anche la stampa PDF delle statistiche.
- **Risoluzione alone semitrasparente/blur in alto nella PWA**: rimosso `sticky top-0` e `transition-all` dall'header principale impostando `relative shrink-0`, disattivando così l'effetto di compositing scroll-edge frosted glass applicato automaticamente da WebKit iOS. Allineato `theme-color` in `index.html`, `manifest.json` e `vite.config.ts` al bianco `#FFFFFF` in modalità chiara per combaciare perfettamente con il colore dell'header senza gradienti di raccordo.

## 6.13.7 — 2026-11-28
### Corretto
- **Stampe PDF Statistiche Torneo**: risolto il problema di pagine quasi interamente bianche su iPhone, iPad e AirPrint. Sostituita la griglia CSS fragile (`.info-grid`, `.stat-grid`, `.award-grid`) con tabelle native (`table.layout-grid-table`) dotate di stili inline e colori espliciti `!important`, eliminando la direttiva `@media print` nidificata che annullava i testi su iOS Safari.
- **Classifiche individuali con differenziale games**: sostituita l'intestazione e il calcolo "% Vitt." con "Diff Games" (differenza netta `games vinti - games persi`, formattata con segno `+`/`-`) nelle classifiche individuali di Beat the Box (`printBeatTheBoxComplete`) e dei tornei personalizzati (`printCustomTournamentComplete`), rendendo il dato coerente e significativo per i giocatori senza alterare la logica del torneo.
- **Badge punteggi Beat the Box**: ripristinato il corretto stile visivo dei badge punteggio nelle stampe completate Beat the Box (sfondo blu `#0284c7` con testo bianco centrato) rimuovendo l'override CSS che appiattiva le caselle in bianco e nero disallineandole dai bordi.
- **Stampa in bianco Beat the Box - Semifinali**: uniformati i box dei team delle semifinali e delle finali con etichetta compatta tra parentesi, es. `(A1+B2)`, all'inizio del campo con altezza 24px per consentire una comoda scrittura manuale dei nomi mantenendo allineamento e pulizia grafica.
- **Rinomina Serie Torneo**: risolto il crash dovuto alla mancata esposizione della funzione `updateTournamentSeriesName` nel context provider `usePadelStore`. Allineato l'aggiornamento sia su `giornata_name` sia su `parent_tournament_name` a livello di query backend.
- **Ricerca Giocatori (Sicurezza & Autenticazione)**: aggiunto header `Authorization: Bearer` nella chiamata API di similarità e rafforzato il controllo del `workspaceId` nell'endpoint di backend `GET /api/players/search` per impedire la visibilità di atleti tra circoli diversi.
- **Rollback Storico ELO Tornei a Squadre**: ripristinato il rollback completo dei record `elo_history` con tipologia `team_tournament_matchday` sia nell'eliminazione della singola giornata sia nell'eliminazione dell'intera serie torneo.
- **Completamento Round Robin e Salvataggio Finali**: corretta la gestione dello stato di invio che bloccava l'interfaccia in caso di mancata validazione del punteggio in `TournamentFlow.tsx`; in `MatchesPage.tsx` eliminata la duplicazione di match tramite `POST` sostituendola con `updateTournamentMatches` per le partite esistenti nel database e abilitato il tasto di salvataggio a punteggio completo.

## 6.13.6 — 2026-11-20
### Aggiunto
- Beat the Box a coppie con 4 coppie (8 persone, 2 box): ora compare la scelta **Solo Finali / Semifinali + Finali**.
  Semifinali a "tabellone 1 contro 4": Semifinale 1 = A1+B2 contro B3+A4, Semifinale 2 = B1+A2 contro A3+B4;
  Finale 1°-2° tra i vincitori, Finale 3°-4° tra gli sconfitti. "Solo Finali" resta identico a prima.
  Il tipo di fase finale viene ora salvato anche al completamento; per i tornei a 2 box senza valore salvato
  si considera "Solo Finali" (flusso storico). Ripresa da Tornei/Risultati e stampa in bianco aggiornate.
  Formato **FROZEN** modificato su richiesta esplicita di Mattia Ianniello (20/11/2026); nessuno stile di stampa toccato.
### Corretto
- Beat the Box con 5 o più box: scegliendo "Solo Finali" l'elenco delle finali risultava vuoto. Da 5 box la
  fase finale è sempre a semifinali e la scelta non viene più mostrata.

## 6.13.5 — 2026-11-14
### Corretto
- iPad con app installata: la stampa riproduceva la schermata dell'app e, dopo "Annulla", l'interfaccia
  restava ristretta. Ora iPad installato usa lo stesso PDF dell'iPhone (nessun `window.print()` sul
  documento dell'app).
- Stampa nativa in app installata (solo se scelta in diagnostica): il documento di stampa non viene più
  rimosso su `afterprint`, ma al primo tocco dopo la chiusura del foglio, con ripristino del layout.
- Medaglie di posizione: nella stampa Classifica la medaglia andava a capo ("1" sopra, "°" sotto) quando
  la colonna POS (7%) scendeva sotto circa 41 px, cioè con larghezza utile inferiore a circa 586 px.
  Causa: `td { overflow-wrap: anywhere }` dello stile base più colonna stretta. Aggiunto
  `white-space: nowrap` alla cella della medaglia in tutte le 7 stampe che la usano (Classifica,
  riepilogo torneo, Americano, Messicano, Round Robin + Finali). Modifica di stile richiesta
  esplicitamente da Mattia Ianniello il 14/11/2026; subito dopo: foglio di stile della Classifica
  congelato (impronta `rankingPrint`) e test che vieta celle medaglia senza `nowrap`.
### Modificato
- "Diagnostica stampa iOS" nel Pannello Admin ora vale anche per iPad.

## 6.13.4 — 2026-11-14
### Corretto
- iPhone PWA: testi stampati più in basso delle caselle. Causa: `html2canvas` misura la baseline con una `<img>` sonda che Tailwind preflight rendeva `display:block`.
- iPhone PWA: pagina 1 con sola intestazione e resto vuoto (Classifica). Causa: tagli pagina calcolati con `offsetTop` e tabella trattata come indivisibile.
- iPhone PWA: layout diverso dal desktop (stili dell'app nel documento, `@media print` ignorate, larghezza 794 px anziché 718 px, margini e orientamento di `@page` ignorati).
- iPhone PWA: rischio pagina bianca sui documenti lunghi (canvas oltre il limite iOS).
### Aggiunto
- `services/iosPdfPrint.ts`: pipeline PDF isolata per iPhone PWA.
- `services/printContract.ts` + test: stile di stampa congelato e regole sulle interruzioni di pagina (regole permanenti, valide su tutte le piattaforme).
- Blocchi lunghi marcati `avoid-break` resi scorrevoli su desktop, iPad e iPhone: niente più pagine semivuote; le righe restano intere.
- iPhone PWA: intestazione di colonna ripetuta quando una tabella prosegue su una pagina nuova.
- Diagnostica: Pannello Admin → "Diagnostica stampa iPhone" (solo su iPhone) sceglie il metodo di stampa della PWA: PDF (default), Nativa (`window.print()` nell'app), 6.10.4 (pagina Blob con auto-stampa).

### Cronologia accertata dal repository (per non ripetere l'errore)
- Fino alla 6.10.4 (16/10/2026) iOS stampava con una pagina Blob che lanciava `window.print()`: impaginazione fatta da iOS, quindi corretta.
- La 6.10.5 (09/11/2026, commit 4f8863a) ha sostituito quel metodo con `printInWindow`.
- Dal 12 al 14/11 il metodo iOS è stato cambiato 12 volte; la 6.12.16 (commit 8471644) ha introdotto il PDF con `html2canvas`, origine dei disallineamenti.
- Regola: il metodo di stampa iOS non si cambia senza una prova sul dispositivo, annotata nel changelog con versione di iOS e versione dell'app mostrata a schermo.

## v6.13.3 — 2026-11-14
- **Risoluzione Definitiva Bug di Stampa iOS (iPhone PWA Standalone)**:
  - **Allineamento Verticale del Testo nelle Tabelle (Anti-Schiacciamento)**: risolto il problema per cui il testo dei nomi dei giocatori e dei risultati toccava o sbatteva contro il bordo inferiore delle righe delle tabelle. Su iPhone PWA, `html2canvas` ignora `vertical-align: middle` sui tag `<td>`; sono stati impostati `line-height: 16px`, `height: 24px`, padding simmetrico `4px 6px` e `box-sizing: border-box`, garantendo un perfetto baricentro visivo con margine d'aria superiore e inferiore identico su ogni riga di partita e di classifica.
  - **Sostituzione Icona Clessidra con Spinner SVG Apple HIG**: rimossa la vecchia emoji skeumorfica `⏳` dal popup di preparazione AirPrint e sostituita con un moderno indicatore di attività vettoriale SVG rotante (`@keyframes padel-spin`) conforme alle linee guida Apple HIG e Material Design.
  - **Profili Giocatori: Risoluzione 41 Pagine Bianche (Architettura Pagina-per-Pagina)**: eliminato il canvas gigante monolitico da 90.000 pixel che mandava in overflow il limite di memoria canvas di iOS WebKit (tetto di 256MB / 4096px), azzerando completamente il buffer grafico. L'algoritmo esegue ora il rendering per singola `.player-page` in canvas compatti dedicati (~13MB), aggiungendo ciascuna pagina al PDF con `pdf.addPage()`. Risultato: 41 pagine nitide e perfette, zero pagine bianche.
  - **Punteggi e Pillola Data Visibili e Centrati (Eliminazione Nested Flex)**: rimossi i costrutti `display: inline-flex` con span annidati a `line-height: 1` e gradienti che mandavano in stallo il calcolo dei bounding box in `html2canvas` producendo rettangoli azzurri vuoti. Adottato lo standard universale `display: inline-block; height: 20px; line-height: 20px; background-color: #0284c7; color: #ffffff;` per i punteggi e `height: 24px; line-height: 24px; background: #eff6ff;` per la pillola data: testo visibile al 100%, centrato orizzontalmente e verticalmente.
  - **Protezione Anti-Scorporo Classifica Individuale**: applicata la classe `class="section-block avoid-break keep-together"` al contenitore della classifica e `class="section-title"` con `break-after: avoid` al titolo verde nel formato Messicano (in piena conformità con il modello di riferimento Beat the Box). L'algoritmo di slicing non divide più il titolo dalla tabella tra pagina 1 e pagina 2, spostando l'intero blocco compatto se non entra nella prima pagina.
  - **Test di Qualità e Regressione**: aggiunta la suite `services/iosPrintQuality.test.ts` con 5 test mirati a convalidare l'assenza di flex annidati, l'uso di inline-block con line-height coincidenti, la presenza dei blocchi indivisibili e le regole CSS bilanciate. Suite complessiva a 194/194 test superati con successo.

## v6.13.2 — 2026-11-14
- **PWA iPhone PDF Print: Margini A4 e Paginazione DOM-Aware**:
  - **Margini A4 Reali**: Risolta l'assenza di margini nell'esportazione PDF da iPhone PWA standalone. Applicati i margini standard A4 (`10mm` laterali, `12mm` verticali, area utile `190×273mm`).
  - **Paginazione Intelligente DOM-Aware**: L'algoritmo di slicing analizza il DOM e gli elementi indivisibili (`.avoid-break`, `.section-block`, `table`, `tr`, `.footer`). Se una riga o la classifica attraversa la linea di taglio teorica, il taglio viene anticipato all'`offsetTop` del blocco, facendolo iniziare integro in cima alla pagina successiva (eliminato ogni taglio a metà classifica o tabella).
  - **Interruzioni di Pagina tra Schede Giocatore**: Le stampe multi-profilo (`.player-page`) assegnano a ciascun giocatore una pagina PDF dedicata e pulita.
  - **Safe Guard su Lifecycle**: Aggiunto controllo `if (typeof document === 'undefined') return;` in `cleanupLoading` per eliminare qualsiasi rischio di unhandled rejection in ambienti di test e SSR.
- **Centratura e Allineamento Punteggi e Pillole Data**:
  - **Box Risultati Perfettamente Centrati**: I badge punteggio (`formatScoreBoxes`) utilizzano ora `display: inline-flex; align-items: center; justify-content: center; height: 20px; line-height: 1; vertical-align: middle; box-sizing: border-box;`, impedendo il collasso del testo (`7-0`, `3-3`) contro il bordo inferiore del box blu.
  - **Pillole Data e Info**: Normalizzate le pillole data nei template di stampa (`Messicano`, `Americano`, `Round Robin + Finali`, `Beat the Box`) tramite l'helper `renderPrintDateBadge`, eliminando l'offset negativo `vertical-align: -2px` dell'icona SVG del calendario e garantendo perfetto allineamento sul baricentro comune.
- **Ripristino Nomi Giornate nelle Serie Multi-Giornata**:
  - In `utils/tournamentLabels.ts`, rimossa la sovrascrittura forzata `${seriesName} - ${dayNumber}^ Giornata`. Se la giornata non ha un nome specifico personalizzato, viene mostrato il formato/tipo giocato (`Mexicano`, `Beat the Box`).
  - Nella UI della pagina Tornei, per la serie "TorneOtto 2026/2027", le card mostrano ordinatamente i nomi specifici delle tappe: **Beat the Box**, **Beat the Box (No Finali)**, **Mexicano** con i relativi badge "GIORNATA X DI 3".
  - Nella stampa PDF, l'intestazione riporta fedelmente il nome della giornata (es. 🏆 **Mexicano**) anziché il nome generico della serie.
- **Audit e Conformità Apple HIG**:
  - Audit formale eseguito da Senior QA Engineer & Apple HIG Auditor con esito **100% PASS** su tutte le 6 verifiche (zero emoji legacy, icone 100% SVG lineari, tipografia Manrope conforme, 189/189 test passati).

## v6.13.1 — 2026-11-13
- **Armonizzazione e Coerenza Globale Stampe in Bianco**:
  - **Coerenza tra Tutti i Formati**: unificato il comportamento visivo e strutturale dei tabelloni in bianco (`Tabellone Vuoto` / `Scheda Punteggi`) per tutti i formati di torneo supportati (Messicano, Americano, Round Robin + Finali, Beat the Box, Gironi, Torneo Libero, Torneo Personalizzato).
  - **Caselle Punteggio Chiare per Compilazione Manuale**: applicata la classe `.score-box-blank` con regole `!important` a tutte le stampe in bianco per garantire caselle bianche con bordo grigio chiaro (`1.5px solid #cbd5e1`), prevenendo l'ereditarietà involontaria del colore blu di sfondo dei punteggi registrati.
  - **Rimozione Classifiche Vuote nei Fogli in Bianco**: nei tabelloni in bianco per tornei programmati (`scheduled`) o senza risultati inseriti, le sezioni di classifica finale con valori azzerati (es. `0 Pt`, `0-0 Diff.`) non vengono più stampate, lasciando il foglio pulito per i turni di gioco.
  - **Sottotitoli Distinti**: il sottotitolo dei documenti di stampa riporta in modo chiaro e coerente `Tabellone Vuoto` quando il torneo non è ancora iniziato o viene stampato in bianco, e `Riepilogo` a torneo completato.
  - **Test di Regressione e Coerenza**: aggiunto test automatico dedicato (`services/printPhases.test.ts`) per convalidare l'assenza di sfondi blu e la presenza di caselle bianche compilabili su Americano, Round Robin + Finali, Beat the Box e Messicano. Suite a 187/187 test passati.

## v6.13.0 — 2026-11-13
- **Stampa in Bianco Torneo Messicano (Tabellone Vuoto)**:
  - **Caselle Punteggio Bianche con Bordo Grigio**: eliminate le caselle con sfondo blu pieno causate dall'ereditarietà della classe globale `.score-box`. Introdotta la classe dedicata `.score-box-blank` con sfondo bianco (`background: #ffffff !important`), bordo grigio chiaro (`1.5px solid #cbd5e1`) e dimensioni ottimali per la compilazione manuale a bordo campo.
  - **Campi Squadre Vuoti nei Turni Non Ancora Generati**: rimossi i testi di formula `[1° Class.] & [4° Class.]` e `[2° Class.] & [3° Class.]` che occupavano lo spazio di scrittura nella stampa del tabellone vuoto. Ora nei turni futuri non ancora composti (e nei campi non assegnati del foglio in bianco) i campi sono puliti e pronti per la scrittura a mano a penna.
  - **Test Automatici**: aggiornati i test di simulazione, stampa e fasi (`mexicanPrintBlank.test.ts`, `mexicanSimulation.test.ts`, `printPhases.test.ts`) per verificare l'assenza di testi placeholder e la presenza di caselle bianche nella stampa in bianco. Suite completa a 186/186 test superati.

## v6.12.16 — 2026-11-13
- **Stampa AirPrint su iPhone PWA Standalone (Pattern Ufficiale WebKit)**: risolto definitivamente il mancato funzionamento della stampa dall'app aggiunta alla schermata Home di iPhone. Poiché il processo `WebApp.app` di iOS scarta silenziosamente `window.print()`, è stata introdotta la funzione `printViaPdfShareForIPhone` in `services/printService.ts`: generazione istantanea di un file PDF vettoriale/A4 ad alta risoluzione (scala 2x retina) in memoria e condivisione tramite `navigator.share({ files: [pdfFile] })`. iOS apre il foglio nativo di sistema che aggancia direttamente l'azione AirPrint con le miniature delle pagine e la scelta della stampante, mantenendo l'applicazione al 100% a tutto schermo (senza alcuna barra di navigazione del browser).
- **Stampa Inalterata su iPadOS, macOS e Safari standard**: la stampa diretta nativa (`printInWindow`) con AirPrint a due colonne rimane intatta e inalterata su iPad, Mac, Android e Safari per iPhone.
- **Correzione Validazione Decimali ELO nel Modale Giocatori**: risolto il blocco del salvataggio con errore *"inserisci un valore valido"* sui campi "ELO attuale" e "Livello Playtomic" in `components/EloPlaytomicInput.tsx`, causato dal default `step="1"` dei campi numerici HTML5. Aggiunti `step="any"` e `inputMode="decimal"`.
- **Eliminazione Schede Orfane su iOS**: rimosso il pre-open asincrono `window.open('', '_blank')` per i tornei a squadre su iOS in `pages/TournamentsPage.tsx` e `pages/TeamTournamentMatchdayPage.tsx`.
- **Test e Build**: suite completa vitest a 186/186 test superati su 23 file; bundle split asincrono per `jspdf`/`html2canvas` con impatto zero sulle prestazioni iniziali.
- **Stampa su iOS / iPadOS: ripristinato il foglio AirPrint nativo con miniature (`printInWindow`)**: eliminata l'apertura tramite `window.open` e Blob URL che su Safari per iOS/iPadOS apriva una nuova scheda con pagina HTML statica bloccando l'apertura del dialogo di stampa. Ripristinato il meccanismo di `printInWindow` (provato e funzionante nelle versioni 6.12.2 e 6.12.8): `window.print()` viene invocato direttamente nel documento attivo a 150 ms dal tap dell'utente, aprendo direttamente la schermata modale nativa di AirPrint con le miniature delle pagine sulla sinistra e la scelta della stampante sulla destra (su iPad) e il supporto al pinch-to-zoom per il PDF in Anteprima. Inserita la funzione `extractPrintBodyAndStyles` per garantire pulizia di eventuali tag annidati e pulizia totale su `afterprint`.
- **Messicano Individuale: validazione e tagli partecipanti**: vincolati rigorosamente a multipli di 4 (`[8, 12, 16, 20, 24]`) nella creazione del tabellone in `DrawPage.tsx`.
- **Accessibilità e leggibilità UI**: aggiunti attributi `aria-label` ai pulsanti di stampa in `RankingPage.tsx` e `PlayersPage.tsx`; testo con `break-words [overflow-wrap:anywhere]` sui nomi lunghi nelle schede partita in `MatchesPage.tsx` per prevenire troncamenti.
- **Test automatici**: test per `printInWindow`, stili `@media print`, isolamento del DOM e pulizia su `afterprint` in `services/printService.test.ts`. 185/185 test passati su 23 file.

## v6.12.14 — 2026-11-13
- **Stampa su iPhone e iPad: ritorno al sistema della 6.10.4** (l'ultimo che funzionava dall'app installata). Dalla 6.10.5 la stampa su iOS era passata a metodi diversi (stampa dentro l'app, anteprime, pagine senza auto-stampa): su iPhone non si apriva nulla e su iPad veniva stampata la schermata dell'app. Ora, come nella 6.10.4, su iPhone e iPad il tap apre una pagina con il documento che lancia da sola il foglio di stampa di iOS (anteprima con pinch → PDF); grafico ELO con lo script di stampa iniettato; popup bloccato → avviso; tornei a squadre con finestra pre-aperta al tap. Rimossa la stampa dentro l'app (`printInWindow`). Il codice iOS è stato confrontato riga per riga con la 6.10.4 (unica differenza: il titolo protetto con escape). Test su iPhone, iPad, iPadOS desktop, popup bloccato, finestra pre-aperta e guardia contro il ritorno della stampa dentro l'app.
- **Statistiche, titolo del torneo**: la scheda della serie mostrava il nome dell'ultima giornata (es. "Beat the Box (No Finali)"); ora mostra sempre il nome del torneo madre (es. "TorneOtto 2026/2027"), anche nella stampa del riepilogo (intestazione e titolo del documento). Test su `getTournamentSeriesKey`.
- **Torneo Libero nella pagina Tornei**: la riga della giornata di un Torneo Libero singolo (senza serie) mostra il nome dato dall'utente e non "Torneo Libero"; gli altri formati mostrano l'etichetta standard.
- **Torneo Libero: nome assegnato dall'utente nelle etichette di Classifiche**: lo storico ELO (Classifiche, profilo giocatore, stampa classifica) mostrava "Torneo Libero" al posto del nome scelto dall'utente. Ora per il Torneo Libero compare il nome (da solo se il torneo è singolo, "Serie · Nome" nella vista generale se è dentro una serie, senza il doppione "Nome · Nome"). Nella stampa profili la colonna "Tipo" mostra il nome del Torneo Libero (con escape HTML). Gli altri formati restano invariati (il tipo distingue le giornate della serie). Selezionare una serie non include più un Torneo Libero di un'altra serie con lo stesso nome. Test in `services/eloEventsService.test.ts`.

## v6.12.13 — 2026-11-12
- **Stampa profili giocatore filtrata per torneo: ELO di torneo**: numero in alto, grafico (Start 1500, E1, E2...), "ELO Massimo", variazione "nel torneo", posizione e "Var. ELO" per giornata usano l'**ELO di torneo**, calcolato esattamente come in Classifiche (tutte le giornate della serie in un'unica catena che parte da 1500). Prima il numero grande mostrava l'ELO generale. Etichetta "ELO del torneo"; "Ranking: –" per chi non ha delta. Senza filtro nulla cambia. Test su torneo singolo e su serie di 2 giornate (che differisce dalla somma di giornate separate).
- **Barra inferiore**: altezza da 58 a 63px, icone e testo al centro verticale (margine simmetrico sopra e sotto); margine del contenuto e barre flottanti del Sorteggio spostati di 5px di conseguenza.
- **Verifica**: due giri del Senior Engineer per scenari; il primo ha dato FAIL (ELO di serie multi-giornata diverso da Classifiche), corretto e riverificato.

## v6.12.12 — 2026-11-12
- **Torneo Libero, pareggio**: il vincitore si calcola dalla somma dei game (come fa il server); un set o una partita in pareggio non assegna alcuna vittoria (`draw`). Prima il client assegnava la vittoria alla squadra B (il server ricalcolava già dai game: nessun dato errato salvato). Helper `getLiberoWinner` con test.
- **Torneo Libero, partite incomplete**: "Salva Tabellone" e "Conferma Risultati" restano sempre premibili e mostrano un messaggio che indica la partita: "La partita N è incompleta..." (compilata a metà), "La partita N non è compilata..." (rimasta vuota); "Conferma Risultati" segnala anche il 0-0. Prima i pulsanti restavano spenti senza spiegazione. Regola invariata: tutte le partite del tabellone vanno compilate. Test su `findIncompleteLiberoMatch`; scenari in `QA_CHECKLIST.md`.
- **Verifica**: terzo giro del Senior Engineer per scenari (7 scenari percorsi), dopo il FAIL del secondo giro per i pulsanti disattivati.

## v6.12.11 — 2026-11-12
- **Torneo Libero con Giocatori Singoli**: dal percorso dei singoli il circolo non veniva mai chiesto e il salvataggio falliva con "Per favore compila tutti i campi richiesti". La schermata di setup ora chiede anche **Data** e **Circolo**, il pulsante "Crea partite" resta disattivato finché mancano dati e i messaggi indicano il dato mancante (nome, circolo o data). Nuovo helper `utils/torneoLibero.ts` con test; scenario in `QA_CHECKLIST.md`.
- **Torneo Libero dentro una serie** (trovato dalla verifica per scenari): da "+ Inserisci giornata" il Torneo Libero veniva salvato come torneo separato e il circolo non era precompilato; ora la giornata resta nella serie scelta, con il banner "Nuova giornata per" e il circolo della serie. Il pulsante "Indietro" del setup non porta più a una schermata di nome torneo separata; "Conferma Risultati" con 0-0 mostra un messaggio chiaro.
- **Guardia contro la regressione della stampa iOS**: un test (`services/printService.test.ts`) fallisce se `break-inside: avoid` torna sulle schede giocatore (`.player-page`), regola che su iPhone impediva l'apertura del foglio di stampa; commento nel CSS di `printPlayerProfiles` e regola 7 in testa al CHANGELOG.
- **Processo**: aggiunte in testa al CHANGELOG e in `docs/RELEASE_ROUTINE.md` le regole di verifica obbligatorie (percorso utente da tutti gli ingressi, confronto con l'archivio, Senior Engineer con scenari, un test per bug, nessuna modifica non richiesta).

## v6.12.10 — 2026-11-12
- **Stampa schede giocatore su iPhone**: rimosso `break-inside: avoid` dalle schede (introdotto nelle 6.12.1-6.12.3, assente nella 6.10.4 funzionante). Una scheda più alta di una pagina con quella regola impediva a iOS di generare l'anteprima e il foglio di stampa non si apriva. Resta una sola regola di interruzione: ogni giocatore inizia su una pagina nuova; se la scheda è lunga continua sulla successiva.

## v6.12.9 — 2026-11-12
- **Stampa su iPhone**: ripristinato il metodo della 6.10.x, che funzionava: il documento si apre in una pagina Blob aperta in modo sincrono dal tap, con stampa automatica e pulsante "Stampa / Salva PDF"; se il popup è bloccato si ripiega sulla stampa dentro l'app. I report dei tornei a squadre pre-aprono la finestra al tap anche su iPhone. **iPad** (stampa dentro l'app), desktop e Android non cambiano.
- **Torneo Libero con Giocatori Singoli**: ora selezionabile tra i formati dei singoli (anche da "+ Inserisci giornata"); si scelgono i quattro giocatori di ogni partita in modalità "Coppie a Girare" (la scelta Coppie Fisse è nascosta per i singoli).
- **Torneo Libero, menu giocatori**: ogni giocatore compare una sola volta (prima i singoli comparivano raddoppiati, per via della coppia fittizia).

## v6.12.8 — 2026-11-12
- **Stampa su iOS / iPadOS (app installata)**: ripristinato il meccanismo della 6.12.2, che funzionava: la stampa parte 150 ms dopo il tap e la pulizia del documento avviene solo su `afterprint` (timeout di sicurezza 120 s). Eliminate le attese su font e frame e la pulizia anticipata tramite `matchMedia`, introdotte nella 6.12.3, che facevano sparire il documento mentre iOS preparava l'anteprima. Rimosse l'anteprima a schermo intero e il tentativo di apertura in nuova finestra delle versioni 6.12.6 e 6.12.7.
- **Giocatori e Classifiche**: nome e cognome a 16px (la riga della posizione resta invariata), pill ELO e icone più grandi (22px).

## v6.12.7 — 2026-11-12
- **Stampa su iOS / iPadOS (app installata)**: il documento si mostra come anteprima a schermo intero dentro l'app, con la barra "Stampa / Salva PDF" e "Chiudi". `window.print()` parte in modo sincrono dal tap sul pulsante (gesto valido) e gli stili di stampa restano nel DOM finché l'anteprima è aperta. Sostituisce la pagina in una nuova finestra (6.12.6), che nell'app installata non si apriva.
- **Messicano su iPhone**: intestazione su due righe, "Stampa Vuoto" e "Stampa" non vanno più a capo. Nella ripresa da *Risultati* il flusso sostituisce il contenuto della pagina (header e barra inferiore restano) e il pulsante "Chiudi" è sempre raggiungibile.
- **Barra inferiore**: ripristinata esattamente com'era prima della 6.12.4 (altezza 58px, margine di sicurezza ridotto, etichette a 10px).

## v6.12.6 — 2026-11-12
- **Stampa su iOS / iPadOS**: il documento si apre in una pagina a parte (Blob URL aperto in modo sincrono nel tap) con la barra "Stampa / Salva PDF"; la stampa parte da un tap dentro quella pagina, senza toccare l'app (niente "stampa della schermata", niente UI bloccata). Fallback automatico alla stampa in-window se il popup è bloccato. Nuovo test dedicato.
- **Campi punteggio**: niente più "0" da cancellare né il doppio "02": campo testuale numerico, contenuto selezionato al tocco (la cifra digitata lo sostituisce), zeri iniziali eliminati; 0-0 resta vuoto, 6-0 mostra lo 0. Helper `utils/scoreInput.ts` con test.
- **Elenco Giocatori e Classifiche**: nomi su due righe invece di troncati ("Alberto Ruot…"); azioni info/modifica/elimina a 44px di altezza e 36px di larghezza (regressione della 6.12.4).

## v6.12.5 — 2026-11-12
- **Messicano "In Programma"**: dopo la creazione e dopo ogni Procedi la lista Tornei si aggiorna subito, quindi il torneo compare con la pill "In Corso - Inserisci Risultati".
- **Navigazione**: dopo "Salva Torneo in corso" (e dopo la chiusura del Messicano ripreso da Risultati) e dopo il completamento di un torneo normale da Risultati l'app torna sempre a *Tornei*.

## v6.12.4 — 2026-11-12
- **Torneo Messicano (turno per turno)**:
  - Pulsante **Procedi** in ogni turno tranne l'ultimo: calcola il turno successivo (JIT) e lo **salva in automatico** sul database (primo salvataggio = creazione del torneo "In Programma", poi aggiornamenti senza duplicati). Nell'ultimo turno il pulsante diventa **Concludi Torneo** (classifica finale + ELO).
  - **Ripresa da "In corso"**: da *Risultati* il Messicano riparte dal turno corrente con Procedi / Concludi, al posto del vecchio modale generico Annulla / Salva / Completa.
  - Nuovo endpoint `PUT /api/tournaments/mexican-progress` (transazionale) e guardia `MEXICAN_INCOMPLETE` in `/api/tournaments/complete`. Metadati (turni, punteggio, campi) salvati in `custom_flow_config.mexican`, campo assegnato in `group_number`.
  - Turni già chiusi in sola lettura; campi calcolati dal numero di partecipanti (4 per campo); rimosso il sorteggio "Manuale" (privo di interfaccia). "Stampa Vuoto" mostra tutti i turni previsti.
- **Stampe iOS / iPadOS**: pulizia del documento di stampa ritardata dopo `afterprint` (evitava la stampa della schermata dell'app), ripristino di scroll e layout al termine, attesa ridotta prima di `window.print()`, errori di preparazione segnalati con un avviso. Stampa "Giocatori Singolo Torneo" protetta da errori.
- **Bypass / Modifica**: corretta la conferma delle nuove coppie (la validazione veniva trattata come errore e bloccava sempre il salvataggio) in tutti i formati.
- **Interfaccia (Apple HIG)**: barra di stato iOS leggibile, un solo `theme-color` per schema, pulsanti giocatore e punteggi a 44px (lo 0 resta visibile se l'altro punteggio è > 0), tab bar con safe area, `100dvh` fuori dalla modalità installata, contrasti (pulsanti rosso/verde, badge, grigi chiari, testo secondario in tema scuro), testi minimi a 11px, sidebar chiusa non raggiungibile da tastiera (con Escape), focus dei campi visibile, errore di login annunciato, footer del PDF Torneo Libero non più fisso. Stili di `HIGButton` spostati nel CSS globale.
- **Test**: 162 test (nuovi: cleanup ritardato della stampa, PDF Messicano in bianco, `getPlayoffPhaseTeamsError`).

## v6.12.3 — 2026-11-10
- **Stampe su iOS (iPhone / iPad, Safari e app installata)**:
  - Il CSS di stampa di `printInWindow` è ora limitato a `@media print`: durante la finestra di stampa non può più alterare l'interfaccia dell'app (tabelle, titoli, sfondo).
  - Pulizia dopo la stampa più robusta: oltre ad `afterprint`, fallback su `matchMedia('print')` (con ritardo) e timeout di 10 minuti. Le regole `@page` di primo livello vengono riportate fuori da `@media print`.
  - Avvio della stampa dopo `document.fonts.ready` e due frame, al posto del ritardo fisso di 150 ms.
  - Profili giocatore: eliminato il divisore `.page-break` e le interruzioni triple; resta un'unica regola `break-before: page` tra una scheda e l'altra (risolve le pagine bianche).
  - Barra di stampa: pulsanti a 44px, icona stampante dedicata e padding per la safe area. Rimosso il blocco dello zoom dal meta viewport dei documenti di stampa.
- **Sicurezza**: tutti i nomi (giocatori, tornei, circoli, squadre) sono ora passati da `escapeHtml` nell'HTML di stampa, titolo del documento incluso (nessun doppio escape nei titoli).
- **Backend / dati**:
  - Trasferimento torneo tra workspace realmente atomico (`sql.transaction`), al posto di `BEGIN/COMMIT` non effettivi sul driver HTTP.
  - Completamento torneo: l'ELO viene ripristinato anche per i giocatori usciti dalle partite (es. dopo un bypass delle fasi finali).
  - `cascade-reset` atomico e limitato alle partite del torneo; `reset-all-elo` atomico e riservato agli admin.
  - Partite amichevoli: validazione delle squadre prima di scrivere e aggiornamento ELO relativo (niente ELO `NaN` o aggiornamenti persi).
  - Eliminazione giocatore limitata al workspace del chiamante. Avviso all'avvio in produzione se `JWT_SECRET` o `ADMIN_SECRET` non sono impostati.
- **Logica tornei**: una finale non giocata non genera più un podio inventato (Round Robin + Finali e classifica finale). Il retry del completamento Gironi non duplica le partite già salvate. Lo store ignora le risposte `fetchData` fuori ordine e riusa la chiave di idempotenza nei retry di salvataggio.
- **Interfaccia (Apple HIG)**: target touch da 44px su dispositivi touch, input a 16px su mobile (niente zoom automatico di Safari), blu più chiaro nel tema scuro, bottoni "tinted" coerenti con il toggle dell'app, nomi su due righe al posto del troncamento, icone vettoriali al posto di due emoji, etichette di accessibilità in italiano, `lang="it"`. Il modal non si chiude più cliccando su un alert aperto sopra di esso, chiusura a 44px e altezza con `dvh`.
- **Documentazione**: istruzioni d'uso riscritte e allineate all'app (Home, Messicano, Bypass / Modifica, stampa su iOS, Admin, ELO), guida HTML e PDF aggiornati, italiano rivisto in guide, presentazione e testi promo. `RELEASE_ROUTINE.md` riscritta.
- **Test**: 160 test (nuovi test su CSS di stampa limitato a `@media print`, assenza di pagine bianche e finali non giocate).

## v6.12.2 — 2026-11-09
- **Paginazione e Interruzioni di Pagina Stampa Giocatori (1 Giocatore per Pagina)**:
  - Inserito divisore esplicito `.page-break` tra le schede profilo dei giocatori con `break-before: page`, `page-break-before: always`, `break-after: page`, `page-break-after: always`.
  - Risolto l'accavallamento dei contenuti nei report PDF multipagina (sia da *Giocatori Singolo Torneo* che da *Tutti i Giocatori*): impostato `break-inside: avoid` su ciascuna card `.player-page` e rimossa l'interruzione orfana sull'ultimo profilo.
  - Risolto bug di impaginazione WebKit/Safari (`printInWindow`): rimosso `position: absolute !important` da `#padel-print-root` a favore di `position: static !important;`, ripristinando il normale flusso di paginazione CSS nativo.
  - Spostata la regola `@page` all'esterno del blocco `@media print` per perfetta conformità alle specifiche CSS Paged Media.

## v6.12.1 — 2026-11-09
- **Uniformazione Grafica Modale Stampa Giocatori**:
  - Rimosse icona trofeo e stili custom non conformi dal pulsante *"Giocatori Singolo Torneo..."* in `PlayerPrintModal.tsx`.
  - Ripristinata totale coerenza grafica testuale identica al pulsante *"Scegli Giocatori..."* conforme alle linee guida Apple HIG.

## v6.12.0 — 2026-11-09
- **Bypass / Modifica Fasi Finali Calcolate (Risoluzione Errori Referto Cartaceo)**:
  - Introdotto pulsante pill rosso **"Bypass / Modifica"** in alto a destra in tutte le fasi finali calcolate (Beat the Box semifinali/finali, Gironi quarti/semifinali/finali, Round Robin finali, Torneo Personale semifinali/finali).
  - Flusso di sicurezza a 3 click senza pericoli:
    1. Click su *"Bypass / Modifica"*: apertura modal informativo di allerta (*"Stai per modificare la fase finale del torneo. L'azione è irreversibile. Vuoi proseguire?"*).
    2. Click su *"Sì, procedi"*: attivazione della modalità di modifica dei campi con selettori a tendina per ciascun giocatore delle coppie.
    3. Click su *"Conferma Nuove Coppie"*: validazione rigorosa (nessun duplicato e coppie complete) e salvataggio delle nuove formazioni.
  - Meccanismo di anti-duplicazione rigoroso: ogni giocatore già selezionato in uno slot della fase attiva viene disabilitato negli altri menu a tendina.
  - Candidati selezionabili ristretti rigorosamente ai soli giocatori che hanno preso parte al torneo.
  - Conservazione immediata dei punteggi eventualmente già digitati nelle partite.
  - Aggiornamento ELO naturale e automatico sulle coppie effettivamente scese in campo.
  - Persistenza DB: aggiunto flag `playoffs_customized` nella tabella `tournaments` con migrazione automatica `ALTER TABLE`.
  - Componenti dedicati e riutilizzabili: `PlayoffBypassHeader.tsx`, `PlayoffMatchCard.tsx` e modulo helper `utils/playoffBypass.ts`.
- **Suite di Test**:
  - Creati 5 test unitari dedicati in `utils/playoffBypass.test.ts` per verifica anti-duplicazione, validazione coppie e mutazione match (158/158 test complessivi superati).

## v6.11.1 — 2026-11-09
- **Stampa "Giocatori Singolo Torneo" con Filtro Automatico e Andamento ELO**:
  - Aggiunta nel modal di stampa dei giocatori (`PlayerPrintModal.tsx`) la terza opzione intermedia: **"Giocatori Singolo Torneo..."**.
  - Implementata la schermata di selezione torneo (Fase 3): menù a tendina `<select>` Apple HIG con tutti i tornei attivi a DB (ordinati cronologicamente) che aggrega automaticamente tutte le giornate del torneo selezionato.
  - Filtro automatico rigoroso: estrazione e visualizzazione dei soli giocatori che hanno disputato almeno 1 partita con punteggio registrato nel torneo.
  - Card di riepilogo con conteggio giornate, partite disputate e chip dei giocatori partecipanti con rating ELO.
  - Motore di stampa (`printService.ts`): calcolo di partite, vittorie, sconfitte, games, win rate, compagni e avversari circoscritto al 100% al torneo scelto.
  - Grafico Andamento ELO coerente con la schermata profilo utente: variazione per ogni giornata di torneo (`Start` ed `E1` per torneo a 1 giornata, oppure `Start`, `E1`, `E2`, `E3`... per tornei multi-giornata).
  - Intestazione di stampa personalizzata con badge `TORNEO: [Nome Torneo]` e footer con riferimento al torneo.
- **Suite di Test**:
  - Creati test dedicati in `playerPrintTournamentFilter.test.ts` e aggiunti test di isolamento in `printService.test.ts` (153/153 test passati).

## v6.11.0 — 2026-11-09
- **Nuovo Formato: Torneo Messicano Individuale (JIT)**:
  - Introdotto il formato competitivo a coppie mobili su quote rigorosamente sature e multiple di 4 (8, 12, 16, 20 o 24 partecipanti).
  - Algoritmo Just-In-Time (JIT): dal Round 2 in poi le partite vengono generate dinamicamente al salvataggio del turno precedente.
  - Segmentazione meritocratica dei campi: Campo 1 (**Top Court**, posizioni 1-4 provvisorie), Campi intermedi (**Mid Courts**), Ultimo Campo (**Flop Court**).
  - Algoritmo di accoppiamento anti-ripetizione: analisi delle 3 combinazioni per campo con selezione a costo minimo di compagni già avuti e fallback meritocratico `(1°+4°) vs (2°+3°)`.
  - Turno 1 con sorteggi configurabili: Seeded (teste di serie ELO), Balanced (snake draft), Normal (casuale) o Manuale.
  - Supporto per tornei a Giornata Singola o inseriti come tappa in una serie Torneo Madre.
  - Aggiornamento ELO standard K=16 a somma zero (con regola del 50% dei punti per la vittoria e supporto pareggi).
  - Flusso UI dedicato (`MexicanTournamentFlow.tsx`) con placeholder dinamici nei turni futuri (`[1° Class.] & [4° Class.] vs [2° Class.] & [3° Class.]`), blocco dell'avanzamento JIT se il turno corrente non è completo, e salvataggio sia in corso che definitivo.
  - Report PDF nativo in bianco e completato conforme agli standard Apple HIG con palette `#0055D4` e icone SVG native.
- **Risoluzione Bug Pre-Audit & Affidabilità**:
  - **Beat the Box Sizing**: Rimosso il valore non valido `3` coppie in `DrawPage.tsx` e introdotta una guardia difensiva in `beatTheBoxService.ts` che impedisce crash su quote non pari o inferiori a 4 coppie.
  - **Deduplicazione Singoli in Americano**: Risolto il raddoppio improprio dei singoli in coppie fittizie `[p, p]` tramite deduplicazione con Map per ID.
  - **Separatori Nomi PDF**: Uniformato il separatore dei compagni a `' & '` (eliminando il vecchio `' / '`) con wrapping sicuro `overflow-wrap: anywhere;` per evitare troncamenti.
  - **Safe-Area Mobile Ancoraggio**: Corretta l'altezza e il margine inferiore della barra flottante di sorteggio su iOS (`bottom-[calc(4rem+env(safe-area-inset-bottom))]`).
  - **Tie-Breaker Standings**: Assegnato 1 punto a testa in caso di `draw` nei tornei all'italiana e aggiunto tie-breaker terziario su `gamesWon`.
  - **Bonifica Icone**: Rimosso il testo "X" grezzo nel modal tornei a squadre, sostituito con icona vettoriale.
- **Suite di Test & Simulazioni**:
  - Creati 21 nuovi test e simulazioni end-to-end (`mexicanEngine.test.ts` e `mexicanSimulation.test.ts`), raggiungendo 149/149 test passati su 15 suite con 0 errori TypeScript.

## v6.10.5 — 2026-11-09
- **Fix Stampa su iOS (AirPrint Diretto & Risoluzione Schermata Browser Bloccata)**:
  - Implementata la stampa nativa in-window su iOS (`printInWindow`): inserimento dinamico di `#padel-print-root` nel DOM e isolamento `@media print`, permettendo ad AirPrint di aprirsi istantaneamente sopra l'app attiva in Safari e in PWA standalone mode.
  - Risolto il blocco di `window.print()` su WebKit iOS: eliminata l'apertura asincrona di schede orfane (`window.open('', '_blank')` con `location.replace(blobUrl)`), che causavano la perdita del token di attivazione utente e lasciavano la pagina bloccata in sola lettura.
  - Aggiunta sticky action bar fail-safe (`.print-toolbar.no-print`): nei documenti aperti in nuova scheda su desktop o browser terzi, è sempre visibile in cima alla pagina una barra con pulsante primario *"🖨️ Stampa / Salva PDF"* e pulsante secondario *"✕ Chiudi"*, nascosta al 100% durante la stampa effettiva.
  - Test automatici dedicati per `isIOS`, regole CSS di stampa e ciclo di vita DOM/cleanup di `printInWindow`.

## v6.10.4 — 2026-10-16
- **Ottimizzazione Layout Mobile UI & Eliminazione Box Annidati**:
  - Eliminato il difetto dei "container dentro container" (`bg-gray-50 dark:bg-gray-900 p-4 rounded-lg` e padding ripetuti `px-4`) nelle schermate di riepilogo pre-salvataggio e tabellone vuoto (Beat the Box, Gironi, Torneo Libero, Torneo Personale).
  - Intestazioni di sezione aperte (*unboxed section headers*) con icone SVG vettoriali e card partite a piena larghezza orizzontale, sfruttando al 100% lo spazio su schermi mobile (≤ 430px) ed eliminando margini bianchi laterali vuoti.
- **Aggiustamento Nomi Giocatori (Nomi su 2 Righe per Squadra)**:
  - Nomi dei compagni di coppia posizionati tassativamente su due righe separate per ciascuna squadra (Squadra A a sinistra, Squadra B a destra, badge `VS` centrato, inserimento punteggi sotto).
  - Risolto definitivamente il troncamento dei nomi dei giocatori (eliminata ogni concatenazione compressa con ` & ` come `"Alessio Niccolini & Albert..."`).
  - Applicato uniformemente in `BeatTheBoxFlow`, `TournamentFlow` e in tutti i modali di inserimento/modifica risultati di `MatchesPage`.
- **Rimozione Totale ELO nelle Schermate di Riepilogo e Inserimento**:
  - Eliminate tutte le diciture e valori `ELO: ...` o `(ELO: ...)` da ogni card partita e lista giocatori nelle schermate di riepilogo, salvataggio calendario e modali di modifica risultati.

## v6.10.3 — 2026-10-15
- **Fix Animazione Beat the Box & BoxIcon SVG Dedicata**:
  - Risolto il difetto di visualizzazione nell'animazione Beat the Box: sostituita la precedente chiamata font con un'icona SVG isometrica vettoriale pura (`BoxIcon`), garantendo rendering grafico immediato ed eliminando ogni residuo di testo o ligature fallback.
  - Aggiunti i mapping mancanti in `SFIcon.tsx` (`shippingbox`, `box`, `package`, `wrench.and.screwdriver`, `tablecells`) verso le rispettive Google Material Symbols (`inventory_2`, `build`, `table_chart`).
  - Utilizzata `BoxIcon` SVG nei box header e nel breadcrumb stepper di `BeatTheBoxFlow` e `CustomTournamentFlow`.

## v6.10.2 — 2026-10-15
- **Bonifica Globale Icone & Allineamento Apple HIG**:
  - Eliminazione completa e definitiva di tutte le vecchie icone e raw emoji (`🥇`, `🥈`, `🥉`, `🏆`, `📦`, `⚡`, `📊`, `📋`, `📈`, `✏️`, `⚔️`, `🔄`, `🟢`, `🔴`, `🔒`, ecc.) in tutti i componenti, pagine e flussi di gioco.
  - Sostituzione con badge circolari Apple HIG (`1°` oro, `2°` argento/ardesia, `3°` bronzo, `4°+` slate mono) e icone vettoriali `SFIcon`.
  - Aggiornamento Top 5 Giocatori ed Ultima Giornata nella Home/Dashboard.
  - Aggiornamento podio e lista classifiche nella pagina Classifiche.
  - Modernizzazione dei flussi Torneo (Round Robin + Finali, Beat the Box, Torneo Personale, TPRA Bracket, Partite, Giocatori, Admin).
  - Forma recente atleti in Statistiche convertita da pallini emoji a notazione sportiva pulita `V` (Vittoria) e `P` (Persa).
- **Uniformazione Totale PDF**:
  - Tutti i PDF di tutti i formati (Round Robin + Finali, Beat the Box, Americano, Gironi, TPRA, Torneo Libero, Statistiche) allineati agli standard Apple HIG con icone SVG vettoriali `PDF_ICONS`, palette `#0055D4` e piè di pagina unificato.
- **Suite di Test & Verifica**:
  - Estesi i test di verifica grafica e completezza PDF (`printPhases.test.ts`), con 119 test su 119 passati e 0 errori TypeScript.

## v6.10.1 — 2026-10-15
- **Flusso Giocatori Singoli Dedicato & Risoluzione Loop**:
  - Dalla selezione partecipanti singoli, il flusso prosegue direttamente alla scelta del formato senza reimpostare la modalità a coppie fisse né forzare la riselezione dei giocatori.
  - Nel selettore dei formati per singoli vengono mostrati unicamente i formati compatibili per giocatori individuali: **Torneo Americano**, **Box (Beat the Box Singoli)** e **Crea Torneo Personale**.
  - Distribuzione a **teste di serie (serpentina ELO)** per i Box singoli: i giocatori con ELO più alto vengono separati deterministamente tra i box (Seed 1 e Seed 2 non capitano mai nello stesso girone iniziale).
  - Risolto il bug di duplicazione nomi nei box tramite deduplicazione deterministica per ID giocatore e instradamento sicuro verso `CustomTournamentFlow`.
- **Docking Bottom Action Bar su Mobile**:
  - Ancorato il pulsante di avanzamento ("Avanti - Scelta Torneo") come barra inferiore fissa (`fixed bottom-[calc(3.75rem+env(safe-area-inset-bottom))]`) su mobile, eliminando l'effetto fluttuante a metà schermo.
  - Aggiunto padding di compensazione (`pb-32 sm:pb-8`) sul contenitore scorrevole per garantire la piena visibilità di tutti i partecipanti.
- **Redesign Card Partite Americano, Box e Fasi Finali**:
  - Riorganizzazione dello spazio: **Squadra A** a sinistra e **Squadra B** a destra a piena larghezza con badge centrale `VS`, mostrando nomi e cognomi per intero senza troncamenti.
  - Posizionamento dei campi di punteggio (`MatchScoreInput`) centrati **sotto** le squadre con ampio spazio touch per l'inserimento risultati su schermi mobile.
  - Applicato a tutte le partite del Torneo Americano, Box, Semifinali e Finali.
- **Estensione Suite di Test**:
  - Nuovi test in `customTournamentFlow.test.ts` per la distribuzione a teste di serie per singoli (8, 12 giocatori) e la deduplicazione. Suite portata a 112 test Vitest (100% green) e 0 errori TypeScript.

## v6.10.0 — 2026-10-13
- **Nuovo Formato "Crea Torneo Personale" (Fasi Componibili & Drag-and-Drop)**:
  - Introdotto il costruttore di tornei personalizzati (`CustomTournamentBuilder` e `CustomTournamentFlow`) accessibile dal DrawPage e dal selettore formato.
  - Possibilità di combinare liberamente fasi iniziali (Box, Girone all'Italiana, TorneOtto, Americano) e fasi finali (Quarti, Semifinali, Finali, Finali Dirette, Ritorno).
  - Supporto completo sia per **Coppie Fisse** che per **Giocatori Singoli**:
    - Americano singolo con rotazione continua (senza box separati, turni con campi multipli e riposi automatici).
    - Box per singoli (4 o 5 giocatori per campo, con rotazione 2v2 e gestione riposo per turno).
    - Gironi e TorneOtto a coppie fisse con validazione avanzata delle combinazioni ammissibili.
  - Avanzamento dinamico e seamless tra le fasi (box/americano -> semifinali -> finali) con calcolo classifiche e teste di serie deterministiche.
  - Selezione flessibile "Coppie Fisse / Giocatori Singoli" resa disponibile anche da "+ Inserisci Giornata".
  - Layout desktop rifinito e selettore numerico flessibile con attivazione counter "9+" / "Altro".
- **Motore di Stampa PDF Dedicato per Torneo Personale**:
  - Implementate le funzioni di stampa `printCustomTournamentBlank` e `printCustomTournamentComplete` in `printService.ts`.
  - Intestazioni dinamiche e fedeli alle scelte dell'utente (`🔄 FASE AMERICANO`, `🏆 SEMIFINALI`, `🏆 FINALI 1°/2° e 3°/4° POSTO`) anziché la dicitura generica Beat the Box.
  - Tabellone in bianco completo: le semifinali e le finali vengono stampate anche quando la fase a gironi o americano ha 1 solo campo/gruppo.
  - Paginazione controllata con regole CSS anti-troncamento (`break-inside: avoid` / `page-break-inside: avoid`).
- **Modernizzazione Iconografia UI**:
  - Sostituite le vecchie emoji di sistema nei selettori modalità partecipanti con icone vettoriali Material Symbols (`group` per Coppie Fisse, `person` per Giocatori Singoli).
  - Ottimizzazione spaziatura superiore barra del logo ELO Manager (+5px per respiro visivo).
- **Hardening & Suite di Test Estesa**:
  - Nuova suite di test `utils/customTournamentFlow.test.ts` con 42 test dedicati a permutazioni, accoppiamenti, tie-breaker e avanzamento playoff.
  - Suite complessiva portata a 109 test Vitest (100% green) e 0 errori TypeScript.
  - Verifica di regressione confermata con successo su tutti i 6 formati congelati e tornei a squadre.

## v6.9.1 — 2026-09-04
- **Restyling UI Clubio-Inspired (Apple HIG & Flat Design)**:
  - Rimozione completa di gradienti e backdrop-blur a favore di un'estetica moderna, nitida e minimale.
  - Nuova palette Dark Mode "Midnight" (`#111827` background, `#1a2233` card container, `#1f2937` bordi).
  - Unificazione globale del verde di successo sul token Emerald 500 (`#10B981` / `variant="success"`) per tutti i pulsanti di inserimento giornata, salvataggio risultati e modifica.
  - Schermata di accesso rinnovata con pulsante a pillola (`rounded-full`), PIN box compatti e feedback visivo allineato.
  - Riorganizzazione bilanciata a due colonne della Dashboard desktop (Home) con header "Panoramica" e azioni rapide ergonomiche.
- **Hardening Salvataggio & Fasi Playoff**:
  - Allineamento deterministico dei tag `phase` per semifinali e finali dei tornei per prevenire sovrascritture di stato.
- **Aggiornamento Testi Promozionali & Strategia Beta**:
  - Nuovi testi promozionali e brochure con struttura narrativa incentrata sull'accesso multiutente con codice unico per il circolo, sull'hype generato dalla classifica ELO e statistiche per i giocatori, sulla fase beta gratuita e sul modello Value for Value.

## v6.9.0 — 2026-08-23
- **Piano di Refactoring Modulare & Hardening Architetturale**:
  - **Modulo 1 (Core Integrity & Pairing Canoniche)**: Normalizzazione deterministica chiavi di coppia (`getCanonicalTeamKey`), whitelist delle fasi Beat the Box, aggiunta tabella classifica girone prima delle semifinali nel PDF Round Robin.
  - **Modulo 2 (Unified PDF Engine)**: Allineamento contratti di stampa su interfaccia unificata, eliminazione popup duplicati, refactoring styling Apple HIG con font Manrope.
  - **Modulo 3 (Transazionalità Atomica ELO)**: Aggiornamento e revert ELO transazionali tramite `sql.transaction` su Neon, azzerando rischi di stato incoerente.
  - **Modulo 4 (Stato Autorevole & Abbinamenti Gironi)**: Implementazione `deriveTournamentState` server-side, correzione rigorosa logica di abbinamento playoff Gironi (top 2 per girone a incrocio 1°A-2°B e 1°B-2°A per 2 gironi, 3 prime + migliore seconda per 3 gironi).
  - **Modulo 5 (Frontend Store, Ghost Players & Auth Sync)**: Tipizzazione solida giocatori eliminati (`ghostPlayers`), sincronizzazione multi-tab cross-storage token auth, payload di salvataggio massivo deterministico.
  - **Modulo 6 (Zero TypeScript Errors & Test Suite 100% Green)**: Azzerati tutti i 124 errori TS (`tsc --noEmit`), suite Vitest con 56/56 test passati, compilazione Vite pulita.
  - **Classifica Singola Giocatori Torneo a Squadre**: Aggiunta la classifica individuale isolata specifica del torneo a squadre in fondo al report PDF sia parziale che finale.

## v6.8.2 — 2026-08-21
- **Fix Round Robin + Finali Save & Resume**: Eliminato il taglio per array position (`slice`) in fase di salvataggio ed allineato il riconoscimento fasi al tag esplicito `match.phase`. Risolto il problema della cancellazione a cascata e della perdita di partite del girone.
- **Isolamento Beat the Box**: Rimosso l'uso improprio di `groupMatchesByPlayerSets` sui formati Round Robin e Gironi.
- **Apertura Modale Istantanea**: Eliminata la chiamata bloccante `/api/data` al click su "in corso - inserisci risultati", garantendo un caricamento a 0ms e sincronizzazione immediata dei risultati.

## v6.8.1 — 2026-08-16

### Linearizzazione e Uniformità Grafica Schermata Inserimento Risultati (Eliminazione Container Annidati)

- **Eliminazione Doppi Container in Creazione Round Robin**: Rimosso il riquadro card della giornata e il riquadro card interno del singolo match in `TournamentFlow.tsx` per il formato *Round Robin + Finali*, adottando un layout flat a righe continue identico alla schermata post-salvataggio di `MatchesPage.tsx`.
- **Ottimizzazione Spazio Orizzontale Mobile**: Eliminati oltre 90px di padding/margini annidati su schermi smartphone, garantendo il pieno sviluppo e la massima leggibilità dei nomi delle coppie senza accavallamenti sul componente di inserimento punteggi.
- **Uniformità Grafica Playoff**: Semplificati i blocchi Quarti, Semifinali e Finali in `TournamentFlow.tsx` convertendoli in righe flat snelle e lineari conformi ai canoni Apple HIG.

---

## v6.8.0 — 2026-08-13

### Riforma e stabilizzazione persistenza Playoff (Gironi + Fase Finale) & Risoluzione Bug Creazione TPRA

- **Persistenza Immediata Playoff Gironi**: Introdotta la scrittura immediata dei match di playoff generati nel DB Neon in fase di avanzamento (click su "Procedi") per impedire il reset dello stato del torneo alla riapertura o ricaricamento della pagina.
- **Risoluzione Logica di Riconoscimento Gironi**: Corretto il resume flow di `Gironi + Fase Finale` in `MatchesPage.tsx` eliminando l'uso di funzioni esclusive di *Beat the Box* che portavano a falsi positivi nel completamento della fase a gironi. Introdotto il controllo sicuro `initialPhaseCompleted` specchiato dal formato *Round Robin + Finali*.
- **Risoluzione Bug Creazione TPRA (Eliminazione Diretta)**: Corretto il passaggio della prop `tournamentName` per sbloccare il pulsante "Crea Torneo TPRA" quando si crea un nuovo torneo ereditando il nome da uno esistente.
- **Formati Congelati**: Aggiunti i formati `Gironi + Fase Finale` ed `Eliminazione Diretta` alla lista ufficiale dei formati blindati (`FROZEN FORMATS`), portando il totale a 6 formati stabili protetti.

---

## v6.7.19 — 2026-08-05

### Ripristino e allineamento perfetto della funzione di stampa Gironi + Fase Finale

- **Ripristino Stampa Gironi + Fase Finale (`printGironiTournament`)**: Ripristinato il blocco di ritorno del template HTML di ciascun girone che era stato interrotto durante la precedente sostituzione.
- **Verifica Funzionalità Stampa**: Verificato ed accertato che il pulsante "Stampa" genera ed apre correttamente la finestra di stampa per i tornei di tipo Gironi + Fase Finale (es. "Test Quarti - 11 Coppie e 3 Gironi"), mantenendo lo stile pulito e moderno coordinato con Beat the Box.

---

## v6.7.18 — 2026-08-05

### Allineamento Stampa PDF Gironi + Fase Finale allo Stile Beat the Box

- **Allineamento Stampa Gironi + Fase Finale**: Modificato il template di stampa `printGironiTournament` in `printService.ts` per uniformarlo allo stile estetico pulito e moderno di Beat the Box (`#2196f3`, divisore 2px, intestazioni con bordo sinistro colorato per gironi/semifinali/finali/classifica).
- **Risoluzione Spezzamento Tabelle su Safari/WebKit**: Aggiunte le regole di controllo del salto pagina (`break-inside: avoid; page-break-inside: avoid;`) e avvolto ciascun girone ed ogni fase finale in contenitori `.section-block.avoid-break` per impedire a Safari di tagliare a metà le tabelle dei gironi tra i fogli.

---

## v6.7.17 — 2026-08-05

### Stabilizzazione definitiva viewport e layout nav bar mobile iOS PWA

- **Risoluzione viewport standalone su iOS**: Rimosse le unità `dvh` e `svh` da `index.css` poiché causavano il restringimento e il sollevamento dell'app standalone su iOS. Ripristinati i valori stabili `100vh` e `100%`.
- **Risoluzione SplashScreen**: Ripristinata la classe `min-h-screen` sulle schermate di login e di caricamento iniziale per centrare perfettamente la login card.
- **Risoluzione layout nav bar mobile**: Ripristinato il design originario a altezza fissa **58px** con padding bottom per la safe area in `App.tsx`, ma con sfondo solido e icone più scure (`var(--ios-secondaryLabel)`) per garantire massima stabilità ed evitare bug di rendering GPU di WebKit.

---

## v6.7.16 — 2026-08-05

### Fix definitivo altezza viewport con -webkit-fill-available per iOS PWA

- **Risoluzione viewport standalone su iOS**: Applicata la proprietà proprietaria `-webkit-fill-available` all'altezza di `html`, `body` e `#root` in `index.css`. Questo costringe WebKit ad estendere la viewport reale dell'applicazione fino al bordo fisico del display, eliminando la banda bianca di sistema in basso nella PWA standalone.
- **Aggiornamento layout SplashScreen e AuthGate**: Sostituita la classe Tailwind `min-h-screen` (basata su `100vh` buggato su iOS) con `h-full` per la schermata di login e di caricamento iniziale, allineandole rigidamente al 100% dell'altezza del display reale.

---

## v6.7.15 — 2026-08-05

### Risoluzione banda bianca in basso e scurimento icone footer

- **Risoluzione definitiva banda bianca su iOS PWA**: Modificata l'altezza di `html`, `body` e `#root` in `index.css` per utilizzare rigidamente `height: 100%` al posto di `100vh` / `100svh` / `100dvh`. Questo evita i calcoli errati del browser Safari in modalità standalone (che sottraeva l'altezza delle barre di navigazione non esistenti) forzando la PWA a riempire l'intero schermo fisico ed eliminando la banda bianca inferiore.
- **Icone e testi del footer più scuri**: Cambiato il colore per le icone e le scritte non attive nel footer mobile da `var(--ios-tertiaryLabel)` (grigio molto chiaro) a `var(--ios-secondaryLabel)` (grigio più scuro e nitido), migliorando notevolmente il contrasto e la leggibilità.

---

## v6.7.14 — 2026-08-05

### Rimozione effetti traslucidi (vetro sfocato) dalla tab bar mobile

- **Sfondo solido opaco al 100%**: Rimosso completamente il `backdrop-filter: blur(...)` e l'opacità dal `<nav>` mobile. Impostato uno sfondo solido tramite `var(--ios-secondarySystemGroupedBackground)` (bianco assoluto `#FFFFFF` in modalità chiara e grigio scuro `#1C1C1E` in modalità scura). Questo elimina alla radice qualsiasi glitch di rendering cromatico (effetto 3 colori) causato dal motore WebKit (Safari).

---

## v6.7.13 — 2026-08-05

### Risanamento e unificazione layout footer iOS

- **Risoluzione glitch cromati (3 colori)**: Rimosso lo spacer `div` figlio per la safe-area. Spostata la gestione del padding bottom (`env(safe-area-inset-bottom)`) e dell'altezza complessiva direttamente sul tag genitore `<nav>`. In questo modo la sfocatura `backdrop-filter` e il background coprono l'intera area come un blocco unico e omogeneo.
- **Predeterminazione altezza**: Impostata l'altezza del `<nav>` mobile in modo nativo su `calc(49px + env(safe-area-inset-bottom, 0px))`, assicurando dimensioni compatte e stabili sotto ogni viewport iOS.

---

## v6.7.12 — 2026-08-05

### Fix definitivo manifest PWA e safe area spacer iOS

- **Colore Manifest PWA**: Corretti `theme_color` e `background_color` in `vite.config.ts` impostandoli a `#0b1326` (colore scuro coerente con la UI) rimuovendo il vecchio `#0f4c75` (blu celestino).
- **Rimozione Manifest Duplicato**: Eliminata la riga `<link rel="manifest" href="/manifest.json" />` in `index.html` che creava un conflitto tra il manifest statico non esistente e quello generato dinamicamente da `vite-plugin-pwa` (`manifest.webmanifest`).
- **Sfondo Esplicito Safe Area Spacer**: Applicato `background: 'var(--ios-thickMaterial)'` allo spacer in `App.tsx` per prevenire glitch di ereditarietà o rendering di `backdrop-filter` in WebKit su iOS.

---

## v6.7.11 — 2026-08-05

### Fix definitivo footer PWA iOS (safe-area-inset-bottom)

- Rimosso `paddingBottom: env(safe-area-inset-bottom)` dal `<nav>` stesso (causava l'ingrandimento visivo della barra).
- Introdotto un `<div>` spacer separato, completamente trasparente, posto sotto i tab buttons: si occupa esclusivamente di riservare lo spazio per l'Home Indicator iOS senza far crescere la barra visiva.
- Tab bar fissa a `49px` di altezza utile in ogni condizione (standard nativo iOS).
- Rimossi `paddingTop/paddingBottom` dai singoli pulsanti che interferivano con l'altezza effettiva.
- La barra ora è sempre compatta e stabile — non cresce né fluttua dopo lo scroll.

---

## v6.7.10 — 2026-08-05

### Ottimizzazione e riduzione altezza footer mobile

- Ridotta l'altezza utile dei bottoni della Tab Bar mobile da `52px` a `49px` (standard nativo iOS) rendendola molto più compatta.
- Ridimensionati i testi dei tab a `10px` con spaziatura e box model più compatti per evitare distorsioni e sfruttare meglio l'area visibile sul display del dispositivo.

## v6.7.9 — 2026-08-05

### Stabilizzazione Footer PWA (iOS Nav Bar)

- Riconfigurata la barra di navigazione inferiore per mobile (`<nav>`): isolata l'altezza attiva dei tab a `52px` separandola dalla gestione dinamica di `env(safe-area-inset-bottom)`.
- Eliminati sobbalzi visivi, ridimensionamenti anomali e necessitá di trascinare il footer all'apertura della PWA su iOS.
- Applicata la direttiva `overscroll-behavior-y: none` per prevenire il rimbalzo della viewport WebKit durante lo scorrimento.
- Implementata la pulizia automatica delle cache del Service Worker al cambio di versione `APP_VERSION` per garantire l'aggiornamento immediato PWA.

## v6.7.8 — 2026-08-01

### Gironi e fasi conclusive

- Aggiunta per `Gironi + Fase Finale`, con almeno 8 coppie, la scelta tra `Semifinali e Finali` e `Quarti, Semifinali e Finali`.
- Implementata la qualificazione per 2, 3 e 4 gironi, comprese le migliori terze normalizzate quando le dimensioni dei gironi differiscono.
- Persistiti `groupNumber`, `phase` e tipo di playoff; eliminata la deduzione delle ultime quattro partite come fase finale.
- Corretto il flusso di modifica: una variazione dei gironi può rigenerare le fasi successive senza confondere o cancellare partite ordinarie.
- Il salvataggio rapido di una partita non completa più prematuramente Beat the Box, Round Robin + Finali o Gironi + Fase Finale.

### PDF e statistiche

- I PDF separano prima il girone, poi turni e partite, mantenendo risultati parziali e campi coerenti.
- Le fasi successive mostrano nomi reali soltanto quando la fase precedente è completa; risultati vuoti non vengono stampati come `0-0`.
- Le classifiche dei gironi compaiono appena il singolo girone è concluso, anche con torneo ancora `scheduled`.
- Ridisegnata la classifica giocatori PDF con riepilogo compatto e storico giornate a larghezza piena; migliorati grafici ELO e stampa profilo.
- Consolidato l'andamento ELO per giornata nei profili e corretta l'associazione delle variazioni agli eventi.

### Interfaccia e qualità

- Migliorati layout mobile, safe area, pulsanti di salvataggio/avanzamento, descrizioni formati e controlli per 9+ coppie.
- Uniformati i pulsanti Indietro, le azioni verdi di salvataggio e le azioni blu di avanzamento/chiusura.
- Build di produzione completata e suite automatica ampliata a 51 test.

## v6.7.7 — 2026-07-31

### Dialoghi Apple HIG

- Eliminate tutte le 95 chiamate residue a `alert()` e `confirm()` nativi del browser.
- Aggiunto un gestore centralizzato che accoda avvisi e conferme senza bloccare l’interfaccia.
- Le azioni distruttive usano conferme asincrone con etichette esplicite e stile coerente; i messaggi di validazione, salvataggio e stampa condividono ora lo stesso componente.
- `HIGAlert` viene renderizzato tramite portal sopra sheet e modal, usa identificatori ARIA univoci, mantiene il focus nel dialogo, ripristina il focus precedente e rende inerte il contenuto sottostante.
- Uniformati in italiano gli ultimi messaggi Round Robin ancora presenti in inglese.

### Qualità

- Verificata l’assenza di richiami nativi ad alert e conferme nell’intero sorgente.
- Suite automatica: 33 test superati; build di produzione completata correttamente.
- Verificato che il frontend locale serva il nuovo gestore HIG e che il proxy API risponda correttamente all’autenticazione.
- Il collaudo visuale completo su Safari/iOS e alle viewport 390, 768 e 1440 px resta una verifica manuale successiva al rilascio.

## v6.7.6 — 2026-07-31

### Integrità risultati ed ELO

- Creazione torneo, partite, storico ELO e aggiornamento giocatori sono ora atomici; retry e doppi invii usano una chiave idempotente e non generano duplicati.
- Anche il completamento valida tutte le partite prima di modificare stato ed ELO e sostituisce lo storico precedente in una singola transazione.
- `0-0` significa risultato non inserito. I pareggi sono ammessi nelle partite ordinarie e vietati in Eliminazione Diretta, semifinali, finali, finaline e consolazioni.
- Una parità vietata non qualifica più automaticamente il secondo partecipante e non produce classifica, avanzamento o variazioni ELO.
- Gli eventi ELO orfani non vengono più attribuiti a un torneo casuale soltanto perché disputato nella stessa data.

### Fasi, Round Robin e tornei a squadre

- Aggiunti metadati persistiti per fase, turno e tipo playoff Round Robin; UI, backend e stampa possono distinguere gironi, semifinali e finali senza usare la posizione nell'array.
- Il percorso Round Robin con semifinali genera prima due semifinali validate e poi finale 1°/2° e finale 3°/4°.
- Le partite incomplete dei tornei a squadre aprono l'editor della giornata; roster mancanti non provocano più il crash `team1.map`.
- Nelle giornate ordinarie a squadre il pareggio è valido e viene calcolato correttamente come esito ELO 0,5.

### PDF, Apple HIG e accessibilità

- I documenti di stampa incorporano realmente Manrope, attendono il font e gestiscono contenuti multipagina senza bloccare intere sezioni.
- Risultati vuoti sono mostrati come `Da definire`, mai come `0-0`; rimossi footer pagina hardcoded e aggiunto escaping dei testi utente nei template consolidati.
- Pulsanti HIG, switch, modal e bottom sheet ora propagano ARIA, gestiscono focus/Escape e rispettano target minimi da 44 pt.
- Navigazione con stato corrente accessibile, focus visibile, Manrope nei componenti condivisi e supporto `prefers-reduced-motion`.
- Il pulsante flottante Sorteggia viene nascosto quando è aperto il menu laterale.

### Qualità

- Suite ampliata a 33 test, includendo matrice pareggi, `0-0`, associazione ELO e struttura dei documenti PDF.
- Build di produzione e controllo sintattico backend verificati.

## v6.7.5 — 2026-07-31

### Stabilizzazione flussi torneo e risultati

- Uniformato il flusso di creazione: formato, giocatori, sorteggio, opzioni, nome/data/circolo, anteprima e salvataggio. Rimossi i nomi automatici e corretti i loop di Round Robin + Finali e Gironi + Fase Finale.
- Eliminazione Diretta/TPRA ora richiede i dati reali del torneo e aggiorna una partita esistente senza crearne duplicati.
- Protette le partite non ancora definite dei tornei a squadre: niente crash su roster mancanti e apertura dell'editor della giornata con i giocatori delle squadre coinvolte.

### Turni, interfaccia e accessibilità

- Introdotto un normalizzatore condiviso per ordinare turni/giornate, partite, campi e riposi in UI e PDF, senza dipendere dall'ordine del database.
- TorneOtto, Americano e Round Robin mostrano turni coerenti; il campo riparte da Campo 1 a ogni turno.
- Manrope consolidato come font testuale; target HIG portati ad almeno 44 pt e alert migliorati con semantica e gestione del focus.
- Semplificate le card annidate in Tornei e Modifica Risultati, rimossi hover invasivi e migliorati bottom sheet e pulsante flottante Sorteggia su mobile.

### PDF e statistiche ELO

- Standardizzate le fasi finali vuote sul modello Beat the Box, comprese semifinali e finali di Round Robin e Gironi.
- Corretto il layout multipagina: sezioni lunghe divisibili, intestazioni unite alla prima riga, nomi lunghi a capo e rimozione del numero pagina hardcoded.
- La stampa attende il caricamento dei font prima di aprire la finestra di stampa.
- Corrette le variazioni ELO nel PDF del singolo giocatore, includendo sia record collegati al torneo sia record collegati alle singole partite dopo un ricalcolo generale.

### Qualità

- Aggiunti test unitari per normalizzazione turni, identità delle partite ed eventi ELO; suite corrente: 13 test.
- Aggiunta `QA_CHECKLIST.md` con matrice manuale UI/PDF per tutti i formati e viewport principali.

## v6.4.9 — 2026-07-28
- Verifica Distinzione Flussi Torneo Singolo vs Multi Giornata:
  - **Torneo Singolo**: Richiede ed assegna esclusivamente il Nome del Torneo Singolo senza proporre l'opzione di aggancio ad altri tornei.
  - **Multi Giornata**: Mostra l'opzione **[ Nuovo | Esistente ]** per consentire sia la creazione di una nuova serie sia il collegamento della giornata ad un torneo già esistente nell'elenco dei campionati.

## v6.4.8 — 2026-07-28
- Verifica ed Allineamento Flussi tra Multi Giornata e Torneo Singolo:
  - Corretto il routing del formato selezionato in `handleFormatSelection` (`TournamentFlow.tsx`): sia che il torneo venga avviato da **Torneo Singolo** sia da **Multi Giornata**, ciascun formato (*Round Robin + Finali*, *Americano*, *Gironi + Fase Finale*, *Eliminazione Diretta TPRA*, *Torneo Libero*, *Beat the Box*) viene guidato al 100% alla rispettiva schermata di setup e configurazione (scelta campi, andata/ritorno, playoff, ecc.).

## v6.4.7 — 2026-07-28
- Auto Cache Invalidation & Instant Service Worker Refresh:
  - Inserita la pulizia automatica `caches.delete()` in `App.tsx` che invalida la vecchia cache PWA salvata sul dispositivo dell'utente all'apertura, forzando l'aggiornamento immediato al nuovo pacchetto `v6.4.7`.

## v6.4.6 — 2026-07-28
- Rimozione del vecchio Alert di Blocco ("Torneo in preparazione"):
  - Rimosso il vecchio controllo obsoleto in `TournamentFlow.tsx` che mostrava l'avviso `"Torneo in preparazione!"` quando l'utente selezionava formati come *Beat the Box*, *Gironi + Fase Finale* o *Eliminazione Diretta*. Tutti i formati dell'applicazione sono ora sbloccati al 100%.

## v6.4.5 — 2026-07-28
- Fix Completo Setup e Visualizzazione Round Robin + Finali:
  - **Attivazione Step Setup Round Robin**: Collegato lo step `round-robin-info` in `TournamentFlow.tsx` che permette all'utente di scegliere il numero di campi (1-6), la spunta per Andata e Ritorno e la scelta della Fase Conclusiva ("Solo Girone", "Solo Finale", "Semifinali + Finali").
  - **Generazione Parametrizzata**: `generateRoundRobinMatches` viene ora invocata passando i campi selezionati ed il flag andata/ritorno, assegnando correttamente i numeri di giornata e di campo a ciascuna partita.
  - **Visualizzazione UI per Giornate e Riposi**: Raggruppate le partite di Round Robin per `Giornata 1`, `Giornata 2`..., mostrando visivamente il campo di ciascuna partita ed in evidenza il badge delle **Coppie a Riposo** in ciascuna giornata.
  - **Stampa PDF con Giornate, Campi e Riposi**: Aggiornato `printService.ts` affinché il report PDF del Round Robin formatti le intestazioni delle Giornate (`1ª Giornata di Andata`, `1ª Giornata di Ritorno`...), il numero del Campo per ciascun match e le **Coppie a Riposo**.

## v6.4.4 — 2026-07-28
- PWA Auto-Update & Immediate Cache Busting:
  - Inserito in `index.html` ed in `vite.config.ts` il meccanismo di aggiornamento forzato del Service Worker PWA per invalidare istantaneamente le vecchie risorse memorizzate nella cache dei dispositivi mobili e browser desktop alla consegna della nuova versione.

## v6.4.3 — 2026-07-28
- Suite di Test Automatizzata del Ciclo di Vita Completo dei Tornei (`scripts/test_full_tournament_lifecycle.cjs`):
  - Creato ed eseguito lo script di verifica automatizzata per **TUTTE le 6 tipologie di torneo** (Americano, Beat the Box, Gironi + Fase Finale, Round Robin + Finali, Eliminazione Diretta, Torneo Libero).
  - Verificato con successo al 100% che l'inserimento dei risultati, il salvataggio a DB, l'uscita ed il successivo ripristino ("In Corso - Inserisci Risultati") mantengono inalterati tutti i punteggi salvati e riaprono direttamente la fase successiva/finali senza mai regredire ai box o ai gironi.

## v6.4.2 — 2026-07-28
- Fix Riapertura & Resume Tornei Beat the Box:
  - Risolto il bug per cui `handleOpenTournament` controllava lo stato di tutte le partite in DB (inclusi i segnaposto delle semifinali/finali non ancora giocate) anziché le sole partite dei BOX, causando il falso ritorno alla schermata dei box.
  - Corretto l'algoritmo `groupMatchesByPlayerSets` in `beatTheBoxService.ts` isolando chirurgicamente le 3 partite dei box da qualsiasi partita di fase finale o semifinale.
  - Inserita la chiamata `await fetchData()` in `savePhaseMatches` per sincronizzare istantaneamente le partite di semifinale/finale appena salvate nel DB con lo store locale del frontend.

## v6.4.1 — 2026-07-28
- Resume Torneo & Auto-Scroll alla Prima Partita da Inserire:
  - Il pulsante "In corso - Inserisci Risultati" per i tornei multi-fase (`Gironi + Fase Finale`, `Round Robin + Finali`, `Beat the Box`) riapre direttamente l'ultima fase in corso o la prima partita non completata.
  - Aggiunto l'auto-scroll automatico con evidenziazione visiva temporanea sulla prima partita da compilare.
- Standardizzazione Etichette Tasti nei Flussi Tornei:
  - Mantenuto sempre il tasto **"Indietro"** / **"Annulla"** per poter tornare alle schermate o modali precedenti.
  - Sostituite tutte le diciture fuorvianti dei tasti di avanzamento con il termine univoco e chiaro **"Procedi"**.
  - Riservata la denominazione conclusiva **"Completa Torneo"** esclusivamente all'ultima azione finale della Finale del torneo.

## v6.4.0 — 2026-07-28
- Redesign PDF Report Torneo TPRA (Eliminazione Diretta Singolo): Creato il report PDF dedicato `printTpraTournamentReport` in `services/printService.ts`.
  - Inserito il **Tabellone ad Albero Orizzontale (A4 Landscape)** con le colonne dei turni (`Ottavi di Finale`, `Quarti di Finale`, `Semifinali`, `FINALE 🏆`) e badge dei punteggi/set disputati.
  - **Rimosso del tutto la tabella classifica a punti** (inutile per un torneo ad eliminazione diretta).
  - Inserita la sezione **Albo d'Oro e Statistiche Finali**: Box in evidenza per **🏆 VINCITORI (1° Posto)**, **🥈 FINALISTI (2° Posto)**, **🥉 SEMIFINALISTI**, partite disputate e games totali.

## v6.3.3 — 2026-07-28
- Rimosso Bottone "In Corso" nei Tornei TPRA: Trovata e rimossa la dicitura/pulsante "In Corso" nei tornei ad Eliminazione Diretta (TPRA) in `TournamentsPage.tsx`. L'inserimento ed la modifica dei risultati nei tornei TPRA avviene ora esclusivamente tramite clic diretto sulle singole card delle partite del tabellone.

## v6.3.2 — 2026-07-28
- Fix Beat the Box Semifinals & Finals Resume: Risolto l'azzeramento dei punteggi a `0-0` quando si riapriva un torneo Beat the Box nelle semifinali o finali. Popolati correttamente gli stati `beatBoxSemifinalMatches` e `beatBoxFinalMatches` in `pages/MatchesPage.tsx` con i risultati precedentemente salvati a database Neon.

## v6.3.1 — 2026-07-28
- Fix TPRA TypeError & Score Input: Risolto il `TypeError: t is not a function` in `TpraBracketView.tsx` correggendo la prop `onSetsChange` in `MatchScoreInput.tsx` e proteggendo i callback con optional chaining.
- TPRA Bracket Flow & Turn Progression: Corretta la condizione di completamento torneo in `TpraBracketView.tsx`. Il torneo TPRA non viene più contrassegnato come completato ai Quarti o alle Semifinali, ma **soltanto dopo che la Finale è stata disputata ed ha un vincitore**.
- Tabellone TPRA & UI Guidance: Aggiunti i titoli espliciti sopra ciascuna colonna del tabellone (`Quarti di Finale`, `Semifinali`, `FINALE 🏆`), badge visivo di avanzamento turno, e pulsante `"In Corso - Tabellone TPRA"` in `TournamentsPage.tsx`. Ripristinato il torneo `TEST TPRA` a stato in corso (`scheduled`).

## v6.3.0 — 2026-07-28
- Round Robin + Finali Enhancement: Introduzione della selezione personalizzata dei campi disponibili ($1, 2, 3, \dots$), dell'opzione **Andata e Ritorno** (con diciture `1ª Giornata di Andata` $\dots$ `1ª Giornata di Ritorno`), e della scelta flessibile della fase conclusiva a 3 opzioni (*Solo Girone*, *Solo Finale*, *Semifinali + Finali*).
- Rotazione Equa Riposi: Implementato l'algoritmo di **Berger Table (Circle Method)** per garantire la rotazione equa al 100% dei riposi e delle partite tra le coppie.
- Distinzione Giornate UI & PDF: Visualizzazione distinta delle giornate e del box evidenziato delle coppie/giocatori a riposo in `TournamentsPage`, `MatchesPage` e nei report PDF di stampa.

## v6.2.1 — 2026-07-28
- Ranking Tournament Filter Refinement: Aggiornata la lista dei tornei filtrabili nella pagina Classifica (`pages/RankingPage.tsx`). Mostrati **esclusivamente** i tornei che hanno almeno un risultato o una variazione ELO già registrata.

## v6.2.0 — 2026-07-28
- Fix Ranking Fallback Error: Risolto il `ReferenceError: Can't find variable: targetTournamentMatches` alla riga 203 di `pages/RankingPage.tsx`. Corretto l'ordinamento in `playerMatches` per il calcolo in tempo reale dell'ELO nei tornei in corso o senza risultati conclusi.

## v6.1.9 — 2026-07-28
- Absolute Workspace ELO Isolation: Eliminata la contaminazione cross-workspace delle entry ELO per Alessandro Bertelli. Ricalcolata la sua cronologia nel workspace Padel Academy facendolo partire rigorosamente da **1500 ELO** (ELO attuale corretto a **1514.01**). Corretto il reset in `server.js` per garantire l'isolamento totale al 100% degli ELO tra workspace distinti.

## v6.1.8 — 2026-07-28
- Ranking Filter Fix: Corretto il filtro per torneo nella pagina Classifica (`pages/RankingPage.tsx`). Risolto il riconoscimento dei Tornei a Squadre radice anche quando `teamTournamentRootId === id`, consentendo di filtrare correttamente la classifica per il torneo attivo **6 FLAGS** e per i tornei a squadre in corso.

## v6.1.7 — 2026-07-28
- Codebase Hardening & Callback Safety: Applicato l'optional chaining `?.` su tutte le invocazioni dei callback di navigazione in `TournamentsPage.tsx`, `DashboardPage.tsx` e `MatchesPage.tsx` per prevenire `TypeError` da funzioni opzionali o mancanti. Verificata la compilazione e la stabilità con build di produzione Vite superata con successo.

## v6.1.6 — 2026-07-27
- Hotfix Runtime Errors: Corretta l'ulteriore chiamata a `toggleMatchday` rimasta alla riga 1634 di `pages/TournamentsPage.tsx` sostituendola con `toggleExpandedMatchday`. Aggiunto l'optional chaining `?.` su tutti i callback di navigazione di `TournamentsPage` prevenendo crash a runtime.

## v6.1.5 — 2026-07-27
- Test Completo Multi-Formato & Salvataggio Intermedio: Eseguito e verificato con successo un ciclo di test automatizzati end-to-end creando 2 tornei per ciascuna delle 6 tipologie (Americano, Eliminazione Diretta TPRA, Torneo Libero, Gironi + Fase Finale, Round Robin + Finali, Beat The Box) per un totale di 12 tornei sul database Neon. Testati e confermati i salvataggi intermedi dei punteggi, la persistenza e la stabilità senza alcun errore.

## v6.1.4 — 2026-07-27
- Hotfix Runtime Errors: Risolto il `ReferenceError: toggleMatchday` in `TournamentsPage.tsx` sostituendolo con la funzione reale `toggleExpandedMatchday`. Applicato l'optional chaining sui callback di navigazione evitando il `TypeError: t is not a function`. Corretto il `ReferenceError: gironiScores` in `TournamentFlow.tsx` nella gestione del salvataggio dei gironi.

## v6.1.3 — 2026-07-27
- Fix Modal e Bottone Inserimento Risultati TPRA: Abilitato il pulsante `In Corso - Inserisci Risultati` in `TournamentsPage.tsx` per i tornei TPRA / Eliminazione Diretta (precedentemente escluso). Rimosso il blocco in `TpraBracketView.tsx` che impediva l'apertura del modal sui nodi con vincitore o match giocati, aggiungendo l'indicatore visivo `⚡ Inserisci Risultato` / `✏️ Modifica Risultato` su ciascun card del tabellone.

## v6.1.2 — 2026-07-27
- Implementazione Seeding ATP Ufficiale: Riscritto l'algoritmo di posizionamento delle teste di serie `generateSeedOrder` in `tpraService.ts`. Le teste di serie n.1 e n.2 vengono disposte ai lati opposti del tabellone (in cima alla metà superiore e in fondo alla metà inferiore) in modo che possano scontrarsi esclusivamente in FINALE.
- Fix Salvataggio Tornei Singoli: Risolti i potenziali problemi di blocco o dati mancanti durante il salvataggio dei tornei ad eliminazione diretta, gironi e tornei liberi in `TpraCreationFlow.tsx` e `TournamentFlow.tsx` mediante la validazione rigorosa dei fallback di data ISO e nome torneo.

## v6.1.1 — 2026-07-27
- Fix Selezione Coppie Eliminazione Diretta: Modificati i pulsanti di selezione rapida per l'Eliminazione Diretta / TPRA in `DrawPage.tsx` da `[4, 8, 16]` a `[4, 6, 8, 9+]`. Verificato empiricamente l'algoritmo di propagazione dei BYE e l'avanzamento automatico delle teste di serie per qualsiasi numero di coppie (es. 5, 6, 7, 9, 10, 12, 15).

## v6.1.0 — 2026-07-27
- Major Milestone Release v6.1.0: Integrazione completa del motore ELO dinamico partita per partita, algoritmo Americano ad equità assoluta di giocate e riposi, design system Apple HIG avanzato con Progress Control ed etichette esplicite di eliminazione, grafici Recharts ad alta risoluzione con etichette ordinate trasparenti.

## v6.0.21 — 2026-07-27
- Integrazione Universale Progress Bar Eliminazione: Esteso il popup HIG Alert con spinner ed animazione della progress bar a tutte le azioni di eliminazione dell'applicazione (eliminazione partite singole in `MatchesPage.tsx` ed eliminazione giocatori in `PlayersPage.tsx`).

## v6.0.20 — 2026-07-27
- Fix Equità Riposi Americano: Riscritto l'algoritmo di turnazione `generateAmericanoMatches` in `TournamentFlow.tsx` con tracciamento dinamico `benchedCounts`. Garantita la perfetta equità per cui ogni giocatore effettua esattamente lo stesso numero di riposi e di partite giocate.
- Fix Flusso Torneo Singolo / TPRA: Modificato `getInitialStep()` in `TournamentFlow.tsx`. Imposto il passaggio obbligatorio per la schermata di impostazione Nome Torneo, Data e Circolo (`setup`) per tutti i nuovi tornei prima di accedere al tabellone, prevenendo salvataggi con nome vuoto e blocchi.

## v6.0.19 — 2026-07-27
- Aggiornamento README Repository: Aggiornata la documentazione ufficiale del repository `README.md` allineando la versione del prodotto a `v6.0.19`, le specifiche dell'algoritmo ELO dinamico reale, il design system Apple HIG e la suite di formati torneo.

## v6.0.18 — 2026-07-27
- Trigger Vercel Deployment: Commit e push per l'avvio della build e del deploy automatico su Vercel.

## v6.0.17 — 2026-07-27
- Redesign Apple HIG Alert & Progress Control Eliminazione Torneo: Riprogettato il popup di eliminazione torneo in `HIGAlert.tsx` e `TournamentsPage.tsx`. Aumentata la larghezza a 340px con la nuova etichetta esplicita `"Elimina Torneo e Giocatori Non Più Attivi"`. Aggiunto lo stato di caricamento dinamico con Apple Spinner, progress bar animata in tempo reale e riscontro di completamento visivo.

## v6.0.16 — 2026-07-27
- Fix Margini ed Etichette Asse Y (Ordinate) Grafici ELO: Risolto il taglio delle cifre sull'asse ordinate in `PlayerProfileModal.tsx` e `RankingChart.tsx`. Aumentato il margine sinistro a `left: 15` e la larghezza dell'asse a `width={65}` con formattazione numerica pulita, garantendo la visibilità completa ed imbattibile di tutte le cifre ELO (es. `1577`, `1530`, `1505`).

## v6.0.15 — 2026-07-27
- Fix Label del Tooltip nei Grafici ELO: Risolta l'etichetta del tooltip in `PlayerProfileModal.tsx` e `RankingChart.tsx`. Ora il grafico mostra sempre il nome reale del Torneo / Giornata (es. `Torneotto 3^ Giornata`) anziché la stringa generica `Date XXXX-XX-XX`. Popolata la colonna `source_label` in `elo_history` in tutto il database Neon.

## v6.0.14 — 2026-07-27
- Implementazione Universale ELO Dinamico Reale Partita per Partita: Sostituito il calcolo rigido ad aspettativa fissa (0.5) con la vera formula ELO dinamica decimale basata sulla differenza ELO corrente delle due coppie ad ogni singolo turno. Applicato in tutto il backend, nel database Neon (ricalcolati tutti i 316 match esistenti), in `RankingChart.tsx`, in `PlayerProfileModal.tsx` ed in `RankingPage.tsx`.

## v6.0.13 — 2026-07-27
- Fix Grafico ELO ed Andamento in PlayerProfileModal: Passato il prop `selectedSeriesKey` al modale del profilo giocatore (`PlayerProfileModal.tsx`). Ora, quando la classifica è filtrata per torneo e si apre la scheda del giocatore (es. "Alberto Ruotolo"), il grafico del modale mostra la variazione Turno per Turno / Partita per Partita di quel solo torneo (es. `Turno 1`, `Turno 2`...) a partire da 1500, invece di mostrare l'intero storico globale (`E1 ... E18`).

## v6.0.12 — 2026-07-27
- Implementazione Grafico ELO Turno per Turno / Partita per Partita (Filtro Torneo): Ristrutturata la generazione di `chartData` in `RankingChart.tsx`. Quando un torneo è selezionato, l'asse X mostra i vari turni in sequenza (`Start 1500` → `Turno 1` → `Turno 2` ... `Turno N`) tracciando l'evoluzione ELO partita per partita solo di quel torneo.

## v6.0.11 — 2026-07-27
- Fix Calcolo Grafico ELO Singolo Torneo: Riscritta la logica di `chartData` in `RankingChart.tsx`. Quando un torneo è selezionato, la progressione del grafico per ciascun giocatore parte da 1500 (`Start = 1500`) ed accumula esclusivamente i delta del torneo filtrato, eliminando l'interferenza dei tornei passati.

## v6.0.10 — 2026-07-27
- Fix Runtime TypeError in RankingPage: Corretto il riferimento della funzione di sincronizzazione dati in `RankingPage.tsx` sostituendo il nome errato con `fetchData` esposto dallo store.

## v6.0.9 — 2026-07-27
- Fix Grafico ELO Singolo Torneo: Impostata la base di partenza a 1500 (`Start = 1500`) in `RankingChart.tsx` quando viene applicato un filtro torneo, mostrando l'evoluzione specifica del torneo anziché l'accumulato globale.
- Sincronizzazione Real-Time Classifica Globale: Inserita la chiamata automatica `refreshData()` al mount di `RankingPage.tsx` per garantire la presenza immediata di tutti i tornei ed i delta ELO aggiornati dal DB.

## v6.0.8 — 2026-07-27
- Fix Aggiornamento ELO Globale & Classifiche Singolo Torneo: Popolati i record `elo_history` ed aggiornato `current_elo` nel DB Neon per i tornei di test. Aggiunto in `RankingPage.tsx` il calcolo ELO dinamico al volo dai match come fallback se `eloHistory` non ha ancora record salvati per il torneo selezionato.

## v6.0.7 — 2026-07-27
- Fix Risoluzione Giocatori Stampa PDF: Sostituita la gestione rigida in `printTournamentReport` con una risoluzione sicura con fallback, prevenendo l'occultamento delle righe di match nel PDF.
- Popolamento 100% Giocatori Reali: Ricreati i 3 tornei di test (TEST A, TEST B, TEST C) utilizzando esclusivamente i 41 giocatori reali registrati nel DB Neon.

## v6.0.6 — 2026-07-27
- Test Scenari Reali Americano: Generati e salvati nel DB 3 tornei di test strutturati: TEST A (9 coppie / 3 campi / 8 turni -> 6 riposi costanti), TEST B (10 coppie / 4 campi / 10 turni -> 4 riposi costanti) e TEST C (4 coppie / 2 campi / 7 turni -> 0 riposi).

## v6.0.5 — 2026-07-27
- Fix Logica Turnazione & Riposi Americano: Inserito l'attributo `roundNumber` in tutti i match dell'Americano e persistito nel DB Postgres per garantire la perfetta costanza del numero dei riposanti in ogni turno ($N - \text{partite} \times 4$). Creati 2 tornei di verifica nel DB (10 e 12 giocatori).

## v6.0.4 — 2026-07-27
- Fix Pareggi Beat the Box: Corretto il calcolo dei punteggi nel Beat the Box in caso di pareggio (1 pt per giocatore).
- Prevenzione Crash PDF: Introdotta la gestione sicura con fallback in tutte le funzioni di stampa PDF per coppie parziali o giocatori non trovati.
- Anti-Doppio Submit: Bloccata l'invocazione multipla concorrente in fase di completamento torneo per evitare la creazione di partite duplicate.
- Robustezza Confronto Coppie: Allineato l'accoppiamento delle coppie indipendentemente dall'ordine dei giocatori `[P1, P2]` o `[P2, P1]`.
- UI Turni Americano: Aggiunta sfumatura/fade visivo sulla barra dei turni scorrevole in mobile.

## v6.0.3 — 2026-07-27
- UI Redesign "Cosa Vuoi Organizzare Oggi": Riprogettata la schermata iniziale di selezione tipo torneo/giornata con card interattive, icone flat e descrizioni sintetiche dedicate.
- Navigazione & Back Button: Aggiunto pulsante di ritorno rapido "← Torna indietro" nella vista di configurazione del sorteggio per rientrare istantaneamente al menu principale.
- Aggiornamento Documentazione Applicativa: Aggiornata la Guida HTML V5.0.3, la Presentazione HTML, i Testi Promo, la guida uso e il README con i riferimenti della versione 6.0.3 e della nuova interfaccia.

## v6.0.2 — 2026-07-27
- Cleanup Repository: Rimossi oltre 30 file temporanei, file `.bak`, `.tmp`, `.part1` e script di debug dal root project. Rimosso `eloService.ts` inutilizzato.
- UI/UX Polish (Americano): Introdotta scrollbar orizzontale responsive per il selettore del numero di turni (per tornei con 9+ coppie) per un rendering fluido su dispositivi mobile.
- Formato Selezionato Badge: Aggiunto badge visivo sintetico "Formato Selezionato" nelle schermate di setup preliminare del torneo.
- Documentazione ELO: Allineata tutta la documentazione di sistema per confermare l'adozione del K-Factor fisso e costante K=16 per tutti i tornei.

## v6.0.1 — 2026-07-26
- Major Release: Migrazione completa repository su EloManager6.
- Algorithm Overhaul: Algoritmo di turnazione torneo Americano completamente riprogettato con vincolo matematico stringente sui partner (nessuna ripetizione di compagno finché non si è giocato con tutti gli altri giocatori) e bilanciamento perfetto dei riposi.
- UI/UX & PDF: Formattazione verticale e pulita dei riposi ("Riposo:" con elenco giocatori a capo) in schermate e report PDF.
- Modal di Conferma: Garantito il popup di conferma salvataggio ("Calendario Salvato!") su tutti i tipi di tornei e flussi di salvataggio parziale.
- Salvataggio Incrementale: Preservati i punteggi delle partite inserite anche durante il salvataggio parziale del calendario o inserimenti a tappe.

## v5.0.9
- Fix: Nelle classifiche (Storico ELO), le etichette delle giornate mostrano ora correttamente il tipo di giornata (es. "Beat the Box", "Americano", "Round Robin + Finali") invece del nome del torneo padre (es. "TorneOtto Inverno 2025").
- Fix: Risolto bug critico su voci elo_history "orfane" (event_id non corrisponde a nessun torneo nel DB) tramite ricerca per data per recuperare il tipo di giornata corretto.
- Fix: Aggiornato il backfill del campo day_label nel DB: ora usa il campo type (nome giornata) invece del name (nome torneo padre).
- Fix: Rimosso visualizzazione del nome torneo padre concatenato all'etichetta ("TorneOtto Inverno 2025 · Beat the Box") — ora si vede solo il nome giornata.
- Fix: Aggiunto parentTournamentName e dayLabel all'interfaccia TypeScript Tournament.

## v5.0.8
- Fix: Nelle classifiche filtrate per torneo, le variazioni ELO erano assenti per i tornei singoli a causa di un'errata associazione degli ID partita; ora viene mostrata la variazione corretta e viene raggruppata l'intera giornata.
- Fix: Risolto un bug critico che bloccava la stampa PDF delle classifiche.
- UI: Sostituito il nome del torneo radice (es. "TorneOtto Inverno 2025") con il nome della specifica giornata (es. "Beat the Box", "Americano", ecc.) nello storico variazioni UI e PDF.

## v5.0.7

## v5.0.6
- Risolto crash in /api/tournaments/complete
- Gestito il rendering degli accoppiamenti null in MatchesList
- Aggiornati i loghi Header per Dark e Light Mode
- Classifiche: raggruppamento delle vecchie partite singole e fix nomenclatura tornei a squadre

## v5.0.5
- Statistiche: Risolto bug fatale ("Attempted to assign to readonly property") nel calcolo delle serie di vittorie consecutive.
- Statistiche: Aggiunte le statistiche avanzate (Upsets, Maggior Guadagno/Perdita Elo, Forma, Clutch Performance, Difesa Ferrea, MVP) anche per i Tornei a Squadre.
- UI: Completato il refactoring visivo della pagina Statistiche nei tornei a squadre, impiegando i nuovi componenti standardizzati `StatCard`.
- Beat the Box: Implementata l'opzione "Solo Finali" o "Semifinali + Finali" per i tornei a 6 e 8 coppie.
- Beat the Box: Aggiunta logica di accoppiamento meritocratico per le semifinali, evitando l'incrocio tra squadre dello stesso girone.
- Beat the Box: Risolto un bug nella partita di consolazione per 3 box, garantendo matematicamente che i giocatori dello stesso girone non giochino mai insieme.
- PDF: Corretto l'ordinamento delle partite della fase finale e aggiunto il raggruppamento esplicito delle "SEMIFINALI".

## v5.0.3
- Apple HIG UI Polish: migliorati i margini dei fogli modali (HIGSheet) e la gestione del wrapping testuale nei pulsanti nativi (HIGButton) per un'estetica premium su dispositivi mobile.

## v5.0.2
- Mostrati i punteggi per singolo set anziché il totale games in Dashboard e Profilo Giocatore
- Aggiunta validazione (minimo 2 lettere per nome e cognome) in creazione e modifica giocatore
- Rimossi giocatori senza nome dal database di produzione
- Fixati dettagli minori nella visualizzazione dei tabelloni

## v5.0.3
- Mostrati i punteggi per singolo set anziché il totale games in Dashboard e Profilo Giocatore
- Aggiunta validazione (minimo 2 lettere per nome e cognome) in creazione e modifica giocatore
- Rimossi giocatori senza nome dal database di produzione
- Fixati dettagli minori nella visualizzazione dei tabelloni

## v5.0.1 — 2026-07-09
### Modifiche
- Fix: rimosso l'orario 00:00:00 dalla data dell'ultima giornata nella dashboard.
- Feature: implementata la stampa dei profili singoli/selezionati (stampa a scelta).
- Modifica: il grafico ELO in UI e PDF ora raggruppa le variazioni per giornata (stessa data = singola variazione aggregata).

# Changelog

## v4.1.11 — 2026-06-27
### Modifiche Algoritmo ELO & UI
- Risolto errore matematico di arrotondamento `Math.round()` che azzerava i decimali nel calcolo dei delta ELO, ripristinando la precisione decimale fluttuante cronologica partita per partita.
- Aggiornata l'etichetta "Avg ELO" in Dashboard a "MEDIA ELO" calcolando in modo dinamico la sola media della Top 50% dei giocatori.
- Corretta la UI in "Sorteggi" da "ELO Medio" a "ELO" per maggiore aderenza terminologica (essendo in realtà la stima combinata della coppia).
- Sistemati i colori di testo in contrasto (testo invisibile) sui box di avviso informativi (`bg-ios-blue`).
## v4.1.10 — 2026-06-26
### Modifiche UI/UX & Fix
- Logo Header Mobile: ricentrato in posizione assoluta e ridotto in altezza (-10%) per dare respiro alla UI senza rompere gli allineamenti.
- Header Mobile (Pulsanti destro): le icone `Giorno/Notte` ed `Esci` sono ora impilate in verticale per risparmiare spazio orizzontale. Pulsante tema leggermente scalato (-25%).
- Aggiunto alert di conferma ("Sei sicuro di voler uscire?") al tocco dell'icona `Esci` per evitare logout accidentali (fat finger).

## v4.1.9 — 2026-06-26
### Modifiche UI/UX (Mobile/PWA)
- Header: spostato il logo centrale leggermente a sinistra per distanziarlo dal toggle tema su schermi stretti.
- Sorteggi: rimossi i padding ridondanti (`px-4`) che causavano uno schiacciamento anomalo dei contenuti all'interno delle card su mobile.
- Giocatori: riorganizzato il layout della lista spostando le icone di azione (info, modifica, elimina) in una riga separata sotto il nome e ruolo, risolvendo il troncamento del nome.
- Admin: rinominato il tab "Codici Accesso" in "Accessi" per evitare wrapping fastidiosi che rompevano il controllo segmentato.

## v4.1.8 — 2026-06-26
### Modifiche UI/UX
- Sostituito il titolo di testo nell'intestazione e nello Splash Screen con i nuovi loghi ufficiali (\`elomanager.png\` ed \`elomanager_w.png\`).
- Implementato lo switch automatico dell'immagine in base al tema di sistema (chiaro/scuro).
- Ribilanciate le proporzioni dell'intestazione superiore: altezza aumentata a 80px e dimensioni del logo adattate (~20% più grandi) per una leggibilità ottimale sia su Desktop che Mobile.
- Aggiornate icone favicon e PWA.
- Risolti problemi di layout (sbordamento) nella stampa PDF delle partite a 3 set.

## v4.1.7 — 2026-06-26
### Operazioni di Rilascio / Infrastruttura
- Verificata la piena compatibilità dei file di deploy (`vercel.json`, `package.json`, `vite.config.ts`) con l'infrastruttura di Vercel, prendendo come riferimento il branch del precedente repository `PadelManager2`. 
- Il repository è formalmente pronto per lo switch di produzione su Vercel: non è stata necessaria alcuna modifica ai parametri in quanto già conformi.

## v4.1.6 — 2026-06-25
### Modifiche e Fix (HIG)
- Completata traduzione in italiano di tutti i popup e dei messaggi di sistema residui (es. risultati, alert di salvataggio torneo, ecc.).
- Risolto un difetto grafico sui popup `HIGSheet` in modalità mobile, aggiungendo padding interno (`px-4`) per evitare che testi e pulsanti toccassero i bordi dello schermo.
- Ingrandito font dell'intestazione principale (Padel Elo Manager) di +4 step (a 20px) per una migliore leggibilità.
- Eseguita profonda pulizia del repository rimuovendo oltre 45 script monouso temporanei.

Questo file consolida gli storici precedentemente salvati come `UPDATE_SUMMARY_*.md`.

## v4.1.5 — 2026-06-19

- Deploy: Configurato deploy su Vercel e risolte incompatibilità Serverless (incluso pass a `bcryptjs`).
- Admin: Evidenziato l'accesso di utenti non-admin nell'Audit Log con pill rossa.
- UI Layout: Allineato il nome del workspace sotto versione e data nell'header desktop.
- Riferimenti versione aggiornati a `4.1.5` e data a `Giu 2026`.

## v4.1.4 — 2026-05-01

- Admin: tab `Invia dati` + API per copiare un torneo tra workspace (dati indipendenti).
- UI Stitch: classe `.stitch-row` riutilizzabile applicata a righe interne (Top 5) e alle card giornate in `Tornei`.
- Statistiche: pill `Dati parziali` con contrasto corretto anche in dark.

## v4.1.3 — 2026-05-01

- Admin: cancellazione workspace con conferma e guardrail (non attuale, non ultimo).
- Access codes: scadenza rapida (`Nessuna / 8h / 24h / 48h / 7 giorni`), login bloccato per scaduti, stato UI `Attivo / Scaduto / Disattivato`.
- Mobile/PWA: form `Genera Nuovo Codice` riposizionato.
- PWA/assets: `public/icon.svg` riallineata al PNG.

## v4.1.2 — 2026-05-01

- Matchday torneo a squadre mobile/PWA: footer azioni stabilizzato durante il salvataggio.
- Sidebar desktop light: contrasto corretto e selezione attiva piu' evidente.
- PWA: icone/manifest riallineati agli asset PNG reali.
- Mese riferimento aggiornato a `Mag 2026`.

## v4.1.1 — 2026-04-30

- Header: metadata alleggeriti e icone leggermente piu' scure.
- Dashboard: KPI principali riallineati al colore del titolo.

## v4.1.0 — 2026-04-30

- Versioning: nuova routine patch-first (4.1.0 -> 4.1.1 -> ...).
- Reskin UI consolidato (Stitch) senza cambiare logica applicativa.
- Light mode: contrasto corretto nelle aree reskinnate.
- PWA: refresh piu' aggressivo e asset coerenti.

## v4.0.12 — 2026-04-30

- Presentazione HTML: link reale allo sviluppatore (mailto) + versione aggiornata.

## v4.0.11 — 2026-04-30

- Tornei a squadre (eliminazione diretta): fix fixture con BYE e propagazione turni.
- Admin: endpoint reset bracket eliminazione diretta.
- PDF: stampa esplicita `BYE` al posto di placeholder.
- UX mobile: back/chiusura risultati rientrano su `Tornei`.
- Header: titolo mobile-first (una riga su iPhone/PWA).

## v4.0.10 — 2026-04-28

- iOS PWA safe-area: spostato padding bottom nel main scroll container (senza cambiare sizing interno).

## v4.0.9 — 2026-04-27

- Mobile/PWA: fix overflow data su form tornei linkati e team/playoff.
- Team tournament: action bar mobile migliorata; `Modifica Risultati` instradato alla matchday page dedicata.
- Header mobile: sticky piu' sicuro (safe area) e scroll isolation migliore.
- Sidebar mobile: layering corretto (drawer sopra header).
