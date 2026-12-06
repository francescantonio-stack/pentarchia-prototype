import { facciataPerId } from "./registry";
import { mescola, prossimo } from "./rng";
import {
  AzioneIllegale,
  type Abilita,
  type Azione,
  type Colore,
  type Costo,
  type Effetto,
  type Facciata,
  type IdGiocatore,
  type OggettoCoda,
  type ParolaChiave,
  type Passo,
  type Presenza,
  type RifBersaglio,
  type SpecBersaglio,
  type StatoGiocatore,
  type StatoPartita,
  type TipoBersaglio,
} from "./types";

export const VITALITA_INIZIALE = 20;
export const MANO_INIZIALE = 7;
export const MANO_MASSIMA = 7;

export const NOMI_PASSO: Record<Passo, string> = {
  liberazione: "Liberazione",
  mantenimento: "Mantenimento",
  pesca: "Pesca",
  principale1: "Fase principale",
  inizioScontro: "Inizio scontro",
  assalti: "Assalti",
  intercetti: "Intercetti",
  dannoAnticipato: "Danni anticipati",
  danni: "Danni dello scontro",
  fineScontro: "Fine scontro",
  principale2: "Seconda fase principale",
  fine: "Fine turno",
  pulizia: "Pulizia",
};

const avversario = (g: IdGiocatore): IdGiocatore => (g === 0 ? 1 : 0);
export { avversario };

// ---------------------------------------------------------------- lettura

export function facciata(s: StatoPartita, uid: number): Facciata {
  const c = s.carte[uid];
  if (!c) throw new Error(`Carta inesistente ${uid}`);
  return c.effigie ?? facciataPerId(c.defId);
}

export function nome(s: StatoPartita, uid: number): string {
  return facciata(s, uid).nome;
}

export function eUnita(s: StatoPartita, uid: number): boolean {
  return !!s.campo[uid] && facciata(s, uid).tipo === "unita";
}

export function haParola(s: StatoPartita, uid: number, k: ParolaChiave): boolean {
  if (facciata(s, uid).paroleChiave.includes(k)) return true;
  const p = s.campo[uid];
  return !!p && p.modifiche.some((m) => m.paroleChiave.includes(k));
}

function bonusStatici(s: StatoPartita, uid: number, k: "impulso" | "tempra"): number {
  const p = s.campo[uid];
  if (!p || facciata(s, uid).tipo !== "unita") return 0;
  let tot = 0;
  for (const q of Object.values(s.campo)) {
    const st = facciata(s, q.uid).statico;
    if (!st) continue;
    const vale =
      st.a === "tutteUnita" ||
      (st.a === "tueUnita" && q.controllore === p.controllore) ||
      (st.a === "unitaAvversarie" && q.controllore !== p.controllore);
    if (vale) tot += st[k];
  }
  return tot;
}

export function impulso(s: StatoPartita, uid: number): number {
  const p = s.campo[uid];
  const base = facciata(s, uid).impulso ?? 0;
  if (!p) return base;
  return base + p.contrassegni + p.modifiche.reduce((a, m) => a + m.impulso, 0) + bonusStatici(s, uid, "impulso");
}

export function tempra(s: StatoPartita, uid: number): number {
  const p = s.campo[uid];
  const base = facciata(s, uid).tempra ?? 0;
  if (!p) return base;
  return base + p.contrassegni + p.modifiche.reduce((a, m) => a + m.tempra, 0) + bonusStatici(s, uid, "tempra");
}

export const TURNO_MASSIMO = 60;

export function valoreCosto(c: Costo): number {
  return c.generico + Object.values(c.colorato).reduce((a, b) => a + (b ?? 0), 0);
}

export function presenzeDi(s: StatoPartita, g: IdGiocatore): Presenza[] {
  return Object.values(s.campo)
    .filter((p) => p.controllore === g)
    .sort((a, b) => a.ordine - b.ordine);
}

export function unitaDi(s: StatoPartita, g: IdGiocatore): Presenza[] {
  return presenzeDi(s, g).filter((p) => facciata(s, p.uid).tipo === "unita");
}

/** Chi deve compiere la prossima decisione (o null se la partita e finita). */
export function chiDeveAgire(s: StatoPartita): IdGiocatore | null {
  if (s.fase === "finita") return null;
  if (s.fase === "rilancio") {
    const ordine: IdGiocatore[] = [s.iniziale, avversario(s.iniziale)];
    return ordine.find((g) => !s.giocatori[g].haTenuto) ?? null;
  }
  if (s.scartoRichiesto > 0) return s.attivo;
  if (s.passo === "assalti" && s.scontro && !s.scontro.dichiaratiAssalti) return s.attivo;
  if (s.passo === "intercetti" && s.scontro && !s.scontro.dichiaratiIntercetti) return avversario(s.attivo);
  return s.priorita;
}

// ---------------------------------------------------------------- creazione

export interface OpzioniPartita {
  seme: number;
  mazzi: [string[], string[]];
  nomi?: [string, string];
  iniziale?: IdGiocatore;
}

export function creaPartita(o: OpzioniPartita): StatoPartita {
  const gioc = (id: IdGiocatore): StatoGiocatore => ({
    id,
    nome: o.nomi?.[id] ?? (id === 0 ? "Giocatore" : "Avversario"),
    vitalita: VITALITA_INIZIALE,
    riserva: [],
    mano: [],
    archivio: [],
    oltremondo: [],
    dominiGiocatiTurno: 0,
    pescaDaVuota: false,
    rilanci: 0,
    haTenuto: false,
    haAbbandonato: false,
  });
  const s: StatoPartita = {
    versione: 1,
    seme: o.seme,
    rng: o.seme | 0,
    fase: "rilancio",
    turno: 0,
    attivo: 0,
    iniziale: 0,
    passo: "liberazione",
    priorita: 0,
    passaggi: 0,
    giocatori: [gioc(0), gioc(1)],
    carte: {},
    campo: {},
    coda: [],
    inAttesa: [],
    scartoRichiesto: 0,
    scontro: null,
    prossimoUid: 1,
    prossimoOrdine: 1,
    vincitore: null,
    log: [],
    azioni: 0,
  };
  // Ordine RNG (rules.md 15.5): 1) chi inizia, 2) mescola giocatore 0, 3) mescola giocatore 1
  const estratto = prossimo(s);
  const iniziale: IdGiocatore = o.iniziale ?? (estratto < 0.5 ? 0 : 1);
  for (const g of [0, 1] as IdGiocatore[]) {
    for (const defId of o.mazzi[g]) {
      facciataPerId(defId); // valida
      const uid = s.prossimoUid++;
      s.carte[uid] = { uid, defId, proprietario: g };
      s.giocatori[g].riserva.push(uid);
    }
    mescola(s, s.giocatori[g].riserva);
  }
  s.iniziale = iniziale;
  s.attivo = iniziale;
  s.priorita = iniziale;
  for (const g of [0, 1] as IdGiocatore[]) pesca(s, g, MANO_INIZIALE, true);
  s.log.push(`Inizia ${s.giocatori[iniziale].nome}. Rilancio iniziale: tenete o rimescolate la mano.`);
  return s;
}

