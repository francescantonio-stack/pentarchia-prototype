import {
  assalitoriPossibili,
  fontiDisponibili,
  avversario,
  bersagliPerCarta,
  chiDeveAgire,
  facciata,
  haParola,
  impulso,
  puoGiocareDominio,
  puoIntercettare,
  puoProferire,
  richiedeBersaglio,
  tempra,
  trovaPagamento,
  unitaDi,
  valoreCosto,
} from "./engine";
import type { Azione, IdGiocatore, RifBersaglio, StatoPartita } from "./types";

/**
 * Avversario semplice a regole euristiche. Deterministico: dato lo stato, sceglie sempre la stessa azione.
 * Non e un giocatore forte: serve a provare il motore e a dare una partita sensata.
 */
export function sceltaIA(s: StatoPartita, g: IdGiocatore): Azione | null {
  if (chiDeveAgire(s) !== g) return null;
  const io = s.giocatori[g];
  const lui = avversario(g);

  if (s.fase === "rilancio") {
    const domini = io.mano.filter((u) => facciata(s, u).tipo === "dominio").length;
    if (io.rilanci < 2 && (domini < 2 || domini > 5)) return { tipo: "rilancio", giocatore: g };
    const n = Math.min(io.rilanci, io.mano.length);
    // metti sotto le carte piu costose (o domini in eccesso)
    const ordinate = [...io.mano].sort((a, b) => punteggioSotto(s, b, domini) - punteggioSotto(s, a, domini));
    return { tipo: "tieni", giocatore: g, sotto: ordinate.slice(0, n) };
  }

  if (s.scartoRichiesto > 0) {
    const domini = io.mano.filter((u) => facciata(s, u).tipo === "dominio").length;
    const ordinate = [...io.mano].sort((a, b) => punteggioSotto(s, b, domini) - punteggioSotto(s, a, domini));
    return { tipo: "scarta", giocatore: g, uids: ordinate.slice(0, s.scartoRichiesto) };
  }
  if (s.passo === "assalti" && s.scontro && !s.scontro.dichiaratiAssalti) {
    return { tipo: "dichiaraAssalti", giocatore: g, assalitori: scegliAssalti(s, g) };
  }
  if (s.passo === "intercetti" && s.scontro && !s.scontro.dichiaratiIntercetti) {
    return { tipo: "dichiaraIntercetti", giocatore: g, blocchi: scegliIntercetti(s, g) };
  }

  const passa: Azione = { tipo: "passa", giocatore: g };

  // Risposte sulla coda: annulla formule pericolose dell'avversario
  const cima = s.coda[s.coda.length - 1];
  if (cima && cima.controllore === lui && cima.tipo === "formula") {
    const f = facciata(s, cima.uid);
    const pericolosa = valoreCosto(f.costo) >= 3 || f.formula?.effetti.some((e) => e.tipo === "annienta" || e.tipo === "danno");
    if (pericolosa) {
      const liberiLui = fontiDisponibili(s, lui).length;
      const contro = io.mano.find((u) => {
        const e = facciata(s, u).formula?.effetti.find((x) => x.tipo === "annulla");
        if (!e || e.tipo !== "annulla" || !puoProferire(s, g, u)) return false;
        // con "salvo paghi N": serve solo se l'avversario non puo pagare (dopo il costo della nostra reazione)
        return !e.salvoPaghi || liberiLui < e.salvoPaghi;
      });
      if (contro !== undefined) return { tipo: "proferisci", giocatore: g, uid: contro, bersaglio: { tipo: "coda", id: cima.id } };
    }
    // salva la propria unita bersaglio di danno con un potenziamento
    if (cima.bersaglio?.tipo === "presenza" && s.campo[cima.bersaglio.uid]?.controllore === g) {
      const danno = f.formula?.effetti.find((e) => e.tipo === "danno");
      if (danno && danno.tipo === "danno") {
        const u = cima.bersaglio.uid;
        const pump = io.mano.find((c) => {
          const e = facciata(s, c).formula?.effetti[0];
          return e?.tipo === "potenzia" && tempra(s, u) - s.campo[u].danno + e.tempra > danno.quantita && puoProferire(s, g, c);
        });
        if (pump !== undefined) return { tipo: "proferisci", giocatore: g, uid: pump, bersaglio: { tipo: "presenza", uid: u } };
      }
    }
    return passa;
  }
  if (s.coda.length > 0) return passa;

  // Trucchi di combattimento dopo gli intercetti
  if (s.scontro?.dichiaratiIntercetti && s.passo === "intercetti") {
    const trucco = truccoScontro(s, g);
    if (trucco) return trucco;
    return passa;
  }

  const mia = s.attivo === g;
  if (mia && (s.passo === "principale1" || s.passo === "principale2")) {
    // 1. dominio
    const dom = sceltaDominio(s, g);
    if (dom !== undefined) return { tipo: "giocaDominio", giocatore: g, uid: dom };
    // 2. formule: prima la piu costosa che posso pagare (le unita preferibilmente in principale 1 se hanno impeto)
    const candidati = io.mano
      .filter((u) => facciata(s, u).tipo !== "dominio" && puoProferire(s, g, u))
      .sort((a, b) => valoreCosto(facciata(s, b).costo) - valoreCosto(facciata(s, a).costo));
    for (const u of candidati) {
      const f = facciata(s, u);
      if (f.tipo === "reazione") {
        // le reazioni di danno si usano anche in fase principale se uccidono qualcosa o chiudono la partita
        const az = usoReazioneInPrincipale(s, g, u);
        if (az) return az;
        continue;
      }
      if (!richiedeBersaglio(s, u)) {
        const gruppo = f.formula?.effetti.find((e) => e.tipo === "potenzia" && e.a === "tueUnita");
        if (gruppo && (s.passo !== "principale1" || assalitoriPossibili(s).length < 2)) continue;
        if (f.formula?.effetti.some((e) => e.tipo === "perdiVitalita") && io.vitalita <= 6) continue;
        if (f.formula?.effetti.some((e) => e.tipo === "dannoUnitaAvversarie") && unitaDi(s, lui).length < 2) continue;
        return { tipo: "proferisci", giocatore: g, uid: u };
      }
      const b = migliorBersaglio(s, g, u);
      if (b) return { tipo: "proferisci", giocatore: g, uid: u, bersaglio: b };
    }
  }
  // Fine turno avversario: usa danni rimasti
  if (!mia && s.passo === "fine") {
    for (const u of io.mano) {
      if (facciata(s, u).tipo === "reazione" && puoProferire(s, g, u)) {
        const az = usoReazioneInPrincipale(s, g, u);
        if (az) return az;
      }
    }
  }
  return passa;
}

