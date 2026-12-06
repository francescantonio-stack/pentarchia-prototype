import { describe, expect, it } from "vitest";
import {
  applica, azioniLegali, chiDeveAgire, creaPartita, impulso, tempra, trovaPagamento, vista, contaCarte,
} from "../src/engine";
import { CARTE, EFFIGIE, MAZZI, contaMazzo } from "../src/cards";
import { AzioneIllegale, type StatoPartita } from "../src/types";
import { FIAMMA, MAREA, aggiungi, domini, fino, partitaPronta, passaTutti, svuotaCampo } from "./helpers";

const vaiAAssalti = (s: StatoPartita) => fino(s, (x) => x.passo === "assalti" && !!x.scontro && !x.scontro.dichiaratiAssalti);

describe("dati di design (cards.json)", () => {
  it("carica 27 carte, 1 effigie e 2 mazzi da 40 legali", () => {
    expect(CARTE).toHaveLength(27);
    expect(EFFIGIE).toHaveLength(1);
    expect(MAZZI.map((m) => m.id).sort()).toEqual(["deck-alta-marea", "deck-brace-viva"]);
    for (const m of MAZZI) {
      expect(contaMazzo(m)).toBe(40);
      for (const [id, q] of Object.entries(m.lista)) {
        const f = CARTE.find((c) => c.id === id)!;
        expect(f, id).toBeDefined();
        if (!f.fondamentale) expect(q).toBeLessThanOrEqual(f.unico ? 1 : 4);
      }
    }
  });
  it("traduce le estensioni: on_attack, static, unless_pay, buff di gruppo, engaged, token", () => {
    const by = (id: string) => CARTE.find((c) => c.id === id)!;
    expect(by("fia-banditore-falo").assalto).toBeDefined();
    expect(by("fia-cinerea-domatrice-roghi").assalto!.effetti[0]).toMatchObject({ tipo: "danno", a: "difensore" });
    expect(by("mar-faro-sommerso").statico).toEqual({ impulso: 0, tempra: 1, a: "tueUnita" });
    expect(by("mar-ostacolo-bruma").formula!.effetti[0]).toMatchObject({ tipo: "annulla", salvoPaghi: 2 });
    expect(by("fia-assalto-concorde").formula!.effetti[0]).toMatchObject({ tipo: "potenzia", a: "tueUnita" });
    expect(by("mar-presa-abisso").formula!.bersaglio).toMatchObject({ impegnata: true });
    expect(by("mar-evocazione-schiuma").formula!.effetti[0]).toMatchObject({ tipo: "effigieDa", tokenId: "tok-spirito-acqua" });
  });
});

describe("allestimento e rilancio", () => {
  it("e deterministico con lo stesso seme", () => {
    const a = creaPartita({ seme: 42, mazzi: [FIAMMA, MAREA] });
    const b = creaPartita({ seme: 42, mazzi: [FIAMMA, MAREA] });
    expect(a).toEqual(b);
    expect(a.giocatori[0].mano).toHaveLength(7);
    expect(a.giocatori[0].vitalita).toBe(20);
  });
  it("rilancio: rimescola, ripesca 7 e mette sotto N carte", () => {
    let s = creaPartita({ seme: 7, mazzi: [FIAMMA, MAREA], iniziale: 0 });
    s = applica(s, { tipo: "rilancio", giocatore: 0 });
    expect(s.giocatori[0].mano).toHaveLength(7);
    expect(() => applica(s, { tipo: "tieni", giocatore: 0, sotto: [] })).toThrow(AzioneIllegale);
    const sotto = s.giocatori[0].mano[0];
    s = applica(s, { tipo: "tieni", giocatore: 0, sotto: [sotto] });
    expect(s.giocatori[0].mano).toHaveLength(6);
    expect(s.giocatori[0].riserva[0]).toBe(sotto);
    expect(chiDeveAgire(s)).toBe(1);
    s = applica(s, { tipo: "tieni", giocatore: 1, sotto: [] });
    expect(s.fase).toBe("gioco");
    expect(s.passo).toBe("mantenimento");
    expect(s.giocatori[0].mano).toHaveLength(6); // chi inizia non pesca al primo turno
  });
});

