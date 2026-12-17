# Checklist QA UI e PDF

Questa checklist usa esclusivamente fixture locali o tornei di prova esplicitamente autorizzati. Non usare il Workspace Principale per test automatici.

## Matrice minima

Eseguire ogni formato in stato `scheduled` e `completed`:

- TorneOtto 30': 4 coppie, 3 turni, 2 campi.
- Americano: 4, 5 e 6 coppie; 1, 2 e 3 campi; almeno un turno con riposo.
- Americano, calendario equilibrato (dal 04/12/2026): con 10 giocatori / 2 campi / 9 turni nessun compagno ripetuto,
  ogni giocatore ha affrontato tutti, nessuno gioca più di una partita di differenza; il foglio in bianco coincide con
  il calendario a schermo; le giornate salvate prima della modifica si riaprono con le loro partite.
- Round Robin + Finali con "Semifinali + Finali": schermata "Semifinali" con "Semifinale 1 / 2" e "Procedi alle Finali"
  (nessuna conferma di finalizzazione); classifica finale e report con il podio deciso da finale e finale 3°-4°.
- Gironi + Fase Finale: classifica finale con il podio deciso da finale e finalina, poi le altre coppie per punti.
- Tornei → card sotto la giornata: Messicano (tutti i turni), Torneo Libero e Eliminazione Diretta con risultati inseriti
  dalle card; nessun "Errore durante il salvataggio"; Messicano e Torneo Personale si concludono da "In Corso".
- Torneo a Squadre → Modifica squadra con nomi simili a giocatori esistenti: compare la finestra "giocatore simile".
- Torneo Personale (dal 05/12/2026): Girone Italiano + Ritorno + Semifinali + Finali con 4 coppie / 2 campi (12 partite,
  Andata/Ritorno sulle card); Girone Italiano + Quarti + Semifinali + Finali con 8 coppie / 4 campi (quarti 1-8, 4-5,
  2-7, 3-6; pareggio nei quarti rifiutato); TorneOtto + Finali (6 partite); Box singoli 16 giocatori / 4 campi + Quarti.
  Costruttore: fase iniziale non in testa, Ritorno non dopo il girone, Quarti senza Semifinali → errore. Stampa da
  Tornei (coppie e singoli): girone/box, quarti, semifinali e finali in ordine di tabellone, nessuna "Finalina" in più.
- Messicano nuovo e ripreso da Tornei → completare il turno, scorrere in fondo e premere "Procedi al Turno".
  Dopo il salvataggio si torna in alto con la scheda del nuovo turno visibile anche oltre il turno 7.
  Con movimento ridotto la risalita è immediata. Se il salvataggio fallisce si resta sul turno e nella posizione iniziali.
- Messicano e Torneo Personale → "Salva Torneo in corso" riporta in cima a Tornei dopo il salvataggio.
  In sessione breve si torna alla sola giornata autorizzata. Se la rete manca, i risultati restano modificabili.