function punteggioSotto(s: StatoPartita, u: number, domini: number): number {
  const f = facciata(s, u);
  if (f.tipo === "dominio") return domini > 3 ? 5 : -10;
  return valoreCosto(f.costo);
}

function sceltaDominio(s: StatoPartita, g: IdGiocatore): number | undefined {
  const io = s.giocatori[g];
  const domini = io.mano.filter((u) => puoGiocareDominio(s, g, u));
  if (domini.length === 0) return undefined;
  // scegli il colore piu richiesto dalle carte in mano e meno presente in campo
  const bisogno: Record<string, number> = {};
  for (const u of io.mano) for (const [c, q] of Object.entries(facciata(s, u).costo.colorato)) bisogno[c] = (bisogno[c] ?? 0) + (q ?? 0);
  const inCampo: Record<string, number> = {};
  for (const p of Object.values(s.campo)) if (p.controllore === g) for (const c of facciata(s, p.uid).produce ?? []) inCampo[c] = (inCampo[c] ?? 0) + 1;
  return [...domini].sort((a, b) => {
    const ca = facciata(s, a).colori[0];
    const cb = facciata(s, b).colori[0];
    return (bisogno[cb] ?? 0) - (inCampo[cb] ?? 0) - ((bisogno[ca] ?? 0) - (inCampo[ca] ?? 0));
  })[0];
}