describe("domini, essenza e tempi", () => {
  it("un solo dominio per turno, solo in fase principale", () => {
    let s = partitaPronta();
    svuotaCampo(s);
    const d1 = aggiungi(s, 0, "dom-fucina", "mano");
    const d2 = aggiungi(s, 0, "dom-fucina", "mano");
    expect(() => applica(s, { tipo: "giocaDominio", giocatore: 0, uid: d1 })).toThrow(); // passo pesca
    s = fino(s, (x) => x.passo === "principale1");
    expect(s.passo).toBe("principale1");
    s = applica(s, { tipo: "giocaDominio", giocatore: 0, uid: d1 });
    expect(() => applica(s, { tipo: "giocaDominio", giocatore: 0, uid: d2 })).toThrow(AzioneIllegale);
  });
  it("pagamento automatico e pagamento esplicito", () => {
    const s = partitaPronta();
    svuotaCampo(s);
    const [a, b] = domini(s, 0, "dom-fucina", 2);
    const c = domini(s, 0, "dom-conca", 1)[0];
    expect(trovaPagamento(s, 0, { generico: 1, colorato: { fiamma: 2 } })).toHaveLength(3);
    expect(trovaPagamento(s, 0, { generico: 0, colorato: { fiamma: 3 } })).toBeNull();
    s.passo = "principale1";
    const u = aggiungi(s, 0, "fia-predone-calanchi", "mano");
    expect(() => applica(s, { tipo: "proferisci", giocatore: 0, uid: u, pagamento: [c, a, b] })).toThrow(); // 3 fonti per costo 2
    const t = applica(s, { tipo: "proferisci", giocatore: 0, uid: u, pagamento: [c, a] });
    expect(t.campo[c].impegnata && t.campo[a].impegnata && !t.campo[b].impegnata).toBe(true);
  });
  it("rituali e unita solo a coda vuota nel proprio turno; reazioni e prontezza in ogni momento", () => {
    let s = partitaPronta();
    svuotaCampo(s);
    domini(s, 1, "dom-conca", 4);
    const arch = aggiungi(s, 1, "mar-archivista-conca", "mano"); // prontezza
    const intu = aggiungi(s, 1, "mar-intuizione-profonda", "mano"); // rituale
    s = fino(s, (x) => x.passo === "principale1");
    s = applica(s, { tipo: "passa", giocatore: 0 });
    expect(chiDeveAgire(s)).toBe(1);
    expect(azioniLegali(s, 1).some((a) => a.tipo === "proferisci" && a.uid === intu)).toBe(false);
    s = applica(s, { tipo: "proferisci", giocatore: 1, uid: arch });
    expect(s.coda).toHaveLength(1);
    s = passaTutti(s);
    expect(s.campo[arch]).toBeDefined();
    // l'abilita d'entrata e in coda e si risolve: pesca una carta
    const mano = s.giocatori[1].mano.length;
    s = passaTutti(s);
    expect(s.giocatori[1].mano.length).toBe(mano + 1);
  });
});

