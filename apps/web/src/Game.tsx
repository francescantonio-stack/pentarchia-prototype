import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import {
  MAZZI,
  NOMI_PASSO,
  applica,
  assalitoriPossibili,
  azioniLegali,
  bersagliPerCarta,
  chiDeveAgire,
  creaPartita,
  descriviBersaglio,
  facciata,
  facciataPerId,
  haParola,
  impulso,
  listaMazzo,
  puoGiocareDominio,
  puoIntercettare,
  puoProferire,
  richiedeBersaglio,
  sceltaIA,
  tempra,
  trovaPagamento,
  type Azione,
  type Facciata,
  type IdGiocatore,
  type Passo,
  type RifBersaglio,
  type StatoPartita,
} from "@pentarchia/core";
import { Carta, Dorso } from "./Card";
import { NOME_PAROLA, SPIEGA_PAROLA } from "./icons";
import { ConInfo, InfoBottone } from "./InfoBottone";

interface Props {
  mazzoMio: string;
  mazzoIA: string;
  seme: number;
  onMenu: () => void;
  onRivincita: () => void;
}

type Blocco = { intercettore: number; assalitore: number };

const PASSI_VISIBILI: { id: Passo[]; nome: string }[] = [
  { id: ["mantenimento", "pesca"], nome: "Inizio" },
  { id: ["principale1"], nome: "Principale" },
  { id: ["inizioScontro", "assalti", "intercetti", "dannoAnticipato", "danni", "fineScontro"], nome: "Scontro" },
  { id: ["principale2"], nome: "Principale 2" },
  { id: ["fine", "pulizia"], nome: "Fine" },
];

function deveAutoPassare(s: StatoPartita, fermaSempre: boolean, fineTurno: boolean): boolean {
  if (s.fase !== "gioco" || chiDeveAgire(s) !== 0 || s.priorita !== 0 || s.scartoRichiesto > 0) return false;
  if (s.passo === "assalti" && s.scontro && !s.scontro.dichiaratiAssalti) return false;
  if (s.passo === "intercetti" && s.scontro && !s.scontro.dichiaratiIntercetti) return false;
  const azioni = azioniLegali(s, 0).filter((a) => a.tipo !== "passa");
  const cima = s.coda[s.coda.length - 1];
  if (fineTurno) return !(cima && cima.controllore === 1 && azioni.length > 0);
  if (azioni.length === 0) return true;
  if (fermaSempre) return false;
  const mio = s.attivo === 0;
  if (mio && (s.passo === "principale1" || s.passo === "principale2") && s.coda.length === 0) return false;
  if (cima) return cima.controllore === 0; // risposta possibile a una formula avversaria
  if (s.scontro && s.scontro.dichiaratiIntercetti && s.passo === "intercetti") return false;
  if (!mio && s.passo === "fine") return false;
  return true;
}

