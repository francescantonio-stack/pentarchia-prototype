import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { INFO, type IdInfo } from "./infoTesti";

interface Ctx {
  aperto: IdInfo | null;
  setAperto: (id: IdInfo | null) => void;
}

const InfoCtx = createContext<Ctx | null>(null);

export function InfoProvider({ children }: { children: ReactNode }) {
  const [aperto, setAperto] = useState<IdInfo | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAperto(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return <InfoCtx.Provider value={{ aperto, setAperto }}>{children}</InfoCtx.Provider>;
}

function useInfo() {
  const ctx = useContext(InfoCtx);
  if (!ctx) throw new Error("InfoBottone va usato dentro InfoProvider");
  return ctx;
}

/** Icona «i» che apre una spiegazione. Non attiva il comando a cui sta accanto. */
export function InfoBottone({ id }: { id: IdInfo }) {
  const { aperto, setAperto } = useInfo();
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const titoloId = useId();
  const voce = INFO[id];
  const isOpen = aperto === id;

  const posiziona = useCallback(() => {
    const pop = popRef.current;
    const btn = btnRef.current;
    if (!pop || !btn) return;
    const r = btn.getBoundingClientRect();
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = r.left + r.width / 2 - w / 2;
    left = Math.max(8, Math.min(left, vw - w - 8));
    let top = r.bottom + 8;
    if (top + h > vh - 8) top = Math.max(8, r.top - h - 8);
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    posiziona();
    const chiudi = popRef.current?.querySelector<HTMLButtonElement>(".info-chiudi");
    chiudi?.focus();
  }, [isOpen, posiziona]);

  useEffect(() => {
    if (!isOpen) return;
    const onScroll = () => posiziona();
    window.addEventListener("resize", onScroll);
    window.addEventListener("scroll", onScroll, true);
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || popRef.current?.contains(t)) return;
      setAperto(null);
    };
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [isOpen, posiziona, setAperto]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`info-btn${isOpen ? " aperto" : ""}`}
        aria-label={`Informazioni: ${voce.titolo}`}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setAperto(isOpen ? null : id);
          if (isOpen) btnRef.current?.focus();
        }}
      >
        i
      </button>
      {isOpen &&
        createPortal(
          <div ref={popRef} role="dialog" aria-modal="true" aria-labelledby={titoloId} className="info-popover">
            <div className="info-capo">
              <strong id={titoloId}>{voce.titolo}</strong>
              <button
                type="button"
                className="info-chiudi"
                aria-label="Chiudi le informazioni"
                onClick={() => {
                  setAperto(null);
                  btnRef.current?.focus();
                }}
              >
                ×
              </button>
            </div>
            <p>{voce.testo}</p>
          </div>,
          document.body,
        )}
    </>
  );
}

/** Affianca un comando e il suo pulsante informazioni, senza far scattare il comando al tocco sulla «i». */
export function ConInfo({ id, children, className }: { id: IdInfo; children: ReactNode; className?: string }) {
  return (
    <div className={`con-info${className ? ` ${className}` : ""}`}>
      {children}
      <InfoBottone id={id} />
    </div>
  );
}