// ---------------------------------------------------------------- utilita interne

function pesca(s: StatoPartita, g: IdGiocatore, n: number, silenzioso = false): void {
  const gs = s.giocatori[g];
  for (let i = 0; i < n; i++) {
    const uid = gs.riserva.pop();
    if (uid === undefined) {
      gs.pescaDaVuota = true;
      s.log.push(`${gs.nome} deve pescare da una riserva vuota!`);
      return;
    }
    gs.mano.push(uid);
  }
  if (!silenzioso && n > 0) s.log.push(`${gs.nome} pesca ${n === 1 ? "una carta" : `${n} carte`}.`);
}

function rimuoviDa(arr: number[], uid: number): boolean {
  const i = arr.indexOf(uid);
  if (i >= 0) arr.splice(i, 1);
  return i >= 0;
}

/** Toglie una presenza dal campo e la manda in una zona del proprietario. Le effigie cessano di esistere. */
function lasciaCampo(s: StatoPartita, uid: number, verso: "archivio" | "mano" | "oltremondo"): void {
  if (!s.campo[uid]) return;
  delete s.campo[uid];
  if (s.scontro) {
    rimuoviDa(s.scontro.assalitori, uid);
    for (const k of Object.keys(s.scontro.intercetti)) rimuoviDa(s.scontro.intercetti[Number(k)], uid);
  }
  const c = s.carte[uid];
  if (c.effigie) {
    delete s.carte[uid];
    return;
  }
  s.giocatori[c.proprietario][verso].push(uid);
}

function entraInCampo(s: StatoPartita, uid: number, controllore: IdGiocatore): void {
  s.campo[uid] = {
    uid,
    controllore,
    impegnata: false,
    danno: 0,
    contrassegni: 0,
    entrataTurno: s.turno,
    feritaDaFatale: false,
    modifiche: [],
    ordine: s.prossimoOrdine++,
  };
}

// ---------------------------------------------------------------- essenza

/** Fonti di essenza non impegnate del giocatore. */
export function fontiDisponibili(s: StatoPartita, g: IdGiocatore): Presenza[] {
  return presenzeDi(s, g).filter((p) => !p.impegnata && (facciata(s, p.uid).produce?.length ?? 0) > 0);
}

/** Trova un insieme di fonti che paga il costo, o null. Ricerca esaustiva sulle porzioni colorate. */
export function trovaPagamento(s: StatoPartita, g: IdGiocatore, costo: Costo): number[] | null {
  const fonti = fontiDisponibili(s, g).map((p) => ({ uid: p.uid, produce: facciata(s, p.uid).produce! }));
  // prima le fonti piu specializzate
  fonti.sort((a, b) => a.produce.length - b.produce.length);
  const simboli: Colore[] = [];
  for (const [col, q] of Object.entries(costo.colorato)) for (let i = 0; i < (q ?? 0); i++) simboli.push(col as Colore);
  if (simboli.length + costo.generico > fonti.length) return null;
  const usate = new Set<number>();
  const assegna = (i: number): boolean => {
    if (i === simboli.length) return true;
    for (const f of fonti) {
      if (usate.has(f.uid) || !f.produce.includes(simboli[i])) continue;
      usate.add(f.uid);
      if (assegna(i + 1)) return true;
      usate.delete(f.uid);
    }
    return false;
  };
  if (!assegna(0)) return null;
  // generico: usa per prime le fonti che producono colori non richiesti in mano (semplice: piu specializzate)
  const restanti = fonti.filter((f) => !usate.has(f.uid));
  if (restanti.length < costo.generico) return null;
  for (let i = 0; i < costo.generico; i++) usate.add(restanti[i].uid);
  return [...usate];
}

/** Verifica che le fonti indicate (non impegnate, del giocatore) coprano esattamente il costo. */
export function pagamentoValido(s: StatoPartita, g: IdGiocatore, costo: Costo, uids: number[]): boolean {
  const set = [...new Set(uids)];
  if (set.length !== uids.length || set.length !== valoreCosto(costo)) return false;
  const disp = new Set(fontiDisponibili(s, g).map((p) => p.uid));
  if (!set.every((u) => disp.has(u))) return false;
  const simboli: Colore[] = [];
  for (const [col, q] of Object.entries(costo.colorato)) for (let i = 0; i < (q ?? 0); i++) simboli.push(col as Colore);
  const usate = new Set<number>();
  const assegna = (i: number): boolean => {
    if (i === simboli.length) return true;
    for (const u of set) {
      if (usate.has(u) || !facciata(s, u).produce!.includes(simboli[i])) continue;
      usate.add(u);
      if (assegna(i + 1)) return true;
      usate.delete(u);
    }
    return false;
  };
  return assegna(0);
}

// ---------------------------------------------------------------- bersagli