function valoreUnita(s: StatoPartita, u: number): number {
  return impulso(s, u) * 2 + tempra(s, u) + facciata(s, u).paroleChiave.length;
}

function migliorBersaglio(s: StatoPartita, g: IdGiocatore, u: number): RifBersaglio | null {
  const f = facciata(s, u);
  const effetti = f.formula?.effetti ?? [];
  const lui = avversario(g);
  const bersagli = bersagliPerCarta(s, g, u);
  const nemici = bersagli.filter((b) => b.tipo === "presenza" && s.campo[b.uid]?.controllore === lui) as { tipo: "presenza"; uid: number }[];
  const amici = bersagli.filter((b) => b.tipo === "presenza" && s.campo[b.uid]?.controllore === g) as { tipo: "presenza"; uid: number }[];
  if (effetti.some((e) => e.tipo === "annienta" || e.tipo === "rimbalza")) {
    const best = nemici.sort((a, b) => valoreUnita(s, b.uid) - valoreUnita(s, a.uid))[0];
    return best && valoreUnita(s, best.uid) >= 4 ? best : null;
  }
  const danno = effetti.find((e) => e.tipo === "danno");
  if (danno && danno.tipo === "danno") {
    if (bersagli.some((b) => b.tipo === "giocatore" && b.giocatore === lui) && s.giocatori[lui].vitalita <= danno.quantita)
      return { tipo: "giocatore", giocatore: lui };
    const uccidibili = nemici
      .filter((b) => tempra(s, b.uid) - s.campo[b.uid].danno <= danno.quantita)
      .sort((a, b) => valoreUnita(s, b.uid) - valoreUnita(s, a.uid));
    return uccidibili[0] ?? null;
  }
  if (effetti.some((e) => e.tipo === "contrassegni")) {
    return amici.sort((a, b) => valoreUnita(s, b.uid) - valoreUnita(s, a.uid))[0] ?? null;
  }
  return null;
}

function usoReazioneInPrincipale(s: StatoPartita, g: IdGiocatore, u: number): Azione | null {
  const f = facciata(s, u);
  const danno = f.formula?.effetti.find((e) => e.tipo === "danno");
  const lui = avversario(g);
  if (danno && danno.tipo === "danno") {
    if (s.giocatori[lui].vitalita <= danno.quantita)
      return { tipo: "proferisci", giocatore: g, uid: u, bersaglio: { tipo: "giocatore", giocatore: lui } };
    const uccidibili = bersagliPerCarta(s, g, u)
      .filter((b): b is { tipo: "presenza"; uid: number } => b.tipo === "presenza" && s.campo[b.uid]?.controllore === lui)
      .filter((b) => tempra(s, b.uid) - s.campo[b.uid].danno <= danno.quantita)
      .sort((a, b) => valoreUnita(s, b.uid) - valoreUnita(s, a.uid));
    if (uccidibili[0]) return { tipo: "proferisci", giocatore: g, uid: u, bersaglio: uccidibili[0] };
    if (s.passo === "fine" && s.attivo !== g)
      return { tipo: "proferisci", giocatore: g, uid: u, bersaglio: { tipo: "giocatore", giocatore: lui } };
  }
  if (f.formula?.effetti.some((e) => e.tipo === "rimbalza")) {
    const b = migliorBersaglio(s, g, u);
    if (b && s.passo === "fine" && s.attivo !== g) return { tipo: "proferisci", giocatore: g, uid: u, bersaglio: b };
  }
  return null;
}

