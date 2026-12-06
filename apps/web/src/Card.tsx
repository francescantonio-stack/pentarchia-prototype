import type { Facciata } from "@pentarchia/core";
import { COLORE_FAZIONE, ICONE, NOME_TIPO, SIGILLO } from "./icons";

export interface StatoVisivo {
  impegnata?: boolean;
  danno?: number;
  impulso?: number;
  tempra?: number;
  nuova?: boolean;
}

interface Props {
  f: Facciata;
  stato?: StatoVisivo;
  taglia?: "mini" | "media" | "grande";
  classi?: string[];
  onClick?: () => void;
  onHover?: (f: Facciata | null) => void;
  etichetta?: string;
}

export function colore(f: Facciata): string {
  return COLORE_FAZIONE[f.fazione ?? f.colori[0] ?? "inerte"] ?? COLORE_FAZIONE.inerte;
}

export function Gemme({ f }: { f: Facciata }) {
  const gemme: { c: string; t: string }[] = [];
  if (f.costo.generico > 0) gemme.push({ c: "#c9d1dc", t: String(f.costo.generico) });
  for (const [col, q] of Object.entries(f.costo.colorato)) for (let i = 0; i < (q ?? 0); i++) gemme.push({ c: COLORE_FAZIONE[col], t: SIGILLO[col] ?? "◆" });
  return (
    <div className="gemme">
      {gemme.map((g, i) => (
        <span key={i} className="gemma" style={{ ["--g" as string]: g.c }}>
          {g.t}
        </span>
      ))}
    </div>
  );
}

export function Carta({ f, stato, taglia = "media", classi = [], onClick, onHover, etichetta }: Props) {
  const c = colore(f);
  const imp = stato?.impulso ?? f.impulso;
  const tem = stato?.tempra ?? f.tempra;
  const modP = imp !== undefined && f.impulso !== undefined ? Math.sign(imp - f.impulso) : 0;
  const modT = tem !== undefined && f.tempra !== undefined ? Math.sign(tem - f.tempra) : 0;
  const nomeTipo = NOME_TIPO[f.tipo];
  const tipo = [nomeTipo, ...f.sottotipi.filter((st) => !st.toLowerCase().startsWith(nomeTipo.toLowerCase()))].filter(Boolean).join(" · ");
  const tipoMostrato = f.fondamentale ? `${nomeTipo} fondamentale` : tipo;
  return (
    <div
      className={["carta", `carta-${taglia}`, f.tipo, stato?.impegnata ? "impegnata" : "", f.effigie ? "effigie" : "", ...classi].join(" ")}
      style={{ ["--c" as string]: c }}
      onClick={onClick}
      onMouseEnter={() => onHover?.(f)}
      onMouseLeave={() => onHover?.(null)}
      title={taglia === "mini" ? `${f.nome}\n${f.testo}` : undefined}
    >
      <div className="carta-testa">
        <span className="carta-nome">{f.nome}</span>
        {f.tipo !== "dominio" && <Gemme f={f} />}
      </div>
      <div className="carta-arte">
        <span className="carta-icona">{ICONE[f.id] ?? "💠"}</span>
        {f.unico && <span className="carta-unico">UNICO</span>}
      </div>
      {taglia !== "mini" && <div className="carta-tipo">{tipoMostrato}</div>}
      {taglia !== "mini" && (
        <div className="carta-testo">
          {f.testo || <i>—</i>}
        </div>
      )}
      {imp !== undefined && tem !== undefined && (
        <div className="carta-pt">
          <span className={modP > 0 ? "su" : modP < 0 ? "giu" : ""}>{imp}</span>/
          <span className={modT > 0 ? "su" : modT < 0 ? "giu" : ""}>{tem}</span>
        </div>
      )}
      {!!stato?.danno && <div className="carta-danno">-{stato.danno}</div>}
      {stato?.nuova && f.tipo === "unita" && <div className="carta-zzz" title="Appena entrata: non può assalire">💤</div>}
      {etichetta && <div className="carta-etichetta">{etichetta}</div>}
    </div>
  );
}

export function Dorso({ piccolo }: { piccolo?: boolean }) {
  return <div className={`dorso ${piccolo ? "piccolo" : ""}`}>💠</div>;
}