- Torneo Personale ripresa (dal 05/12/2026): salvare e riaprire due volte da Tornei e poi "Completa Torneo" → un solo torneo;
  da "In Corso" si riapre dal punto salvato (girone a metà, semifinali con un risultato, quarti dell'Americano singoli)
  con Semifinale 1/2 e Quarti 1-4 nello stesso ordine, poi "Procedi" fino a "Completa Torneo" con ELO. Stampa da Tornei:
  Americano singoli 16 giocatori + Quarti (60 partite nella fase Americano), Box singoli 5+4, Box singoli 4+4 con finali
  (come prima), configurazione vecchia "semifinali, girone, finali" → intestazione "Girone all'italiana".
  Torna indietro dalle Semifinali al Girone, cambia un risultato, "Salva Torneo in corso": salvate solo le partite del
  girone; torna ai Quarti senza cambiare nulla e "Procedi": punteggi dei quarti conservati.
- Round Robin + Finali: numero pari e dispari di coppie; solo girone, finale, semifinali; andata/ritorno.
- Gironi + Fase Finale: 2 e 3 gironi; con e senza teste di serie.
- Beat the Box: 4, 6 e 8 coppie.
- Beat the Box con 4 coppie (da provare dall'utente): (1) la scelta Solo Finali / Semifinali + Finali compare; (2) Solo Finali = come prima (2 finali); (3) Semifinali + Finali: Semi 1 A1+B2 vs B3+A4, Semi 2 B1+A2 vs A3+B4, finali da vincitori/sconfitti, classifica ed ELO a fine torneo; (4) salvataggio e ripresa da Tornei/Risultati dopo i box e dopo le semifinali; (5) stampa in bianco e completa; (6) torneo a 2 box salvato prima di questa modifica: si riapre come Solo Finali; (7) 5+ box: nessuna scelta, semifinali con finali non vuote.
- TPRA Eliminazione Diretta: tabellone con e senza BYE.
- Torneo Libero: coppie fisse e rotazione.
- Torneo a Squadre: round robin, andata/ritorno ed eliminazione diretta.

## Flusso UI

- Verificare la sequenza `tipo → giocatori → sorteggio → opzioni → nome/data/circolo → tabellone → salvataggio`.
- Verificare che nome e circolo vuoti blocchino il proseguimento e non generino nomi automatici.
- Verificare che Indietro non perda coppie, teste di serie o opzioni e non crei loop.
- Inserire, modificare e salvare un risultato; ricaricare e verificare che non esistano duplicati.
- Controllare turni strettamente crescenti e campi che ripartono da 1.
- Controllare loading, successo ed errore senza click multipli.

## Apple HIG e responsive

- Testare 390×844, 768×1024 e 1440×900 in tema chiaro e scuro.
- Controllare target interattivi di almeno 44×44 pt, safe area, tab bar e tastiera.
- Navigare con tastiera: focus visibile, Escape sui dialoghi e ripristino del focus.
- Verificare contrasto, testo ingrandito al 200% e nomi lunghi senza sovrapposizioni.
- Verificare etichette accessibili su stampa, modifica, elimina e pulsanti solo icona.

## PDF tramite Stampa

- Generare scheda vuota e riepilogo completato per ogni formato.
- Verificare A4 verticale; usare orizzontale solo per tabelloni espressamente configurati.
- Verificare assenza di prima pagina vuota, righe spezzate, sovrapposizioni e testo tagliato.
- Verificare intestazione del turno unita alla prima partita e intestazione tabella ripetuta.
- Verificare ordine turni, reset dei campi, riposi e fasi finali.
- Verificare Manrope dopo il caricamento e footer senza conteggio pagina hardcoded.
- Disattivare “Intestazioni e piè di pagina” del browser quando si valuta il layout prodotto dall’app.

## Gate di rilascio

- `npm test`
- `npm run build`
- Nessun errore nella console durante creazione, salvataggio, modifica e stampa.
- Confronto visuale degli snapshot alle tre larghezze e dei PDF a una e più pagine.

## Torneo Libero con Giocatori Singoli (da provare dall'utente, v6.12.11)
1. Sorteggi → Giocatori Singoli → scegli almeno 4 giocatori → formato **Torneo Libero**.
2. Setup: inserisci numero di partite, nome, **circolo** e data (senza circolo il pulsante "Crea partite" resta disattivato).
3. Per ogni partita scegli 4 giocatori diversi (nei menu ogni giocatore compare una sola volta) e inserisci i punteggi.
4. "Salva Tabellone" → il torneo compare in Tornei con "In Corso - Inserisci Risultati".
5. Ripeti da "+ Inserisci giornata" di una serie esistente (Giocatori Singoli e Coppie Fisse): nel setup compare "Nuova giornata per: <serie>", il circolo è precompilato, e dopo il salvataggio la giornata compare **dentro la serie** in Tornei (non come torneo separato).
   - "Indietro" dal setup non deve aprire una schermata di nome torneo diversa.
   - "Conferma Risultati" con punteggio 0-0 deve mostrare un messaggio chiaro.
6. "Conferma Risultati" → classifica e ELO aggiornati.
7. Partita **incompleta** (punteggio inserito ma giocatori mancanti, o solo alcuni giocatori scelti): "Salva Tabellone" e "Conferma Risultati" mostrano "La partita N è incompleta..." e non salvano nulla; una partita rimasta vuota mostra "La partita N non è compilata..." (tutte le partite del tabellone vanno compilate). I pulsanti restano premibili proprio per mostrare questi messaggi.
8. Partita con games pari (es. 6-6): nessuna vittoria assegnata, risultato = pareggio (ELO a 0,5).

## Stampa profili giocatori filtrata per torneo: ELO di torneo (da provare dall'utente, v6.12.13)
1. Giocatori → Stampa → "Giocatori Singolo Torneo" → scegli un torneo → stampa.
2. Il numero grande in alto a destra è l'**ELO del torneo** (1500 + delta ottenuto nel torneo, con l'etichetta "ELO del torneo"), **uguale a quello della pagina Classifiche filtrata per lo stesso torneo** (anche per le serie con più giornate: tutte le giornate formano un'unica catena che parte da 1500); non l'ELO generale del giocatore.
3. Grafico: Start = 1500, poi E1, E2... con l'ELO di torneo dopo ogni giornata. "ELO Massimo" è il massimo di quel grafico. "Ranking #" è la posizione tra i giocatori del torneo.
4. Tabella giornate: "Var. ELO" è il delta di torneo di ogni giornata.
5. Senza filtro ("Tutti" o "Scegli Giocatori") non cambia nulla: ELO generale.

## Torneo Libero: nome dato dall'utente al posto di "Torneo Libero" (da provare dall'utente)
Regola: ogni formato mostra la sua etichetta standard (Americano, Beat the Box, TorneOtto...); **solo** il Torneo Libero mostra il nome scelto dall'utente.
1. Tornei: un Torneo Libero singolo (senza serie) mostra nella riga della giornata il suo nome, non "Torneo Libero"; gli altri formati mostrano l'etichetta standard.
2. Classifiche → storico ELO (vista generale e filtrata), profilo giocatore e stampa classifica: nome utente per il Torneo Libero.
3. Stampa profili filtrata: colonna "Tipo" con il nome per il Torneo Libero.

## Statistiche: titolo = nome del torneo madre (da provare dall'utente)
1. Statistiche → Filtra per Torneo → scegli una serie (es. "TorneOtto 2026/2027") con giornate di tipo diverso: il titolo della scheda è sempre il nome del torneo madre, mai il nome dell'ultima giornata (es. "Beat the Box (No Finali)").
2. "Stampa Riepilogo": intestazione e titolo del documento col nome del torneo madre.
3. Torneo singolo (senza serie): il titolo è il nome del torneo.

## Invia dati (Pannello Admin)
- Copia di un torneo di ogni formato verso un altro workspace: deve riuscire e la copia deve avere le stesse partite,
  fasi (semifinali/finali), turni, configurazione (es. turni del Messicano) e storico ELO dell'originale.

## ELO nel riepilogo di fine Beat the Box (da provare dall'utente)
- Completa un Beat the Box (da Risultati e dal flusso di creazione): le variazioni della "Classifica Individuale"
  devono coincidere con quelle di Classifiche/Statistiche e del profilo giocatore per quella giornata.

## Sessione breve (da provare dall'utente, con login reale)
1. Admin → Sessione breve: scegli una giornata (ricerca, raggruppamento per workspace e serie), codice 6 cifre, durata
   6/12/24 ore; "Crea sessione" mostra codice, link, Copia/Condividi. Codice già usato (anche un codice normale) →
   errore "Codice già in uso" sotto il campo.
2. Link aperto da WhatsApp/Messaggi su iPhone (Safari) e Android (Chrome): entra direttamente nella giornata; il
   link sparisce dalla barra degli indirizzi. Link revocato o scaduto: schermata del codice con l'avviso.
3. Codice digitato nella schermata iniziale: entra nella giornata (anche dall'app installata).
4. Nella sessione si vede solo la giornata: nessun menu, nessun'altra pagina. Per ogni formato (Beat the Box 2/3/4 box,
   Americano, TorneOtto, Round Robin + Finali, Gironi, Torneo Personale, Torneo Libero, Messicano in corso, Eliminazione
   Diretta, giornata a Squadre): inserisci, salva, chiudi e riprendi; fasi successive; Bypass; completamento; stampa.
5. Dopo il completamento: riepilogo (variazioni ELO, risultati) e Stampa; nessuna modifica possibile. L'admin vede
   la giornata completata in Tornei e "Giornata completata" nell'elenco delle sessioni.
6. Revoca dall'admin: il telefono in sessione esce alla prima azione o al ritorno in primo piano.
7. Scadenza: avviso a 15 minuti, poi uscita alla schermata del codice con il messaggio.
8. Due telefoni sulla stessa giornata: nessun doppione di semifinali/finali; vale l'ultimo salvataggio.
9. Stesso browser con login admin: aprire il link in una scheda la porta in sessione; un'altra scheda resta admin;
   "Esci" dalla sessione torna all'app admin.
10. Audit Log: voci di creazione, revoca, ingresso (codice/link) e completamento.
11. Dopo il deploy su Vercel: più login dallo stesso circolo non bloccano tutti gli utenti (limite per IP reale).

## Tornei Archiviati e Tornei Chiusi (da provare dall'utente)
- Tornei: "Tornei Attivi" aperta, "Tornei Archiviati" e "Tornei Chiusi" chiuse; stesse dimensioni, colore e freccetta.
- Un torneo con l'ultima partita di oltre 2 mesi fa (anche "In Corso") è negli Archiviati; esattamente 2 mesi fa è
  ancora tra gli Attivi (test `utils/tournamentArchive.test.ts`).
- Torneo di una sola giornata: c'è la riga "Gestione torneo" con [Chiudi Torneo] [Modifica] [Stampa] [Cancella].
- Chiudi Torneo → Archivia: va negli Archiviati; "+ Inserisci Giornata" con data di oggi → torna negli Attivi.
- Chiudi Torneo → Chiudi: va nei Chiusi; solo Stampa, nessuna matita/cestino/"In Corso"/"+ Inserisci Giornata",
  la card partita non si apre; non compare in "Nuova Giornata"; Annulla non cambia nulla.
- Torneo a Squadre: stessa regola dei 2 mesi e stessa pill nella sua "Gestione torneo"; chiuso e completato: il
  pulsante "Riepilogo" resta.
- Torneo chiuso: non compare in `Risultati`; creare un torneo nuovo con lo stesso nome → avviso "chiuso
  definitivamente: usa un altro nome".
- Archiviato a mano + nuova giornata con data passata → torna negli Attivi.

## Difetti corretti dopo l'analisi (da provare dall'utente)
- Beat the Box 8 persone, semifinali giocate e chiusura, poi ripresa da Risultati: le finali devono avere
  le squadre dei vincitori/sconfitti reali delle semifinali. Ripetere dopo un Bypass di una semifinale.
- Beat the Box: dopo il completamento, le partite di semifinale e finale compaiono in stampa completa
  (non nel foglio "ordinary"), e un pareggio in semifinale o in finale viene rifiutato con avviso
  "Nelle semifinali/finali non sono ammessi pareggi", sia nel flusso di creazione sia da Risultati.
- Ripresa Beat the Box da Tornei e da Risultati: 2 box solo finali; 2 box con semifinali (solo semifinali
  salvate / semifinali + finali); 3 box solo finali e con semifinali; **4 box solo finali con finali salvate
  (nessuna schermata vuota)**; 4 box con semifinali; un torneo creato prima della 6.13.6.
- Fasi finali (Gironi, Round Robin + Finali, Beat the Box): con una sola partita giocata premere "Salva":
  deve dire "salvato"; ricaricare: nessun duplicato. Ripetere disattivando la rete a metà e salvando di nuovo.
- Foglio in bianco da Risultati: torneo a 2 box senza tipo salvato → solo finali; con semifinali → semifinali;
  Torneo Personale → semifinali solo se configurate nelle fasi.
- Eliminazione di un Torneo a Squadre: ELO ripristinati e torneo rimosso insieme (nessun dato a metà).
- Salvataggio delle giornate con errore del server: deve comparire un avviso, non "salvato".

## Stampa su iPhone e iPad (sistema 6.13.5) — da provare dall'utente, app installata e Safari
Per ognuna: Giocatori → Stampa → Tutti / Scegli / Singolo Torneo; Home → Stampa giocatori; Tornei → Stampa di un torneo e "Stampa Tabellone Vuoto"; Classifiche → Stampa; grafico ELO; Statistiche → Stampa Riepilogo; Torneo a Squadre → Stampa.
1. **iPhone e iPad in modalità PWA Standalone (schermata Home)**:
   - Di default usano la pipeline PDF isolata (`iosPdfPrint.ts`): prepara il PDF A4 con layout e stili identici al desktop, baseline dei testi centrata, medaglie con `white-space: nowrap` e blocchi lunghi scorrevoli, aprendo la Share Sheet nativa di iOS con l'azione "Stampa" (AirPrint) e "Salva su File". Su iPad previene la cattura della schermata dell'app e il restringimento del layout dopo l'annullamento.
   - Da **Admin → Diagnostica stampa iOS (app installata)** (visibile su iPhone e iPad) è possibile testare le tre modalità:
     - **PDF (default)**: pipeline isolata in memoria.
     - **Nativa**: chiamata diretta `window.print()` (con ripristino layout al tocco dopo chiusura).
     - **6.10.4**: apertura pagina Blob con auto-stampa.
   - Annotare la prova sul dispositivo con versione iOS/iPadOS e versione app.
2. **Safari su iPhone e iPad (app non installata)**:
   - Usa `printInWindow` aprendo direttamente il foglio nativo AirPrint con miniature a sinistra e opzioni a destra.
3. Atteso su tutte le piattaforme: nessuna pagina bianca, medaglie di posizione sempre orizzontali senza wrap, testi e punteggi centrati nelle caselle, tabella con righe intere e intestazioni colonna ripetute sulle pagine successive.