export function normalizzaBersaglio(t: TipoBersaglio | SpecBersaglio): SpecBersaglio | null {
  if (typeof t !== "string") return t;
  switch (t) {
    case "nessuno":
      return null;
    case "qualsiasi":
      return { genere: "unitaOGiocatore", controllore: "qualsiasi" };
    case "unita":
      return { genere: "unita", controllore: "qualsiasi" };
    case "unitaAvversaria":
      return { genere: "unita", controllore: "avversario" };
    case "unitaPropria":
      return { genere: "unita", controllore: "tu" };
    case "unitaImpegnata":
      return { genere: "unita", controllore: "qualsiasi", impegnata: true };
    case "giocatore":
      return { genere: "giocatore", controllore: "qualsiasi" };
    case "formula":
      return { genere: "formula", controllore: "qualsiasi" };
  }
}

export function haBersaglio(ab: Abilita | undefined): boolean {
  return !!ab && normalizzaBersaglio(ab.bersaglio) !== null;
}

export function bersaglioLegale(
  s: StatoPartita,
  controllore: IdGiocatore,
  tipo: TipoBersaglio | SpecBersaglio,
  rif: RifBersaglio | undefined,
  idOrigine?: number,
): boolean {
  const sp = normalizzaBersaglio(tipo);
  if (!sp) return true;
  if (!rif) return false;
  const okCtrl = (c: IdGiocatore) =>
    sp.controllore === "qualsiasi" || (sp.controllore === "tu" ? c === controllore : c !== controllore);
  if (rif.tipo === "giocatore") return (sp.genere === "giocatore" || sp.genere === "unitaOGiocatore") && okCtrl(rif.giocatore);
  if (rif.tipo === "coda") {
    if (sp.genere !== "formula") return false;
    const o = s.coda.find((x) => x.id === rif.id);
    return !!o && o.tipo === "formula" && o.id !== idOrigine && okCtrl(o.controllore);
  }
  if (sp.genere !== "unita" && sp.genere !== "unitaOGiocatore") return false;
  const p = s.campo[rif.uid];
  if (!p || facciata(s, rif.uid).tipo !== "unita") return false;
  if (haParola(s, rif.uid, "schermo") && p.controllore !== controllore) return false;
  if (!okCtrl(p.controllore)) return false;
  if (sp.impegnata !== undefined && p.impegnata !== sp.impegnata) return false;
  return true;
}

export function tuttiIBersagli(s: StatoPartita, controllore: IdGiocatore, tipo: TipoBersaglio | SpecBersaglio): RifBersaglio[] {
  if (!normalizzaBersaglio(tipo)) return [];
  const cand: RifBersaglio[] = [
    { tipo: "giocatore", giocatore: 0 },
    { tipo: "giocatore", giocatore: 1 },
    ...Object.keys(s.campo).map((k) => ({ tipo: "presenza", uid: Number(k) }) as RifBersaglio),
    ...s.coda.map((o) => ({ tipo: "coda", id: o.id }) as RifBersaglio),
  ];
  return cand.filter((r) => bersaglioLegale(s, controllore, tipo, r));
}

function abilitaDiCarta(f: Facciata): Abilita | undefined {
  return f.tipo === "rituale" || f.tipo === "reazione" ? f.formula : undefined;
}

// ---------------------------------------------------------------- legalita

function velocitaRituale(s: StatoPartita, g: IdGiocatore): boolean {
  return (
    s.fase === "gioco" &&
    s.attivo === g &&
    (s.passo === "principale1" || s.passo === "principale2") &&
    s.coda.length === 0
  );
}

function haDiritto(s: StatoPartita, g: IdGiocatore): boolean {
  return s.fase === "gioco" && chiDeveAgire(s) === g && s.priorita === g;
}

export function puoGiocareDominio(s: StatoPartita, g: IdGiocatore, uid: number): boolean {
  return (
    haDiritto(s, g) &&
    velocitaRituale(s, g) &&
    s.giocatori[g].mano.includes(uid) &&
    facciata(s, uid).tipo === "dominio" &&
    s.giocatori[g].dominiGiocatiTurno < 1
  );
}

/** Puo proferire la carta (tempo e costo), ignorando il bersaglio. */
export function puoProferire(s: StatoPartita, g: IdGiocatore, uid: number): boolean {
  if (!haDiritto(s, g) || !s.giocatori[g].mano.includes(uid)) return false;
  const f = facciata(s, uid);
  if (f.tipo === "dominio") return false;
  const rapida = f.tipo === "reazione" || f.paroleChiave.includes("prontezza");
  if (!rapida && !velocitaRituale(s, g)) return false;
  const ab = abilitaDiCarta(f);
  if (haBersaglio(ab) && tuttiIBersagli(s, g, ab!.bersaglio).length === 0) return false;
  return trovaPagamento(s, g, f.costo) !== null;
}

export function bersagliPerCarta(s: StatoPartita, g: IdGiocatore, uid: number): RifBersaglio[] {
  const ab = abilitaDiCarta(facciata(s, uid));
  if (!ab || !haBersaglio(ab)) return [];
  return tuttiIBersagli(s, g, ab.bersaglio);
}

export function richiedeBersaglio(s: StatoPartita, uid: number): boolean {
  const ab = abilitaDiCarta(facciata(s, uid));
  return !!haBersaglio(ab);
}

export function puoAssalire(s: StatoPartita, uid: number): boolean {
  const p = s.campo[uid];
  if (!p || facciata(s, uid).tipo !== "unita" || p.controllore !== s.attivo) return false;
  if (p.impegnata || haParola(s, uid, "presidio")) return false;
  return p.entrataTurno < s.turno || haParola(s, uid, "impeto");
}

export function assalitoriPossibili(s: StatoPartita): number[] {
  return unitaDi(s, s.attivo).map((p) => p.uid).filter((u) => puoAssalire(s, u));
}

export function puoIntercettare(s: StatoPartita, intercettore: number, assalitore: number): boolean {
  const p = s.campo[intercettore];
  if (!p || !s.scontro || facciata(s, intercettore).tipo !== "unita") return false;
  if (p.controllore === s.attivo || p.impegnata) return false;
  if (!s.scontro.assalitori.includes(assalitore)) return false;
  if (haParola(s, assalitore, "sovrastare") && !haParola(s, intercettore, "sovrastare") && !haParola(s, intercettore, "altitudine"))
    return false;
  return true;
}

