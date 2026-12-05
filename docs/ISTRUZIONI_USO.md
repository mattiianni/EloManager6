# Istruzioni d'uso (v6.15.0)

Guida pratica, allineata all'interfaccia e al comportamento attuali di Padel ELO Manager (versione `v6.15.0`, `Dic 2026`).

## Indice

1. Accesso e navigazione
2. Home
3. Giocatori
4. Sorteggi: cosa vuoi organizzare oggi
5. Creazione del torneo
6. Formati disponibili
7. Torneo a Squadre (Round Robin)
8. Risultati
9. Modifica delle fasi finali (Bypass)
10. Classifiche
11. Statistiche
12. Tornei
13. Stampa e PDF
14. Come funziona l'ELO
15. Admin

## Accesso e navigazione

1. Apri l'app.
2. Inserisci il codice di accesso a 6 cifre nella schermata iniziale.
3. Se il codice è valido, entri nel workspace del tuo circolo. I dati di ogni circolo sono separati da quelli degli altri.

La sessione resta attiva sul dispositivo, quindi non devi reinserire il codice a ogni apertura. Se un codice scade o viene disattivato, l'app ti chiede di inserirne uno nuovo.

Navigazione:

- **Su smartphone** usi la barra in basso: Home, Tornei, Classifiche, Giocatori e Stats.
- **Su computer e tablet** usi il menu laterale, che comprende anche `Risultati`, `Sorteggi`, `Statistiche` e, se hai i privilegi, `Admin`.
- **Tema chiaro o scuro**: cambi tema con l'interruttore in alto.
- **Installazione**: puoi aggiungere l'app alla schermata Home del telefono (da Safari su iPhone e iPad, dal browser su Android) e usarla come una normale app.

## Home

La Home (`Panoramica`) riassume la situazione del circolo:

- azioni rapide per iniziare un nuovo sorteggio o inserire una giornata
- i primi 5 giocatori della classifica
- l'ultima giornata completata
- le ultime partite giocate

## Giocatori

In `Giocatori` puoi:

- **aggiungere un giocatore** indicando nome, cognome, posizione in campo (`Sinistra`, `Destra` o `Indifferente`) ed ELO iniziale. L'ELO e il livello Playtomic sono collegati: se modifichi uno dei due, l'altro si aggiorna subito
- **modificare** nome, cognome, posizione ed ELO/Playtomic
- **eliminare** un giocatore
- **aprire il profilo giocatore**, con grafico dell'andamento ELO, compagni e avversari più frequenti e storico delle giornate

Quando aggiungi un giocatore con un nome simile a uno già presente, l'app mostra la finestra `Giocatore Esistente Trovato` e ti chiede se collegare l'inserimento al giocatore esistente oppure crearne uno nuovo. In questo modo eviti i doppioni.

### Stampa dei profili giocatore

Il pulsante di stampa offre tre opzioni:

1. **Tutti i Giocatori**: stampa l'intero archivio.
2. **Giocatori Singolo Torneo**: scegli un torneo dal menu a tendina. L'app stampa soltanto i giocatori che hanno disputato almeno una partita con punteggio registrato in quel torneo. Statistiche e grafico ELO (`Start`, `E1`, `E2`...) sono riferiti solo a quel torneo. L'ELO mostrato è l'**ELO del torneo** (1500 più il delta ottenuto nel torneo, come in Classifiche), non l'ELO generale.
3. **Scegli Giocatori**: selezioni a mano i giocatori da stampare.

Ogni giocatore occupa una pagina del PDF.

## Sorteggi: cosa vuoi organizzare oggi

In `Sorteggi` un percorso guidato ti fa scegliere che cosa organizzare:

1. **Multi Giornata**: torneo a coppie su più tappe, con classifica cumulativa.
2. **Torneo a Squadre**: sfide tra squadre numerate.
3. **Torneo Singolo**: evento a coppie o a giocatori singoli in un solo appuntamento, con scelta anticipata del formato.
4. **Nuova Giornata**: aggancia una nuova giornata a un torneo già attivo.
5. **Crea Torneo Personale**: componi un torneo a tuo piacimento, scegliendo le fasi con il trascinamento (drag and drop). Si parte da una sola fase iniziale (Girone Italiano, TorneOtto, Box o Americano), eventualmente con il Ritorno subito dopo Girone o TorneOtto, poi Quarti, Semifinali e Finali. Girone Italiano, TorneOtto e Ritorno sono per le coppie fisse; i Quarti richiedono le Semifinali e almeno 8 coppie o 16 giocatori. Funziona sia con coppie fisse sia con giocatori singoli. Con **Salva Torneo in corso** puoi interrompere e riprendere più tardi da `Tornei` (etichetta `In Corso - Inserisci Risultati`): il torneo riparte dalla fase in cui eri arrivato.

In qualsiasi momento puoi premere **`← Torna indietro`**, in alto, per tornare alla schermata iniziale. Su smartphone il pulsante per proseguire è fissato in basso, così lo raggiungi comodamente con una sola mano.

### Coppie fisse o giocatori singoli

In alto puoi passare da una modalità all'altra:

- **Coppie Fisse**: selezioni i partecipanti, scegli come formare le coppie (casuale, bilanciato, teste di serie o manuale) e confermi.
- **Giocatori Singoli**: scegli quanti partecipanti ci sono e chi sono. Il Messicano richiede un multiplo di 4 (8, 12, 16, 20 o 24); gli altri formati accettano 4, 5, 6, 7, 8 o più giocatori. L'app propone solo i formati adatti ai singoli:
  - **Messicano**: coppie che cambiano a ogni turno (vedi sotto)
  - **Americano**: rotazione continua su tutti i campi. Il calendario fa riposare tutti in modo equo, cambia sempre compagno finché ce ne sono di nuovi e distribuisce gli avversari, così si gioca con e contro il maggior numero possibile di persone.
  - **Torneo Libero**: partite a piacimento, scegli tu i quattro giocatori di ogni partita (ogni giocatore compare una sola volta nei menu)
  - **Box (Beat the Box singoli)**: i giocatori sono distribuiti a teste di serie secondo l'ELO, in modo che le prime due teste di serie non finiscano nello stesso box
  - **Crea Torneo Personale**

### Modalità di formazione delle coppie