describe("coda di risoluzione", () => {
  it("LIFO: interruzione con Diniego Marino", () => {
    let s = partitaPronta();
    svuotaCampo(s);
    s.passo = "principale1";
    domini(s, 0, "dom-fucina", 2);
    domini(s, 1, "dom-conca", 3);
    const pred = aggiungi(s, 0, "fia-predone-calanchi", "mano");
    const din = aggiungi(s, 1, "mar-diniego-marino", "mano");
    s = applica(s, { tipo: "proferisci", giocatore: 0, uid: pred });
    s = applica(s, { tipo: "passa", giocatore: 0 });
    s = applica(s, { tipo: "proferisci", giocatore: 1, uid: din, bersaglio: { tipo: "coda", id: s.coda[0].id } });
    s = passaTutti(s);
    expect(s.coda).toHaveLength(0);
    expect(s.giocatori[0].archivio).toContain(pred);
    expect(s.giocatori[1].archivio).toContain(din);
    expect(s.campo[pred]).toBeUndefined();
  });
  it("Ostacolo di Bruma: il controllore paga 2 se puo, altrimenti e interrotta", () => {
    for (const liberi of [0, 2]) {
      let s = partitaPronta();
      svuotaCampo(s);
      s.passo = "principale1";
      domini(s, 0, "dom-fucina", 2 + liberi);
      domini(s, 1, "dom-conca", 1);
      const pred = aggiungi(s, 0, "fia-predone-calanchi", "mano");
      const ost = aggiungi(s, 1, "mar-ostacolo-bruma", "mano");
      s = applica(s, { tipo: "proferisci", giocatore: 0, uid: pred });
      s = applica(s, { tipo: "passa", giocatore: 0 });
      s = applica(s, { tipo: "proferisci", giocatore: 1, uid: ost, bersaglio: { tipo: "coda", id: s.coda[0].id } });
      s = passaTutti(s); // si risolve Ostacolo
      if (liberi === 0) expect(s.coda).toHaveLength(0);
      else {
        expect(s.coda).toHaveLength(1);
        s = passaTutti(s);
        expect(s.campo[pred]).toBeDefined();
      }
    }
  });
  it("una formula il cui bersaglio sparisce si dissolve", () => {
    let s = partitaPronta();
    svuotaCampo(s);
    s.passo = "principale1";
    domini(s, 0, "dom-fucina", 2);
    domini(s, 1, "dom-conca", 2);
    const bersaglio = aggiungi(s, 1, "mar-vedetta-risacca", "campo");
    const giav = aggiungi(s, 0, "fia-giavellotto-incandescente", "mano");
    const rif = aggiungi(s, 1, "mar-riflusso", "mano");
    s = applica(s, { tipo: "proferisci", giocatore: 0, uid: giav, bersaglio: { tipo: "presenza", uid: bersaglio } });
    s = applica(s, { tipo: "passa", giocatore: 0 });
    s = applica(s, { tipo: "proferisci", giocatore: 1, uid: rif, bersaglio: { tipo: "presenza", uid: bersaglio } });
    s = passaTutti(s);
    s = passaTutti(s);
    expect(s.giocatori[1].mano).toContain(bersaglio);
    expect(s.log.some((l) => l.includes("si dissolve"))).toBe(true);
  });
  it("schermo impedisce i bersagli avversari; Presa dell'Abisso solo su unita impegnate", () => {
    const s = partitaPronta();
    svuotaCampo(s);
    s.passo = "principale1";
    domini(s, 0, "dom-fucina", 3);
    const naia = aggiungi(s, 1, "mar-naia-custode-faro", "campo");
    const giav = aggiungi(s, 0, "fia-giavellotto-incandescente", "mano");
    expect(() => applica(s, { tipo: "proferisci", giocatore: 0, uid: giav, bersaglio: { tipo: "presenza", uid: naia } })).toThrow();
    const t = structuredClone(s);
    t.attivo = 1; t.priorita = 1;
    domini(t, 1, "dom-conca", 3);
    const libera = aggiungi(t, 0, "fia-predone-calanchi", "campo");
    const presa = aggiungi(t, 1, "mar-presa-abisso", "mano");
    expect(() => applica(t, { tipo: "proferisci", giocatore: 1, uid: presa, bersaglio: { tipo: "presenza", uid: libera } })).toThrow();
    t.campo[libera].impegnata = true;
    expect(() => applica(t, { tipo: "proferisci", giocatore: 1, uid: presa, bersaglio: { tipo: "presenza", uid: libera } })).not.toThrow();
  });
});

