import { MAZZI } from "../src/cards";
import { simula, type Strategia } from "../src/sim";

const N = Number(process.argv[2] ?? 200);
const coppie: [string, string][] = [];
for (const a of MAZZI) for (const b of MAZZI) coppie.push([a.id, b.id]);
const strategie: [Strategia, Strategia][] = [["ia", "ia"], ["casuale", "ia"], ["ia", "casuale"], ["casuale", "casuale"]];
let partite = 0, errori = 0, pareggi = 0, turniTot = 0;
const vittorie: Record<string, number> = {};
for (let i = 0; i < N; i++) {
  for (const c of coppie) for (const st of strategie) {
    const r = simula(1000 + i * 7919, c, st);
    partite++;
    turniTot += r.stato.turno;
    if (r.errori.length) {
      errori++;
      if (errori <= 5) console.log("ERRORE", i, c, st, r.errori, r.stato.log.slice(-8));
    }
    if (r.stato.vincitore === "pareggio") pareggi++;
    else if (r.stato.vincitore !== null && st[0] === "ia" && st[1] === "ia") {
      const k = c[r.stato.vincitore];
      vittorie[k] = (vittorie[k] ?? 0) + 1;
    }
  }
}
console.log(JSON.stringify({ partite, errori, pareggi, turniMedi: +(turniTot / partite).toFixed(1), vittorieIAvsIA: vittorie }));
process.exit(errori ? 1 : 0);
