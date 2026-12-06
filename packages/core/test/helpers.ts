import { applica, chiDeveAgire, creaPartita, listaMazzo } from "../src/engine";
import { MAZZI } from "../src/cards";
import type { Azione, IdGiocatore, StatoPartita } from "../src/types";

export const FIAMMA = listaMazzo(MAZZI.find((m) => m.id === "deck-brace-viva")!.lista);
export const MAREA = listaMazzo(MAZZI.find((m) => m.id === "deck-alta-marea")!.lista);

/** Partita gia iniziata (entrambi tengono), turno 1 del giocatore 0 in fase principale. */
export function partitaPronta(seme = 1): StatoPartita {
  let s = creaPartita({ seme, mazzi: [FIAMMA, MAREA], iniziale: 0, nomi: ["A", "B"] });
  s = applica(s, { tipo: "tieni", giocatore: 0, sotto: [] });
  s = applica(s, { tipo: "tieni", giocatore: 1, sotto: [] });
  return s;
}

/** Crea una carta nuova e la mette in una zona (manipolazione diretta per i test). */
export function aggiungi(s: StatoPartita, g: IdGiocatore, defId: string, zona: "mano" | "campo" | "riserva", opz: { vecchia?: boolean } = {}): number {
  const uid = s.prossimoUid++;
  s.carte[uid] = { uid, defId, proprietario: g };
  if (zona === "campo") {
    s.campo[uid] = { uid, controllore: g, impegnata: false, danno: 0, contrassegni: 0, entrataTurno: opz.vecchia === false ? s.turno : 0, feritaDaFatale: false, modifiche: [], ordine: s.prossimoOrdine++ };
  } else s.giocatori[g][zona].push(uid);
  return uid;
}

export function svuotaCampo(s: StatoPartita): void {
  s.campo = {};
  for (const g of s.giocatori) g.mano = [];
}

export function domini(s: StatoPartita, g: IdGiocatore, defId: string, n: number): number[] {
  return Array.from({ length: n }, () => aggiungi(s, g, defId, "campo"));
}

/** Entrambi passano finche cambia il passo o la coda si svuota. */
export function passaTutti(s: StatoPartita): StatoPartita {
  const g = chiDeveAgire(s)!;
  s = applica(s, { tipo: "passa", giocatore: g });
  return applica(s, { tipo: "passa", giocatore: chiDeveAgire(s)! });
}

export function fino(s: StatoPartita, cond: (s: StatoPartita) => boolean, max = 200): StatoPartita {
  for (let i = 0; i < max && !cond(s); i++) {
    const g = chiDeveAgire(s)!;
    let a: Azione = { tipo: "passa", giocatore: g };
    if (s.passo === "assalti" && s.scontro && !s.scontro.dichiaratiAssalti) a = { tipo: "dichiaraAssalti", giocatore: g, assalitori: [] };
    else if (s.passo === "intercetti" && s.scontro && !s.scontro.dichiaratiIntercetti) a = { tipo: "dichiaraIntercetti", giocatore: g, blocchi: [] };
    else if (s.scartoRichiesto > 0) a = { tipo: "scarta", giocatore: g, uids: s.giocatori[g].mano.slice(0, s.scartoRichiesto) };
    s = applica(s, a);
  }
  return s;
}
