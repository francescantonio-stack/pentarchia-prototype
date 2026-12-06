import { sceltaIA } from "./ai";
import { MAZZI } from "./cards";
import {
  applica,
  assalitoriPossibili,
  azioniLegali,
  chiDeveAgire,
  contaCarte,
  creaPartita,
  intercettoriPossibili,
  listaMazzo,
  puoIntercettare,
} from "./engine";
import { prossimo } from "./rng";
import type { Azione, IdGiocatore, StatoPartita } from "./types";

export type Strategia = "ia" | "casuale";

/** Sceglie un'azione legale a caso (anche sottoinsiemi di assalti e intercetti) per i test di robustezza. */
export function sceltaCasuale(s: StatoPartita, g: IdGiocatore, r: { rng: number }): Azione | null {
  if (chiDeveAgire(s) !== g) return null;
  if (s.scartoRichiesto > 0) {
    const mano = [...s.giocatori[g].mano];
    return { tipo: "scarta", giocatore: g, uids: mano.slice(0, s.scartoRichiesto) };
  }
  if (s.passo === "assalti" && s.scontro && !s.scontro.dichiaratiAssalti && s.fase === "gioco") {
    return { tipo: "dichiaraAssalti", giocatore: g, assalitori: assalitoriPossibili(s).filter(() => prossimo(r) < 0.6) };
  }
  if (s.passo === "intercetti" && s.scontro && !s.scontro.dichiaratiIntercetti && s.fase === "gioco") {
    const blocchi: { intercettore: number; assalitore: number }[] = [];
    for (const d of intercettoriPossibili(s)) {
      if (prossimo(r) < 0.4) continue;
      const opz = s.scontro.assalitori.filter((a) => puoIntercettare(s, d, a));
      if (opz.length) blocchi.push({ intercettore: d, assalitore: opz[Math.floor(prossimo(r) * opz.length)] });
    }
    return { tipo: "dichiaraIntercetti", giocatore: g, blocchi };
  }
  const az = azioniLegali(s, g);
  if (az.length === 0) return null;
  // favorisci leggermente le azioni diverse dal passare per esplorare di piu
  const nonPassa = az.filter((a) => a.tipo !== "passa");
  if (nonPassa.length && prossimo(r) < 0.7) return nonPassa[Math.floor(prossimo(r) * nonPassa.length)];
  return az[Math.floor(prossimo(r) * az.length)];
}

export interface EsitoSimulazione {
  stato: StatoPartita;
  azioni: number;
  errori: string[];
}

/** Gioca una partita completa fra due strategie; segnala errori di motore e violazioni di invarianti. */
export function simula(seme: number, mazzi: [string, string], strategie: [Strategia, Strategia] = ["ia", "ia"], limite = 20000): EsitoSimulazione {
  const m = mazzi.map((id) => MAZZI.find((x) => x.id === id)!);
  let s = creaPartita({ seme, mazzi: [listaMazzo(m[0].lista), listaMazzo(m[1].lista)], nomi: ["Max", "IA"] });
  const r = { rng: seme ^ 0x5eed };
  const errori: string[] = [];
  const totali = [contaCarte(s, 0), contaCarte(s, 1)];
  let n = 0;
  while (s.fase !== "finita" && n < limite) {
    const g = chiDeveAgire(s);
    if (g === null) {
      errori.push("nessuno deve agire ma la partita non e finita");
      break;
    }
    const a = strategie[g] === "ia" ? sceltaIA(s, g) : sceltaCasuale(s, g, r);
    if (!a) {
      errori.push(`nessuna azione per il giocatore ${g} al passo ${s.passo}`);
      break;
    }
    try {
      s = applica(s, a);
    } catch (e) {
      errori.push(`azione rifiutata (${JSON.stringify(a)}): ${(e as Error).message}`);
      break;
    }
    n++;
    for (const gg of [0, 1] as IdGiocatore[]) {
      const c = contaCarte(s, gg);
      if (c !== totali[gg]) {
        errori.push(`conservazione carte violata per ${gg}: ${c} != ${totali[gg]}`);
        return { stato: s, azioni: n, errori };
      }
    }
  }
  if (s.fase !== "finita") errori.push(`partita non conclusa dopo ${n} azioni`);
  return { stato: s, azioni: n, errori };
}
