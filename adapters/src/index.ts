/**
 * Interfacce degli adattatori di catena. Il motore (@pentarchia/core) non importa nulla da qui:
 * ogni catena (NEAR, Solana, EVM, catene future) implementa queste interfacce in un modulo separato.
 * Senza catena si usa `OfflineProvider`: il gioco funziona interamente in locale.
 */
import { MAZZI, listaMazzo, type MazzoIniziale } from "@pentarchia/core";

/** Esemplare posseduto: id opaco dipendente dalla catena + id di facciata del motore. */
export interface Esemplare {
  idEsemplare: string; // es. "near:pentarchia.testnet:123", "evm:1:0xabc:42", "offline:7"
  facciataId: string;
}

export interface CollectionProvider {
  readonly id: string;
  readonly nome: string;
  /** Collega un portafoglio/identita (nessuna operazione per l'offline). */
  connetti(): Promise<{ account: string } | null>;
  collezione(account: string): Promise<Esemplare[]>;
  mazziDisponibili(account: string): Promise<MazzoIniziale[]>;
}

/** Fonte di casualita verificabile (VRF, commit-reveal, ...) dietro l'adattatore. */
export interface RandomnessSource {
  richiedi(contesto: string): Promise<{ seme: Uint8Array; prova: string }>;
}

export class OfflineProvider implements CollectionProvider {
  readonly id = "offline";
  readonly nome = "Offline (nessuna catena)";
  async connetti() {
    return { account: "ospite" };
  }
  async collezione(): Promise<Esemplare[]> {
    let n = 0;
    return MAZZI.flatMap((m) => listaMazzo(m.lista)).map((facciataId) => ({ idEsemplare: `offline:${++n}`, facciataId }));
  }
  async mazziDisponibili() {
    return MAZZI;
  }
}

/** Registro degli adattatori: le catene si aggiungono senza toccare il motore. */
const registro = new Map<string, CollectionProvider>([["offline", new OfflineProvider()]]);
export function registraAdattatore(p: CollectionProvider): void {
  registro.set(p.id, p);
}
export function adattatori(): CollectionProvider[] {
  return [...registro.values()];
}
