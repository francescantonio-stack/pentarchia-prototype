import { Component, useState, type ReactNode } from "react";
import { CARTE, EFFIGIE, MAZZI, NOME_SET, facciataPerId, type Facciata } from "@pentarchia/core";
import { Carta } from "./Card";
import { Partita } from "./Game";
import { COLORE_FAZIONE, NOME_PAROLA, SPIEGA_PAROLA } from "./icons";
import { ConInfo, InfoBottone, InfoProvider } from "./InfoBottone";

type Vista = "menu" | "partita" | "collezione" | "regole";

const FAZIONI = [
  { id: "alba", nome: "Alba" },
  { id: "marea", nome: "Marea" },
  { id: "velo", nome: "Velo" },
  { id: "fiamma", nome: "Fiamma" },
  { id: "selva", nome: "Selva" },
];

class Protezione extends Component<{ children: ReactNode; onReset: () => void }, { errore: string | null }> {
  state = { errore: null as string | null };
  static getDerivedStateFromError(e: Error) {
    return { errore: e.message };
  }
  render() {
    if (this.state.errore)
      return (
        <div className="overlay">
          <div className="pannello">
            <h2>Si è verificato un problema</h2>
            <p>{this.state.errore}</p>
            <ConInfo id="torna-menu" className="bottoni">
              <button className="btn primario" onClick={() => { this.setState({ errore: null }); this.props.onReset(); }}>Torna al menu</button>
            </ConInfo>
          </div>
        </div>
      );
    return this.props.children;
  }
}

