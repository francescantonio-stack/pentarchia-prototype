import { describe, expect, it } from "vitest";
import { MAZZI } from "../src/cards";
import { simula, type Strategia } from "../src/sim";

describe("partite complete simulate", () => {
  const coppie: [string, string][] = MAZZI.flatMap((a) => MAZZI.map((b) => [a.id, b.id] as [string, string]));
  const strategie: [Strategia, Strategia][] = [["ia", "ia"], ["casuale", "ia"], ["ia", "casuale"], ["casuale", "casuale"]];
  it("200 partite fino alla fine senza errori di motore", () => {
    let partite = 0;
    for (let i = 0; i < 13; i++)
      for (const c of coppie)
        for (const st of strategie) {
          const r = simula(77 + i * 104729, c, st);
          expect(r.errori, `${i} ${c} ${st}`).toEqual([]);
          expect(r.stato.fase).toBe("finita");
          partite++;
        }
    expect(partite).toBeGreaterThanOrEqual(200);
  }, 120000);
  it("l'IA vince contro un giocatore casuale nella maggior parte dei casi", () => {
    let v = 0;
    for (let i = 0; i < 20; i++) if (simula(5000 + i, ["deck-brace-viva", "deck-alta-marea"], ["casuale", "ia"]).stato.vincitore === 1) v++;
    expect(v).toBeGreaterThan(12);
  }, 60000);
});