export function intercettoriPossibili(s: StatoPartita): number[] {
  const dif = avversario(s.attivo);
  return unitaDi(s, dif)
    .map((p) => p.uid)
    .filter((u) => (s.scontro?.assalitori ?? []).some((a) => puoIntercettare(s, u, a)));
}

/** Elenco delle azioni legali (assalti e intercetti: solo dichiarazione vuota e "tutti"; usare gli helper per sottoinsiemi). */
export function azioniLegali(s: StatoPartita, g: IdGiocatore): Azione[] {
  const chi = chiDeveAgire(s);
  if (chi !== g) return [];
  if (s.fase === "rilancio") {
    const gs = s.giocatori[g];
    const out: Azione[] = [{ tipo: "tieni", giocatore: g, sotto: gs.mano.slice(0, Math.min(gs.rilanci, gs.mano.length)) }];
    if (gs.rilanci < MANO_INIZIALE) out.push({ tipo: "rilancio", giocatore: g });
    return out;
  }
  if (s.passo === "assalti" && s.scontro && !s.scontro.dichiaratiAssalti) {
    const tutti = assalitoriPossibili(s);
    const out: Azione[] = [{ tipo: "dichiaraAssalti", giocatore: g, assalitori: [] }];
    if (tutti.length) out.push({ tipo: "dichiaraAssalti", giocatore: g, assalitori: tutti });
    return out;
  }
  if (s.passo === "intercetti" && s.scontro && !s.scontro.dichiaratiIntercetti) {
    return [{ tipo: "dichiaraIntercetti", giocatore: g, blocchi: [] }];
  }
  const out: Azione[] = [{ tipo: "passa", giocatore: g }];
  for (const uid of s.giocatori[g].mano) {
    if (puoGiocareDominio(s, g, uid)) out.push({ tipo: "giocaDominio", giocatore: g, uid });
    else if (puoProferire(s, g, uid)) {
      if (richiedeBersaglio(s, uid)) for (const b of bersagliPerCarta(s, g, uid)) out.push({ tipo: "proferisci", giocatore: g, uid, bersaglio: b });
      else out.push({ tipo: "proferisci", giocatore: g, uid });
    }
  }
  return out;
}

// ---------------------------------------------------------------- applicazione

export function applica(stato: StatoPartita, azione: Azione): StatoPartita {
  const s: StatoPartita = structuredClone(stato);
  applicaInPlace(s, azione);
  return s;
}

function illegale(msg: string): never {
  throw new AzioneIllegale(msg);
}