function truccoScontro(s: StatoPartita, g: IdGiocatore): Azione | null {
  const sc = s.scontro!;
  const io = s.giocatori[g];
  const pump = io.mano.filter((u) => facciata(s, u).formula?.effetti[0]?.tipo === "potenzia" && puoProferire(s, g, u));
  if (pump.length === 0) return null;
  for (const [att, bl] of Object.entries(sc.intercetti)) {
    const a = Number(att);
    for (const b of bl) {
      if (!s.campo[a] || !s.campo[b]) continue;
      // la mia unita coinvolta nello scambio
      const mia = s.campo[a].controllore === g ? a : s.campo[b].controllore === g ? b : null;
      const altra = mia === a ? b : a;
      if (mia === null) continue;
      const muoreMia = impulso(s, altra) >= tempra(s, mia) - s.campo[mia].danno || haParola(s, altra, "colpoFatale");
      if (!muoreMia) continue;
      for (const p of pump) {
        const e = facciata(s, p).formula!.effetti[0];
        if (e.tipo !== "potenzia") continue;
        if (impulso(s, altra) < tempra(s, mia) - s.campo[mia].danno + e.tempra && !haParola(s, altra, "colpoFatale"))
          return { tipo: "proferisci", giocatore: g, uid: p, bersaglio: { tipo: "presenza", uid: mia } };
        if (e.paroleChiave?.includes("colpoAnticipato") && impulso(s, mia) + e.impulso >= tempra(s, altra) - s.campo[altra].danno)
          return { tipo: "proferisci", giocatore: g, uid: p, bersaglio: { tipo: "presenza", uid: mia } };
      }
    }
  }
  return null;
}

function scegliAssalti(s: StatoPartita, g: IdGiocatore): number[] {
  const lui = avversario(g);
  const possibili = assalitoriPossibili(s);
  const difensori = unitaDi(s, lui).filter((p) => !p.impegnata).map((p) => p.uid);
  const totale = possibili.reduce((a, u) => a + impulso(s, u), 0);
  // assalto totale se letale senza intercetti possibili
  if (difensori.length === 0) return possibili;
  if (totale >= s.giocatori[lui].vitalita + difensori.reduce((a, d) => a + impulso(s, d), 0) && possibili.length > difensori.length)
    return possibili;
  return possibili.filter((a) => {
    if (impulso(s, a) <= 0) return false;
    // non assalire se un difensore la uccide senza morire
    const minaccia = difensori.some((d) => {
      if (haParola(s, a, "sovrastare") && !haParola(s, d, "sovrastare") && !haParola(s, d, "altitudine")) return false;
      const uccide = impulso(s, d) >= tempra(s, a) || haParola(s, d, "colpoFatale");
      const sopravvive = impulso(s, a) < tempra(s, d) && !haParola(s, a, "colpoFatale");
      return uccide && sopravvive;
    });
    return !minaccia;
  });
}

function scegliIntercetti(s: StatoPartita, g: IdGiocatore): { intercettore: number; assalitore: number }[] {
  const sc = s.scontro!;
  const io = s.giocatori[g];
  const libere = new Set(unitaDi(s, g).filter((p) => !p.impegnata).map((p) => p.uid));
  const blocchi: { intercettore: number; assalitore: number }[] = [];
  const attacchi = [...sc.assalitori].sort((a, b) => impulso(s, b) - impulso(s, a));
  let incoming = attacchi.reduce((t, a) => t + impulso(s, a), 0);
  for (const a of attacchi) {
    if (haParola(s, a, "doppioIntercetto")) continue;
    const cand = [...libere].filter((d) => puoIntercettare(s, d, a));
    // blocco buono: sopravvivo, oppure scambio alla pari o migliore
    const buono = cand
      .filter((d) => {
        const sopravvivo = impulso(s, a) < tempra(s, d) && !haParola(s, a, "colpoFatale");
        const uccido = impulso(s, d) >= tempra(s, a) || haParola(s, d, "colpoFatale");
        return sopravvivo || (uccido && valoreUnita(s, d) <= valoreUnita(s, a));
      })
      .sort((x, y) => valoreUnita(s, x) - valoreUnita(s, y))[0];
    let scelto = buono;
    // blocco di emergenza se il danno in arrivo e letale
    if (scelto === undefined && incoming >= io.vitalita && cand.length) scelto = cand.sort((x, y) => valoreUnita(s, x) - valoreUnita(s, y))[0];
    if (scelto !== undefined) {
      blocchi.push({ intercettore: scelto, assalitore: a });
      libere.delete(scelto);
      if (!haParola(s, a, "oltrepassare")) incoming -= impulso(s, a);
    }
  }
  return blocchi;
}

export { trovaPagamento };