describe("scontro", () => {
  function scontro(att: string, dif: string[], opz: { trucco?: string } = {}) {
    let s = partitaPronta();
    svuotaCampo(s);
    const a = aggiungi(s, 0, att, "campo");
    const ds = dif.map((d) => aggiungi(s, 1, d, "campo"));
    s = vaiAAssalti(s);
    s = applica(s, { tipo: "dichiaraAssalti", giocatore: 0, assalitori: [a] });
    s = fino(s, (x) => x.passo === "intercetti");
    if (!s.scontro!.dichiaratiIntercetti)
      s = applica(s, { tipo: "dichiaraIntercetti", giocatore: 1, blocchi: ds.map((d) => ({ intercettore: d, assalitore: a })) });
    s = fino(s, (x) => x.passo === "principale2");
    return { s, a, ds };
  }
  it("unita non intercettata danneggia il giocatore", () => {
    const { s } = scontro("fia-predone-calanchi", []);
    expect(s.giocatori[1].vitalita).toBe(17);
  });
  it("colpo anticipato: Cursore uccide un 1/1... prima di subire danno", () => {
    const { s, a, ds } = scontro("fia-cursore-fucina", ["mar-sentinella-corallo"]); // 2/1 vs 0/4: nessuno muore
    expect(s.campo[a]).toBeDefined();
    expect(s.campo[ds[0]]).toBeDefined();
    const v = scontro("fia-cursore-fucina", ["mar-vedetta-risacca"]); // 1/3 colpisce dopo e uccide il 2/1
    expect(v.s.campo[v.a]).toBeUndefined();
    const r = scontro("fia-cursore-fucina", ["tok-spirito-acqua"]);
    expect(r.s.campo[r.a]).toBeDefined(); // lo spirito muore prima di colpire
    expect(r.s.campo[r.ds[0]]).toBeUndefined();
  });
  it("morti in combattimento finiscono nell'archivio", () => {
    const { s, a, ds } = scontro("fia-predone-calanchi", ["mar-anguilla-spettrale"]); // 3/1 vs 2/2
    expect(s.campo[a]).toBeUndefined();
    expect(s.campo[ds[0]]).toBeUndefined();
    expect(s.giocatori[0].archivio).toContain(a);
    expect(s.giocatori[1].archivio).toContain(ds[0]);
  });
  it("oltrepassare: l'eccesso va al giocatore", () => {
    const { s } = scontro("fia-furia-scorticante", ["tok-spirito-acqua"]); // 4/3 vs 1/1
    expect(s.giocatori[1].vitalita).toBe(17);
  });
  it("sovrastare: solo sovrastare o altitudine possono intercettare", () => {
    let s = partitaPronta();
    svuotaCampo(s);
    s.attivo = 1;
    const ang = aggiungi(s, 1, "mar-anguilla-spettrale", "campo");
    aggiungi(s, 0, "fia-predone-calanchi", "campo");
    s = fino(s, (x) => x.passo === "pesca");
    s.attivo = 1; s.priorita = 1; s.passo = "principale1";
    s = vaiAAssalti(s);
    s = applica(s, { tipo: "dichiaraAssalti", giocatore: 1, assalitori: [ang] });
    s = fino(s, (x) => x.passo === "intercetti");
    expect(s.scontro!.dichiaratiIntercetti).toBe(true); // nessun intercettore possibile
  });
  it("on_attack: Banditore prende +1/+0 (allerta: non si impegna) e Cinerea infligge 1 al difensore", () => {
    let s = partitaPronta();
    svuotaCampo(s);
    const ban = aggiungi(s, 0, "fia-banditore-falo", "campo");
    const cin = aggiungi(s, 0, "fia-cinerea-domatrice-roghi", "campo");
    s = vaiAAssalti(s);
    s = applica(s, { tipo: "dichiaraAssalti", giocatore: 0, assalitori: [ban, cin] });
    expect(s.coda).toHaveLength(2);
    expect(s.campo[ban].impegnata).toBe(false);
    s = passaTutti(s);
    s = passaTutti(s);
    expect(impulso(s, ban)).toBe(3);
    expect(s.giocatori[1].vitalita).toBe(19);
    s = fino(s, (x) => x.passo === "principale2");
    expect(s.giocatori[1].vitalita).toBe(19 - 3 - 4);
  });
});

describe("effetti", () => {
  it("Faro Sommerso: +0/+1 continuo alle proprie unita", () => {
    const s = partitaPronta();
    svuotaCampo(s);
    const v = aggiungi(s, 1, "mar-vedetta-risacca", "campo");
    const nemico = aggiungi(s, 0, "fia-predone-calanchi", "campo");
    expect(tempra(s, v)).toBe(3);
    aggiungi(s, 1, "mar-faro-sommerso", "campo");
    expect(tempra(s, v)).toBe(4);
    expect(tempra(s, nemico)).toBe(1);
  });
  it("Assalto Concorde: +2/+0 a fine turno solo alle unita presenti", () => {
    let s = partitaPronta();
    svuotaCampo(s);
    s.passo = "principale1";
    domini(s, 0, "dom-fucina", 3);
    const u1 = aggiungi(s, 0, "fia-scintilla-ardita", "campo");
    const ac = aggiungi(s, 0, "fia-assalto-concorde", "mano");
    s = applica(s, { tipo: "proferisci", giocatore: 0, uid: ac });
    s = passaTutti(s);
    expect(impulso(s, u1)).toBe(3);
    s = fino(s, (x) => x.attivo === 1 && x.passo === "pesca");
    expect(impulso(s, u1)).toBe(1);
  });
  it("Evocazione di Schiuma crea due effigie che spariscono lasciando il campo", () => {
    let s = partitaPronta();
    svuotaCampo(s);
    s.attivo = 1; s.priorita = 1; s.passo = "principale1";
    domini(s, 1, "dom-conca", 3);
    const ev = aggiungi(s, 1, "mar-evocazione-schiuma", "mano");
    s = applica(s, { tipo: "proferisci", giocatore: 1, uid: ev });
    s = passaTutti(s);
    const eff = Object.values(s.campo).filter((p) => s.carte[p.uid].effigie);
    expect(eff).toHaveLength(2);
    s.campo[eff[0].uid].danno = 5;
    s = applica(s, { tipo: "passa", giocatore: 1 }); // nessun cambio, ma i controlli girano al prossimo evento
    s = applica(s, { tipo: "passa", giocatore: 0 });
    expect(s.carte[eff[0].uid]).toBeUndefined();
  });
  it("Titano di Scoria e Leviatano: effetti di gruppo all'entrata", () => {
    let s = partitaPronta();
    svuotaCampo(s);
    s.passo = "principale1";
    domini(s, 0, "dom-fucina", 5);
    const v1 = aggiungi(s, 1, "mar-anguilla-spettrale", "campo");
    const v2 = aggiungi(s, 1, "mar-sentinella-corallo", "campo");
    const tit = aggiungi(s, 0, "fia-titano-scoria", "mano");
    s = applica(s, { tipo: "proferisci", giocatore: 0, uid: tit });
    s = passaTutti(s); // entra
    s = passaTutti(s); // innesco
    expect(s.campo[v1]).toBeUndefined();
    expect(s.campo[v2].danno).toBe(2);
  });
  it("Unico: la seconda copia va nell'archivio", () => {
    let s = partitaPronta();
    svuotaCampo(s);
    s.passo = "principale1";
    domini(s, 0, "dom-fucina", 4);
    const c1 = aggiungi(s, 0, "fia-cinerea-domatrice-roghi", "campo");
    const c2 = aggiungi(s, 0, "fia-cinerea-domatrice-roghi", "mano");
    s = applica(s, { tipo: "proferisci", giocatore: 0, uid: c2 });
    s = passaTutti(s);
    expect(s.campo[c1]).toBeDefined();
    expect(s.campo[c2]).toBeUndefined();
    expect(s.giocatori[0].archivio).toContain(c2);
  });
});