export function applicaInPlace(s: StatoPartita, a: Azione): void {
  if (s.fase === "finita") illegale("La partita è finita");
  if (a.tipo === "abbandona") {
    s.giocatori[a.giocatore].haAbbandonato = true;
    s.log.push(`${s.giocatori[a.giocatore].nome} abbandona.`);
    s.azioni++;
    controlliAutomatici(s);
    return;
  }
  if (chiDeveAgire(s) !== a.giocatore) illegale("Non è il tuo momento di agire");
  const g = a.giocatore;
  const gs = s.giocatori[g];
  s.azioni++;

  switch (a.tipo) {
    case "rilancio": {
      if (s.fase !== "rilancio" || gs.rilanci >= MANO_INIZIALE) illegale("Rilancio non consentito");
      gs.riserva.push(...gs.mano);
      gs.mano = [];
      mescola(s, gs.riserva);
      gs.rilanci++;
      pesca(s, g, MANO_INIZIALE, true);
      s.log.push(`${gs.nome} rimescola e ripesca sette carte (rilancio n. ${gs.rilanci}).`);
      return;
    }
    case "tieni": {
      if (s.fase !== "rilancio") illegale("Non siamo nel rilancio");
      const n = Math.min(gs.rilanci, gs.mano.length);
      const sotto = [...new Set(a.sotto)];
      if (sotto.length !== n || !sotto.every((u) => gs.mano.includes(u))) illegale(`Devi mettere sotto esattamente ${n} carte`);
      for (const u of sotto) {
        rimuoviDa(gs.mano, u);
        gs.riserva.unshift(u); // fondo della riserva
      }
      gs.haTenuto = true;
      s.log.push(`${gs.nome} tiene ${gs.mano.length} carte${n ? ` (mette ${n} sotto la riserva)` : ""}.`);
      if (s.giocatori.every((x) => x.haTenuto)) {
        s.fase = "gioco";
        s.turno = 1;
        s.attivo = s.iniziale;
        iniziaPasso(s, "liberazione");
      }
      return;
    }
    case "giocaDominio": {
      if (!puoGiocareDominio(s, g, a.uid)) illegale("Non puoi mettere questo dominio ora");
      rimuoviDa(gs.mano, a.uid);
      entraInCampo(s, a.uid, g);
      gs.dominiGiocatiTurno++;
      s.passaggi = 0;
      s.log.push(`${gs.nome} mette in campo ${nome(s, a.uid)}.`);
      controlliAutomatici(s);
      return;
    }
    case "proferisci": {
      if (!puoProferire(s, g, a.uid)) illegale("Non puoi proferire questa carta ora");
      const f = facciata(s, a.uid);
      const ab = abilitaDiCarta(f);
      if (haBersaglio(ab) && !bersaglioLegale(s, g, ab!.bersaglio, a.bersaglio)) illegale("Bersaglio non legale");
      let fonti = trovaPagamento(s, g, f.costo)!;
      if (a.pagamento) {
        if (!pagamentoValido(s, g, f.costo, a.pagamento)) illegale("Pagamento non valido");
        fonti = a.pagamento;
      }
      for (const u of fonti) s.campo[u].impegnata = true;
      rimuoviDa(gs.mano, a.uid);
      const id = s.prossimoUid++;
      s.coda.push({
        id,
        tipo: "formula",
        uid: a.uid,
        controllore: g,
        abilita: ab,
        bersaglio: haBersaglio(ab) ? a.bersaglio : undefined,
      });
      s.passaggi = 0;
      s.priorita = g;
      s.log.push(`${gs.nome} proferisce ${f.nome}${a.bersaglio && ab ? ` su ${descriviBersaglio(s, a.bersaglio)}` : ""}.`);
      controlliAutomatici(s);
      return;
    }
    case "passa": {
      s.passaggi++;
      if (s.passaggi >= 2) {
        s.passaggi = 0;
        if (s.coda.length > 0) {
          risolviCima(s);
          s.priorita = s.attivo;
          controlliAutomatici(s);
        } else {
          avanza(s);
        }
      } else {
        s.priorita = avversario(g);
      }
      return;
    }
    case "scarta": {
      if (s.scartoRichiesto <= 0) illegale("Non devi scartare");
      const lista = [...new Set(a.uids)];
      if (lista.length !== s.scartoRichiesto || !lista.every((u) => gs.mano.includes(u)))
        illegale(`Devi scartare esattamente ${s.scartoRichiesto} carte dalla mano`);
      for (const u of lista) {
        rimuoviDa(gs.mano, u);
        gs.archivio.push(u);
      }
      s.log.push(`${gs.nome} scarta ${lista.map((u) => nome(s, u)).join(", ")} (limite di mano).`);
      s.scartoRichiesto = 0;
      finePulizia(s);
      return;
    }
    case "dichiaraAssalti": {
      if (s.passo !== "assalti" || !s.scontro || s.scontro.dichiaratiAssalti) illegale("Non è il momento degli assalti");
      const lista = [...new Set(a.assalitori)];
      for (const u of lista) if (!puoAssalire(s, u)) illegale(`${nome(s, u)} non può assalire`);
      s.scontro.assalitori = lista;
      s.scontro.dichiaratiAssalti = true;
      for (const u of lista) if (!haParola(s, u, "allerta")) s.campo[u].impegnata = true;
      if (lista.length === 0) {
        s.log.push(`${gs.nome} non assale.`);
        iniziaPasso(s, "fineScontro");
        return;
      }
      s.log.push(`${gs.nome} assale con ${lista.map((u) => nome(s, u)).join(", ")}.`);
      for (const u of lista) {
        const ab = facciata(s, u).assalto;
        if (ab) s.inAttesa.push({ id: s.prossimoUid++, tipo: "innesco", uid: u, controllore: g, abilita: ab, difensore: avversario(g) });
      }
      s.priorita = s.attivo;
      s.passaggi = 0;
      controlliAutomatici(s);
      return;
    }
    case "dichiaraIntercetti": {
      if (s.passo !== "intercetti" || !s.scontro || s.scontro.dichiaratiIntercetti) illegale("Non è il momento degli intercetti");
      const usati = new Set<number>();
      const mappa: Record<number, number[]> = {};
      for (const b of a.blocchi) {
        if (usati.has(b.intercettore)) illegale(`${nome(s, b.intercettore)} intercetta già`);
        if (!puoIntercettare(s, b.intercettore, b.assalitore)) illegale(`${nome(s, b.intercettore)} non può intercettare ${nome(s, b.assalitore)}`);
        usati.add(b.intercettore);
        (mappa[b.assalitore] ??= []).push(b.intercettore);
      }
      for (const [att, bl] of Object.entries(mappa))
        if (haParola(s, Number(att), "doppioIntercetto") && bl.length < 2)
          illegale(`${nome(s, Number(att))} può essere intercettata solo da due o più unità`);
      s.scontro.intercetti = mappa;
      s.scontro.dichiaratiIntercetti = true;
      if (a.blocchi.length === 0) s.log.push(`${gs.nome} non intercetta.`);
      else
        s.log.push(
          `${gs.nome} intercetta: ${a.blocchi.map((b) => `${nome(s, b.intercettore)} → ${nome(s, b.assalitore)}`).join("; ")}.`,
        );
      s.priorita = s.attivo;
      s.passaggi = 0;
      controlliAutomatici(s);
      return;
    }
  }
}

export function descriviBersaglio(s: StatoPartita, r: RifBersaglio): string {
  if (r.tipo === "giocatore") return s.giocatori[r.giocatore].nome;
  if (r.tipo === "presenza") return s.carte[r.uid] ? nome(s, r.uid) : "?";
  const o = s.coda.find((x) => x.id === r.id);
  return o ? nome(s, o.uid) : "una formula";
}

// ---------------------------------------------------------------- coda di risoluzione

function risolviCima(s: StatoPartita): void {
  const o = s.coda.pop()!;
  const f = facciata(s, o.uid);
  const ab = o.abilita;
  const gs = s.giocatori[o.controllore];
  if (haBersaglio(ab) && !bersaglioLegale(s, o.controllore, ab!.bersaglio, o.bersaglio, o.id)) {
    s.log.push(`${f.nome} si dissolve: il bersaglio non è più legale.`);
    if (o.tipo === "formula") gs.archivio.push(o.uid);
    return;
  }
  if (o.tipo === "formula" && (f.tipo === "rituale" || f.tipo === "reazione")) {
    s.log.push(`Si risolve ${f.nome}.`);
    if (ab) for (const e of ab.effetti) applicaEffetto(s, o, e);
    s.giocatori[s.carte[o.uid].proprietario].archivio.push(o.uid);
    return;
  }
  if (o.tipo === "formula") {
    entraInCampo(s, o.uid, o.controllore);
    s.log.push(`${f.nome} entra in campo sotto ${gs.nome}.`);
    if (f.entrata) s.inAttesa.push({ id: s.prossimoUid++, tipo: "innesco", uid: o.uid, controllore: o.controllore, abilita: f.entrata });
    return;
  }
  // innesco
  s.log.push(`Si risolve l'abilità di ${f.nome}.`);
  if (ab) for (const e of ab.effetti) applicaEffetto(s, o, e);
}

