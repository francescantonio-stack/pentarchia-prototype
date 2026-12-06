import designJson from "../../../design/cards.json";
import type { Abilita, Colore, Effetto, Facciata, ParolaChiave, RifEffetto, SpecBersaglio } from "./types";

/**
 * Carte del prototipo: caricate da design/cards.json (fonte di verita, scritto dal design).
 * Il JSON usa chiavi inglesi; qui si traducono nel modello `Facciata` del motore.
 */

interface JsonTarget { id: string; kind: string; controller: string; filter?: { engaged?: boolean } }
interface JsonOp { op: string; to?: string; amount?: number; power?: number; toughness?: number; duration?: string; unless_pay?: number; token_id?: string; count?: number; keyword?: string }
interface JsonEffect { trigger: string; targets: JsonTarget[]; ops: JsonOp[]; is_essence_ability?: boolean }
interface JsonCard {
  id: string; name: string; faction?: string; colors: string[]; cost?: { generic: number; colored: Record<string, number> };
  type: string; basic?: boolean; unique?: boolean; subtype?: string | null; power?: number | null; toughness?: number | null;
  rarity?: string; keywords: string[]; text: string; produces?: string[] | null; effects: JsonEffect[];
  set_id?: string; collector_number?: string; is_token?: boolean;
}
interface JsonDeck { id: string; name: string; faction: string; cards: { id: string; count: number }[] }
export interface DesignFile { set_id: string; set_name: string; cards: JsonCard[]; tokens: JsonCard[]; decks: JsonDeck[] }

const RIF: Record<string, RifEffetto> = {
  t1: "bersaglio", self: "se", controller: "controllore", opponent: "avversario", defending_player: "difensore",
  your_units: "tueUnita", opponent_units: "unitaAvversarie", all_units: "tutteUnita",
};
const GENERE: Record<string, SpecBersaglio["genere"]> = { unit: "unita", player: "giocatore", unit_or_player: "unitaOGiocatore", spell: "formula" };
const CTRL: Record<string, SpecBersaglio["controllore"]> = { any: "qualsiasi", you: "tu", opponent: "avversario" };

function rif(to: string | undefined, carta: string): RifEffetto {
  if (!to) return "controllore";
  const r = RIF[to] ?? (to.startsWith("t") ? "bersaglio" : undefined);
  if (!r) throw new Error(`${carta}: riferimento sconosciuto "${to}"`);
  return r;
}

function convertiOp(op: JsonOp, carta: string): Effetto {
  const a = rif(op.to, carta);
  switch (op.op) {
    case "deal_damage": return { tipo: "danno", quantita: op.amount ?? 0, a };
    case "draw": return { tipo: "pesca", quantita: op.amount ?? 1, a };
    case "gain_life": return { tipo: "vitalita", quantita: op.amount ?? 0, a };
    case "lose_life": return { tipo: "perdiVitalita", quantita: op.amount ?? 0, a };
    case "destroy": return { tipo: "annienta", a };
    case "bounce": return { tipo: "rimbalza", a };
    case "engage": return { tipo: "impegna", a };
    case "add_marks": return { tipo: "contrassegni", quantita: op.amount ?? 1, a };
    case "buff": return { tipo: "potenzia", impulso: op.power ?? 0, tempra: op.toughness ?? 0, durata: op.duration === "permanent" ? "permanente" : "fineTurno", a };
    case "grant_keyword": return { tipo: "potenzia", impulso: 0, tempra: 0, paroleChiave: [op.keyword as ParolaChiave], durata: op.duration === "permanent" ? "permanente" : "fineTurno", a };
    case "counter": return { tipo: "annulla", salvoPaghi: op.unless_pay, a: "bersaglio" };
    case "create_token": return { tipo: "effigieDa", quantita: op.count ?? 1, tokenId: op.token_id! };
    default: throw new Error(`${carta}: operazione non supportata "${op.op}"`);
  }
}