export function App() {
  const [vista, setVista] = useState<Vista>("menu");
  const [mazzo, setMazzo] = useState(MAZZI[0].id);
  const [seme, setSeme] = useState(() => (Date.now() ^ (Math.random() * 1e9)) | 0);
  const [anteprima, setAnteprima] = useState<Facciata | null>(null);
  const [menuAperto, setMenuAperto] = useState(false);
  const mazzoIA = MAZZI.find((m) => m.id !== mazzo)?.id ?? mazzo;
  const nuovoSeme = () => setSeme((Date.now() ^ (Math.random() * 1e9)) | 0);
  const vai = (v: Vista) => {
    setVista(v);
    setMenuAperto(false);
  };

  return (
    <InfoProvider>
    <div className="app">
      <header className={`intestazione${menuAperto ? " aperta" : ""}`}>
        <div className="logo" onClick={() => vai("menu")}>
          <span className="logo-gemma">💠</span>
          <span className="logo-testo">PENTARCHIA</span>
        </div>
        <ConInfo id="nav-menu" className="menu-toggle-info">
          <button
            className="menu-toggle"
            aria-label={menuAperto ? "Chiudi il menu" : "Apri il menu"}
            aria-expanded={menuAperto}
            onClick={() => setMenuAperto((x) => !x)}
          >
            {menuAperto ? "✕" : "☰"}
          </button>
        </ConInfo>
        <nav>
          <ConInfo id="nav-gioca">
            <button className={vista === "menu" || vista === "partita" ? "attivo" : ""} onClick={() => vai("menu")}>Gioca</button>
          </ConInfo>
          <ConInfo id="nav-collezione">
            <button className={vista === "collezione" ? "attivo" : ""} onClick={() => vai("collezione")}>Collezione</button>
          </ConInfo>
          <ConInfo id="nav-regole">
            <button className={vista === "regole" ? "attivo" : ""} onClick={() => vai("regole")}>Regole</button>
          </ConInfo>
        </nav>
        <div className="portafoglio" title="Il gioco funziona senza alcuna blockchain. Gli adattatori di catena si collegheranno qui.">
          <span className="punto" /> Modalità offline · nessun portafoglio richiesto
        </div>
      </header>

      <Protezione onReset={() => setVista("menu")}>
        {vista === "menu" && (
          <main className="menu">
            <div className="eroe">
              <h1 className="titolo">PENTARCHIA</h1>
              <p className="sottotitolo">Cinque regni · Nessun confine</p>
              <div className="fazioni">
                {FAZIONI.map((f) => (
                  <span key={f.id} className="fazione" style={{ ["--c" as string]: COLORE_FAZIONE[f.id] }}>{f.nome}</span>
                ))}
              </div>
              <p className="set">Set «{NOME_SET}» · prototipo giocabile contro l'IA</p>
            </div>
            <h2>Scegli il tuo mazzo</h2>
            <div className="scelta-mazzi">
              {MAZZI.map((m) => {
                const stella = Object.keys(m.lista).map((id) => facciataPerId(id)).filter((f) => f.tipo === "unita").sort((a, b) => (b.impulso ?? 0) - (a.impulso ?? 0))[0];
                return (
                  <div key={m.id} className={`mazzo ${mazzo === m.id ? "scelto" : ""}`} style={{ ["--c" as string]: COLORE_FAZIONE[m.colori[0]] }} onClick={() => setMazzo(m.id)}>
                    <Carta f={stella} taglia="media" />
                    <div className="mazzo-info">
                      <h3 className="con-info-titolo">{m.nome} <InfoBottone id="mazzo" /></h3>
                      <p>{m.descrizione}</p>
                      <p className="piccolo">40 carte · {Object.keys(m.lista).length} carte diverse</p>
                    </div>
                  </div>
                );
              })}
            </div>
            <ConInfo id="gioca-ia" className="avvio">
              <button className="btn primario grande" onClick={() => { nuovoSeme(); vai("partita"); }}>
                Gioca contro l'IA ⚔
              </button>
            </ConInfo>
            <p className="nota">L'IA userà il mazzo «{MAZZI.find((m) => m.id === mazzoIA)?.nome}». Le partite girano interamente nel browser.</p>
          </main>
        )}
        {vista === "partita" && (
          <Partita key={seme} mazzoMio={mazzo} mazzoIA={mazzoIA} seme={seme} onMenu={() => vai("menu")} onRivincita={nuovoSeme} />
        )}
        {vista === "collezione" && (
          <main className="collezione">
            <h2 className="con-info-titolo">Collezione · {CARTE.length} carte + {EFFIGIE.length} effigie <InfoBottone id="collezione" /></h2>
            {MAZZI.map((m) => (
              <section key={m.id}>
                <h3 style={{ color: COLORE_FAZIONE[m.colori[0]] }}>{m.nome}</h3>
                <div className="griglia">
                  {Object.entries(m.lista).map(([id, q]) => (
                    <div key={id} className="voce" onMouseEnter={() => setAnteprima(facciataPerId(id))}>
                      <Carta f={facciataPerId(id)} taglia="media" />
                      <span className="quante">×{q}</span>
                    </div>
                  ))}
                </div>
              </section>
            ))}
            <section>
              <h3>Effigie</h3>
              <div className="griglia">
                {EFFIGIE.map((f) => (
                  <Carta key={f.id} f={f} taglia="media" />
                ))}
              </div>
            </section>
            {anteprima && <div className="nota">Ultima vista: {anteprima.nome} — {anteprima.testo}</div>}
          </main>
        )}
        {vista === "regole" && (
          <main className="regole">
            <h2 className="con-info-titolo">Regole in breve <InfoBottone id="regole" /></h2>
            <ol>
              <li><b>Obiettivo:</b> porta la vitalità dell'avversario da 20 a 0. Perde anche chi deve pescare da una riserva vuota.</li>
              <li><b>Inizio:</b> mazzi da 40 carte, mano di 7. Puoi rilanciare (rimescolare e ripescare 7), poi metti sotto la riserva una carta per ogni rilancio. Chi inizia salta la prima pesca.</li>
              <li><b>Domini ed essenza:</b> una volta per turno, nella tua fase principale, metti un dominio. Ogni dominio si impegna per dare un'essenza del suo colore. Il pagamento è automatico.</li>
              <li><b>Turno:</b> liberazione → mantenimento → pesca → fase principale → scontro → seconda fase principale → fine → pulizia (limite di mano 7).</li>
              <li><b>Tempi:</b> unità e rituali solo nella tua fase principale a coda vuota; reazioni e carte con Prontezza in qualsiasi momento in cui hai il diritto di azione.</li>
              <li><b>Coda di risoluzione:</b> le formule vanno in coda; quando entrambi passano si risolve l'ultima entrata. Si può rispondere a tutto.</li>
              <li><b>Scontro:</b> scegli le unità che assalgono (si impegnano, salvo Allerta; le unità appena entrate non possono assalire, salvo Impeto). L'avversario sceglie chi intercetta. Il danno è simultaneo; un'unità con danno pari alla tempra è annientata. Il danno sparisce a fine turno.</li>
            </ol>
            <h3>Parole chiave</h3>
            <ul className="parole-lista">
              {Object.entries(SPIEGA_PAROLA).map(([k, v]) => (
                <li key={k}><b>{NOME_PAROLA[k]}</b>: {v}</li>
              ))}
            </ul>
            <p className="nota">Regole complete nel documento di design (design/rules.md). Pentarchia è un gioco originale: nomi, testi e grafica sono nostri.</p>
          </main>
        )}
      </Protezione>
    </div>
    </InfoProvider>
  );
}