function applicaEffetto(s: StatoPartita, o: OggettoCoda, e: Effetto): void {
  const io = o.controllore;
  const lui = avversario(io);
  const b = o.bersaglio;
  // destinatari: giocatori e/o unita
  const giocatori: IdGiocatore[] = [];
  const unita: number[] = [];
  const rif = e.a ?? (b ? "bersaglio" : undefined);
  switch (rif) {
    case "bersaglio":
      if (b?.tipo === "giocatore") giocatori.push(b.giocatore);
      else if (b?.tipo === "presenza" && s.campo[b.uid]) unita.push(b.uid);
      break;
    case "se":
      if (s.campo[o.uid]) unita.push(o.uid);
      break;
    case "controllore":
      giocatori.push(io);
      break;
    case "avversario":
      giocatori.push(lui);
      break;
    case "difensore":
      giocatori.push(o.difensore ?? lui);
      break;
    case "tueUnita":
      unita.push(...unitaDi(s, io).map((p) => p.uid));
      break;
    case "unitaAvversarie":
      unita.push(...unitaDi(s, lui).map((p) => p.uid));
      break;
    case "tutteUnita":
      unita.push(...Object.values(s.campo).filter((p) => facciata(s, p.uid).tipo === "unita").map((p) => p.uid));
      break;
  }
  const fonte = nome(s, o.uid);
  switch (e.tipo) {
    case "danno": {
      let inflitto = 0;
      for (const g of giocatori) {
        s.giocatori[g].vitalita -= e.quantita;
        inflitto += e.quantita;
        s.log.push(`${fonte} infligge ${danni(e.quantita)} a ${s.giocatori[g].nome}.`);
      }
      for (const u of unita) {
        s.campo[u].danno += e.quantita;
        if (haParola(s, o.uid, "colpoFatale") && s.campo[o.uid]) s.campo[u].feritaDaFatale = true;
        inflitto += e.quantita;
        s.log.push(`${fonte} infligge ${danni(e.quantita)} a ${nome(s, u)}.`);
      }
      if (inflitto > 0 && s.campo[o.uid] && haParola(s, o.uid, "trasfusione")) s.giocatori[io].vitalita += inflitto;
      break;
    }
    case "dannoUnitaAvversarie":
      for (const p of unitaDi(s, lui)) p.danno += e.quantita;
      s.log.push(`Ogni unità di ${s.giocatori[lui].nome} subisce ${danni(e.quantita)}.`);
      break;
    case "pesca":
      for (const g of giocatori.length ? giocatori : [io]) pesca(s, g, e.quantita);
      break;
    case "vitalita":
      for (const g of giocatori.length ? giocatori : [io]) {
        s.giocatori[g].vitalita += e.quantita;
        s.log.push(`${s.giocatori[g].nome} guadagna ${e.quantita} vitalità.`);
      }
      break;
    case "perdiVitalita":
      for (const g of giocatori.length ? giocatori : [io]) {
        s.giocatori[g].vitalita -= e.quantita;
        s.log.push(`${s.giocatori[g].nome} perde ${e.quantita} vitalità.`);
      }
      break;
    case "drena":
      s.giocatori[lui].vitalita -= e.quantita;
      s.giocatori[io].vitalita += e.quantita;
      s.log.push(`${s.giocatori[lui].nome} perde ${e.quantita} vitalità, ${s.giocatori[io].nome} ne guadagna ${e.quantita}.`);
      break;
    case "annienta":
      for (const u of unita) {
        if (haParola(s, u, "infrangibile")) s.log.push(`${nome(s, u)} è infrangibile.`);
        else {
          s.log.push(`${nome(s, u)} è annientata.`);
          lasciaCampo(s, u, "archivio");
        }
      }
      break;
    case "rimbalza":
      for (const u of unita) {
        s.log.push(`${nome(s, u)} torna in mano al proprietario.`);
        lasciaCampo(s, u, "mano");
      }
      break;
    case "potenzia":
      for (const u of unita) {
        s.campo[u].modifiche.push({ durata: e.durata ?? "fineTurno", impulso: e.impulso, tempra: e.tempra, paroleChiave: e.paroleChiave ?? [] });
        s.log.push(`${nome(s, u)} prende ${segno(e.impulso)}/${segno(e.tempra)}${e.durata === "permanente" ? "" : " fino a fine turno"}.`);
      }
      break;
    case "contrassegni":
      for (const u of unita) {
        s.campo[u].contrassegni += e.quantita;
        s.log.push(`${nome(s, u)} riceve ${e.quantita} contrassegni +1/+1.`);
      }
      break;
    case "impegna":
      for (const u of unita) s.campo[u].impegnata = true;
      if (unita.length) s.log.push(`${fonte} impegna ${unita.map((u) => nome(s, u)).join(", ")}.`);
      break;
    case "annulla":
      if (b?.tipo === "coda") {
        const i = s.coda.findIndex((x) => x.id === b.id);
        if (i < 0) break;
        const x = s.coda[i];
        if (e.salvoPaghi) {
          // Prototipo: il controllore paga automaticamente se puo (rules.md 7.5)
          const pag = trovaPagamento(s, x.controllore, { generico: e.salvoPaghi, colorato: {} });
          if (pag) {
            for (const u of pag) s.campo[u].impegnata = true;
            s.log.push(`${s.giocatori[x.controllore].nome} paga ${e.salvoPaghi}: ${nome(s, x.uid)} non viene interrotta.`);
            break;
          }
        }
        s.coda.splice(i, 1);
        s.log.push(`${nome(s, x.uid)} viene interrotta.`);
        if (x.tipo === "formula") s.giocatori[s.carte[x.uid].proprietario].archivio.push(x.uid);
      }
      break;
    case "effigie":
    case "effigieDa": {
      const def: Facciata =
        e.tipo === "effigieDa"
          ? { ...facciataPerId(e.tokenId), effigie: true }
          : {
              id: `effigie-${e.nome.toLowerCase()}`,
              nome: e.nome,
              tipo: "unita",
              colori: [e.colore],
              costo: { generico: 0, colorato: {} },
              sottotipi: [],
              impulso: e.impulso,
              tempra: e.tempra,
              paroleChiave: e.paroleChiave ?? [],
              testo: "Effigie.",
              rarita: "ordinaria",
              setId: "EFF",
              numeroCollezione: "0",
              effigie: true,
            };
      for (let k = 0; k < e.quantita; k++) {
        const uid = s.prossimoUid++;
        s.carte[uid] = { uid, defId: def.id, proprietario: io, effigie: def };
        entraInCampo(s, uid, io);
      }
      s.log.push(`${s.giocatori[io].nome} crea ${e.quantita} effigie ${def.nome} ${def.impulso}/${def.tempra}.`);
      break;
    }
  }
}