- **Casuale**: abbinamenti decisi dal sorteggio.
- **Bilanciato**: accoppia un giocatore forte con uno meno forte (metodo a serpentina sull'ELO).
- **Teste di serie**: separa i giocatori più forti e li abbina agli altri.
- **Manuale**: scegli tu le coppie.

## Creazione del torneo

Dopo il sorteggio entri nel flusso del torneo:

1. scegli il formato
2. decidi se creare un nuovo torneo o aggiungere una giornata a una serie esistente
3. imposta data e circolo
4. controlla il calendario: ogni partita è una scheda a tutta larghezza, con la Squadra A a sinistra, la Squadra B a destra, il badge `VS` al centro e i campi del punteggio sotto. I nomi dei due compagni stanno su righe separate, così non vengono tagliati
5. inserisci subito i risultati oppure salva il calendario per compilarli più tardi (se il formato lo permette)

Il PDF del calendario si può stampare prima di giocare, in bianco, da far compilare a mano. Poi puoi inserire i punteggi nell'app.

## Formati disponibili

- **Match Singolo**
- **TorneOtto 30'**: formato a 8 giocatori su 2 campi, con rotazione di compagni e campi.
- **Round Robin + Finali**: girone all'italiana con gestione dei campi, andata e ritorno e riposi equi. La fase finale può essere solo girone, solo finale, oppure semifinali + finali.
- **Americano**: rotazione individuale a punti.
- **Messicano**: coppie mobili (vedi sotto).
- **Beat the Box**: i partecipanti sono divisi in box, con fasi finali tra i migliori. Dalle 4 coppie (8 persone) puoi scegliere tra **Solo Finali** e **Semifinali + Finali**.
- **Gironi + Fase Finale**: 2, 3 o 4 gironi, poi quarti o semifinali.
- **Eliminazione Diretta (TPRA)**: tabellone ad albero.
- **Torneo Libero**: accoppiamenti liberi.
- **Torneo Personale**: fasi componibili a piacere.
- **Torneo a Squadre (Round Robin)**.

### Torneo Messicano individuale

Il Messicano è un torneo a coppie mobili, per 8, 12, 16, 20 o 24 giocatori:

- **Turno 1**: scegli come distribuire i giocatori sui campi: teste di serie (`Seeded`), bilanciato (serpentina) o casuale (`Normal`).
- **Procedi**: a turno completo premi `Procedi`. L'app calcola il turno successivo in base alla classifica provvisoria e lo **salva in automatico**. Finché il turno in corso non è completo, il pulsante resta disattivato e i turni successivi mostrano segnaposto del tipo `[1° Class.] & [4° Class.] vs [2° Class.] & [3° Class.]`. I turni già chiusi non si possono più modificare.
- **Concludi Torneo**: nell'ultimo turno (quello scelto da te all'inizio) il pulsante diventa `Concludi Torneo`: calcola la classifica finale e l'ELO.
- **Campi**: i campi sono sempre 4 giocatori ciascuno (con 12 giocatori, 3 campi). Il Campo 1 è il **Top Court** (posizioni 1-4), gli intermedi sono i **Mid Courts**, l'ultimo è il **Flop Court**.
- **Coppie**: l'app evita di rimettere insieme compagni già avuti. Se non è possibile, usa l'accoppiamento di merito (1° + 4° contro 2° + 3°).
- **Giornata singola o tappa**: può essere un evento a sé oppure una tappa di una serie.
- **ELO**: aggiornamento standard con K = 16 a somma zero; sono supportati anche i pareggi.

Puoi chiudere l'app in qualsiasi momento: il torneo resta `In Programma`: lo trovi in `Tornei` con l'etichetta `In Corso - Inserisci Risultati` e lo riprendi dal turno in cui eri arrivato. Dopo ogni salvataggio l'app torna sempre a `Tornei`.

## Torneo a Squadre (Round Robin)

Il Torneo a Squadre non segue il percorso dei tornei a coppie.

Flusso principale:

1. Vai in `Tornei` e avvia `Nuovo torneo / Nuova giornata`.
2. Nella pagina `Sorteggi`, tra le opzioni di sorteggio, scegli `Torneo a Squadre`.
3. Inserisci i dati di base:
   - nome del torneo
   - circolo
   - numero di squadre (modificabile in seguito)
   - giocatori per squadra (valore iniziale, modificabile in seguito)
4. Torna in `Tornei`: trovi il blocco `Gestione torneo` con il pulsante `+ Completa configurazione`.
5. In `Completa configurazione`:
   - imposti le opzioni: Round Robin, fase finale, tipo di punteggio e partite per giornata
   - inserisci il nome e i giocatori di ogni squadra
   - il pulsante arancione `Completa configurazione` si attiva solo quando i dati minimi sono completi
6. Dopo la configurazione, con `+ Inserisci giornata` crei la singola giornata:
   - scegli la data
   - scegli la sfida squadra contro squadra (le combinazioni già giocate sono escluse)
   - inserisci i giocatori delle 3 o 5 partite della serata (ogni giocatore gioca al massimo una partita a sera)
7. Puoi salvare il calendario, stamparlo, inserire i risultati e chiudere la giornata.

Note e limiti attuali:

- per ora è selezionabile solo il `Round Robin`; gli altri formati verranno attivati in seguito
- le `5 partite` per giornata sono consentite solo con almeno 8 giocatori per squadra
- quando esistono dei risultati, alcune opzioni di configurazione non sono più modificabili
- a girone completato, `+ Inserisci giornata` diventa `+ Inserisci Finali` e usa le partite finali già calcolate
- a fase finale completata, il pulsante diventa `Riepilogo` e apre la pagina di riepilogo; il PDF di riepilogo del torneo include in fondo anche le statistiche e la classifica individuale dei giocatori

## Risultati

In `Risultati` puoi:

- aprire un torneo
- modificare i set
- salvare i risultati
- stampare il report del torneo

Nei tornei a più fasi, se modifichi una fase iniziale già conclusa, l'app elimina le semifinali e le finali e le rigenera in modo coerente (reset a cascata).

## Modifica delle fasi finali (Bypass)

A volte il referto cartaceo contiene un errore e le coppie che hanno giocato semifinali o finali non coincidono con quelle calcolate dall'app. Per questo, in tutte le fasi finali calcolate (Beat the Box, Gironi + Fase Finale, Round Robin + Finali, Torneo Personale) trovi in alto a destra il pulsante rosso **Bypass / Modifica**.

La procedura ha tre passaggi:

1. Premi **Bypass / Modifica**: compare un avviso (`Stai per modificare la fase finale del torneo. L'azione è irreversibile. Vuoi proseguire?`).
2. Premi **Sì, procedi**: ogni giocatore delle coppie diventa un menu a tendina.
3. Scegli le coppie reali e premi **Conferma Nuove Coppie**.

Regole di sicurezza:

- un giocatore già scelto in uno slot non è selezionabile negli altri
- si possono scegliere solo i giocatori che hanno partecipato al torneo
- le coppie devono essere complete e senza duplicati
- i punteggi già inseriti restano
- l'ELO viene calcolato sulle coppie che sono scese in campo davvero

## Classifiche

In `Classifiche` puoi:

- vedere la classifica globale del circolo, con il podio
- filtrare per serie di tornei
- impostare la **soglia di presenze**: i giocatori sotto la soglia vengono mostrati in fondo
- vedere l'andamento dell'ELO
- stampare la classifica e il grafico ELO

## Statistiche

In `Statistiche` puoi:

- filtrare per serie di tornei
- vedere i migliori giocatori, i premi, le serie di vittorie, le sorprese (upset) e il picco ELO
- consultare la forma recente, indicata con `V` (vittoria) e `P` (persa)
- stampare il riepilogo

Per i tornei a squadre:

- c'è una sezione dedicata, selezionabile dal filtro
- il PDF delle statistiche è separato dal report del torneo

## Tornei

In `Tornei` puoi:

- vedere le serie raggruppate
- aprire i risultati
- stampare il torneo
- modificare data, nome e circolo
- eliminare il torneo
- inserire una nuova giornata in una serie esistente

I tornei sono divisi in tre sezioni, ognuna con la sua freccetta:

- `Tornei Attivi` (aperta): i tornei in uso
- `Tornei Archiviati` (chiusa): i tornei senza partite da oltre 2 mesi, o archiviati a mano. Si aprono e funzionano
  come gli altri; quando inserisci una nuova giornata il torneo torna da solo tra gli Attivi
- `Tornei Chiusi` (chiusa): i tornei chiusi per sempre. Si possono solo consultare e stampare

Ogni torneo ha il blocco `Gestione torneo` con `Chiudi Torneo`, modifica, stampa ed elimina. `Chiudi Torneo` chiede se
archiviare il torneo (per riprenderlo più avanti) o chiuderlo definitivamente: un torneo chiuso non si riapre più.

Per i tornei a squadre:

- il blocco `Gestione torneo` mostra le azioni sul torneo (chiudi torneo, modifica, stampa, elimina)
- le giornate sono elencate sotto, dalla meno recente alla più recente

## Stampa e PDF