describe("fine partita", () => {
  it("chi pesca da una riserva vuota perde", () => {
    let s = partitaPronta();
    s.giocatori[1].riserva = [];
    s = fino(s, (x) => x.fase === "finita");
    expect(s.vincitore).toBe(0);
    expect(() => applica(s, { tipo: "passa", giocatore: 0 })).toThrow(AzioneIllegale);
  });
  it("vitalita a 0: vittoria; entrambe a 0: pareggio", () => {
    let s = partitaPronta();
    svuotaCampo(s);
    s.passo = "principale1";
    domini(s, 0, "dom-fucina", 1);
    s.giocatori[1].vitalita = 2;
    const d = aggiungi(s, 0, "fia-dardo-brace", "mano");
    s = applica(s, { tipo: "proferisci", giocatore: 0, uid: d, bersaglio: { tipo: "giocatore", giocatore: 1 } });
    s = passaTutti(s);
    expect(s.fase).toBe("finita");
    expect(s.vincitore).toBe(0);
    const t = partitaPronta();
    t.giocatori[0].vitalita = 0; t.giocatori[1].vitalita = -1;
    const u = applica(t, { tipo: "abbandona", giocatore: 0 });
    expect(u.vincitore).toBe("pareggio");
  });
  it("abbandono in qualsiasi momento", () => {
    const s = applica(partitaPronta(), { tipo: "abbandona", giocatore: 1 });
    expect(s.vincitore).toBe(0);
  });
  it("limite di mano: scarto richiesto nella pulizia", () => {
    let s = partitaPronta();
    for (let i = 0; i < 5; i++) aggiungi(s, 0, "dom-fucina", "mano");
    s = fino(s, (x) => x.scartoRichiesto > 0 || x.attivo === 1);
    expect(s.scartoRichiesto).toBeGreaterThan(0);
    expect(chiDeveAgire(s)).toBe(0);
    s = applica(s, { tipo: "scarta", giocatore: 0, uids: s.giocatori[0].mano.slice(0, s.scartoRichiesto) });
    expect(s.giocatori[0].mano).toHaveLength(7);
    expect(s.attivo).toBe(1);
  });
  it("turno massimo: pareggio", () => {
    let s = partitaPronta();
    s.turno = 60;
    s = fino(s, (x) => x.fase === "finita", 400);
    expect(s.vincitore).toBe("pareggio");
  });
});

describe("informazioni nascoste e conservazione", () => {
  it("la vista nasconde mano e riserva avversarie", () => {
    const s = partitaPronta();
    const v = vista(s, 0);
    expect(v.carte[s.giocatori[1].mano[0]].defId).toBe("?");
    expect(v.carte[s.giocatori[0].mano[0]].defId).not.toBe("?");
    expect(contaCarte(s, 0)).toBe(40);
  });
});