const danni = (n: number) => (n === 1 ? "1 danno" : `${n} danni`);
const segno = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

// ---------------------------------------------------------------- controlli automatici

/** Controlli automatici (rules.md 15.4) e messa in coda delle abilita innescate in attesa. */
export function controlliAutomatici(s: StatoPartita): void {
  for (let giro = 0; giro < 200; giro++) {
    let cambiato = false;
    const perdenti = s.giocatori.filter((g) => g.vitalita <= 0 || g.pescaDaVuota || g.haAbbandonato);
    if (perdenti.length > 0) {
      chiudi(s, perdenti.length === 2 ? "pareggio" : avversario(perdenti[0].id));
      return;
    }
    for (const p of Object.values(s.campo)) {
      if (facciata(s, p.uid).tipo !== "unita") continue;
      if (tempra(s, p.uid) <= 0) {
        s.log.push(`${nome(s, p.uid)} ha tempra 0 e lascia il campo.`);
        lasciaCampo(s, p.uid, "archivio");
        cambiato = true;
      }
    }
    for (const p of Object.values(s.campo)) {
      if (facciata(s, p.uid).tipo !== "unita" || haParola(s, p.uid, "infrangibile")) continue;
      const t = tempra(s, p.uid);
      if (p.danno >= t || (p.feritaDaFatale && p.danno > 0)) {
        s.log.push(`${nome(s, p.uid)} è annientata.`);
        lasciaCampo(s, p.uid, "archivio");
        cambiato = true;
      }
    }
    // Unico: tieni quella con ordine minore (rules.md 11.5)
    const visti = new Set<string>();
    for (const p of Object.values(s.campo).sort((a, b) => a.ordine - b.ordine)) {
      const f = facciata(s, p.uid);
      if (!f.unico) continue;
      const k = `${p.controllore}:${f.nome}`;
      if (visti.has(k)) {
        s.log.push(`${f.nome} è Unica: la nuova copia va nell'archivio.`);
        lasciaCampo(s, p.uid, "archivio");
        cambiato = true;
      } else visti.add(k);
    }
    if (cambiato) continue;
    if (s.inAttesa.length > 0) {
      const ordine = [...s.inAttesa.filter((o) => o.controllore === s.attivo), ...s.inAttesa.filter((o) => o.controllore !== s.attivo)];
      s.inAttesa = [];
      for (const o of ordine) {
        if (haBersaglio(o.abilita)) {
          // prototipo: primo bersaglio legale in ordine deterministico
          const cand = tuttiIBersagli(s, o.controllore, o.abilita!.bersaglio);
          if (cand.length === 0) continue;
          o.bersaglio = cand[0];
        }
        s.coda.push(o);
        s.log.push(`Si innesca l'abilità di ${nome(s, o.uid)}.`);
      }
      s.priorita = s.attivo;
      s.passaggi = 0;
      continue;
    }
    return;
  }
}

function chiudi(s: StatoPartita, esito: "pareggio" | IdGiocatore): void {
  s.fase = "finita";
  s.vincitore = esito;
  s.log.push(esito === "pareggio" ? "Pareggio!" : `${s.giocatori[esito].nome} vince la partita!`);
}

// ---------------------------------------------------------------- turno e passi

const SEQUENZA: Passo[] = [
  "liberazione",
  "mantenimento",
  "pesca",
  "principale1",
  "inizioScontro",
  "assalti",
  "intercetti",
  "dannoAnticipato",
  "danni",
  "fineScontro",
  "principale2",
  "fine",
  "pulizia",
];

function avanza(s: StatoPartita): void {
  const i = SEQUENZA.indexOf(s.passo);
  if (s.passo === "pulizia") {
    s.attivo = avversario(s.attivo);
    s.turno++;
    iniziaPasso(s, "liberazione");
    return;
  }
  if (s.passo === "fineScontro") s.scontro = null;
  iniziaPasso(s, SEQUENZA[i + 1]);
}

function serveAnticipato(s: StatoPartita): boolean {
  if (!s.scontro) return false;
  const coinvolti = [...s.scontro.assalitori, ...Object.values(s.scontro.intercetti).flat()];
  return coinvolti.some((u) => s.campo[u] && (haParola(s, u, "colpoAnticipato") || haParola(s, u, "doppioColpo")));
}

/** Entra in un passo, esegue le azioni di turno e, se il passo non prevede diritto di azione, prosegue. */
function iniziaPasso(s: StatoPartita, passo: Passo): void {
  if (s.fase !== "gioco") return;
  s.passo = passo;
  s.priorita = s.attivo;
  s.passaggi = 0;
  const gs = s.giocatori[s.attivo];
  switch (passo) {
    case "liberazione":
      if (s.turno > TURNO_MASSIMO) {
        s.log.push(`Superato il turno ${TURNO_MASSIMO}.`);
        return chiudi(s, "pareggio");
      }
      s.log.push(`— Turno ${s.turno}: ${gs.nome} —`);
      for (const p of presenzeDi(s, s.attivo)) p.impegnata = false;
      gs.dominiGiocatiTurno = 0;
      return avanza(s);
    case "pesca":
      if (!(s.turno === 1 && s.attivo === s.iniziale)) pesca(s, s.attivo, 1);
      break;
    case "assalti":
      s.scontro = { assalitori: [], intercetti: {}, dichiaratiAssalti: false, dichiaratiIntercetti: false, dannoAnticipatoFatto: false };
      if (assalitoriPossibili(s).length === 0) {
        s.scontro.dichiaratiAssalti = true;
        return iniziaPasso(s, "fineScontro");
      }
      break;
    case "intercetti":
      if (!s.scontro || s.scontro.assalitori.length === 0) return iniziaPasso(s, "fineScontro");
      if (intercettoriPossibili(s).length === 0) {
        s.scontro.dichiaratiIntercetti = true;
        s.log.push(`${s.giocatori[avversario(s.attivo)].nome} non ha unità per intercettare.`);
      }
      break;
    case "dannoAnticipato":
      if (!s.scontro || !serveAnticipato(s)) return avanza(s);
      infliggiDanniScontro(s, true);
      s.scontro.dannoAnticipatoFatto = true;
      break;
    case "danni":
      if (!s.scontro || s.scontro.assalitori.length === 0) return avanza(s);
      infliggiDanniScontro(s, false);
      break;
    case "pulizia": {
      const eccesso = gs.mano.length - MANO_MASSIMA;
      if (eccesso > 0) {
        s.scartoRichiesto = eccesso; // azione "scarta" richiesta al giocatore attivo
        return;
      }
      return finePulizia(s);
    }
    // mantenimento, principale1, inizioScontro, fineScontro, principale2, fine: solo diritto di azione
  }
  controlliAutomatici(s);
}