Ogni formato ha il proprio PDF, in due versioni: **in bianco** (da stampare prima del torneo e far compilare a mano, con caselle punteggio bianche a bordo grigio e campi squadre vuoti pronti per la scrittura a penna) e **completo** (con risultati e classifiche). Tutti i PDF hanno lo stesso stile e lo stesso piè di pagina.

Come si stampa a seconda del dispositivo:

- **Computer e Android**: l'app apre il documento in una nuova scheda. In alto trovi la barra con **Stampa / Salva PDF** e **Chiudi**; la barra non compare nella stampa.
- **iPad e Safari su iPhone**: toccando l'icona di stampa si apre direttamente sopra l'app la schermata di stampa di iOS (AirPrint), con le miniature sulla sinistra e le opzioni a destra su iPad. Da lì puoi stampare, oppure allargare un'anteprima con due dita (pinch) per aprire il PDF da condividere o salvare nei File. Quando chiudi la schermata torni subito all'app.
- **iPhone PWA (app aggiunta alla schermata Home)**: toccando l'icona di stampa si genera il documento PDF in memoria e si apre istantaneamente il foglio nativo di iOS con l'azione "Stampa" (AirPrint con miniature e opzioni), "Salva su File" e condivisione rapida, preservando l'app al 100% a tutto schermo (senza barre di navigazione Safari). Quando chiudi la schermata torni subito all'app.
- **Profili giocatore**: una pagina per ogni giocatore.

Se il documento non si apre, controlla che il browser non blocchi i popup per questo sito.

Nei campi punteggio il valore si inserisce toccando il campo: il numero già presente viene selezionato e sostituito da quello che digiti.

## Come funziona l'ELO

- Ogni giocatore parte da **1500** punti, oppure dal valore che imposti tu.
- In tutti i formati l'app usa lo stesso fattore **K = 16**. In ogni partita i punti guadagnati da una coppia sono esattamente quelli persi dall'altra (somma zero), quindi il punteggio totale non cresce a vuoto.
- Battere una coppia più forte vale più punti; battere una coppia più debole ne vale pochi.
- Nei tornei l'ELO si aggiorna **al completamento del torneo**, non a ogni singola partita. Se correggi un risultato e completi di nuovo il torneo, l'ELO viene ricalcolato correttamente.
- Il livello Playtomic equivalente si ricava automaticamente dall'ELO.

## Admin

Se il codice ha privilegi di amministratore, in `Admin` trovi cinque sezioni:

- **Workspace**: crei i circoli, li attivi o disattivi e puoi entrare in un circolo (impersonificazione). Nella stessa pagina trovi anche `Ricalcola ELO` (allinea i valori correnti allo storico, per tutti i circoli) e il ricalcolo completo. Sono operazioni delicate: usale solo se sai che servono.
- **Accessi**: generi e disattivi i codici di accesso, con scadenza facoltativa. Quando disponibile, vedi il codice in chiaro.
- **Invia dati**: copi un torneo da un circolo a un altro. L'operazione è atomica: o viene copiato tutto, oppure niente.
- **Audit Log**: consulti gli ultimi accessi e le operazioni registrate.
- **Sessione breve** (su iPhone `Sessioni`): permetti a chi è in campo, anche senza l'app installata, di completare
  **una giornata**. Scegli la giornata (di qualsiasi circolo), scrivi un codice di 6 cifre e la durata (6, 12 o 24 ore),
  poi `Crea sessione`: ottieni il codice e un link da copiare o condividere (il link si vede solo in quel momento).
  Chi apre il link, o inserisce il codice nella schermata iniziale, vede solo quella giornata: inserisce i risultati,
  calcola le fasi (anche `Bypass / Modifica`), completa la giornata e stampa il riepilogo. Dopo il completamento la
  giornata resta consultabile ma non modificabile. Quindici minuti prima della scadenza compare un avviso; alla scadenza
  la sessione si chiude da sola e i risultati salvati restano. Dall'elenco delle sessioni attive puoi vedere se la
  giornata è stata completata e revocare il codice in qualsiasi momento.
