/**
 * Pentarchia: tipi del motore di regole.
 * Nessuna dipendenza da blockchain: il motore e puro e deterministico.
 */
export type Colore = "alba" | "marea" | "velo" | "fiamma" | "selva";
export type Essenza = Colore | "inerte";
export const COLORI: Colore[] = ["alba", "marea", "velo", "fiamma", "selva"];

export type TipoCarta = "dominio" | "unita" | "reliquia" | "suggello" | "rituale" | "reazione";
export type Rarita = "basic" | "ordinaria" | "insolita" | "pregiata" | "eminente";

export type ParolaChiave =
  | "sovrastare"
  | "altitudine"
  | "allerta"
  | "impeto"
  | "colpoAnticipato"
  | "doppioColpo"
  | "oltrepassare"
  | "colpoFatale"
  | "trasfusione"
  | "schermo"
  | "presidio"
  | "infrangibile"
  | "prontezza"
  | "doppioIntercetto";

export interface Costo {
  generico: number;
  colorato: Partial<Record<Colore, number>>;
}

/** Che cosa una formula o abilita puo designare come obiettivo. */
/** Bersaglio strutturato (forma generale, usata dal formato cards.json). */
export interface SpecBersaglio {
  genere: "unita" | "giocatore" | "unitaOGiocatore" | "formula";
  controllore: "qualsiasi" | "tu" | "avversario";
  impegnata?: boolean;
}

/** Riferimento del destinatario di un effetto. */
export type RifEffetto =
  | "bersaglio"
  | "se"
  | "controllore"
  | "avversario"
  | "difensore"
  | "tueUnita"
  | "unitaAvversarie"
  | "tutteUnita";

export type TipoBersaglio =
  | "nessuno"
  | "qualsiasi" // unita o giocatore
  | "unita"
  | "unitaAvversaria"
  | "unitaPropria"
  | "unitaImpegnata"
  | "giocatore"
  | "formula"; // un oggetto nella coda di risoluzione

export type Effetto = (
  | { tipo: "danno"; quantita: number }
  | { tipo: "dannoUnitaAvversarie"; quantita: number }
  | { tipo: "pesca"; quantita: number }
  | { tipo: "vitalita"; quantita: number }
  | { tipo: "perdiVitalita"; quantita: number }
  | { tipo: "drena"; quantita: number }
  | { tipo: "annienta" }
  | { tipo: "rimbalza" }
  | { tipo: "potenzia"; impulso: number; tempra: number; paroleChiave?: ParolaChiave[]; durata?: "fineTurno" | "permanente" }
  | { tipo: "contrassegni"; quantita: number }
  | { tipo: "annulla"; salvoPaghi?: number }
  | { tipo: "impegna" }
  | {
      tipo: "effigie";
      quantita: number;
      nome: string;
      colore: Colore;
      impulso: number;
      tempra: number;
      paroleChiave?: ParolaChiave[];
    }
  | { tipo: "effigieDa"; quantita: number; tokenId: string }
) & { a?: RifEffetto };

export interface Abilita {
  bersaglio: TipoBersaglio | SpecBersaglio;
  effetti: Effetto[];
}

/** Facciata: identita di regole di una carta (non un esemplare NFT). */
export interface Facciata {
  id: string;
  nome: string;
  tipo: TipoCarta;
  colori: Colore[];
  /** Fazione per la grafica (i domini non hanno colori ma appartengono a una fazione). */
  fazione?: Colore;
  costo: Costo;
  /** Essenze prodotte impegnando la presenza (domini, reliquie d'essenza). */
  produce?: Essenza[];
  fondamentale?: boolean;
  unico?: boolean;
  sottotipi: string[];
  impulso?: number;
  tempra?: number;
  paroleChiave: ParolaChiave[];
  testo: string;
  citazione?: string;
  rarita: Rarita;
  /** Effetto di rituali e reazioni alla risoluzione. */
  formula?: Abilita;
  /** Abilita innescata all'entrata in campo (senza bersaglio nel prototipo). */
  entrata?: Abilita;
  /** Abilita innescata quando l'unita e dichiarata assalitrice. */
  assalto?: Abilita;
  /** Effetto continuo finche la presenza e in campo. */
  statico?: { impulso: number; tempra: number; a: "tueUnita" | "unitaAvversarie" | "tutteUnita" };
  /** Effigie (oggetto creato, non carta). */
  effigie?: boolean;
  /** Icona usata dal client prototipo al posto dell'illustrazione. */
  icona?: string;
  setId: string;
  numeroCollezione: string;
}

