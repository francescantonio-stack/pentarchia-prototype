/**
 * Testi delle spiegazioni (pulsanti «i»). Tutti in italiano, facili da modificare.
 * Ogni voce ha un titolo breve e un testo di una o due frasi, con la regola collegata.
 */
export interface VoceInfo {
  titolo: string;
  testo: string;
}

export const INFO = {
  "nav-gioca": {
    titolo: "Gioca",
    testo: "Apre la schermata in cui scegli il mazzo e inizi una partita contro l'IA. Il gioco gira interamente nel browser, senza portafoglio né catena.",
  },
  "nav-collezione": {
    titolo: "Collezione",
    testo: "Mostra tutte le carte dei due mazzi del prototipo, con testo, costo, impulso e tempra di ciascuna. Serve a consultare il set prima o dopo una partita.",
  },
  "nav-regole": {
    titolo: "Regole",
    testo: "Riassume le regole del prototipo: come si vince, i tempi di gioco, la coda di risoluzione, lo scontro e le parole chiave.",
  },
  "nav-menu": {
    titolo: "Menu di navigazione",
    testo: "Apre o chiude il menu. Su schermi stretti i comandi Gioca, Collezione e Regole stanno qui, così l'intestazione non esce dallo schermo.",
  },
  mazzo: {
    titolo: "Scelta del mazzo",
    testo: "Tocca un mazzo per selezionarlo: sarà il tuo, e l'IA userà l'altro. Ogni mazzo del prototipo ha esattamente 40 carte, con al massimo 4 copie dello stesso nome (i domini fondamentali sono esclusi da questo limite).",
  },
  "gioca-ia": {
    titolo: "Inizia la partita",
    testo: "Avvia una nuova partita contro un'intelligenza artificiale locale. All'inizio ciascuno pesca 7 carte e può rilanciare la mano; chi inizia salta la prima pesca. Si parte da 20 vitalità.",
  },
  tieni: {
    titolo: "Tieni questa mano",
    testo: "Confermi la mano e, dopo che anche l'avversario ha tenuto, comincia il turno 1. Se hai già rilanciato N volte, devi prima scegliere N carte da mettere in fondo alla riserva (il mazzo).",
  },
  rilancia: {
    titolo: "Rilancia la mano",
    testo: "Rimescoli tutta la mano nella riserva e peschi di nuovo sette carte. Per ogni rilancio, quando terrai dovrai mettere altrettante carte sotto la riserva. Puoi rilanciare al massimo sette volte; al settimo la mano resta vuota.",
  },
  scarta: {
    titolo: "Scarta l'eccesso",
    testo: "Nella pulizia, se hai più di 7 carte in mano, devi scartarne l'eccesso. Le carte scartate vanno nell'archivio e non tornano in mano, salvo effetti diversi.",
  },
  annulla: {
    titolo: "Annulla il bersaglio",
    testo: "Annulla la scelta del bersaglio: la carta resta in mano e non viene proferita. Nessuna essenza viene spesa.",
  },
  "assalti-tutte": {
    titolo: "Seleziona tutte le assalitrici",
    testo: "Seleziona tutte le tue unità che ora possono assalire: devono essere libere, senza Presidio, e sotto il tuo controllo dall'inizio del turno (l'Impeto ignora quest'ultimo requisito).",
  },
  "conferma-assalti": {
    titolo: "Conferma gli assalti",
    testo: "Conferma quali unità assalgono l'avversario. Le assalitrici si impegnano, salvo Allerta. Se non ne scegli nessuna, lo scontro termina e si passa alla seconda fase principale. Poi l'avversario potrà intercettare.",
  },
  "conferma-intercetti": {
    titolo: "Conferma gli intercetti",
    testo: "Conferma come le tue unità libere intercettano le assalitrici. Un'unità intercetta al più una assalitrice; più unità possono intercettare la stessa. Un'unità con Sovrastare può essere intercettata solo da unità con Sovrastare o Altitudine.",
  },
  passa: {
    titolo: "Passa il diritto di azione",
    testo: "Cedi il diritto di azione all'avversario. Se passate entrambi e la coda è vuota, il passo finisce. Se in coda c'è ancora qualcosa, si risolve l'oggetto in cima (l'ultimo inserito) e poi il giocatore di turno riprende il diritto.",
  },
  "lascia-risolvere": {
    titolo: "Lascia risolvere",
    testo: "Passi senza rispondere: se anche l'avversario passa, si risolve l'oggetto in cima alla coda di risoluzione. Puoi ancora rispondere con una reazione o una carta con Prontezza prima di premere qui.",
  },
  "vai-scontro": {
    titolo: "Vai allo scontro",
    testo: "Chiudi la fase principale (a coda vuota) e passi allo scontro, dove potrai dichiarare le assalitrici. Potrai ancora proferire rituali e unità nella seconda fase principale, dopo lo scontro.",
  },
  "fine-turno": {
    titolo: "Fine del turno",
    testo: "Chiudi la seconda fase principale e vai alla fine del turno, poi alla pulizia: si scarta fino a 7 carte e spariscono il danno segnato e i bonus «fino a fine turno».",
  },
  "salta-fine-turno": {
    titolo: "Salta a fine turno",
    testo: "L'interfaccia passa automaticamente i tuoi diritti di azione fino alla fine di questo turno, a meno che non ci sia una risposta utile a una formula avversaria. Non salta la dichiarazione di assalti o intercetti se tocca a te.",
  },
  "ferma-sempre": {
    titolo: "Fermati sempre",
    testo: "Se è attivo, l'interfaccia non passa al posto tuo: ti ferma a ogni diritto di azione, anche quando non hai giocate possibili. Utile se vuoi controllare ogni passo a mano.",
  },
  abbandona: {
    titolo: "Abbandona la partita",
    testo: "Termini subito la partita e l'avversario vince. Puoi abbandonare in qualsiasi momento, anche senza avere il diritto di azione. Ti verrà chiesta conferma.",
  },
  rivincita: {
    titolo: "Rivincita",
    testo: "Ricomincia una nuova partita con gli stessi mazzi e un nuovo mescolamento della riserva. La vitalità torna a 20 e si rifà il rilancio iniziale.",
  },
  "menu-fine": {
    titolo: "Torna al menu",
    testo: "Chiude questa partita e torna alla schermata di scelta del mazzo, da cui puoi cambiare mazzo o iniziare un'altra partita.",
  },
  "torna-menu": {
    titolo: "Torna al menu",
    testo: "Chiude questo avviso e riporta al menu principale. Lo stato della partita in corso, se c'era, non viene conservato.",
  },
  collezione: {
    titolo: "La collezione",
    testo: "Qui sfogli le carte del set Prototipo Alfa, raggruppate per mazzo. In questo prototipo non ci sono filtri: tocca una carta per vederne il testo in anteprima.",
  },
  regole: {
    titolo: "Le regole in breve",
    testo: "Questa pagina è un riassunto per giocare il prototipo. Le regole complete, compresa la macchina a stati del motore, sono nel documento di design (design/rules.md).",
  },
  coda: {
    titolo: "Coda di risoluzione",
    testo: "Le formule e le abilità innescate aspettano qui, in una pila: l'ultima inserita si risolve per prima. Quando hai il diritto di azione puoi rispondere con una reazione; se un oggetto in coda è evidenziato, puoi anche prenderlo di mira (per esempio per interromperlo).",
  },
  mano: {
    titolo: "La tua mano",
    testo: "Tocca una carta evidenziata per proferirla. I domini si mettono in campo con un'azione speciale, uno per turno, solo nella tua fase principale a coda vuota. Unità e rituali seguono lo stesso tempo, salvo Prontezza; le reazioni si possono proferire ogni volta che hai il diritto di azione.",
  },
} as const satisfies Record<string, VoceInfo>;

export type IdInfo = keyof typeof INFO;