export function Partita({ mazzoMio, mazzoIA, seme, onMenu, onRivincita }: Props) {
  const nomeMazzo = (id: string) => MAZZI.find((m) => m.id === id)?.nome ?? id;
  const iniziale = useMemo(
    () =>
      creaPartita({
        seme,
        mazzi: [listaMazzo(MAZZI.find((m) => m.id === mazzoMio)!.lista), listaMazzo(MAZZI.find((m) => m.id === mazzoIA)!.lista)],
        nomi: ["Giocatore", "IA"],
      }),
    [seme, mazzoMio, mazzoIA],
  );
  const [s, setS] = useState<StatoPartita>(iniziale);
  const sRef = useRef(s);
  const [mira, setMira] = useState<number | null>(null);
  const [assSel, setAssSel] = useState<number[]>([]);
  const [blocchi, setBlocchi] = useState<Blocco[]>([]);
  const [bloccoSel, setBloccoSel] = useState<number | null>(null);
  const [selMano, setSelMano] = useState<number[]>([]);
  const [hover, setHover] = useState<Facciata | null>(null);
  const [avviso, setAvviso] = useState<string | null>(null);
  const [fermaSempre, setFermaSempre] = useState(false);
  const [fineTurno, setFineTurno] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  // gancio di sola lettura per i test end-to-end
  useEffect(() => {
    (window as unknown as { __pentarchia?: unknown }).__pentarchia = { stato: () => sRef.current };
  }, []);

  const esegui = useCallback((a: Azione) => {
    try {
      const n = applica(sRef.current, a);
      sRef.current = n;
      setS(n);
      setAvviso(null);
      return true;
    } catch (e) {
      setAvviso((e as Error).message);
      return false;
    }
  }, []);

  // reset delle selezioni quando cambia il momento di gioco
  useEffect(() => {
    setAssSel([]);
    setBlocchi([]);
    setBloccoSel(null);
    setSelMano([]);
  }, [s.passo, s.turno, s.fase, s.scartoRichiesto, s.giocatori[0].rilanci]);

  useEffect(() => {
    if (s.attivo === 1 && fineTurno) setFineTurno(false);
  }, [s.attivo, fineTurno]);

  // motore dell'IA e passaggi automatici
  useEffect(() => {
    if (s.fase === "finita") return;
    const chi = chiDeveAgire(s);
    if (chi === 1) {
      const a = sceltaIA(s, 1);
      if (!a) return;
      const ritardo = a.tipo === "passa" ? 220 : a.tipo === "tieni" ? 500 : 750;
      const t = setTimeout(() => {
        if (sRef.current !== s) return;
        if (!esegui(a)) esegui({ tipo: "passa", giocatore: 1 });
      }, ritardo);
      return () => clearTimeout(t);
    }
    if (chi === 0) {
      if (fineTurno && s.passo === "assalti" && s.scontro && !s.scontro.dichiaratiAssalti) {
        const t = setTimeout(() => esegui({ tipo: "dichiaraAssalti", giocatore: 0, assalitori: [] }), 150);
        return () => clearTimeout(t);
      }
      if (deveAutoPassare(s, fermaSempre, fineTurno)) {
        const t = setTimeout(() => sRef.current === s && esegui({ tipo: "passa", giocatore: 0 }), 160);
        return () => clearTimeout(t);
      }
    }
  }, [s, fermaSempre, fineTurno, esegui]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [s.log.length]);

  const chi = chiDeveAgire(s);
  const io = s.giocatori[0];
  const ia = s.giocatori[1];
  const inRilancio = s.fase === "rilancio" && chi === 0;
  const inScarto = s.fase === "gioco" && s.scartoRichiesto > 0 && chi === 0;
  const dichiaroAssalti = s.fase === "gioco" && chi === 0 && s.passo === "assalti" && !!s.scontro && !s.scontro.dichiaratiAssalti;
  const dichiaroIntercetti = s.fase === "gioco" && chi === 0 && s.passo === "intercetti" && !!s.scontro && !s.scontro.dichiaratiIntercetti;
  const hoDiritto = s.fase === "gioco" && chi === 0 && s.priorita === 0 && !dichiaroAssalti && !dichiaroIntercetti && !inScarto;
  const bersagliMira: RifBersaglio[] = mira !== null && hoDiritto ? bersagliPerCarta(s, 0, mira) : [];
  const possoAssalire = dichiaroAssalti ? assalitoriPossibili(s) : [];

  useEffect(() => {
    if (mira !== null && (!hoDiritto || !s.giocatori[0].mano.includes(mira))) setMira(null);
  }, [mira, hoDiritto, s]);

  const eBersaglio = (r: RifBersaglio) =>
    bersagliMira.some((b) => JSON.stringify(b) === JSON.stringify(r));

  function proferisciSu(r: RifBersaglio) {
    if (mira === null) return;
    if (esegui({ tipo: "proferisci", giocatore: 0, uid: mira, bersaglio: r })) setMira(null);
  }

  function motivoNo(uid: number): string {
    const f = facciata(s, uid);
    if (s.fase !== "gioco") return "La partita non è in corso.";
    if (chi !== 0 || s.priorita !== 0) return "Aspetta: ora non hai il diritto di azione.";
    if (f.tipo === "dominio") return io.dominiGiocatiTurno > 0 ? "Hai già messo un dominio in questo turno." : "I domini si mettono solo nella tua fase principale, a coda vuota.";
    const rapida = f.tipo === "reazione" || f.paroleChiave.includes("prontezza");
    if (!rapida && !(s.attivo === 0 && (s.passo === "principale1" || s.passo === "principale2") && s.coda.length === 0))
      return "Unità e rituali si proferiscono solo nella tua fase principale, a coda vuota.";
    if (!trovaPagamento(s, 0, f.costo)) return "Essenza insufficiente: ti servono più domini liberi del colore giusto.";
    return "Nessun bersaglio legale per questa carta.";
  }

  function clickMano(uid: number) {
    if (inRilancio) {
      const n = Math.min(io.rilanci, io.mano.length);
      setSelMano((x) => (x.includes(uid) ? x.filter((y) => y !== uid) : x.length < n ? [...x, uid] : x));
      return;
    }
    if (inScarto) {
      setSelMano((x) => (x.includes(uid) ? x.filter((y) => y !== uid) : x.length < s.scartoRichiesto ? [...x, uid] : x));
      return;
    }
    if (mira === uid) return setMira(null);
    if (puoGiocareDominio(s, 0, uid)) return void esegui({ tipo: "giocaDominio", giocatore: 0, uid });
    if (puoProferire(s, 0, uid)) {
      if (richiedeBersaglio(s, uid)) return setMira(uid);
      return void esegui({ tipo: "proferisci", giocatore: 0, uid });
    }
    setAvviso(motivoNo(uid));
  }

  function clickPresenza(uid: number) {
    if (mira !== null) {
      const r: RifBersaglio = { tipo: "presenza", uid };
      if (eBersaglio(r)) proferisciSu(r);
      else setAvviso("Bersaglio non valido per questa carta.");
      return;
    }
    const p = s.campo[uid];
    if (!p) return;
    if (dichiaroAssalti && p.controllore === 0) {
      if (!possoAssalire.includes(uid)) return setAvviso(haParola(s, uid, "presidio") ? "Ha Presidio: non può assalire." : "Questa unità non può assalire (impegnata o appena entrata).");
      setAssSel((x) => (x.includes(uid) ? x.filter((y) => y !== uid) : [...x, uid]));
      return;
    }
    if (dichiaroIntercetti) {
      if (p.controllore === 0) {
        if (blocchi.some((b) => b.intercettore === uid)) {
          setBlocchi((x) => x.filter((b) => b.intercettore !== uid));
          return;
        }
        if (p.impegnata) return setAvviso("Un'unità impegnata non può intercettare.");
        setBloccoSel(bloccoSel === uid ? null : uid);
        return;
      }
      if (s.scontro!.assalitori.includes(uid)) {
        if (bloccoSel === null) return setAvviso("Prima scegli una tua unità libera, poi l'assalitore da intercettare.");
        if (!puoIntercettare(s, bloccoSel, uid)) return setAvviso(`${facciata(s, bloccoSel).nome} non può intercettare ${facciata(s, uid).nome} (Sovrastare?).`);
        setBlocchi((x) => [...x, { intercettore: bloccoSel, assalitore: uid }]);
        setBloccoSel(null);
      }
    }
  }

  function clickGiocatore(g: IdGiocatore) {
    if (mira === null) return;
    const r: RifBersaglio = { tipo: "giocatore", giocatore: g };
    if (eBersaglio(r)) proferisciSu(r);
    else setAvviso("Questo giocatore non è un bersaglio valido.");
  }

  function clickCoda(id: number) {
    if (mira === null) return;
    const r: RifBersaglio = { tipo: "coda", id };
    if (eBersaglio(r)) proferisciSu(r);
    else setAvviso("Questa formula non è un bersaglio valido.");
  }

  // ----------------------------------------------------------- rendering helpers
  const classiPresenza = (uid: number): string[] => {
    const p = s.campo[uid];
    const out: string[] = [];
    if (mira !== null && eBersaglio({ tipo: "presenza", uid })) out.push("bersagliabile");
    if (dichiaroAssalti && possoAssalire.includes(uid)) out.push("selezionabile");
    if (assSel.includes(uid)) out.push("assalitore-sel");
    if (s.scontro?.assalitori.includes(uid)) out.push("assalitore");
    if (s.scontro && Object.values(s.scontro.intercetti).some((l) => l.includes(uid))) out.push("intercettore");
    if (blocchi.some((b) => b.intercettore === uid)) out.push("intercettore");
    if (bloccoSel === uid) out.push("selezionata");
    if (dichiaroIntercetti && p.controllore === 0 && !p.impegnata) out.push("selezionabile");
    if (dichiaroIntercetti && bloccoSel !== null && s.scontro!.assalitori.includes(uid) && puoIntercettare(s, bloccoSel, uid)) out.push("bersagliabile");
    return out;
  };

  const etichettaPresenza = (uid: number): string | undefined => {
    if (s.scontro?.assalitori.includes(uid)) return "⚔ assale";
    const b = blocchi.find((x) => x.intercettore === uid);
    if (b) return `🛡 → ${facciata(s, b.assalitore).nome}`;
    if (s.scontro) for (const [a, l] of Object.entries(s.scontro.intercetti)) if (l.includes(uid) && s.carte[Number(a)]) return `🛡 → ${facciata(s, Number(a)).nome}`;
    if (assSel.includes(uid)) return "⚔ assalirà";
    return undefined;
  };

  function Campo({ g }: { g: IdGiocatore }) {
    const pres = Object.values(s.campo).filter((p) => p.controllore === g).sort((a, b) => a.ordine - b.ordine);
    const domini = pres.filter((p) => facciata(s, p.uid).tipo === "dominio");
    const altre = pres.filter((p) => facciata(s, p.uid).tipo !== "dominio");
    const rigaUnita = (
      <div className="riga-unita">
        {altre.length === 0 && <div className="vuoto">Nessuna unità in campo</div>}
        {altre.map((p) => (
          <Carta
            key={p.uid}
            f={facciata(s, p.uid)}
            taglia="media"
            stato={{ impegnata: p.impegnata, danno: p.danno, impulso: impulso(s, p.uid), tempra: tempra(s, p.uid), nuova: p.entrataTurno === s.turno && !haParola(s, p.uid, "impeto") && s.attivo === g }}
            classi={classiPresenza(p.uid)}
            etichetta={etichettaPresenza(p.uid)}
            onClick={() => clickPresenza(p.uid)}
            onHover={setHover}
          />
        ))}
      </div>
    );
    const liberi = domini.filter((d) => !d.impegnata).length;
    const rigaDomini = (
      <div className="riga-domini">
        <span className="essenza-conta" title="Domini liberi / totali">
          ◆ {liberi}/{domini.length}
        </span>
        {domini.map((p) => (
          <Carta key={p.uid} f={facciata(s, p.uid)} taglia="mini" stato={{ impegnata: p.impegnata }} onHover={setHover} />
        ))}
      </div>
    );
    return (
      <div className={`campo campo-${g}`}>
        {g === 1 ? (
          <>
            {rigaDomini}
            {rigaUnita}
          </>
        ) : (
          <>
            {rigaUnita}
            {rigaDomini}
          </>
        )}
      </div>
    );
  }

  function Ritratto({ g }: { g: IdGiocatore }) {
    const gs = s.giocatori[g];
    const target = mira !== null && eBersaglio({ tipo: "giocatore", giocatore: g });
    const turnoSuo = s.fase === "gioco" && s.attivo === g;
    return (
      <div className={`ritratto ${target ? "bersagliabile" : ""} ${turnoSuo ? "di-turno" : ""}`} onClick={() => clickGiocatore(g)}>
        <div className="avatar">{g === 0 ? "🧙" : "🤖"}</div>
        <div className="ritratto-info">
          <div className="ritratto-nome">
            {g === 0 ? "Tu" : "IA"} <span className="mazzo-nome">· {nomeMazzo(g === 0 ? mazzoMio : mazzoIA)}</span>
          </div>
          <div className="contatori">
            <span title="Riserva (mazzo)">🂠 {gs.riserva.length}</span>
            <span title="Mano">✋ {gs.mano.length}</span>
            <span title="Archivio">⚰ {gs.archivio.length}</span>
          </div>
        </div>
        <div className={`vita ${gs.vitalita <= 5 ? "bassa" : ""}`} title="Vitalità">
          ❤ {gs.vitalita}
        </div>
      </div>
    );
  }

  // ----------------------------------------------------------- pannello centrale
  let messaggio = "";
  const bottoni: ReactElement[] = [];
  const cima = s.coda[s.coda.length - 1];
  if (s.fase === "finita") messaggio = "Partita conclusa.";
  else if (s.fase === "rilancio") messaggio = chi === 0 ? "Rilancio iniziale: tieni questa mano o rimescola." : "L'IA sta decidendo se tenere la mano…";
  else if (chi === 1) messaggio = s.passo === "intercetti" && !s.scontro?.dichiaratiIntercetti ? "L'IA sceglie come intercettare…" : "L'IA sta agendo…";
  else if (mira !== null) {
    messaggio = `Scegli un bersaglio per ${facciata(s, mira).nome}.`;
    bottoni.push(<ConInfo key="ann" id="annulla"><button className="btn secondario" onClick={() => setMira(null)}>Annulla</button></ConInfo>);
  } else if (inScarto) messaggio = `Hai troppe carte: scegline ${s.scartoRichiesto} da scartare.`;
  else if (dichiaroAssalti) {
    messaggio = "Scegli le unità che assalgono (clicca sulle tue unità evidenziate).";
    bottoni.push(
      <ConInfo key="tutti" id="assalti-tutte"><button className="btn secondario" onClick={() => setAssSel(possoAssalire)}>Tutte</button></ConInfo>,
      <ConInfo key="ok" id="conferma-assalti">
        <button className="btn primario" onClick={() => esegui({ tipo: "dichiaraAssalti", giocatore: 0, assalitori: assSel })}>
          {assSel.length ? `Assalta con ${assSel.length} ⚔` : "Nessun assalto"}
        </button>
      </ConInfo>,
    );
  } else if (dichiaroIntercetti) {
    const dmg = s.scontro!.assalitori.reduce((t, a) => t + impulso(s, a), 0);
    messaggio = `L'IA assale (${dmg} danni in arrivo). Clicca una tua unità libera, poi l'assalitore da intercettare.`;
    bottoni.push(
      <ConInfo key="ok" id="conferma-intercetti">
        <button className="btn primario" onClick={() => esegui({ tipo: "dichiaraIntercetti", giocatore: 0, blocchi })}>
          {blocchi.length ? `Conferma ${blocchi.length} intercetti 🛡` : "Nessun intercetto"}
        </button>
      </ConInfo>,
    );
  } else if (hoDiritto) {
    if (cima) messaggio = cima.controllore === 1 ? `L'IA ha messo in coda ${facciata(s, cima.uid).nome}. Puoi rispondere con una reazione o lasciarla risolvere.` : `${facciata(s, cima.uid).nome} è in coda.`;
    else if (s.attivo === 0 && s.passo === "principale1") messaggio = "La tua fase principale: metti un dominio, proferisci carte, poi vai allo scontro.";
    else if (s.attivo === 0 && s.passo === "principale2") messaggio = "Seconda fase principale: ultime giocate prima di finire il turno.";
    else if (s.passo === "intercetti") messaggio = "Intercetti dichiarati: ultima occasione per i trucchi prima dei danni.";
    else if (s.passo === "fine" && s.attivo === 1) messaggio = "Fine del turno dell'IA: puoi ancora usare le reazioni.";
    else messaggio = `${NOMI_PASSO[s.passo]}: hai il diritto di azione.`;
    const etichetta = cima ? "Lascia risolvere ▶" : s.attivo === 0 && s.passo === "principale1" ? "Vai allo scontro ⚔" : s.attivo === 0 && s.passo === "principale2" ? "Fine turno ⏭" : "Passa ▶";
    const idPassa = cima ? "lascia-risolvere" : s.attivo === 0 && s.passo === "principale1" ? "vai-scontro" : s.attivo === 0 && s.passo === "principale2" ? "fine-turno" : "passa";
    bottoni.push(<ConInfo key="passa" id={idPassa}><button className="btn primario" onClick={() => esegui({ tipo: "passa", giocatore: 0 })}>{etichetta}</button></ConInfo>);
  }
  if (s.fase === "gioco" && s.attivo === 0 && !fineTurno && !(s.passo === "principale2" && hoDiritto && !cima) && chi === 0 && !dichiaroIntercetti)
    bottoni.push(<ConInfo key="ft" id="salta-fine-turno"><button className="btn secondario" onClick={() => setFineTurno(true)} title="Passa automaticamente fino alla fine del tuo turno">Salta a fine turno</button></ConInfo>);

  const passoAttivo = PASSI_VISIBILI.findIndex((p) => p.id.includes(s.passo));

  const manoClassi = (uid: number): string[] => {
    const out: string[] = [];
    if (inRilancio || inScarto) {
      if (selMano.includes(uid)) out.push("selezionata");
      return out;
    }
    if (mira === uid) out.push("selezionata");
    else if (puoGiocareDominio(s, 0, uid) || puoProferire(s, 0, uid)) out.push("giocabile");
    return out;
  };

  return (
    <div className="partita">
      <div className="tavolo">
        <div className="lato lato-ia">
          <div className="mano-ia">
            {ia.mano.map((u) => (
              <Dorso key={u} piccolo />
            ))}
          </div>
          {Ritratto({ g: 1 })}
        </div>
        {Campo({ g: 1 })}

        <div className="centro">
          <div className="fasi">
            <span className="turno-n">T{s.turno || 0}</span>
            <span className={`di-chi ${s.attivo === 0 ? "mio" : "suo"}`}>{s.fase === "rilancio" ? "Rilancio" : s.attivo === 0 ? "Il tuo turno" : "Turno dell'IA"}</span>
            {PASSI_VISIBILI.map((p, i) => (
              <span key={p.nome} className={`fase ${i === passoAttivo && s.fase === "gioco" ? "attiva" : ""}`}>
                {p.nome}
              </span>
            ))}
            {s.fase === "gioco" && <span className="passo-dett">{NOMI_PASSO[s.passo]}</span>}
          </div>
          <div className="messaggio">
            <span>{messaggio}</span>
            <div className="bottoni">{bottoni}</div>
          </div>
          {avviso && (
            <div className="avviso" onClick={() => setAvviso(null)}>
              ⚠ {avviso}
            </div>
          )}
          {s.coda.length > 0 && (
            <div className="coda">
              <div className="coda-titolo con-info-titolo">Coda di risoluzione (l'ultima si risolve per prima) <InfoBottone id="coda" /></div>
              <div className="coda-lista">
                {[...s.coda].reverse().map((o, i) => {
                  const f = facciata(s, o.uid);
                  const target = mira !== null && eBersaglio({ tipo: "coda", id: o.id });
                  return (
                    <div key={o.id} className={`oggetto-coda ${target ? "bersagliabile" : ""} ${i === 0 ? "cima" : ""}`} onClick={() => clickCoda(o.id)} onMouseEnter={() => setHover(f)} onMouseLeave={() => setHover(null)}>
                      <span className={`chi ${o.controllore === 0 ? "mio" : "suo"}`}>{o.controllore === 0 ? "Tu" : "IA"}</span>
                      <b>{o.tipo === "innesco" ? `Abilità di ${f.nome}` : f.nome}</b>
                      {o.bersaglio && <span className="su"> → {descriviBersaglio(s, o.bersaglio)}</span>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {Campo({ g: 0 })}
        <div className="lato lato-io">
          {Ritratto({ g: 0 })}
          <div className="opzioni">
            <ConInfo id="ferma-sempre">
              <label title="Fermati a ogni diritto di azione, anche quando l'interfaccia passerebbe da sola">
                <input type="checkbox" checked={fermaSempre} onChange={(e) => setFermaSempre(e.target.checked)} /> Fermati sempre
              </label>
            </ConInfo>
            <ConInfo id="abbandona">
              <button className="btn piccolo" onClick={() => confirm("Vuoi abbandonare la partita?") && esegui({ tipo: "abbandona", giocatore: 0 })} disabled={s.fase === "finita"}>
                Abbandona
              </button>
            </ConInfo>
          </div>
        </div>
        <div className={`mano ${inRilancio || inScarto ? "in-scelta" : ""}`}>
          <div className="mano-etichetta"><span>La tua mano</span> <InfoBottone id="mano" /></div>
          {io.mano.map((u) => (
            <Carta key={u} f={facciata(s, u)} taglia="media" classi={manoClassi(u)} onClick={() => clickMano(u)} onHover={setHover} />
          ))}
        </div>
      </div>

      <aside className="laterale">
        <div className="anteprima">
          {hover ? (
            <>
              <Carta f={hover} taglia="grande" />
              <div className="parole">
                {hover.paroleChiave.map((k) => (
                  <div key={k}>
                    <b>{NOME_PAROLA[k] ?? k}</b>: {SPIEGA_PAROLA[k] ?? ""}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="anteprima-vuota">Passa il mouse su una carta per leggerla.</div>
          )}
        </div>
        <div className="log" ref={logRef}>
          {s.log.slice(-150).map((l, i) => (
            <div key={i} className={l.startsWith("—") ? "log-turno" : ""}>
              {l}
            </div>
          ))}
        </div>
      </aside>

      {inRilancio && (
        <div className="overlay">
          <div className="pannello">
            <h2>La tua mano iniziale</h2>
            <p>
              {io.rilanci === 0
                ? "Puoi tenerla oppure rimescolarla e pescarne sette nuove (dopo dovrai mettere una carta sotto la riserva per ogni rilancio)."
                : `Hai rilanciato ${io.rilanci} ${io.rilanci === 1 ? "volta" : "volte"}: scegli ${Math.min(io.rilanci, io.mano.length)} carte da mettere in fondo alla riserva.`}
            </p>
            <div className="mano-grande">
              {io.mano.map((u) => (
                <Carta key={u} f={facciata(s, u)} taglia="media" classi={manoClassi(u)} onClick={() => clickMano(u)} onHover={setHover} />
              ))}
            </div>
            <div className="bottoni">
              <ConInfo id="tieni">
                <button
                  className="btn primario"
                  disabled={selMano.length !== Math.min(io.rilanci, io.mano.length)}
                  onClick={() => esegui({ tipo: "tieni", giocatore: 0, sotto: selMano })}
                >
                  Tieni {io.rilanci > 0 ? `(metti sotto ${selMano.length}/${Math.min(io.rilanci, io.mano.length)})` : ""}
                </button>
              </ConInfo>
              <ConInfo id="rilancia">
                <button className="btn secondario" disabled={io.rilanci >= 7} onClick={() => esegui({ tipo: "rilancio", giocatore: 0 })}>
                  Rilancia ↻
                </button>
              </ConInfo>
            </div>
          </div>
        </div>
      )}

      {inScarto && (
        <div className="overlay">
          <div className="pannello">
            <h2>Limite di mano</h2>
            <p>Hai più di 7 carte: scegline {s.scartoRichiesto} da scartare.</p>
            <div className="mano-grande">
              {io.mano.map((u) => (
                <Carta key={u} f={facciata(s, u)} taglia="media" classi={manoClassi(u)} onClick={() => clickMano(u)} onHover={setHover} />
              ))}
            </div>
            <div className="bottoni">
              <ConInfo id="scarta">
                <button className="btn primario" disabled={selMano.length !== s.scartoRichiesto} onClick={() => esegui({ tipo: "scarta", giocatore: 0, uids: selMano })}>
                  Scarta {selMano.length}/{s.scartoRichiesto}
                </button>
              </ConInfo>
            </div>
          </div>
        </div>
      )}

      {s.fase === "finita" && (
        <div className="overlay">
          <div className={`pannello fine ${s.vincitore === 0 ? "vinto" : s.vincitore === 1 ? "perso" : ""}`}>
            <h1>{s.vincitore === 0 ? "VITTORIA!" : s.vincitore === 1 ? "SCONFITTA" : "PAREGGIO"}</h1>
            <p>
              Turno {s.turno} · Vitalità: tu {io.vitalita}, IA {ia.vitalita}
            </p>
            <p className="ultima">{s.log.slice(-3).join(" ")}</p>
            <div className="bottoni">
              <ConInfo id="rivincita"><button className="btn primario" onClick={onRivincita}>Rivincita ↻</button></ConInfo>
              <ConInfo id="menu-fine"><button className="btn secondario" onClick={onMenu}>Menu</button></ConInfo>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { facciataPerId };