export type IdGiocatore = 0 | 1;

export type Passo =
  | "liberazione"
  | "mantenimento"
  | "pesca"
  | "principale1"
  | "inizioScontro"
  | "assalti"
  | "intercetti"
  | "dannoAnticipato"
  | "danni"
  | "fineScontro"
  | "principale2"
  | "fine"
  | "pulizia";

export interface CartaIstanza {
  uid: number;
  defId: string;
  proprietario: IdGiocatore;
  /** Facciata incorporata per le effigie (oggetti creati, non carte). */
  effigie?: Facciata;
}

export interface Modifica {
  durata?: "fineTurno" | "permanente";
  impulso: number;
  tempra: number;
  paroleChiave: ParolaChiave[];
}

export interface Presenza {
  uid: number;
  controllore: IdGiocatore;
  impegnata: boolean;
  danno: number;
  contrassegni: number;
  entrataTurno: number;
  feritaDaFatale: boolean;
  modifiche: Modifica[];
  ordine: number;
}

export type RifBersaglio =
  | { tipo: "giocatore"; giocatore: IdGiocatore }
  | { tipo: "presenza"; uid: number }
  | { tipo: "coda"; id: number };

export interface OggettoCoda {
  id: number;
  tipo: "formula" | "innesco";
  uid: number; // carta di origine
  controllore: IdGiocatore;
  abilita?: Abilita;
  bersaglio?: RifBersaglio;
  /** Per gli inneschi d'assalto: il giocatore assalito. */
  difensore?: IdGiocatore;
}

export interface StatoGiocatore {
  id: IdGiocatore;
  nome: string;
  vitalita: number;
  riserva: number[];
  mano: number[];
  archivio: number[];
  oltremondo: number[];
  dominiGiocatiTurno: number;
  pescaDaVuota: boolean;
  rilanci: number;
  haTenuto: boolean;
  haAbbandonato: boolean;
}

export interface Scontro {
  assalitori: number[];
  intercetti: Record<number, number[]>; // uid assalitore -> uid intercettori
  dichiaratiAssalti: boolean;
  dichiaratiIntercetti: boolean;
  dannoAnticipatoFatto: boolean;
}

export type Esito = IdGiocatore | "pareggio" | null;

export interface StatoPartita {
  versione: 1;
  seme: number;
  rng: number;
  fase: "rilancio" | "gioco" | "finita";
  turno: number;
  attivo: IdGiocatore;
  iniziale: IdGiocatore;
  passo: Passo;
  priorita: IdGiocatore;
  passaggi: number;
  giocatori: [StatoGiocatore, StatoGiocatore];
  carte: Record<number, CartaIstanza>;
  campo: Record<number, Presenza>;
  coda: OggettoCoda[];
  /** Abilita innescate in attesa di entrare in coda. */
  inAttesa: OggettoCoda[];
  /** Carte da scartare nella pulizia (azione "scarta" richiesta). */
  scartoRichiesto: number;
  scontro: Scontro | null;
  prossimoUid: number;
  prossimoOrdine: number;
  vincitore: Esito;
  log: string[];
  azioni: number;
}

export type Azione =
  | { tipo: "rilancio"; giocatore: IdGiocatore }
  | { tipo: "tieni"; giocatore: IdGiocatore; sotto: number[] }
  | { tipo: "giocaDominio"; giocatore: IdGiocatore; uid: number }
  | { tipo: "proferisci"; giocatore: IdGiocatore; uid: number; bersaglio?: RifBersaglio; pagamento?: number[] }
  | { tipo: "scarta"; giocatore: IdGiocatore; uids: number[] }
  | { tipo: "passa"; giocatore: IdGiocatore }
  | { tipo: "dichiaraAssalti"; giocatore: IdGiocatore; assalitori: number[] }
  | {
      tipo: "dichiaraIntercetti";
      giocatore: IdGiocatore;
      blocchi: { intercettore: number; assalitore: number }[];
    }
  | { tipo: "abbandona"; giocatore: IdGiocatore };

export class AzioneIllegale extends Error {}