function finePulizia(s: StatoPartita): void {
  for (const p of Object.values(s.campo)) {
    p.danno = 0;
    p.feritaDaFatale = false;
    p.modifiche = p.modifiche.filter((m) => m.durata === "permanente");
  }
  controlliAutomatici(s);
  if (s.fase !== "gioco") return;
  if (s.coda.length > 0) {
    s.priorita = s.attivo; // qualcosa si e innescato: diritto di azione e poi si ripete la pulizia
    return;
  }
  avanza(s);
}

function infliggiDanniScontro(s: StatoPartita, anticipato: boolean): void {
  const sc = s.scontro!;
  const dif = avversario(s.attivo);
  const fsStep = sc.dannoAnticipatoFatto;
  const colpisce = (u: number): boolean => {
    const fs = haParola(s, u, "colpoAnticipato");
    const ds = haParola(s, u, "doppioColpo");
    if (anticipato) return fs || ds;
    return fsStep ? ds || !fs : true;
  };
  type Colpo = { fonte: number; unita?: number; giocatore?: IdGiocatore; q: number };
  const colpi: Colpo[] = [];
  for (const a of sc.assalitori) {
    if (!s.campo[a]) continue;
    const bloccata = (sc.intercetti[a]?.length ?? 0) > 0 || Object.prototype.hasOwnProperty.call(sc.intercetti, a);
    const blocc = (sc.intercetti[a] ?? []).filter((b) => s.campo[b]);
    if (colpisce(a)) {
      let resto = Math.max(0, impulso(s, a));
      const oltre = haParola(s, a, "oltrepassare");
      const fatale = haParola(s, a, "colpoFatale");
      if (!bloccata) colpi.push({ fonte: a, giocatore: dif, q: resto });
      else if (blocc.length === 0) {
        if (oltre && resto > 0) colpi.push({ fonte: a, giocatore: dif, q: resto });
      } else {
        blocc.forEach((b, i) => {
          if (resto <= 0) return;
          const ultimo = i === blocc.length - 1;
          let letale = Math.max(0, tempra(s, b) - s.campo[b].danno);
          if (fatale && letale > 0) letale = 1;
          const q = ultimo && !oltre ? resto : Math.min(resto, letale);
          if (q > 0) colpi.push({ fonte: a, unita: b, q });
          resto -= q;
        });
        if (resto > 0) {
          if (oltre) colpi.push({ fonte: a, giocatore: dif, q: resto });
          else colpi.push({ fonte: a, unita: blocc[blocc.length - 1], q: resto });
        }
      }
    }
    for (const b of blocc) {
      if (colpisce(b)) {
        const q = Math.max(0, impulso(s, b));
        if (q > 0) colpi.push({ fonte: b, unita: a, q });
      }
    }
  }
  const guadagni: Record<number, number> = { 0: 0, 1: 0 };
  for (const c of colpi) {
    if (c.q <= 0) continue;
    if (c.giocatore !== undefined) {
      s.giocatori[c.giocatore].vitalita -= c.q;
      s.log.push(`${nome(s, c.fonte)} infligge ${danni(c.q)} a ${s.giocatori[c.giocatore].nome}.`);
    } else if (c.unita !== undefined && s.campo[c.unita]) {
      s.campo[c.unita].danno += c.q;
      if (haParola(s, c.fonte, "colpoFatale")) s.campo[c.unita].feritaDaFatale = true;
      s.log.push(`${nome(s, c.fonte)} infligge ${danni(c.q)} a ${nome(s, c.unita)}.`);
    }
    if (haParola(s, c.fonte, "trasfusione")) guadagni[s.campo[c.fonte].controllore] += c.q;
  }
  for (const g of [0, 1] as IdGiocatore[])
    if (guadagni[g] > 0) {
      s.giocatori[g].vitalita += guadagni[g];
      s.log.push(`${s.giocatori[g].nome} guadagna ${guadagni[g]} vitalità (trasfusione).`);
    }
}

/** Costruisce l'elenco carte di un mazzo iniziale. */
export function listaMazzo(lista: Record<string, number>): string[] {
  return Object.entries(lista).flatMap(([id, q]) => Array(q).fill(id));
}

/** Vista per un giocatore: nasconde mano e ordine della riserva dell'avversario (rules.md 15.7). */
export function vista(s: StatoPartita, g: IdGiocatore): StatoPartita {
  const v: StatoPartita = structuredClone(s);
  const altro = v.giocatori[avversario(g)];
  const nascoste = [...altro.mano, ...altro.riserva, ...v.giocatori[g].riserva];
  for (const u of nascoste) v.carte[u] = { uid: u, defId: "?", proprietario: v.carte[u].proprietario };
  v.rng = 0;
  return v;
}

/** Conta tutte le carte (non effigie) per proprietario in tutte le zone: utile per i test di conservazione. */
export function contaCarte(s: StatoPartita, g: IdGiocatore): number {
  const gs = s.giocatori[g];
  const zone = gs.riserva.length + gs.mano.length + gs.archivio.length + gs.oltremondo.length;
  const campo = Object.values(s.campo).filter((p) => !s.carte[p.uid].effigie && s.carte[p.uid].proprietario === g).length;
  const coda = s.coda.filter((o) => o.tipo === "formula" && s.carte[o.uid].proprietario === g).length;
  return zone + campo + coda;
}