function convertiAbilita(e: JsonEffect, carta: string): Abilita {
  const t = e.targets[0];
  const bersaglio: Abilita["bersaglio"] = t
    ? { genere: GENERE[t.kind], controllore: CTRL[t.controller ?? "any"] ?? "qualsiasi", ...(t.filter?.engaged !== undefined ? { impegnata: t.filter.engaged } : {}) }
    : "nessuno";
  return { bersaglio, effetti: e.ops.map((o) => convertiOp(o, carta)) };
}

export function convertiCarta(c: JsonCard, setId: string): Facciata {
  const f: Facciata = {
    id: c.id,
    nome: c.name,
    tipo: c.type as Facciata["tipo"],
    colori: c.colors as Colore[],
    fazione: (c.faction ?? c.colors[0]) as Colore,
    costo: { generico: c.cost?.generic ?? 0, colorato: (c.cost?.colored ?? {}) as Facciata["costo"]["colorato"] },
    produce: c.produces ? (c.produces as Colore[]) : undefined,
    fondamentale: !!c.basic,
    unico: !!c.unique,
    sottotipi: c.subtype ? [c.subtype] : [],
    impulso: c.power ?? undefined,
    tempra: c.toughness ?? undefined,
    paroleChiave: c.keywords as ParolaChiave[],
    testo: c.text,
    rarita: (c.rarity ?? "ordinaria") as Facciata["rarita"],
    setId: c.set_id ?? setId,
    numeroCollezione: c.collector_number ?? "",
    effigie: !!c.is_token,
  };
  for (const e of c.effects) {
    if (e.is_essence_ability) continue;
    if (e.trigger === "on_resolve") f.formula = convertiAbilita(e, c.id);
    else if (e.trigger === "on_enter") f.entrata = convertiAbilita(e, c.id);
    else if (e.trigger === "on_attack") f.assalto = convertiAbilita(e, c.id);
    else if (e.trigger === "static") {
      const op = e.ops[0];
      if (op.op !== "buff") throw new Error(`${c.id}: effetto continuo non supportato`);
      f.statico = { impulso: op.power ?? 0, tempra: op.toughness ?? 0, a: rif(op.to, c.id) as "tueUnita" };
    } else throw new Error(`${c.id}: innesco non supportato "${e.trigger}"`);
  }
  return f;
}

export interface MazzoIniziale {
  id: string;
  nome: string;
  colori: Colore[];
  descrizione: string;
  lista: Record<string, number>;
}

export function caricaDesign(d: DesignFile): { carte: Facciata[]; effigie: Facciata[]; mazzi: MazzoIniziale[] } {
  return {
    carte: d.cards.map((c) => convertiCarta(c, d.set_id)),
    effigie: d.tokens.map((c) => convertiCarta({ ...c, is_token: true }, d.set_id)),
    mazzi: d.decks.map((m) => ({
      id: m.id,
      nome: m.name,
      colori: [m.faction as Colore],
      descrizione: m.faction === "fiamma" ? "Fiamma: impeto, danni diretti, assalti rapidi." : "Marea: pesca, interruzioni, rimbalzi e volatili.",
      lista: Object.fromEntries(m.cards.map((x) => [x.id, x.count])),
    })),
  };
}

const caricato = caricaDesign(designJson as unknown as DesignFile);
export const NOME_SET = (designJson as unknown as DesignFile).set_name;
export const CARTE: Facciata[] = caricato.carte;
export const EFFIGIE: Facciata[] = caricato.effigie;
export const MAZZI: MazzoIniziale[] = caricato.mazzi;
export const CARTE_PER_ID: Record<string, Facciata> = Object.fromEntries([...CARTE, ...EFFIGIE].map((f) => [f.id, f]));

export const NOMI_ESSENZA: Record<string, string> = {
  alba: "Alba", marea: "Marea", velo: "Velo", fiamma: "Fiamma", selva: "Selva", inerte: "inerte",
};

export function contaMazzo(m: MazzoIniziale): number {
  return Object.values(m.lista).reduce((a, b) => a + b, 0);
}
